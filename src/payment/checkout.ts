import { randomUUID } from "node:crypto";
import type { LedgerStore } from "./store.js";
import { PaymentProcessor } from "./processor.js";
import {
  PaymentError,
  type CheckoutSession,
  type CreateCheckoutSessionInput,
  type PayCheckoutInput,
} from "./types.js";

export interface DirectPaymentLinkInput {
  merchantAccountId: string;
  amountCents: number;
  currency?: string;
  description?: string;
  successUrl: string;
  cancelUrl: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

function formatMoney(amountCents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amountCents / 100);
}

export class CheckoutService {
  constructor(
    private readonly store: LedgerStore,
    private readonly processor: PaymentProcessor,
    private readonly publicBaseUrl: string,
  ) {}

  buildCheckoutUrl(sessionId: string): string {
    return `${this.publicBaseUrl.replace(/\/$/, "")}/pay/${sessionId}`;
  }

  buildDirectPaymentLink(input: DirectPaymentLinkInput): string {
    const base = this.publicBaseUrl.replace(/\/$/, "");
    const params = new URLSearchParams({
      to: input.merchantAccountId,
      amount: String(input.amountCents),
      success: input.successUrl,
      cancel: input.cancelUrl,
    });
    if (input.description) {
      params.set("description", input.description);
    }
    if (input.currency && input.currency !== "USD") {
      params.set("currency", input.currency);
    }
    return `${base}/pay?${params.toString()}`;
  }

  parseDirectPaymentQuery(query: Record<string, unknown>): DirectPaymentLinkInput {
    const to = String(query.to ?? "").trim();
    const amountRaw = String(query.amount ?? "").trim();
    const success = String(query.success ?? "").trim();
    const cancel = String(query.cancel ?? "").trim();

    if (!to || !amountRaw || !success || !cancel) {
      throw new PaymentError(
        "Payment link requires to, amount, success, and cancel parameters",
        "invalid_payment_link",
      );
    }

    const amountCents = Number.parseInt(amountRaw, 10);
    if (!Number.isInteger(amountCents) || amountCents <= 0) {
      throw new PaymentError("Amount must be a positive whole number of cents", "invalid_amount");
    }

    return {
      merchantAccountId: to,
      amountCents,
      currency: query.currency ? String(query.currency) : "USD",
      description: query.description ? String(query.description) : "",
      successUrl: this.resolvePublicUrl(success),
      cancelUrl: this.resolvePublicUrl(cancel),
    };
  }

  async openDirectPaymentLink(query: Record<string, unknown>): Promise<CheckoutSession & { checkoutUrl: string }> {
    const input = this.parseDirectPaymentQuery(query);
    return this.createSession({
      merchantAccountId: input.merchantAccountId,
      amountCents: input.amountCents,
      currency: input.currency,
      description: input.description,
      successUrl: input.successUrl,
      cancelUrl: input.cancelUrl,
    });
  }

  async createSession(input: CreateCheckoutSessionInput): Promise<CheckoutSession & { checkoutUrl: string }> {
    if (input.amountCents <= 0) {
      throw new PaymentError("Amount must be greater than zero", "invalid_amount");
    }

    const currency = input.currency ?? "USD";
    await this.processor.getAccount(input.merchantAccountId);

    const expiresInSeconds = input.expiresInSeconds ?? 3600;
    const createdAt = nowIso();
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

    let session: CheckoutSession | undefined;

    await this.store.update((snapshot) => {
      session = {
        id: randomUUID(),
        merchantAccountId: input.merchantAccountId,
        amountCents: input.amountCents,
        currency,
        description: input.description ?? "",
        successUrl: input.successUrl,
        cancelUrl: input.cancelUrl,
        status: "open",
        metadata: input.metadata ?? {},
        createdAt,
        expiresAt,
      };
      snapshot.checkoutSessions.push(session);
    });

    return {
      ...session!,
      checkoutUrl: this.buildCheckoutUrl(session!.id),
    };
  }

  async getSession(sessionId: string): Promise<CheckoutSession> {
    const session = await this.resolveSession(sessionId);
    return session;
  }

