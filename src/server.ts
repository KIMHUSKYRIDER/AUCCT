import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig } from "./config.js";
import { PaymentProcessor, LedgerStore, CheckoutService } from "./payment/index.js";
import { createApp } from "./app.js";

export async function startServer(): Promise<void> {
  const config = loadConfig();
  const store = new LedgerStore(config.dataDir);
  await store.init();

  const processor = new PaymentProcessor(store);
  const checkout = new CheckoutService(store, processor, config.publicBaseUrl);
  const app = createApp(config, processor, checkout);

  await new Promise<void>((resolve) => {
    app.listen(config.port, config.host, () => {
      console.log(`AUCCT payment method listening on ${config.publicBaseUrl}`);
      console.log(`Hosted checkout demo: ${config.publicBaseUrl.replace(/\/$/, "")}/demo`);
      resolve();
    });
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  startServer().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
