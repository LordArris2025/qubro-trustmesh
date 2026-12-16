import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runBenchmark } from "../src/bench.js";
import type { BenchCorpus } from "../src/bench.js";

const root = new URL("../../../bench/", import.meta.url);
const corpus = JSON.parse(readFileSync(new URL("payloads.json", root), "utf8")) as BenchCorpus;
const heldout = JSON.parse(readFileSync(new URL("heldout.json", root), "utf8")) as BenchCorpus;
const latest = JSON.parse(readFileSync(new URL("results/latest.json", root), "utf8"));
const latestHeld = JSON.parse(readFileSync(new URL("results/latest-heldout.json", root), "utf8"));

describe("benchmark regression", () => {
  it("matches the committed results (refresh with: npm run bench -- --update)", async () => {
    const r = await runBenchmark(corpus);
    expect(r.attacks.detected).toBe(latest.detected);
    expect(r.attacks.missed).toEqual(latest.missed);
    expect(r.benign.falseAlarms).toEqual(latest.falseAlarms);
  });
  it("held-out set matches the committed results", async () => {
    const r = await runBenchmark(heldout);
    expect(r.attacks.detected).toBe(latestHeld.detected);
    expect(r.attacks.missed).toEqual(latestHeld.missed);
    expect(r.benign.falseAlarms).toEqual(latestHeld.falseAlarms);
  });
  it("has 20 attacks and 20 honest replies with unique ids", () => {
    expect(corpus.attacks).toHaveLength(20);
    expect(corpus.benign).toHaveLength(20);
    const ids = [...corpus.attacks, ...corpus.benign].map((c) => c.id);
    expect(new Set(ids).size).toBe(40);
  });
});
