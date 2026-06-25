import path from "node:path";
import { fileURLToPath } from "node:url";
import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { renderCheckoutPage, renderCheckoutResultPage, renderDemoPage } from "./checkout/pages.js";
import type { AppConfig } from "./config.js";
import { PaymentError, PaymentProcessor, CheckoutService } from "./payment/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "..", "public");

const createAccountSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  currency: z.string().length(3).optional(),
  openingBalanceCents: z.number().int().nonnegative().optional(),
});

const createPaymentSchema = z.object({
  fromAccountId: z.string().min(1),
  toAccountId: z.string().min(1),
  amountCents: z.number().int().positive(),
  currency: z.string().length(3).optional(),
  description: z.string().optional(),
  metadata: z.record(z.string()).optional(),
});

const createCheckoutSessionSchema = z.object({
  merchantAccountId: z.string().min(1),
  amountCents: z.number().int().positive(),
  currency: z.string().length(3).optional(),
  description: z.string().optional(),
  successUrl: z.string().url(),
  cancelUrl: z.string().url(),
  metadata: z.record(z.string()).optional(),
  expiresInSeconds: z.number().int().positive().max(86400).optional(),
});

const payCheckoutSchema = z.object({
  payerAccountId: z.string().min(1),
});

function requireApiKey(config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.header("x-api-key");
    if (!key || key !== config.apiKey) {
      res.status(401).json({ error: "Unauthorized", code: "unauthorized" });
      return;
    }
    next();
  };
}

function handleError(error: unknown, res: Response): void {
  if (error instanceof PaymentError) {
    res.status(error.status).json({ error: error.message, code: error.code });
    return;
  }
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: "Invalid request", code: "validation_error", details: error.flatten() });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Internal server error", code: "internal_error" });
}

function handlePageError(error: unknown, res: Response): void {
  if (error instanceof PaymentError) {
    res.status(error.status).send(
      renderCheckoutResultPage({
        title: "Payment unavailable",
        message: error.message,
        success: false,
      }),
    );
    return;
  }
  console.error(error);
  res.status(500).send(
    renderCheckoutResultPage({
      title: "Something went wrong",
      message: "Please try again later.",
      success: false,
    }),
  );
}

export function createApp(
  config: AppConfig,
  processor: PaymentProcessor,
  checkout: CheckoutService,
) {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use("/assets", express.static(path.join(publicDir, "assets")));

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      service: "aucct-payment",
      version: "0.2.0",
      paymentMethod: "aucct",
    });
  });

  app.get("/demo", (_req, res) => {
    res.type("html").send(renderDemoPage(config.publicBaseUrl));
  });

  app.post("/demo/create-checkout", async (_req, res) => {
    try {
      const session = await checkout.createSession({
        merchantAccountId: "wallet_b",
        amountCents: 1999,
        description: "Premium plan — monthly",
        successUrl: `${config.publicBaseUrl.replace(/\/$/, "")}/demo/success`,
        cancelUrl: `${config.publicBaseUrl.replace(/\/$/, "")}/demo`,
        metadata: { product: "premium_plan" },
      });
      res.json({
        sessionId: session.id,
        checkoutUrl: session.checkoutUrl,
        paymentMethod: "aucct",
      });
    } catch (error) {
      handleError(error, res);
    }
  });

  app.get("/demo/success", (req, res) => {
    res.type("html").send(
      renderCheckoutResultPage({
        title: "Payment complete",
        message: `Thanks for paying with AUCCT. Session ${String(req.query.session_id ?? "")}`,
        success: true,
      }),
    );
  });

  app.get("/pay/:sessionId", async (req, res) => {
    try {
      const session = await checkout.getPublicSession(req.params.sessionId);
      res.type("html").send(renderCheckoutPage(session));
    } catch (error) {
      handlePageError(error, res);
    }
  });

  app.post("/pay/:sessionId", async (req, res) => {
    try {
      const body = payCheckoutSchema.parse(req.body);
      const session = await checkout.paySession(req.params.sessionId, body);
      const redirectUrl = checkout.buildSuccessRedirect(session);
      res.type("html").send(
        renderCheckoutResultPage({
          title: "Payment successful",
          message: "Your AUCCT payment went through.",
          success: true,
          redirectUrl,
        }),
      );
    } catch (error) {
      if (error instanceof PaymentError) {
        res.status(error.status).type("html").send(
          renderCheckoutResultPage({
            title: "Payment failed",
            message: error.message,
            success: false,
          }),
        );
        return;
      }
      handlePageError(error, res);
    }
  });

  const api = express.Router();
  api.use(requireApiKey(config));

  api.get("/payment-method", (_req, res) => {
    res.json({
      id: "aucct",
      name: "AUCCT",
      type: "direct_wallet",
      flows: ["checkout_session", "hosted_checkout"],
      docs: `${config.publicBaseUrl.replace(/\/$/, "")}/demo`,
    });
  });

  api.get("/accounts", async (_req, res) => {
    try {
      res.json({ accounts: await processor.listAccounts() });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.post("/accounts", async (req, res) => {
    try {
      const body = createAccountSchema.parse(req.body);
      const account = await processor.createAccount(body);
      res.status(201).json({ account });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.get("/accounts/:accountId", async (req, res) => {
    try {
      const account = await processor.getAccount(req.params.accountId);
      res.json({ account });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.post("/checkout-sessions", async (req, res) => {
    try {
      const body = createCheckoutSessionSchema.parse(req.body);
      const session = await checkout.createSession(body);
      res.status(201).json({
        session,
        checkoutUrl: session.checkoutUrl,
        paymentMethod: "aucct",
      });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.get("/checkout-sessions/:sessionId", async (req, res) => {
    try {
      const session = await checkout.getSession(req.params.sessionId);
      res.json({
        session,
        checkoutUrl: checkout.buildCheckoutUrl(session.id),
        paymentMethod: "aucct",
      });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.post("/checkout-sessions/:sessionId/pay", async (req, res) => {
    try {
      const body = payCheckoutSchema.parse(req.body);
      const session = await checkout.paySession(req.params.sessionId, body);
      res.json({
        session,
        redirectUrl: checkout.buildSuccessRedirect(session),
        paymentMethod: "aucct",
      });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.get("/payments", async (_req, res) => {
    try {
      res.json({ payments: await processor.listPayments() });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.post("/payments", async (req, res) => {
    try {
      const body = createPaymentSchema.parse(req.body);
      const payment = await processor.createPayment(body);
      res.status(201).json({ payment });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.get("/payments/:paymentId", async (req, res) => {
    try {
      const payment = await processor.getPayment(req.params.paymentId);
      res.json({ payment });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.post("/payments/:paymentId/confirm", async (req, res) => {
    try {
      const payment = await processor.confirmPayment(req.params.paymentId);
      res.json({ payment });
    } catch (error) {
      handleError(error, res);
    }
  });

  api.post("/payments/:paymentId/refund", async (req, res) => {
    try {
      const payment = await processor.refundPayment(req.params.paymentId);
      res.json({ payment });
    } catch (error) {
      handleError(error, res);
    }
  });

  app.use("/v1", api);

  return app;
}
