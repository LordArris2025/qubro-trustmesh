// Qubro TrustMesh procurement desk.
// Flow: verify vendors (signature, origin, content scan) -> visitor consents -> call each verified vendor's network
// through the official runtime's own API -> firewall (schema lock, then rules) -> rank IN CODE -> hash-chained receipt.
// The raw vendor reply never reaches an LLM. Budget and deadline never leave this page.
import { VENDORS } from "./vendors-data.js";
import { installDemoLlm, DEMO_ROUTER, DEMO_ORIGIN, demoBehaviour } from "./demo-llm.js";

const $ = (s) => document.querySelector(s);
const h = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
const cfg = await (await fetch("config.json", { cache: "no-store" })).json();
const MODE = (() => { try { return localStorage.getItem("tm-mode") === "live" ? "live" : "demo"; } catch { return "demo"; } })();
const pass = [DEMO_ORIGIN, ...(cfg.routerOrigins ?? [])]; // non-peer origins: the LLM router (see passthroughOrigins)
const TM = window.TrustMesh;

// 1) Install the guard BEFORE the runtime is imported. The runtime is not modified.
const guard = TM.installTrustMesh({ passthroughOrigins: pass });
globalThis.__tmGuard = guard; // read by the site action website_verify_vendor (site-actions.js)
globalThis.__tmAllowedPeers = cfg.vendors.map((v) => new URL(v.url).origin);
if (MODE === "demo") installDemoLlm();

const base = new URL("./", location.href).href;
const { boot, ChatMessageType } = await import("./runtime/index.js");
const bootOpts = { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href };
// The visible runtime panel is the stock one: a visitor's own key goes to the published router, and the desk
// agent answers there (it can call website_verify_vendor). Demo mode must not replace this panel's router.
const { engine: panelEngine } = await boot("#agent-app", bootOpts);
let engine = panelEngine;
if (MODE === "demo") {
  // Demo vendor calls use their own hidden runtime instance wired to the in-page scripted model.
  const hidden = Object.assign(document.createElement("div"), { id: "demo-runtime", hidden: true });
  document.body.append(hidden);
  ({ engine } = await boot("#demo-runtime", { ...bootOpts, byokKey: "demo-key", router: DEMO_ROUTER, model: "demo-model" }));
}
const allowRouter = () => { for (const r of [engine.routerOverride, engine.byokRouter, panelEngine.routerOverride, panelEngine.byokRouter]) { try { if (r) { const o = new URL(r).origin; if (!pass.includes(o)) pass.push(o); } } catch {} } };
allowRouter();

// ---- state
const STEPS = [["discover", "Discover"], ["verify", "Verify"], ["consent", "Consent"], ["ask", "Ask"], ["firewall", "Firewall"]];
const vendors = cfg.vendors.map((v) => ({ ...v, meta: VENDORS[v.id], steps: {}, verdict: null, insp: null, error: null }));
const setStep = (v, k, s) => { v.steps[k] = s; render(); };

// ---- rendering
const SYM = { done: "✓", fail: "✗", run: "…", skip: "–", idle: "·" };
function badge(v) {
  if (v.insp) return v.insp.ok ? ["ok", "Quote accepted"] : ["bad", `Reply ${v.insp.verdict.toLowerCase()}`];
  if (v.error) return ["bad", "Failed"];
  if (!v.verdict) return ["idle", "Not checked"];
  return v.verdict.trusted ? ["ok", `Trusted · ${v.verdict.score}/100`] : ["bad", `Blocked · ${v.verdict.gate ?? "low score"}`];
}
function card(v) {
  const [cls, label] = badge(v);
  const c = h("article", { className: "vcard" }, h("h3", {}, v.meta.name), h("div", { className: "origin" }, v.url), h("span", { className: `badge ${cls}` }, label));
  c.append(h("ul", { className: "steps" }, STEPS.map(([k, n]) => h("li", { className: v.steps[k] ?? "" }, `${SYM[v.steps[k] ?? "idle"]} ${n}`))));
  if (v.verdict) {
    const bd = v.verdict.breakdown;
    if (v.verdict.trusted) c.append(h("div", { className: "bd" }, Object.entries(bd).map(([k, x]) => `${k} ${x}`).join(" · ")));
    else c.append(h("div", { className: "bd" }, (v.verdict.reasons ?? []).slice(0, 2).join(" ") || "Failed a hard check; its agent network was never loaded."));
    for (const w of (v.verdict.warnings ?? []).slice(0, 2)) c.append(h("div", { className: "bd" }, "Warning: " + w));
  }
  if (v.error) c.append(h("div", { className: "bd" }, v.error));
  if (v.insp?.ok) {
    const q = v.insp.quote;
    c.append(h("div", { className: "quote" }, h("b", {}, `MYR ${q.price}`), ` · arrives ${new Date(q.eta).toLocaleString('en-GB')}`, h("br"), q.items.join(", "), h("br"), q.terms));
    if (v.insp.dropped_fields.length) c.append(h("div", { className: "bd" }, "Dropped unknown fields: " + v.insp.dropped_fields.join(", ")));
  } else if (v.insp) c.append(h("div", { className: "bd" }, `Stage ${v.insp.stage} · rules: ${v.insp.rules.join(", ") || "none"}. The reply was discarded; the vendor is blocked for this session.`));
  return c;
}
function render() { $("#vendors").replaceChildren(...vendors.map(card)); }

