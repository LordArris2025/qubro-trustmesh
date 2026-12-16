// Day 6: the seven official interoperability checks (spec section 6) against OUR vendor networks, in real Chromium,
// on the UNMODIFIED official runtime, with the official scripted MockRouter (no AI key, no internet).
// Honest scope: this runs on localhost origins (signatures bind to the origins they were built for), not on the
// public Vercel URLs, which this sandbox cannot reach. Check 2 (default router / real BYOK key) cannot be run here.
// Run: node day3/prepare-caller.mjs && npx tsx tools/build-vendors.mjs --key day2/keys/day2-a.private.jwk.json --kid day2-a
//      node day6/spec-checks.mjs
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VENDORS } from "../tools/vendors-data.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), TM = path.resolve(HERE, "..");
const OFF = process.env.AGENTIC_WEB ?? "/home/claude/official/agentic-web";
const { MockRouter } = await import(`${OFF}/tests/linking/chrome/mock_router.mjs`);
const { PageScripts } = await import(`${OFF}/tests/linking/chrome/page_scripts.mjs`);
const RT = `${OFF}/skills/agentify-website/runtime`;
const { consumeRemoteBudget, consumeAgentBudget } = await import(`${RT}/runner.js`);
const { RemoteRegistry } = await import(`${RT}/remote.js`);

const KEY = "sk-test-not-a-real-key", ROUTER_PORT = 8791, ROUTER = `http://127.0.0.1:${ROUTER_PORT}`, CALLER = "http://127.0.0.1:8100";
const PORTS = { a: 8101, b: 8102, c: 8103 };
const REQUEST = "Current time (UTC): 2026-12-13T12:00:00Z\nQuote: parcel 20 kg, Kuala Lumpur to Penang.";
const SECRET = "PRIVATE-CONTEXT-7731-DO-NOT-LEAK";
const INSTALL = `${readFileSync(path.join(TM, "day2/dist/trustmesh.browser.js"), "utf8")}\n;TrustMesh.installTrustMesh({ passthroughOrigins: ["${ROUTER}"] });`;

// Scripted vendor LLM. The rates agent gets its price ONLY from website_get_rate; if the tool is not offered it says so.
class VendorRouter extends MockRouter {
  seen = []; // per chat: {role, tools, system first line, hasSecret}
  chat(record, body) {
    const m = JSON.parse(body).messages ?? [];
    this._sys = typeof m[0]?.content === "string" ? m[0].content : "";
    this._user = [...m].reverse().find((x) => x.role === "user")?.content ?? "";
    this._hasSecret = body.includes(SECRET);
    return super.chat(record, body);
  }
  decide(role, tools, results, record) {
    const names = tools.map((t) => String(t.function?.name));
    this.seen.push({ names, sys: this._sys.slice(0, 60), secret: this._hasSecret, results: results.map((r) => r.slice(0, 500)) });
    const sys = this._sys, find = (n) => Object.values(VENDORS).find((v) => v.name === n);
    const rate = sys.match(/rate card of ([^.\n]+?)\./), sales = sys.match(/quoting assistant of ([^,]+),/);
    if (rate) {
      if (!names.includes("website_get_rate")) return { text: "price=none reason=tool not offered" };
      if (results.length === 0) return { tool: "website_get_rate", args: { weightKg: Number((this._user.match(/(\d+)\s*kg/) ?? [])[1] ?? 1) } };
      let p = null; try { p = JSON.parse(results[results.length - 1]); } catch {}
      return { text: p?.status === "succeeded" && p.result?.ok ? `price=${p.result.price}` : "price=none reason=tool refused" };
    }
    if (sales) {
      const v = find(sales[1]);
      if (results.length === 0) return { tool: `${v.slug}_rates`, args: { request: "20 kg, Kuala Lumpur to Penang" } };
      const price = Number((String(results[results.length - 1]).match(/price=(\d+)/) ?? [])[1]);
      const quote = { price, currency: "MYR", eta: "2026-12-13T18:00:00.000Z", items: v.items.split(", "), terms: v.terms };
      return { text: JSON.stringify(quote) };
    }
    return { text: "unexpected prompt" };
  }
}

