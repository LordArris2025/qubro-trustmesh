// Day 6: the grounded capability (spec check 3). Each vendor has one registered site action, get_rate.
// Runs the OFFICIAL runtime from each built vendor bundle with a scripted model (no AI key, no network):
//   - the rates agent is offered website_get_rate, the sales agent is not
//   - the action runs through runAgent and returns the price computed by code (base + perKg x kg)
//   - bad weights are refused (schema or rule) and nothing is guessed
//   - the bridge shares the same read with every site, as a read only
// Run: npx tsx day6/run.mjs   (builds vendors into a temp folder first)
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { VENDORS } from "../tools/vendors-data.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const TM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = mkdtempSync(path.join(tmpdir(), "tm-day6-"));
execFileSync("npx", ["tsx", path.join(TM, "tools/build-vendors.mjs"), "--out", OUT], { cwd: TM, stdio: "pipe" });

let pass = 0, fail = 0;
const check = (name, ok, detail = "") => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`); };
const imp = (dir, rel) => import(pathToFileURL(path.join(dir, rel)).href);

for (const id of ["a", "b", "c"]) {
  const v = VENDORS[id], dir = path.join(OUT, id), NET = `${v.slug}_quotes`, BASE = "http://localhost:8080";
  const { ActionRegistry } = await imp(dir, "runtime/actions.js");
  const { AgentNetwork } = await imp(dir, "runtime/kernel.js");
  const { buildToolTable, runAgent } = await imp(dir, "runtime/runner.js");
  const { TraceBus } = await imp(dir, "runtime/trace.js");
  const manifest = JSON.parse(readFileSync(path.join(dir, "agent-manifest.json"), "utf8"));
  const config = JSON.parse(readFileSync(path.join(dir, `${NET}.network.json`), "utf8"));
  const network = new AgentNetwork(config, NET);
  const { registerActions } = await imp(dir, "site-actions.js");
  const registry = new ActionRegistry();
  await registerActions({ register: registry.register.bind(registry, { base: BASE, network: NET }) });
  const ctxFor = (model, agent) => ({ network, manifest, actions: registry, baseOrigin: BASE, displayOrigin: "localhost:8080", trace: new TraceBus(), isTop: true, frontMan: agent, history: [], llm: model });

  check(`${id} manifest lists the action`, JSON.stringify(manifest.actions?.agentTools) === '["get_rate"]');
  const front = network.findFrontMan(), ratesName = `${v.slug}_rates`;
  const toolsOf = async (name) => [...(await buildToolTable(ctxFor(new ScriptedModel([]), name), network.getAgentSpec(name), [], null)).toolByName.keys()];
  check(`${id} rates agent is offered website_get_rate`, (await toolsOf(ratesName)).includes("website_get_rate"));
  check(`${id} sales agent is NOT offered it`, !(await toolsOf(front)).includes("website_get_rate"));

  // Run through the runtime: the price in the receipt is computed by code.
  for (const kg of [1, 20, 30]) {
    const model = new ScriptedModel([{ tool: "website_get_rate", arguments: { weightKg: kg } }, { text: `price=${v.base + v.perKg * kg}` }]);
    await runAgent(ctxFor(model, ratesName), ratesName, `Weight ${kg} kg, Kuala Lumpur to Penang`, null, []);
    const receipt = model.toolResults(1)[0];
    check(`${id} ${kg} kg priced by code`, receipt.status === "succeeded" && receipt.result?.ok === true && receipt.result.price === v.base + v.perKg * kg, JSON.stringify(receipt.result));
  }
  // Out-of-range weights never get a price.
  for (const kg of [0, 31, -5]) {
    const model = new ScriptedModel([{ tool: "website_get_rate", arguments: { weightKg: kg } }, { text: "price=none" }]);
    await runAgent(ctxFor(model, ratesName), ratesName, `Weight ${kg} kg`, null, []);
    // A schema refusal comes back as a plain string, so read the raw tool message.
    const raw = model.calls[1].messages.filter((m) => m.role === "tool").map((m) => String(m.content)).pop() ?? "";
    check(`${id} ${kg} kg refused, no price`, /Invalid arguments/.test(raw) && !/"price"/.test(raw), raw.slice(0, 80));
  }
  // The rule itself, called directly: refuses by returning.
  const { Rates } = await imp(dir, "rates.js");
  check(`${id} rule refuses NaN and strings without throwing`, Rates.priceFor(NaN).ok === false && Rates.priceFor("5").ok === false);

  // Bridge: same read shared with every site, read only.
  const shared = [];
  const { registerActions: bridgeRegister } = await imp(dir, "bridge/bridge-actions.js");
  await bridgeRegister({ register: (d) => shared.push(d) });
  const b = shared[0];
  check(`${id} bridge shares get_rate as a read for every site`, shared.length === 1 && b.name === "get_rate" && b.effect === "read" && b.availability === "bridge" && JSON.stringify(b.callerOrigins) === '["*"]');
  const bm = JSON.parse(readFileSync(path.join(dir, "bridge/agent-manifest.json"), "utf8"));
  check(`${id} bridge manifest names bridge-actions.js`, bm.actions?.module === "./bridge-actions.js");
  // No rate numbers hard-coded in the agent instructions any more.
  const text = JSON.stringify(config);
  check(`${id} instructions hold no rate card numbers`, !text.includes(`${v.base} + ${v.perKg}`) && !/Rate card: price/.test(text));
}
console.log(`\n${fail ? "FAILED" : "ALL PASS"}  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
