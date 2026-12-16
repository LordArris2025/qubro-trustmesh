// Evidence Ledger: hash-chained, tamper-evident log. Tamper-evident means edits are detectable,
// not impossible; the chain proves integrity of the export, not who wrote it.
import { canonicalize, sha256Hex } from "./canonical.js";

export interface LedgerEntry {
  seq: number;
  ts: string;
  type: string;
  data: unknown;
  prev: string;
  hash: string;
}

const GENESIS = "0".repeat(64);

async function hashEntry(e: Omit<LedgerEntry, "hash">): Promise<string> {
  return sha256Hex(canonicalize({ seq: e.seq, ts: e.ts, type: e.type, data: e.data, prev: e.prev }));
}

export async function verifyChain(entries: LedgerEntry[]): Promise<{ ok: boolean; brokenAt?: number }> {
  let prev = GENESIS;
  for (const e of entries) {
    if (e.prev !== prev || (await hashEntry(e)) !== e.hash) return { ok: false, brokenAt: e.seq };
    prev = e.hash;
  }
  return { ok: true };
}

export class EvidenceLedger {
  readonly entries: LedgerEntry[] = [];
  // Appends are serialised: hashing is async, so concurrent appends would otherwise share a seq/prev.
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private now: () => Date = () => new Date()) {}

  append(type: string, data: unknown): Promise<LedgerEntry> {
    const run = async (): Promise<LedgerEntry> => {
      const base = {
        seq: this.entries.length,
        ts: this.now().toISOString(),
        type,
        data: JSON.parse(JSON.stringify(data ?? null)),
        prev: this.entries.at(-1)?.hash ?? GENESIS,
      };
      const entry = { ...base, hash: await hashEntry(base) };
      this.entries.push(entry);
      return entry;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  /** Resolves when every pending append has been written. */
  async flush(): Promise<void> {
    await this.queue;
  }

  async verify() {
    await this.flush();
    return verifyChain(this.entries);
  }

  async export(): Promise<string> {
    await this.flush();
    return JSON.stringify({ format: "trustmesh-ledger/1", entries: this.entries }, null, 2);
  }
}
