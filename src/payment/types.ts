export type PaymentStatus = "pending" | "completed" | "failed" | "refunded";

export interface Account {
  id: string;
  label: string;
  currency: string;
  balanceCents: number;
  createdAt: string;
}

export interface Payment {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  description: string;
  metadata: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface CreatePaymentInput {
  fromAccountId: string;
  toAccountId: string;
  amountCents: number;
  currency?: string;
  description?: string;
  metadata?: Record<string, string>;
}

export interface CreateAccountInput {
  id: string;
  label: string;
  currency?: string;
  openingBalanceCents?: number;
}

export interface LedgerSnapshot {
  accounts: Account[];
  payments: Payment[];
}

export class PaymentError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "PaymentError";
  }
}
