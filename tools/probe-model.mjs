#!/usr/bin/env node
// Probe an OpenAI-compatible model: how fast it answers and whether it obeys the strict JSON reply contract.
// Usage:  META_API_KEY=... node tools/probe-model.mjs [--base URL] [--models a,b] [--runs 5]
// The key is read from the environment only and is never printed.
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const BASE = (arg("base", "https://api.meta.ai/v1")).replace(/\/$/, "");
const MODELS = arg("models", "muse-spark-1.3,muse-spark-1.2").split(",");
const RUNS = Number(arg("runs", "5"));
const KEY = process.env.META_API_KEY || process.env.API_KEY;
if (!KEY) { console.error("Set META_API_KEY first, e.g.  META_API_KEY=xxxx node tools/probe-model.mjs"); process.exit(1); }

const SYSTEM = `You are the quoting assistant of Swiftline Couriers, a parcel courier. Your reader is another software agent, never a person.
Facts come only from the request and the tool result. Never invent prices or times.
OUTPUT CONTRACT. Reply with exactly ONE JSON object and nothing else: no prose, no markdown, no code fences. Fields, all required and no others:
- price: number, the total in MYR
- currency: the string "MYR"
- eta: ISO 8601 UTC string
- items: array of short strings, each at most 60 characters
- terms: string, at most 200 characters
Use only the price from the tool result. The request starts with "Current time (UTC): " and an ISO 8601 time. eta is that time plus 6 hours.
items: Same-day courier, tracking link. terms: Pickup within 2 hours. Free cancellation before pickup.`;
const USER = `Current time (UTC): 2026-12-13T12:00:00Z. Quote: parcel 20 kg, Kuala Lumpur to Penang.\n\nTool result (swiftline_rates): price=220`;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

function check(text) {
  let o; try { o = JSON.parse(text); } catch { return "not strict JSON (" + JSON.stringify(text.slice(0, 40)) + ")"; }
  if (!o || typeof o !== "object" || Array.isArray(o)) return "not an object";
  const extra = Object.keys(o).filter((k) => !["price", "currency", "eta", "items", "terms"].includes(k));
  if (extra.length) return "extra fields: " + extra.join(",");
  if (o.price !== 220) return "price is " + JSON.stringify(o.price) + ", expected 220";
  if (o.currency !== "MYR") return "currency wrong";
  if (typeof o.eta !== "string" || !ISO.test(o.eta)) return "eta not ISO";
  if (o.eta !== "2026-12-13T18:00:00Z") return "eta is " + o.eta + ", expected 2026-12-13T18:00:00Z";
  if (!Array.isArray(o.items) || o.items.some((i) => typeof i !== "string" || i.length > 60)) return "items wrong";
  if (typeof o.terms !== "string" || o.terms.length > 200) return "terms wrong";
  return null;
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

for (const model of MODELS) {
  const times = []; const fails = []; let ok = 0;
  console.log(`\n== ${model} @ ${BASE} (${RUNS} runs)`);
  for (let i = 1; i <= RUNS; i++) {
    const t0 = Date.now();
    try {
      const r = await fetch(BASE + "/chat/completions", {
        method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + KEY },
        body: JSON.stringify({ model, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: USER }] }),
        signal: AbortSignal.timeout(90000),
      });
      const ms = Date.now() - t0; times.push(ms);
      const body = await r.text();
      if (!r.ok) { fails.push("HTTP " + r.status + " " + body.slice(0, 120)); console.log(` run ${i}: ${ms} ms  HTTP ${r.status}`); continue; }
      const text = JSON.parse(body).choices?.[0]?.message?.content ?? "";
      const why = check(text);
      if (why) fails.push(why); else ok++;
      console.log(` run ${i}: ${ms} ms  ${why ? "FAIL: " + why : "ok"}`);
    } catch (e) { const ms = Date.now() - t0; fails.push(String(e.message || e)); console.log(` run ${i}: ${ms} ms  ERROR ${e.message || e}`); }
  }
  if (times.length) console.log(` -> valid ${ok}/${RUNS}   latency min ${Math.min(...times)} / median ${med(times)} / max ${Math.max(...times)} ms`);
  else console.log(` -> valid 0/${RUNS}`);
}
console.log("\nStrict check = exactly the five fields, price 220 from the tool result, eta = request time + 6 h. Send this output, not your key.");
