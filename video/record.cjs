const { chromium } = require("playwright");
const fs = require("fs");
const N = JSON.parse(fs.readFileSync("narration.json", "utf8")).filter((s) => s.kind === "demo");
const S = {}; let c = 0; for (const s of N) { S[s.id] = c; c += s.dur; } const TOTAL = c;
(async () => {
  fs.rmSync("rec", { recursive: true, force: true });
  const b = await chromium.launch(); const tCtx = Date.now();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: "rec", size: { width: 1280, height: 720 } } });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:8100/"); await page.waitForSelector("html[data-ready='1']");
  const t0 = Date.now(), lead = (t0 - tCtx) / 1000;
  const at = async (t) => { const w = t * 1000 - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); };
  const hl = async (sel, ms = 900) => { await page.evaluate((s) => { const e = document.querySelector(s); if (e) { e.style.outline = "4px solid #f59e0b"; e.style.outlineOffset = "3px"; } }, sel); await page.waitForTimeout(ms); await page.evaluate((s) => { const e = document.querySelector(s); if (e) e.style.outline = ""; }, sel); };
  const smooth = (sel, block = "start") => page.evaluate(([s, bl]) => document.querySelector(s).scrollIntoView({ behavior: "smooth", block: bl }), [sel, block]);
  const verified = () => page.waitForFunction(() => document.querySelectorAll(".vcard .badge").length === 3 && ![...document.querySelectorAll(".vcard .badge")].some((x) => /Checking|\.\.\./.test(x.textContent)), { timeout: 30000 });
  // d1: verify
  await at(S.d1 + 3.6); await hl("#btn-verify", 700); await page.click("#btn-verify"); await verified();
  await at(S.d1 + 6.2); await smooth("#btn-ask", "center");
  await at(S.d1 + 8.6); await hl(".vcard:nth-child(3)", 2600);
  // d2: ask
  await at(S.d2 + 0.3); await hl("#btn-ask", 600); await page.click("#btn-ask"); await page.waitForSelector("#decision:not([hidden])", { timeout: 60000 });
  await at(S.d2 + 2.2); await smooth("#decision"); await at(S.d2 + 3.4); await hl("#decision-body", 1400);
  // d3: poisoned Harbor
  await at(S.d3); await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.evaluate(() => (document.querySelector("#demo-controls").open = true)); await page.waitForTimeout(300);
  await page.selectOption("[data-demo=b]", "poisoned"); await hl("[data-demo=b]", 500);
  await page.click("#btn-verify"); await verified(); await page.click("#btn-ask"); await page.waitForSelector("#decision:not([hidden])", { timeout: 60000 });
  await page.waitForTimeout(300); await smooth("#decision"); await at(S.d3 + 7.0); await hl("#decision-body", 1400);
  // d4: tamper
  await at(S.d4); await smooth("#receipt"); await page.waitForTimeout(500); await page.click("#btn-tamper"); await page.waitForTimeout(200); await hl("#chain", 1500);
  // d5: playground
  await at(S.d5); await page.goto("http://127.0.0.1:8100/playground.html"); await page.waitForFunction(() => document.querySelector("#verdict").textContent.length > 0);
  await page.selectOption("#preset", "A01"); await hl("#fire", 500); await page.click("#fire");
  await at(TOTAL); await ctx.close(); await b.close();
  fs.writeFileSync("rec/meta.json", JSON.stringify({ lead, TOTAL })); console.log("recorded", lead.toFixed(2), TOTAL.toFixed(1));
})().catch((e) => { console.error(e); process.exit(1); });
