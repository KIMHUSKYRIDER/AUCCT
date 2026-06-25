import { randomUUID } from "node:crypto";
import type { LedgerStore } from "./store.js";
import {
  PaymentError,
  type Account,
  type CreateAccountInput,
  type CreatePaymentInput,
  type Payment,
} from "./types.js";

function nowIso(): string {
  return new Date().toISOString();
}

export class PaymentProcessor {
  constructor(private readonly store: LedgerStore) {}

  async listAccounts(): Promise<Account[]> {
    const snapshot = await this.store.read();
    return snapshot.accounts;
  }

  async getAccount(accountId: string): Promise<Account> {
    const account = (await this.store.read()).accounts.find((item) => item.id === accountId);
    if (!account) {
      throw new PaymentError(`Account not found: ${accountId}`, "account_not_found", 404);
    }
    return account;
  }

  async createAccount(input: CreateAccountInput): Promise<Account> {
    const currency = input.currency ?? "USD";
    const openingBalanceCents = input.openingBalanceCents ?? 0;

    if (openingBalanceCents < 0) {
      throw new PaymentError("Opening balance cannot be negative", "invalid_balance");
    }

    let created: Account | undefined;

    await this.store.update((snapshot) => {
      if (snapshot.accounts.some((account) => account.id === input.id)) {
        throw new PaymentError(`Account already exists: ${input.id}`, "account_exists", 409);
      }

      created = {
        id: input.id,
        label: input.label,
        currency,
        balanceCents: openingBalanceCents,
        createdAt: nowIso(),
      };
      snapshot.accounts.push(created);
    });

    return created!;
  }

  async listPayments(): Promise<Payment[]> {
    const snapshot = await this.store.read();
    return snapshot.payments;
  }

  async getPayment(paymentId: string): Promise<Payment> {
    const payment = (await this.store.read()).payments.find((item) => item.id === paymentId);
    if (!payment) {
      throw new PaymentError(`Payment not found: ${paymentId}`, "payment_not_found", 404);
    }
    return payment;
  }

  async createPayment(input: CreatePaymentInput): Promise<Payment> {
    if (input.amountCents <= 0) {
      throw new PaymentError("Amount must be greater than zero", "invalid_amount");
    }

    const currency = input.currency ?? "USD";
    let created: Payment | undefined;

    await this.store.update((snapshot) => {
      const from = snapshot.accounts.find((account) => account.id === input.fromAccountId);
      const to = snapshot.accounts.find((account) => account.id === input.toAccountId);

      if (!from) {
        throw new PaymentError(`Sender account not found: ${input.fromAccountId}`, "account_not_found", 404);
      }
      if (!to) {
        throw new PaymentError(`Recipient account not found: ${input.toAccountId}`, "account_not_found", 404);
      }
      if (from.currency !== currency || to.currency !== currency) {
        throw new PaymentError("Currency mismatch between accounts", "currency_mismatch");
      }

      created = {
        id: randomUUID(),
        fromAccountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        amountCents: input.amountCents,
        currency,
        status: "pending",
        description: input.description ?? "",
        metadata: input.metadata ?? {},
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      snapshot.payments.push(created);
    });

    return created!;
  }

  async confirmPayment(paymentId: string): Promise<Payment> {
    let updated: Payment | undefined;
    let failure: PaymentError | undefined;

    await this.store.update((snapshot) => {
      const payment = snapshot.payments.find((item) => item.id === paymentId);
      if (!payment) {
        throw new PaymentError(`Payment not found: ${paymentId}`, "payment_not_found", 404);
      }
      if (payment.status === "completed") {
        updated = payment;
        return;
      }
      if (payment.status !== "pending") {
        throw new PaymentError(`Payment is ${payment.status} and cannot be confirmed`, "invalid_status");
      }

      const from = snapshot.accounts.find((account) => account.id === payment.fromAccountId);
      const to = snapshot.accounts.find((account) => account.id === payment.toAccountId);
      if (!from || !to) {
        throw new PaymentError("Payment accounts missing from ledger", "account_not_found", 404);
      }
      if (from.balanceCents < payment.amountCents) {
        payment.status = "failed";
        payment.updatedAt = nowIso();
        updated = payment;
        failure = new PaymentError("Insufficient funds", "insufficient_funds", 402);
        return;
      }

      from.balanceCents -= payment.amountCents;
      to.balanceCents += payment.amountCents;
      payment.status = "completed";
      payment.updatedAt = nowIso();
      payment.completedAt = nowIso();
      updated = payment;
    });

    if (failure) {
      throw failure;
    }

    return updated!;
  }

  async refundPayment(paymentId: string): Promise<Payment> {
    let updated: Payment | undefined;

    await this.store.update((snapshot) => {
      const payment = snapshot.payments.find((item) => item.id === paymentId);
      if (!payment) {
        throw new PaymentError(`Payment not found: ${paymentId}`, "payment_not_found", 404);
      }
      if (payment.status === "refunded") {
        updated = payment;
        return;
      }
      if (payment.status !== "completed") {
        throw new PaymentError("Only completed payments can be refunded", "invalid_status");
      }

      const from = snapshot.accounts.find((account) => account.id === payment.fromAccountId);
      const to = snapshot.accounts.find((account) => account.id === payment.toAccountId);
      if (!from || !to) {
        throw new PaymentError("Payment accounts missing from ledger", "account_not_found", 404);
      }
      if (to.balanceCents < payment.amountCents) {
        throw new PaymentError("Recipient cannot refund — insufficient balance", "insufficient_funds", 402);
      }

      to.balanceCents -= payment.amountCents;
      from.balanceCents += payment.amountCents;
      payment.status = "refunded";
      payment.updatedAt = nowIso();
      updated = payment;
    });

    return updated!;
  }
}
