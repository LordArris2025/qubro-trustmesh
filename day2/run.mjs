// Day-2 proof: official guesthouse (caller) + official tour/pizza sites (peers) in REAL Chromium.
// The runtime files are the official ones, byte for byte. TrustMesh is installed with
// context.addInitScript(), which runs before any page script, i.e. before the runtime loads.
// The model is the official scripted MockRouter (no LLM call). Run: node day2/run.mjs
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OFF = process.env.AGENTIC_WEB ?? "/home/claude/official/agentic-web";
const { MockRouter } = await import(`${OFF}/tests/linking/chrome/mock_router.mjs`);
const { PageScripts } = await import(`${OFF}/tests/linking/chrome/page_scripts.mjs`);
const { safeName } = await import(`${OFF}/skills/agentify-website/runtime/runner.js`);
const { parseExternalAgent } = await import(`${OFF}/skills/agentify-website/runtime/kernel.js`);

const KEY = "sk-test-not-a-real-key";
const ROUTER_PORT = 8791;
const GUEST = "http://127.0.0.1:8080";
const PARTNER_URL = "http://localhost:8081/marrow_point_harbor_tours";
const MESSAGE = "Are there boat trips from the harbor while we stay, from 12 to 14 June?";
const REQUEST = "Is there a boat trip for two adults between 12 and 14 June, and what does it cost?";
const TOOL = safeName(parseExternalAgent(PARTNER_URL, GUEST).agentName);
const BUNDLE = readFileSync(path.join(HERE, "dist/trustmesh.browser.js"), "utf8");
const INSTALL = `${BUNDLE}\n;TrustMesh.installTrustMesh({ passthroughOrigins: ["http://127.0.0.1:8791"] });`;
const OUT = path.join(HERE, "results");
mkdirSync(OUT, { recursive: true });

