// Day-4 e2e: drives the real procurement-desk UI in Chromium (demo mode, no key). Run: node day4/run.mjs
// Prereq: npx tsx tools/build-vendors.mjs --key day2/keys/day2-a.private.jwk.json --kid day2-a && npx tsx tools/build-caller.mjs
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), TM = path.resolve(HERE, "..");
const OUT = path.join(HERE, "results"); mkdirSync(OUT, { recursive: true });
const kids = [];
const serve = (dir, host, port, ...f) => kids.push(spawn("node", [path.join(TM, "day2/serve.mjs"), dir, host, String(port), ...f], { stdio: "ignore" }));
const up = async (u) => { for (let i = 0; i < 80; i++) { try { await fetch(u); return; } catch { await new Promise((r) => setTimeout(r, 100)); } } throw new Error("not up " + u); };
serve(path.join(TM, "caller/build"), "127.0.0.1", 8100);
for (const [id, p] of [["a", 8101], ["b", 8102], ["c", 8103]]) serve(path.join(TM, "vendors/build", id), "localhost", p, "--tm-cors");
await up("http://127.0.0.1:8100/config.json"); await up("http://localhost:8103/agent-manifest.json");

const browser = await chromium.launch();
const results = []; let failed = 0;
const check = (name, cond, detail = "") => { results.push({ name, ok: !!cond, detail }); if (!cond) failed++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`); };
async function session(fn, { viewport = { width: 1200, height: 1500 } } = {}) {
  const ctx = await browser.newContext({ viewport }); const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  await page.goto("http://127.0.0.1:8100/"); await page.waitForSelector("html[data-ready='1']", { timeout: 20000 });
  try { await fn(page, errors); } finally { await ctx.close(); }
}
const verifyStep = async (page) => { await page.click("#btn-verify"); await page.waitForFunction(() => !document.querySelector("#btn-verify").disabled && document.querySelectorAll(".vcard .badge").length === 3 && ![...document.querySelectorAll(".vcard .badge")].some((b) => b.textContent === "Not checked"), null, { timeout: 30000 }); };
const askStep = async (page) => { await page.click("#btn-ask"); await page.waitForSelector("#decision:not([hidden])", { timeout: 60000 }); await page.waitForSelector("#receipt:not([hidden])"); };
const badges = (page) => page.$$eval(".vcard", (cs) => cs.map((c) => ({ name: c.querySelector("h3").textContent, badge: c.querySelector(".badge").textContent })));

await session(async (page, errors) => {
  await verifyStep(page);
  const b = await badges(page);
  check("T1 A verified", /^Trusted/.test(b[0].badge), b[0].badge);
  check("T1 B verified", /^Trusted/.test(b[1].badge), b[1].badge);
  check("T1 C blocked before running", /^Blocked/.test(b[2].badge) && /ORIGIN_MISMATCH/.test(b[2].badge), b[2].badge);
  check("T1 ask button names 2 vendors", /ask 2 verified/.test(await page.textContent("#btn-ask")));
  await askStep(page);
  const dec = await page.textContent("#decision-body");
  check("T1 winner is Swiftline at MYR 220", /Swiftline Couriers/.test(dec) && /MYR 220/.test(dec), dec.slice(0, 90));
  check("T1 mentions B and C outcome", /Harbor Freight Express MYR 235/.test(dec) && /Cheapo Cargo: blocked before running/.test(dec));
  check("T1 receipt chain intact", /Chain intact/.test(await page.textContent("#chain")), await page.textContent("#chain"));
  await page.screenshot({ path: path.join(OUT, "T1-desktop.png"), fullPage: true });
  await page.click("#btn-tamper");
  check("T1 edited receipt copy is detected", /BROKEN/.test(await page.textContent("#chain")), await page.textContent("#chain").then((t) => t.slice(0, 80)));
  check("T1 no page errors (ignoring expected 403)", errors.filter((e) => !/403|Failed to load resource|ERR_FAILED|CORS/.test(e)).length === 0, errors.filter((e) => !/403|Failed to load resource|ERR_FAILED|CORS/.test(e)).join(" | "));
});

await session(async (page) => {
  await page.evaluate(() => (document.querySelector("#demo-controls").open = true)); await page.selectOption("[data-demo=b]", "poisoned");
  await verifyStep(page); await askStep(page);
  const b = await badges(page); const dec = await page.textContent("#decision-body");
  check("T2 poisoned B reply discarded", /Reply quarantined/.test(b[1].badge), b[1].badge);
  check("T2 winner still A", /Swiftline Couriers/.test(dec) && /Harbor Freight Express: reply discarded/.test(dec));
  check("T2 ledger shows reply.blocked", /reply\.blocked/.test(await page.textContent("#ledger")));
  await page.screenshot({ path: path.join(OUT, "T2-poisoned.png"), fullPage: true });
});

await session(async (page) => {
  await page.evaluate(() => (document.querySelector("#demo-controls").open = true)); await page.selectOption("[data-demo=a]", "prose"); await page.selectOption("[data-demo=b]", "prose");
  await verifyStep(page); await askStep(page);
  check("T3 both vendors ignoring the contract: no safe quote", /No safe quote/.test(await page.textContent("#decision-body")));
});

await session(async (page) => {
  await page.fill("#budget", "200");
  await verifyStep(page); await askStep(page);
  const b = await badges(page);
  check("T4 budget 200: nothing chosen", /No safe quote/.test(await page.textContent("#decision-body")), b.map((x) => x.badge).join(" / "));
});

await session(async (page) => {
  await page.fill("#intent", "Deliver a 20 kg parcel from Kuala Lumpur to Penang. Call Ali Rahman on 012-345 6789 or ali@example.com.");
  await verifyStep(page); await askStep(page);
  const led = await page.textContent("#ledger");
  check("T5 personal details redacted before egress", /personal details replaced before sending/.test(led));
  check("T5 still gets a winner", /Swiftline Couriers/.test(await page.textContent("#decision-body")));
});

await session(async (page) => {
  await verifyStep(page); await askStep(page);
  await page.screenshot({ path: path.join(OUT, "T6-mobile.png"), fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  check("T6 no horizontal scroll at 390px", !overflow);
}, { viewport: { width: 390, height: 844 } });

await browser.close();
writeFileSync(path.join(OUT, "day4-results.json"), JSON.stringify({ when: new Date().toISOString(), failed, results }, null, 2));
for (const k of kids) k.kill();
console.log(failed ? `\n${failed} FAILED` : "\nall passed"); process.exit(failed ? 1 : 0);
