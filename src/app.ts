import path from "node:path";
import { fileURLToPath } from "node:url";
import express, { type Request, type Response } from "express";
import { z } from "zod";
import {
  renderCheckoutPage,
  renderCheckoutResultPage,
  renderDemoPage,
  renderHomePage,
} from "./checkout/pages.js";
import type { AppConfig } from "./config.js";
import { PaymentError, CheckoutService } from "./payment/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "..", "public");

const payCheckoutSchema = z.object({
  payerAccountId: z.string().min(1),
});

const createLinkSchema = z.object({
  to: z.string().min(1),
  amount: z.coerce.number().int().positive(),
  description: z.string().optional(),
  success: z.string().min(1),
  cancel: z.string().min(1),
});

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

export function createApp(config: AppConfig, checkout: CheckoutService) {
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.use("/assets", express.static(path.join(publicDir, "assets")));

  const demoPaymentLink = checkout.buildDirectPaymentLink({
    merchantAccountId: "wallet_b",
    amountCents: 1999,
    description: "Premium plan — monthly",
    successUrl: "/demo/success",
    cancelUrl: "/demo",
  });

  app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "aucct-payment", version: "0.3.0", mode: "link-only" });
  });

  app.get("/", (_req, res) => {
    res.type("html").send(
      renderHomePage({
        defaults: {
          merchantAccountId: "wallet_b",
          amountCents: 1999,
          description: "Premium plan",
          successUrl: "/demo/success",
          cancelUrl: "/demo",
        },
      }),
    );
  });

  app.post("/create-link", (req, res) => {
    try {
      const body = createLinkSchema.parse(req.body);
      const link = checkout.buildDirectPaymentLink({
        merchantAccountId: body.to,
        amountCents: body.amount,
        description: body.description ?? "",
        successUrl: body.success,
        cancelUrl: body.cancel,
      });
      res.type("html").send(
        renderHomePage({
          generatedLink: link,
          defaults: {
            merchantAccountId: body.to,
            amountCents: body.amount,
            description: body.description ?? "",
            successUrl: body.success,
            cancelUrl: body.cancel,
          },
        }),
      );
    } catch (error) {
      handlePageError(error, res);
    }
  });

  app.get("/demo", (_req, res) => {
    res.type("html").send(renderDemoPage(demoPaymentLink));
  });

  app.get("/demo/success", (req, res) => {
    res.type("html").send(
      renderCheckoutResultPage({
        title: "Payment complete",
        message: `Thanks for paying with AUCCT.`,
        success: true,
      }),
    );
  });

  app.get("/pay", async (req, res) => {
    try {
      if (!req.query.to) {
        res.redirect("/");
        return;
      }
      const session = await checkout.openDirectPaymentLink(req.query as Record<string, unknown>);
      res.redirect(session.checkoutUrl);
    } catch (error) {
      handlePageError(error, res);
    }
  });

  app.get("/pay/:sessionId", async (req, res) => {
    try {
      const session = await checkout.getPublicSession(req.params.sessionId);
      const fullSession = await checkout.getSession(req.params.sessionId);
      res.type("html").send(
        renderCheckoutPage({
          ...session,
          cancelUrl: fullSession.cancelUrl,
        }),
      );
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

  return app;
}
