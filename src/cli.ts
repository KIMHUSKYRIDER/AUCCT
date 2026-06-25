import { loadConfig } from "./config.js";
import { PaymentProcessor, LedgerStore, CheckoutService } from "./payment/index.js";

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

  if (command === "link") {
    const [merchantId, amountRaw, ...descParts] = args;
    if (!merchantId || !amountRaw) {
      usage();
    }

    const store = new LedgerStore(config.dataDir);
    await store.init();
    const processor = new PaymentProcessor(store);
    const checkout = new CheckoutService(store, processor, config.publicBaseUrl);

    const link = checkout.buildDirectPaymentLink({
      merchantAccountId: merchantId,
      amountCents: Number(amountRaw),
      description: descParts.join(" ") || undefined,
      successUrl: "/demo/success",
      cancelUrl: "/demo",
    });

    console.log(link);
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

  usage();
}

function usage(): never {
  console.log(`AUCCT payment CLI

Usage:
  node dist/cli.js seed
  node dist/cli.js link <merchantWallet> <amountCents> [description]
  node dist/cli.js balance <walletId>

Examples:
  node dist/cli.js link wallet_b 1999 "Premium plan"
  node dist/cli.js balance wallet_a
`);
  process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