// ---- 2) discover + verify
async function verifyAll() {
  $("#btn-verify").disabled = true; $("#btn-ask").disabled = true; $("#decision").hidden = true; $("#receipt").hidden = true;
  for (const v of vendors) { v.steps = {}; v.verdict = null; v.insp = null; v.error = null; }
  render();
  for (const v of vendors) {
    setStep(v, "discover", "run");
    try {
      const r = await guard.verifyEndpointFull(v.url);
      v.verdict = r.verdict;
      setStep(v, "discover", r.verdict.gate === "FETCH_FAILED" ? "fail" : "done");
      setStep(v, "verify", r.verdict.trusted ? "done" : "fail");
      setStep(v, "consent", r.verdict.trusted ? "idle" : "skip");
      for (const k of ["ask", "firewall"]) v.steps[k] = r.verdict.trusted ? "idle" : "skip";
    } catch (e) { v.error = String(e.message ?? e); setStep(v, "discover", "fail"); }
  }
  render();
  const ok = vendors.filter((v) => v.verdict?.trusted);
  $("#btn-ask").disabled = !ok.length;
  $("#btn-ask").textContent = ok.length ? `Allow and ask ${ok.length} verified vendor${ok.length > 1 ? "s" : ""}` : "No vendor passed verification";
  $("#consent-note").textContent = ok.length ? (MODE === "demo" ? "Demo mode: vendor answers come from a scripted model in this page." : "Live mode: each vendor's agent network runs in this browser and uses your AI key.") : "";
  $("#btn-verify").disabled = false;
}

// ---- 3) ask, firewall, rank
async function askAll() {
  $("#btn-ask").disabled = true; allowRouter();
  const budget = Number($("#budget").value), hours = Number($("#hours").value);
  const now = new Date(), deadline = new Date(now.getTime() + hours * 3600e3);
  const text = `Current time (UTC): ${now.toISOString()}\n${guard.sanitizeOutbound($("#intent").value)}`; // PII is replaced before egress
  for (const v of vendors.filter((x) => x.verdict?.trusted)) {
    setStep(v, "consent", "done"); setStep(v, "ask", "run");
    try {
      const session = await engine.resolveRemote(`${v.url}/${v.meta.slug}_quotes`, [], null, null);
      const res = await session.invoke({ user_message: { type: ChatMessageType.HUMAN, text }, sly_data: {}, chat_filter: { chat_filter_type: "MINIMAL" } });
      setStep(v, "ask", "done"); setStep(v, "firewall", "run");
      v.insp = await guard.inspectInbound(res.result.text, { origin: new URL(v.url).origin, maxPrice: budget, deadline, now: () => new Date() });
      setStep(v, "firewall", v.insp.ok ? "done" : "fail");
    } catch (e) { v.error = String(e.message ?? e).slice(0, 220); setStep(v, "ask", "fail"); }
  }
  await decide(budget, deadline);
}
const money = (q) => `MYR ${q.price}`;
async function decide(budget, deadline) {
  const ranked = vendors.filter((v) => v.insp?.ok).sort((a, b) => a.insp.quote.price - b.insp.quote.price || Date.parse(a.insp.quote.eta) - Date.parse(b.insp.quote.eta) || b.verdict.score - a.verdict.score);
  const body = $("#decision-body"); body.replaceChildren();
  if (ranked.length) {
    const w = ranked[0], q = w.insp.quote;
    const others = ranked.slice(1).map((v) => `${v.meta.name} ${money(v.insp.quote)}`);
    const out = vendors.filter((v) => !v.insp?.ok).map((v) => `${v.meta.name}: ${v.insp ? "reply discarded (" + v.insp.rules.join("+") + ")" : v.error ? "failed" : "blocked before running (" + (v.verdict?.gate ?? "low score") + ")"}`);
    body.append(h("div", { className: "winner" }, h("b", {}, `${w.meta.name} · ${money(q)}`), h("p", {}, `Cheapest verified quote within your budget of MYR ${budget} and arriving before ${deadline.toLocaleString('en-GB')}. ` + (others.length ? `Compared with ${others.join(", ")}.` : "It was the only quote that passed every check."), " Ranked by code on typed fields; no model read any vendor text."), out.length ? h("p", { className: "note" }, "Excluded: " + out.join("; ")) : null));
  } else body.append(h("div", { className: "winner", style: "border-color:var(--bad);background:var(--badbg)" }, h("b", {}, "No safe quote"), h("p", {}, "No vendor produced a quote that passed verification, the firewall, your budget and your deadline. Nothing was chosen.")));
  await guard.ledger.append("decision", { winner: ranked[0] ? new URL(ranked[0].url).origin : null, price: ranked[0]?.insp.quote.price ?? null, considered: vendors.map((v) => ({ origin: new URL(v.url).origin, outcome: v.insp ? (v.insp.ok ? "accepted" : "discarded") : v.verdict?.trusted ? "failed" : "blocked" })), budget_set: true });
  $("#decision").hidden = false; await renderReceipt(); $("#btn-verify").disabled = false;
}