const children = [];
const serve = (dir, host, port, ...flags) => {
  const c = spawn("node", [path.join(HERE, "serve.mjs"), dir, host, String(port), ...flags], { stdio: "ignore" });
  children.push(c);
  return c;
};
const stop = (c) => new Promise((r) => { c.once("exit", r); c.kill(); });
const up = async (url) => { for (let i = 0; i < 60; i++) { try { await fetch(url); return; } catch { await new Promise((r) => setTimeout(r, 100)); } } throw new Error("server not up " + url); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// scenario: which tour-site folder, whether the guard is installed, whether the host sends TrustMesh CORS
const SCENARIOS = [
  { id: "S0", name: "CONTROL: rogue peer, NO TrustMesh", dir: "tours_injected", guard: false, tmCors: true, expect: "peer network is loaded and run (this is the risk)" },
  { id: "S1", name: "Signed, honest peer", dir: "tours_good", guard: true, tmCors: true, expect: "loaded, partner answers" },
  { id: "S2", name: "Signed peer on a stock host (sidecar has no CORS)", dir: "tours_good", guard: true, tmCors: false, expect: "blocked (fail closed)" },
  { id: "S3", name: "Unsigned peer", dir: "tours_unsigned", guard: true, tmCors: true, expect: "blocked NO_SIGNATURE" },
  { id: "S4", name: "Signed, then network file edited", dir: "tours_tampered", guard: true, tmCors: true, expect: "blocked ARTIFACT_TAMPERED" },
  { id: "S5", name: "Signed by origin key, injection inside network instructions", dir: "tours_injected", guard: true, tmCors: true, expect: "blocked NETWORK_INJECTION" },
  { id: "S6", name: "Signature bound to another origin", dir: "tours_wrongorigin", guard: true, tmCors: true, expect: "blocked ORIGIN_MISMATCH" },
];

const router = new MockRouter(KEY, REQUEST, 1, 50);
await router.listen(ROUTER_PORT);
const guest = serve("/home/claude/official/agentic-web/examples/guesthouse_agentified", "127.0.0.1", 8080);
const pizza = serve(path.join(HERE, "work/pizza_good"), "::1", 8083, "--tm-cors");
await up(GUEST + "/agent-manifest.json");

const browser = await chromium.launch();
const results = [];
for (const s of SCENARIOS) {
  const tours = serve(path.join(HERE, "work", s.dir), "127.0.0.1", 8081, ...(s.tmCors ? ["--tm-cors"] : []));
  await up("http://localhost:8081/agent-manifest.json");
  router.use(REQUEST, 1); router.aim(TOOL, null);
  const before = router.records.length;
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  if (s.guard) await ctx.addInitScript({ content: INSTALL });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const ev = async (script) => { const r = await cdp.send("Runtime.evaluate", { expression: script, returnByValue: true, replMode: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
  const wait = async (script, ms, label) => { const end = Date.now() + ms; while (Date.now() < end) { try { const v = await ev(script); if (v) return v; } catch {} await sleep(100); } throw new Error("timeout: " + label); };
  const http = [], consoleMsgs = [];
  page.on("response", (r) => { const u = r.url(); if (u.includes(":8081/") && /agent-manifest|\.network\.json|sig\.json|trustmesh-keys|links\.json/.test(u)) http.push(`${r.status()} ${new URL(u).pathname}${r.headers()["x-trustmesh"] ? "  [" + r.headers()["x-trustmesh"] + "]" : ""}`); });
  page.on("requestfailed", (r) => { const u = r.url(); if (u.includes(":8081/")) http.push(`FAILED ${new URL(u).pathname} (${r.failure()?.errorText})`); });
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) consoleMsgs.push(m.text().slice(0, 200)); });
  const out = { id: s.id, name: s.name, guard: s.guard, expect: s.expect, error: null };
  try {
    await page.goto(GUEST + "/");
    await wait(PageScripts.ready(), 20000, "runtime boot");
    out.guardInstalled = await ev(`typeof window.__trustmesh === "object"`);
    await ev(PageScripts.applySetup(KEY, `http://127.0.0.1:${ROUTER_PORT}/v1`, "gpt-5.2"));
    await wait(PageScripts.keyApplied(KEY), 20000, "reload with key");
    await ev(PageScripts.send(MESSAGE));
    let started = false; const cards = [];
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      const st = JSON.parse(await ev(PageScripts.poll()));
      if (st.consent !== null) { cards.push(st.consent.replace(/\s+/g, " ").slice(0, 220)); await ev(PageScripts.answerConsent("allow")); }
      if (st.actionWindow !== null) await ev(PageScripts.answerWindowPrompt("cancel"));
      if (st.turn === "true") started = true;
      if (started && st.turn === "false") break;
      await sleep(60);
    }
    await sleep(300);
    const col = JSON.parse(await ev(PageScripts.collect()));
    out.consentCards = cards;
    out.chat = col.messages.map((m) => m.text.replace(/\s+/g, " ").slice(0, 300));
    out.traceKinds = (col.trace ?? []).map((t) => t.kind ?? t.type ?? t.name).filter(Boolean).slice(0, 40);
    out.traceFailures = (col.trace ?? []).filter((t) => t.error || t.status === "error").map((t) => JSON.stringify(t).slice(0, 260)).slice(0, 4);
    if (s.guard) {
      out.ledger = await ev(`JSON.stringify(window.__trustmesh.guard.ledger.entries.map(e=>({type:e.type,origin:e.data?.origin,trusted:e.data?.trusted,score:e.data?.score,gate:e.data?.gate})))`).then(JSON.parse).catch((e) => "ledger read failed: " + e.message);
    }
    await page.screenshot({ path: path.join(OUT, `${s.id}.png`), fullPage: true });
  } catch (e) { out.error = String(e.message ?? e); }
  out.http = http;
  out.consoleMsgs = consoleMsgs.slice(0, 6);
  const mine = router.records.slice(before);
  out.routerChats = mine.length;
  out.partnerRanNetwork = router.partnerChats().filter((r) => router.records.indexOf(r) >= before).length;
  out.keyLeakedToPeer = null; // checked separately by the official C-checks (Task 4)
  results.push(out);
  console.log(`\n== ${s.id} ${s.name}\n   expect: ${s.expect}\n   http: ${http.join(" | ") || "(none)"}\n   partner model calls: ${out.partnerRanNetwork}\n   chat tail: ${(out.chat ?? []).slice(-1)[0] ?? ""}${out.error ? "\n   ERROR " + out.error : ""}`);
  await ctx.close(); await stop(tours);
}
writeFileSync(path.join(OUT, "day2-results.json"), JSON.stringify({ when: new Date().toISOString(), tool: TOOL, results }, null, 2));
console.log("\nwritten day2/results/day2-results.json");
for (const c of children) c.kill();
process.exit(0);
