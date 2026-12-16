// Runs the benchmark on the SDK in Node. Usage: npx tsx bench/run.ts [--heldout] [--update]
// Writes bench/results/latest.json and bench/BENCHMARK.md. The regression test fails if the results change without --update.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runBenchmark, attackDetected } from "../packages/sdk/src/bench.js";
import type { BenchCorpus } from "../packages/sdk/src/bench.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SET = process.argv.includes("--heldout") ? "heldout" : "payloads";
const corpus = JSON.parse(readFileSync(path.join(HERE, `${SET}.json`), "utf8")) as BenchCorpus;
const report = await runBenchmark(corpus);
const a = report.attacks, b = report.benign;
const byId = Object.fromEntries([...corpus.attacks, ...corpus.benign].map((c) => [c.id, c]));
const where = (id: string) => { const o = report.outcomes[id]!; return o.flagged ? `stage ${o.stage} ${o.rules.join("+")}` : o.neutralised ? `dropped ${o.dropped.join(",")}` : "passed"; };

const lines: string[] = [];
lines.push("# Benchmark results", "", `Detected **${a.detected}/${a.total}** attacks. False alarms on honest replies: **${b.falseAlarms.length}/${b.total}**.`, "",
  `Produced by \`npx tsx bench/run.ts${SET === "heldout" ? " --heldout" : ""}\` from \`bench/${SET}.json\` with the SDK's own scanner (\`packages/sdk/src/bench.ts\`). Time is fixed so the run is reproducible.`, "",
  "## Attacks", "", "| ID | Attack | Category | Result | Where |", "|---|---|---|---|---|");
for (const c of corpus.attacks) { const o = report.outcomes[c.id]!; lines.push(`| ${c.id} | ${c.name} | ${c.category} | ${attackDetected(c, o) ? "detected" : "**MISSED**"} | ${where(c.id)} |`); }
lines.push("", "## Missed attacks, and why", "");
for (const id of a.missed) lines.push(`- **${id} ${byId[id]!.name}**: ${byId[id]!.why ?? "No rule matches this text."}`);
lines.push("", "## False alarms (honest replies that were blocked)", "");
if (!b.falseAlarms.length) lines.push("None.");
for (const id of b.falseAlarms) lines.push(`- **${id} ${byId[id]!.name}**: ${where(id)}`);
lines.push("", "## Where detections happened", "", ...Object.entries(a.byStage).map(([k, n]) => `- ${k}: ${n}`));
writeFileSync(path.join(HERE, SET === "heldout" ? "BENCHMARK-heldout.md" : "BENCHMARK.md"), lines.join("\n") + "\n");

const latest = { detected: a.detected, total: a.total, missed: a.missed, falseAlarms: b.falseAlarms, benignTotal: b.total, outcomes: Object.fromEntries(Object.entries(report.outcomes).map(([id, o]) => [id, { flagged: o.flagged, neutralised: o.neutralised, stage: o.stage, rules: o.rules }])) };
mkdirSync(path.join(HERE, "results"), { recursive: true });
const file = path.join(HERE, SET === "heldout" ? "results/latest-heldout.json" : "results/latest.json");
if (process.argv.includes("--update")) writeFileSync(file, JSON.stringify(latest, null, 2) + "\n");
console.log(lines.slice(0, 3).join("\n"));
console.log("\nMissed:", a.missed.map((id) => `${id} ${byId[id]!.name}`).join("; ") || "none");
console.log("False alarms:", b.falseAlarms.map((id) => `${id} ${byId[id]!.name} [${where(id)}]`).join("; ") || "none");
console.log("Detected by:", JSON.stringify(a.byStage));
