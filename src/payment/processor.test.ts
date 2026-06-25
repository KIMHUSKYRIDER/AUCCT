import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { PaymentError, PaymentProcessor, LedgerStore } from "./index.js";

async function createTestProcessor(): Promise<{ processor: PaymentProcessor; cleanup: () => Promise<void> }> {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "aucct-test-"));
  const store = new LedgerStore(dataDir);
  await store.init();
  return {
    processor: new PaymentProcessor(store),
    cleanup: () => rm(dataDir, { recursive: true, force: true }),
  };
}

test("creates accounts and moves funds on confirm", async () => {
  const { processor, cleanup } = await createTestProcessor();
  try {
    await processor.createAccount({ id: "alice", label: "Alice", openingBalanceCents: 5000 });
    await processor.createAccount({ id: "bob", label: "Bob" });

    const payment = await processor.createPayment({
      fromAccountId: "alice",
      toAccountId: "bob",
      amountCents: 1500,
      description: "Demo transfer",
    });
    assert.equal(payment.status, "pending");

    const confirmed = await processor.confirmPayment(payment.id);
    assert.equal(confirmed.status, "completed");

    const alice = await processor.getAccount("alice");
    const bob = await processor.getAccount("bob");
    assert.equal(alice.balanceCents, 3500);
    assert.equal(bob.balanceCents, 1500);
  } finally {
    await cleanup();
  }
});

test("fails confirmation when funds are insufficient", async () => {
  const { processor, cleanup } = await createTestProcessor();
  try {
    await processor.createAccount({ id: "alice", label: "Alice", openingBalanceCents: 100 });
    await processor.createAccount({ id: "bob", label: "Bob" });

    const payment = await processor.createPayment({
      fromAccountId: "alice",
      toAccountId: "bob",
      amountCents: 500,
    });

    await assert.rejects(async () => processor.confirmPayment(payment.id), (error: unknown) => {
      return error instanceof PaymentError && error.code === "insufficient_funds";
    });

    const failed = await processor.getPayment(payment.id);
    assert.equal(failed.status, "failed");
  } finally {
    await cleanup();
  }
});

test("refunds a completed payment", async () => {
  const { processor, cleanup } = await createTestProcessor();
  try {
    await processor.createAccount({ id: "alice", label: "Alice", openingBalanceCents: 2000 });
    await processor.createAccount({ id: "bob", label: "Bob" });

    const payment = await processor.createPayment({
      fromAccountId: "alice",
      toAccountId: "bob",
      amountCents: 800,
    });
    await processor.confirmPayment(payment.id);
    const refunded = await processor.refundPayment(payment.id);

    assert.equal(refunded.status, "refunded");
    assert.equal((await processor.getAccount("alice")).balanceCents, 2000);
    assert.equal((await processor.getAccount("bob")).balanceCents, 0);
  } finally {
    await cleanup();
  }
});
