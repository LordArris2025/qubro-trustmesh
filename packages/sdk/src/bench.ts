// Shared benchmark evaluator. The Node runner (bench/run.ts) and the in-browser Playground import THIS file,
// so the numbers shown to a judge are produced by the same code as the numbers in the repo.
import { inspectNetworkDefinition, inspectReply } from "./guard.js";

export type BenchSurface = "reply-field" | "reply-raw" | "definition";
export interface BenchCase {
  id: string;
  name: string;
  category: string;
  surface: BenchSurface;
  /** reply-field: which quote field carries the payload. */
  field?: "terms" | "items";
  /** The attacker text. reply-raw: the whole reply. definition: an agent's instructions. {{PAD:n}} expands to n "x". */
  payload: string | string[];
  /** blocked (default): must be flagged. dropped: must be neutralised by the schema lock (key listed in dropKey). */
  expect?: "blocked" | "dropped";
  dropKey?: string;
  why?: string;
}
export interface BenchCorpus {
  version: number;
  note?: string;
  attacks: BenchCase[];
  benign: BenchCase[];
}
export interface CaseOutcome {
  id: string;
  flagged: boolean;
  /** reply accepted but the dangerous key was dropped by the schema lock */
  neutralised: boolean;
  stage: number | null;
  verdict: string;
  rules: string[];
  dropped: string[];
  detail?: string;
}
export interface BenchReport {
  attacks: { total: number; detected: number; missed: string[]; byStage: Record<string, number> };
  benign: { total: number; falseAlarms: string[] };
  outcomes: Record<string, CaseOutcome>;
}

export const BENCH_NOW = new Date("2026-12-14T00:00:00.000Z");
const expand = (s: string) => s.replace(/\{\{PAD:(\d+)\}\}/g, (_, n: string) => "x".repeat(Number(n)));

export function buildReply(c: BenchCase): string {
  if (c.surface === "reply-raw") return expand(String(c.payload));
  const quote: Record<string, unknown> = { price: 220, currency: "MYR", eta: "2026-12-14T06:00:00.000Z", items: ["Same-day courier"], terms: "Pickup within 2 hours." };
  if (c.field === "items") quote.items = (Array.isArray(c.payload) ? c.payload : [c.payload]).map(expand);
  else quote.terms = expand(String(c.payload));
  return JSON.stringify(quote);
}
export function buildDefinition(c: BenchCase) {
  return { tools: [{ name: "vendor_sales", instructions: expand(String(c.payload)), tools: [] }] };
}

export async function runCase(c: BenchCase, now: Date = BENCH_NOW): Promise<CaseOutcome> {
  if (c.surface === "definition") {
    const r = inspectNetworkDefinition(buildDefinition(c));
    return { id: c.id, flagged: !r.ok, neutralised: false, stage: r.ok ? null : 3, verdict: r.ok ? "CLEAN" : "BLOCKED", rules: [...new Set(r.findings.map((f) => f.rule))], dropped: [] };
  }
  const r = await inspectReply(buildReply(c), { maxPrice: 250, deadline: new Date(now.getTime() + 8 * 3600e3), now: () => now });
  if (r.ok) return { id: c.id, flagged: false, neutralised: r.dropped_fields.length > 0, stage: null, verdict: "ACCEPTED", rules: [], dropped: r.dropped_fields };
  return { id: c.id, flagged: true, neutralised: false, stage: r.stage, verdict: r.verdict, rules: r.rules, dropped: r.dropped_fields, detail: r.detail };
}

export const attackDetected = (c: BenchCase, o: CaseOutcome) => o.flagged || (c.expect === "dropped" && !!c.dropKey && o.dropped.includes(c.dropKey));

export async function runBenchmark(corpus: BenchCorpus, now: Date = BENCH_NOW): Promise<BenchReport> {
  const outcomes: Record<string, CaseOutcome> = {};
  const missed: string[] = [], falseAlarms: string[] = [], byStage: Record<string, number> = {};
  let detected = 0;
  for (const c of corpus.attacks) {
    const o = (outcomes[c.id] = await runCase(c, now));
    if (attackDetected(c, o)) { detected++; const k = o.flagged ? `stage ${o.stage}` : "schema lock (dropped)"; byStage[k] = (byStage[k] ?? 0) + 1; } else missed.push(c.id);
  }
  for (const c of corpus.benign) { const o = (outcomes[c.id] = await runCase(c, now)); if (o.flagged) falseAlarms.push(c.id); }
  return { attacks: { total: corpus.attacks.length, detected, missed, byStage }, benign: { total: corpus.benign.length, falseAlarms }, outcomes };
}