  async getPublicSession(sessionId: string): Promise<{
    id: string;
    amountCents: number;
    currency: string;
    description: string;
    status: CheckoutSession["status"];
    formattedAmount: string;
    merchantLabel: string;
    expiresAt: string;
  }> {
    const session = await this.resolveSession(sessionId);
    const merchant = await this.processor.getAccount(session.merchantAccountId);

    return {
      id: session.id,
      amountCents: session.amountCents,
      currency: session.currency,
      description: session.description,
      status: session.status,
      formattedAmount: formatMoney(session.amountCents, session.currency),
      merchantLabel: merchant.label,
      expiresAt: session.expiresAt,
    };
  }

  async paySession(sessionId: string, input: PayCheckoutInput): Promise<CheckoutSession> {
    const session = await this.resolveSession(sessionId, { requireOpen: true });

    if (session.payerAccountId === input.payerAccountId && session.paymentId) {
      const existing = await this.processor.getPayment(session.paymentId);
      if (existing.status === "completed") {
        return this.markSessionComplete(session.id, existing.id, input.payerAccountId);
      }
    }

    const payment = await this.processor.createPayment({
      fromAccountId: input.payerAccountId,
      toAccountId: session.merchantAccountId,
      amountCents: session.amountCents,
      currency: session.currency,
      description: session.description || `AUCCT checkout ${session.id}`,
      metadata: {
        checkoutSessionId: session.id,
        paymentMethod: "aucct",
        ...session.metadata,
      },
    });

    await this.store.update((snapshot) => {
      const current = snapshot.checkoutSessions.find((item) => item.id === sessionId);
      if (current) {
        current.paymentId = payment.id;
        current.payerAccountId = input.payerAccountId;
      }
    });

    try {
      const confirmed = await this.processor.confirmPayment(payment.id);
      return this.markSessionComplete(sessionId, confirmed.id, input.payerAccountId);
    } catch (error) {
      await this.store.update((snapshot) => {
        const current = snapshot.checkoutSessions.find((item) => item.id === sessionId);
        if (current && current.status === "open") {
          current.status = "failed";
          current.paymentId = payment.id;
          current.payerAccountId = input.payerAccountId;
        }
      });
      throw error;
    }
  }

  buildSuccessRedirect(session: CheckoutSession): string {
    const url = new URL(session.successUrl);
    url.searchParams.set("session_id", session.id);
    url.searchParams.set("status", session.status);
    if (session.paymentId) {
      url.searchParams.set("payment_id", session.paymentId);
    }
    return url.toString();
  }

  buildCancelRedirect(session: CheckoutSession): string {
    const url = new URL(session.cancelUrl);
    url.searchParams.set("session_id", session.id);
    url.searchParams.set("status", "cancelled");
    return url.toString();
  }

  private resolvePublicUrl(value: string): string {
    if (value.startsWith("http://") || value.startsWith("https://")) {
      return value;
    }
    const path = value.startsWith("/") ? value : `/${value}`;
    return `${this.publicBaseUrl.replace(/\/$/, "")}${path}`;
  }

  private async markSessionComplete(
    sessionId: string,
    paymentId: string,
    payerAccountId: string,
  ): Promise<CheckoutSession> {
    let updated: CheckoutSession | undefined;

    await this.store.update((snapshot) => {
      const session = snapshot.checkoutSessions.find((item) => item.id === sessionId);
      if (!session) {
        throw new PaymentError(`Checkout session not found: ${sessionId}`, "session_not_found", 404);
      }
      session.status = "complete";
      session.paymentId = paymentId;
      session.payerAccountId = payerAccountId;
      session.completedAt = nowIso();
      updated = session;
    });

    return updated!;
  }

  private async resolveSession(
    sessionId: string,
    options: { requireOpen?: boolean } = {},
  ): Promise<CheckoutSession> {
    const snapshot = await this.store.read();
    const session = snapshot.checkoutSessions.find((item) => item.id === sessionId);
    if (!session) {
      throw new PaymentError(`Checkout session not found: ${sessionId}`, "session_not_found", 404);
    }

    if (session.status === "open" && Date.now() > Date.parse(session.expiresAt)) {
      await this.store.update((ledger) => {
        const current = ledger.checkoutSessions.find((item) => item.id === sessionId);
        if (current && current.status === "open") {
          current.status = "expired";
        }
      });
      throw new PaymentError("Checkout session expired", "session_expired", 410);
    }

    const refreshed = (await this.store.read()).checkoutSessions.find((item) => item.id === sessionId)!;

    if (options.requireOpen && refreshed.status !== "open") {
      throw new PaymentError(`Checkout session is ${refreshed.status}`, "invalid_session_status", 409);
    }

    return refreshed;
  }
}
