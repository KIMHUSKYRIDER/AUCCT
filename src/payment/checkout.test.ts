import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { CheckoutService } from "./checkout.js";
import { PaymentProcessor, LedgerStore } from "./index.js";

async function createServices(): Promise<{
  checkout: CheckoutService;
  processor: PaymentProcessor;
  cleanup: () => Promise<void>;
}> {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "aucct-checkout-test-"));
  const store = new LedgerStore(dataDir);
  await store.init();
  const processor = new PaymentProcessor(store);
  const checkout = new CheckoutService(store, processor, "http://localhost:4242");
  return {
    checkout,
    processor,
    cleanup: () => rm(dataDir, { recursive: true, force: true }),
  };
}

test("direct payment link opens checkout without API", async () => {
  const { checkout, processor, cleanup } = await createServices();
  try {
    await processor.createAccount({ id: "merchant", label: "Shop" });
    const link = checkout.buildDirectPaymentLink({
      merchantAccountId: "merchant",
      amountCents: 999,
      description: "Hat",
      successUrl: "/thanks",
      cancelUrl: "/shop",
    });

    assert.match(link, /\/pay\?/);
    assert.match(link, /to=merchant/);
    assert.match(link, /amount=999/);

    const url = new URL(link);
    const session = await checkout.openDirectPaymentLink(Object.fromEntries(url.searchParams));
    assert.equal(session.status, "open");
    assert.match(session.checkoutUrl, /\/pay\//);
  } finally {
    await cleanup();
  }
});

test("checkout session creates hosted payment URL", async () => {
  const { checkout, processor, cleanup } = await createServices();
  try {
    await processor.createAccount({ id: "merchant", label: "Shop", openingBalanceCents: 0 });
    const session = await checkout.createSession({
      merchantAccountId: "merchant",
      amountCents: 1999,
      description: "T-shirt",
      successUrl: "https://shop.test/success",
      cancelUrl: "https://shop.test/cancel",
    });

    assert.equal(session.status, "open");
    assert.match(session.checkoutUrl, /\/pay\//);
  } finally {
    await cleanup();
  }
});

test("customer can pay merchant through checkout session", async () => {
  const { checkout, processor, cleanup } = await createServices();
  try {
    await processor.createAccount({ id: "buyer", label: "Buyer", openingBalanceCents: 5000 });
    await processor.createAccount({ id: "merchant", label: "Shop", openingBalanceCents: 0 });

    const session = await checkout.createSession({
      merchantAccountId: "merchant",
      amountCents: 1500,
      successUrl: "https://shop.test/success",
      cancelUrl: "https://shop.test/cancel",
    });

    const completed = await checkout.paySession(session.id, { payerAccountId: "buyer" });
    assert.equal(completed.status, "complete");
    assert.ok(completed.paymentId);

    assert.equal((await processor.getAccount("buyer")).balanceCents, 3500);
    assert.equal((await processor.getAccount("merchant")).balanceCents, 1500);
  } finally {
    await cleanup();
  }
});

test("success redirect includes session and payment ids", async () => {
  const { checkout, processor, cleanup } = await createServices();
  try {
    await processor.createAccount({ id: "buyer", label: "Buyer", openingBalanceCents: 2000 });
    await processor.createAccount({ id: "merchant", label: "Shop" });

    const session = await checkout.createSession({
      merchantAccountId: "merchant",
      amountCents: 500,
      successUrl: "https://shop.test/success",
      cancelUrl: "https://shop.test/cancel",
    });

    const completed = await checkout.paySession(session.id, { payerAccountId: "buyer" });
    const redirect = checkout.buildSuccessRedirect(completed);
    const url = new URL(redirect);

    assert.equal(url.searchParams.get("session_id"), completed.id);
    assert.equal(url.searchParams.get("status"), "complete");
    assert.ok(url.searchParams.get("payment_id"));
  } finally {
    await cleanup();
  }
});