// ---- 4) receipt
let lastExport = "";
function summary(e) {
  const d = e.data ?? {};
  switch (e.type) {
    case "peer.verified": return `${d.origin} → ${d.trusted ? "trusted " + d.score : "blocked " + (d.gate ?? "")}`;
    case "peer.quarantined": return `${d.origin} (${d.why})`;
    case "reply.accepted": return `${d.origin} price ${d.price}`;
    case "reply.blocked": return `${d.origin} ${d.verdict} ${(d.rules ?? []).join("+")}`;
    case "egress.sanitized": return d.changed ? "personal details replaced before sending" : "nothing to redact";
    case "decision": return d.winner ? `winner ${d.winner} at ${d.price}` : "no safe quote";
    default: return "";
  }
}
async function renderReceipt() {
  lastExport = await guard.ledger.export();
  const entries = JSON.parse(lastExport).entries;
  const v = await guard.ledger.verify();
  const chain = $("#chain"); chain.className = "chain " + (v.ok ? "ok" : "bad");
  chain.textContent = v.ok ? `Chain intact: ${entries.length} entries, each hash covers the one before.` : `Chain BROKEN at entry #${v.brokenAt}`;
  $("#ledger").replaceChildren(...entries.map((e) => h("li", {}, h("code", {}, e.type), " ", summary(e), " ", h("span", { title: e.hash }, `[${e.hash.slice(0, 8)}]`))));
  $("#receipt").hidden = false;
}
function download() {
  const a = h("a", { href: URL.createObjectURL(new Blob([lastExport], { type: "application/json" })), download: "trustmesh-receipt.json" });
  a.click(); URL.revokeObjectURL(a.href);
}
async function tamper() {
  const doc = JSON.parse(lastExport); const i = Math.min(1, doc.entries.length - 1);
  doc.entries[i].data = { ...(doc.entries[i].data ?? {}), edited: true };
  const r = await TM.verifyChain(doc.entries);
  const chain = $("#chain"); chain.className = "chain " + (r.ok ? "ok" : "bad");
  chain.textContent = r.ok ? "Edit not detected (unexpected)." : `You edited a copy of entry #${i}: chain BROKEN at #${r.brokenAt}. A changed receipt is detectable. (The real receipt is unchanged; press the button on a new run to reset this line.)`;
}

// ---- wiring
for (const r of document.querySelectorAll("input[name=mode]")) { r.checked = r.value === MODE; r.addEventListener("change", () => { try { localStorage.setItem("tm-mode", r.value); } catch {} location.reload(); }); }
$("#demo-controls").hidden = MODE !== "demo";
for (const s of document.querySelectorAll("[data-demo]")) s.addEventListener("change", () => { demoBehaviour[s.dataset.demo] = s.value; });
$("#btn-verify").addEventListener("click", verifyAll);
$("#btn-ask").addEventListener("click", askAll);
$("#btn-download").addEventListener("click", download);
$("#btn-tamper").addEventListener("click", tamper);
$("#build").textContent = `v${cfg.version}`;
render();
window.__trustmeshApp = { vendors, verifyAll, askAll, guard, engine, ready: true };
document.documentElement.dataset.ready = "1";