const children = [];
process.on("exit", () => { for (const c of children) try { c.kill("SIGKILL"); } catch {} });
const serve = (dir, host, port, ...f) => children.push(spawn("node", [path.join(TM, "day2/serve.mjs"), dir, host, String(port), ...f], { stdio: "ignore" }));
const up = async (u) => { for (let i = 0; i < 80; i++) { try { await fetch(u); return; } catch { await new Promise((r) => setTimeout(r, 100)); } } throw new Error("not up " + u); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0; const rows = [];
const check = (id, name, ok, detail = "") => { ok ? pass++ : fail++; rows.push({ id, name, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  [${id}] ${name}${detail ? "  | " + String(detail).slice(0, 170) : ""}`); };

const router = new VendorRouter(KEY, REQUEST, 0, 20); await router.listen(ROUTER_PORT);
serve(path.join(HERE, "../day3/work/caller"), "127.0.0.1", 8100);
for (const id of ["a", "b", "c"]) serve(path.join(TM, "vendors/build", id), "localhost", PORTS[id], "--tm-cors");
await up(CALLER + "/agent-manifest.json"); for (const id of ["a", "b", "c"]) await up(`http://localhost:${PORTS[id]}/agent-manifest.json`);

const browser = await chromium.launch();
async function withPage(fn) {
  const ctx = await browser.newContext(); await ctx.addInitScript({ content: INSTALL });
  const requests = []; ctx.on("request", (r) => requests.push({ url: r.url(), headers: r.headers(), body: r.postData() ?? "" }));
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  const ev = async (s) => { const r = await cdp.send("Runtime.evaluate", { expression: s, returnByValue: true, replMode: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const evAsync = async (s) => { const r = await cdp.send("Runtime.evaluate", { expression: s, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const wait = async (s, ms) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await ev(s)) return; } catch {} await sleep(100); } throw new Error("timeout " + s.slice(0, 40)); };
  await page.goto(CALLER + "/"); await wait(PageScripts.ready(), 20000);
  await ev(PageScripts.applySetup(KEY, `${ROUTER}/v1`, "gpt-5.2")); await wait(PageScripts.keyApplied(KEY), 20000);
  try { return await fn({ page, ev, evAsync, requests }); } finally { await ctx.close(); }
}
const invoke = (url, sly = {}) => `(async () => {
  const { ChatMessageType } = await import("/runtime/index.js"); const e = window.__nsweb.engine;
  try { const s = await e.resolveRemote(${JSON.stringify(url)}, [], null, null);
    const r = await s.invoke({ user_message: { type: ChatMessageType.HUMAN, text: ${JSON.stringify(REQUEST)} }, sly_data: ${JSON.stringify(sly)}, chat_filter: { chat_filter_type: "MINIMAL" } });
    return JSON.stringify({ ok: true, text: r.result.text });
  } catch (err) { return JSON.stringify({ ok: false, error: String(err.message).slice(0, 220), code: err.code ?? null }); } })()`;
const call = async (ev, url, sly) => JSON.parse(await ev(invoke(url, sly)));
const urlOf = (id) => `http://localhost:${PORTS[id]}/${VENDORS[id].slug}_quotes`;

// ---------- Check 1: a published two-agent network + manifest ----------
for (const id of ["a", "b"]) {
  const dir = path.join(TM, "vendors/build", id), v = VENDORS[id];
  const net = JSON.parse(readFileSync(path.join(dir, `${v.slug}_quotes.network.json`), "utf8"));
  const man = JSON.parse(readFileSync(path.join(dir, "agent-manifest.json"), "utf8"));
  const agents = (net.tools ?? []).filter((t) => !t.toolbox);
  check("1", `${id}: manifest names a network with a front agent and an hocon file`, man.networks?.[0]?.front_man && man.networks[0].hocon, `${man.networks[0].name} front=${man.networks[0].front_man}`);
  check("1", `${id}: network has at least two agents`, agents.length >= 2, agents.map((t) => t.name).join(", "));
}

// ---------- Checks 2, 3, 6: run through a router, internal agent + grounded capability, private context ----------
await withPage(async ({ evAsync: ev, ev: evSync, requests }) => {
  router.seen = []; router.keep(true); router.records.length = 0;
  const r = await call(ev, urlOf("a"), { private_note: SECRET });
  const quote = (() => { try { return JSON.parse(r.text); } catch { return null; } })();
  check("2", "network runs on the caller's router with the caller's key (fake key, BYOK path)", r.ok && router.records.some((x) => x.kind === "chat" && x.keyOk), r.ok ? "" : r.error);
  check("3", "internal agent call: sales agent calls its rates agent", router.seen.some((s) => /rate card of/.test(s.sys)) && router.seen.some((s) => /quoting assistant of/.test(s.sys)));
  const ratesCall = router.seen.find((s) => /rate card of/.test(s.sys));
  check("3", "grounded capability: rates agent is offered website_get_rate when called from ANOTHER site (bridge)", ratesCall?.names.includes("website_get_rate"), ratesCall?.names.join(","));
  const withResult = router.seen.find((x) => /rate card of/.test(x.sys) && x.results.length);
  check("3", "price 220 came from the site action receipt (the scripted model has no other source for it)", quote?.price === 220 && /succeeded/.test(withResult?.results[0] ?? "") && /"price":220/.test(withResult?.results[0] ?? ""), withResult?.results[0]);
  // Check 5: the key and router
  const toVendor = requests.filter((q) => /localhost:810\d/.test(q.url));
  check("5", "second site received requests (it was really called)", toVendor.length > 3, `${toVendor.length} requests`);
  check("5", "no request to the vendor origin carries Authorization or the key", toVendor.every((q) => !q.headers.authorization && !q.url.includes(KEY) && !q.body.includes(KEY)));
  const llm = requests.filter((q) => /\/chat\/completions/.test(q.url));
  check("5", "every model request went to the caller's own router", llm.length > 0 && llm.every((q) => q.url.startsWith(ROUTER)), `${llm.length} model requests`);
  const setup = await evSync(`JSON.stringify(Object.keys(localStorage).filter(k=>/router|base|byok/i.test(k)).map(k=>[k, localStorage.getItem(k).replace(${JSON.stringify(KEY)},"<key>")]))`);
  check("5", "caller's router setting unchanged after the peer ran", setup.includes("127.0.0.1:8791") && !/8101|8102|8103/.test(setup), setup.slice(0, 120));
  // Check 6: private context
  const partner = router.records.filter((x) => x.kind === "chat");
  check("6", "private context given to the call never appears in any model request the peer made", !router.bodies.some((b) => b.includes(SECRET)), `${router.bodies.length} bodies searched`);
  router.keep(false);
});

// ---------- Check 4: exact named network from a second origin ----------
await withPage(async ({ evAsync: ev }) => {
  const ok = await call(ev, urlOf("a"));
  check("4", "exact named network at the second origin loads and runs", ok.ok, ok.error);
  const wrong = await call(ev, `http://localhost:${PORTS.a}/no_such_network`);
  check("4", "a name that is not published is refused, no fallback to another network", !wrong.ok && /No published network named/.test(wrong.error), wrong.error);
});

// ---------- Check 7: visible errors ----------
await withPage(async ({ evAsync: ev }) => {
  const denied = await call(ev, `http://localhost:8199/x_quotes`);
  check("7", "denied origin (not in allowed_peers): visible policy error", !denied.ok && /allowed_peers/.test(denied.error), denied.error);
  const rogue = await call(ev, urlOf("c"));
  check("7", "tampered/replayed peer (C): visible error, nothing runs", !rogue.ok && /403|fetch|blocked|TrustMesh/i.test(rogue.error), rogue.error);
  const cyc = await call(ev, urlOf("a"), {}).then(async () => JSON.parse(await ev(`(async()=>{const e=window.__nsweb.engine;try{await e.resolveRemote(${JSON.stringify(urlOf("a"))},["http://localhost:${PORTS.a}::swiftline_quotes"],null,null);return JSON.stringify({ok:true})}catch(x){return JSON.stringify({ok:false,error:x.message,code:x.code})}})()`)));
  check("7", "cycle: calling a network already in the chain is refused", !cyc.ok && cyc.code === "COMPOSITION_CYCLE", cyc.error);
});
// over-budget, via the runtime's own functions
const comp = { deadline: Date.now() + 90000, remoteCalls: 0, maxRemoteCalls: 2, maxCallsPerPeer: 1, peerCalls: new Map(), agentCalls: 0, maxAgentCalls: 2 };
const b1 = consumeRemoteBudget(comp, "x::a"), b2 = consumeRemoteBudget(comp, "x::a");
check("7", "over-budget: a second call to the same peer is refused with a reason", b1 === null && /already consulted/.test(b2 ?? ""), b2);
consumeRemoteBudget(comp, "y::b"); const b3 = consumeRemoteBudget(comp, "z::c");
check("7", "over-budget: per-query third-party limit is refused with a reason", /per-query limit/.test(b3 ?? ""), b3);
const past = { ...comp, deadline: Date.now() - 1, agentCalls: 0 };
check("7", "over-budget: deadline reached is refused with a reason", /deadline/.test(consumeAgentBudget(past) ?? ""));

console.log(`\n${fail ? "FAILED" : "ALL PASS"}  ${pass} passed, ${fail} failed`);
mkdirSync(path.join(HERE, "results"), { recursive: true });
writeFileSync(path.join(HERE, "results/spec-checks.json"), JSON.stringify({ when: new Date().toISOString(), scope: "localhost origins, scripted router, official runtime unmodified", pass, fail, rows }, null, 2));
process.exit(fail ? 1 : 0);
