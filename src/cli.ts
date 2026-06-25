import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "./config.js";
import { PaymentProcessor, LedgerStore } from "./payment/index.js";

async function withProcessor<T>(fn: (processor: PaymentProcessor) => Promise<T>): Promise<T> {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "aucct-cli-"));
  const store = new LedgerStore(dataDir);
  await store.init();
  const processor = new PaymentProcessor(store);
  try {
    return await fn(processor);
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
}

function usage(): never {
  console.log(`AUCCT payment CLI

Usage:
  node dist/cli.js seed
  node dist/cli.js balance <accountId>
  node dist/cli.js create <fromId> <toId> <amountCents> [description]
  node dist/cli.js confirm <paymentId>

Examples:
  npm run payment:create -- wallet_a wallet_b 2500 "Coffee"
  npm run payment:confirm -- <payment-id>
`);
  process.exit(1);
}

async function main(): Promise<void> {
  const [, , command, ...args] = process.argv;
  const config = loadConfig();

  if (!command) {
    usage();
  }

  if (command === "seed") {
    const store = new LedgerStore(config.dataDir);
    await store.init();
    const processor = new PaymentProcessor(store);

    const defaults = [
      { id: "wallet_a", label: "Primary wallet", openingBalanceCents: 100_00 },
      { id: "wallet_b", label: "Merchant wallet", openingBalanceCents: 0 },
    ];

    for (const account of defaults) {
      try {
        await processor.createAccount({ ...account, currency: "USD" });
        console.log(`Created account ${account.id}`);
      } catch (error) {
        if (error instanceof Error && error.message.includes("already exists")) {
          console.log(`Account ${account.id} already exists`);
        } else {
          throw error;
        }
      }
    }
    return;
  }

  if (command === "balance") {
    const accountId = args[0];
    if (!accountId) usage();

    const store = new LedgerStore(config.dataDir);
    await store.init();
    const processor = new PaymentProcessor(store);
    const account = await processor.getAccount(accountId);
    console.log(`${account.id}: ${account.balanceCents} ${account.currency} cents`);
    return;
  }

  if (command === "create") {
    const [fromId, toId, amountRaw, ...descParts] = args;
    if (!fromId || !toId || !amountRaw) usage();

    const store = new LedgerStore(config.dataDir);
    await store.init();
    const processor = new PaymentProcessor(store);
    const payment = await processor.createPayment({
      fromAccountId: fromId,
      toAccountId: toId,
      amountCents: Number(amountRaw),
      description: descParts.join(" ") || undefined,
    });
    console.log(JSON.stringify(payment, null, 2));
    return;
  }

  if (command === "confirm") {
    const paymentId = args[0];
    if (!paymentId) usage();

    const store = new LedgerStore(config.dataDir);
    await store.init();
    const processor = new PaymentProcessor(store);
    const payment = await processor.confirmPayment(paymentId);
    console.log(JSON.stringify(payment, null, 2));
    return;
  }

  usage();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
