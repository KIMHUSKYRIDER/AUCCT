import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import type { AppConfig } from "./config.js";
import { PaymentError, PaymentProcessor } from "./payment/index.js";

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

export function createApp(config: AppConfig, processor: PaymentProcessor) {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "aucct-payment", version: "0.1.0" });
  });

  const api = express.Router();
  api.use(requireApiKey(config));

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
