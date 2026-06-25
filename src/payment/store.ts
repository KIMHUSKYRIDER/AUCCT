import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { LedgerSnapshot } from "./types.js";

const EMPTY_LEDGER: LedgerSnapshot = {
  accounts: [],
  payments: [],
  checkoutSessions: [],
};

export class LedgerStore {
  private readonly filePath: string;
  private cache: LedgerSnapshot | null = null;

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, "ledger.json");
  }

  async init(): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      await readFile(this.filePath, "utf8");
    } catch {
      await this.write(EMPTY_LEDGER);
    }
  }

  async read(): Promise<LedgerSnapshot> {
    if (this.cache) {
      return structuredClone(this.cache);
    }

    const raw = await readFile(this.filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<LedgerSnapshot>;
    this.cache = {
      accounts: parsed.accounts ?? [],
      payments: parsed.payments ?? [],
      checkoutSessions: parsed.checkoutSessions ?? [],
    };
    return structuredClone(this.cache);
  }

  async write(snapshot: LedgerSnapshot): Promise<void> {
    const next = structuredClone(snapshot);
    await writeFile(this.filePath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
    this.cache = next;
  }

  async update(mutator: (snapshot: LedgerSnapshot) => void): Promise<LedgerSnapshot> {
    const snapshot = await this.read();
    mutator(snapshot);
    await this.write(snapshot);
    return structuredClone(snapshot);
  }
}
