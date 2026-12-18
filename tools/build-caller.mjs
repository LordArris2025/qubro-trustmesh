// Builds the caller site (the TrustMesh procurement desk) into caller/build as an OFFICIAL agentified site.
//   npx tsx tools/build-caller.mjs [--out caller/build] [--vendor a=http://localhost:8101 --vendor b=... --vendor c=...]
// Copies the official runtime byte for byte, bundles the TrustMesh browser entry, writes manifest/network/config.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const all = (k) => args.flatMap((a, i) => (a === "--" + k ? [args[i + 1]] : []));
const OFFICIAL = arg("official", process.env.AGENTIC_WEB ?? "/home/claude/official/agentic-web");
const SKILL = path.join(OFFICIAL, "skills/agentify-website");
const OUT = path.resolve(arg("out", path.join(TM, "caller/build")));
const VERSION = readFileSync(path.join(TM, "VERSION"), "utf8").trim();
const given = Object.fromEntries(all("vendor").map((s) => s.split(/=(.*)/s).slice(0, 2)));
const urls = { a: given.a ?? "http://localhost:8101", b: given.b ?? "http://localhost:8102", c: given.c ?? "http://localhost:8103" };

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(path.join(SKILL, "runtime"), path.join(OUT, "runtime"), { recursive: true });
for (const f of ["index.html", "style.css", "app.js", "demo-llm.js", "caller.hocon", "site-actions.js", "playground.html", "playground.js"]) cpSync(path.join(TM, "caller", f), path.join(OUT, f));
cpSync(path.join(TM, "brand/logo.svg"), path.join(OUT, "logo.svg"));
cpSync(path.join(TM, "brand/favicon.svg"), path.join(OUT, "favicon.svg"));
cpSync(path.join(TM, "bench/payloads.json"), path.join(OUT, "payloads.json"));
cpSync(path.join(TM, "bench/heldout.json"), path.join(OUT, "heldout.json"));
cpSync(path.join(TM, "tools/vendors-data.mjs"), path.join(OUT, "vendors-data.js"));
execFileSync("npx", ["esbuild", path.join(TM, "packages/sdk/src/browser.ts"), "--bundle", "--format=iife", "--global-name=TrustMesh", "--target=es2022", `--outfile=${path.join(OUT, "trustmesh.browser.js")}`, "--log-level=warning"], { cwd: TM });
const origins = Object.values(urls).map((u) => new URL(u).origin);
const manifest = {
  brand: "Qubro TrustMesh",
  networks: [{ name: "procurement_desk", front_man: "procurement_desk", hocon: "./procurement_desk.network.json", description: "Procurement desk that verifies vendor agents before they run.", tags: ["agentified-website", "trust"], sample_queries: ["Quote: parcel 20 kg, Kuala Lumpur to Penang."] }],
  llm_router: { base_url: "https://api.otari.ai/api/v1", mock: false, byok_router: "https://api.otari.ai/api/v1" },
  actions: { version: 1, module: "./site-actions.js", bridge: "./bridge/action-bridge.html", agentTools: ["verify_vendor"] },
  allowed_peers: origins,
  peer_policy: { mode: "closed", deny_origins: [], note: "Calls only the vendor sites in allowed_peers, after TrustMesh verifies them and the visitor agrees." },
  agent_mcp: { protocol: "trustmesh-agent-mcp/v1", network: "procurement_desk", front_man: "procurement_desk", available: false, reason: "This is a static bundle; a public MCP facade requires an application host." },
  theme: { primary: "#1f4fd8" },
  linking: { protocol: "trustmesh-link/v1", exports: [{ network: "procurement_desk", front_man: "procurement_desk", aliases: ["procurement_desk"], url: "procurement_desk" }], imports: [], link_updates: { mode: "browser-local" } },
  deployment: { mode: "static", self_contained_runtime: true, browser_mock: false, direct_byok: true, direct_mcp_requires_cors: true, public_mcp_facade: false },
};
writeFileSync(path.join(OUT, "agent-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
writeFileSync(path.join(OUT, "links.json"), JSON.stringify({ version: 1, networks: { procurement_desk: {} } }, null, 2) + "\n");
writeFileSync(path.join(OUT, "config.json"), JSON.stringify({ version: VERSION, vendors: Object.entries(urls).map(([id, url]) => ({ id, url })), routerOrigins: ["https://api.otari.ai", "https://eu.api.otari.ai", "https://openrouter.ai", "https://api.meta.ai", "https://generativelanguage.googleapis.com", "https://api.groq.com", "https://api.openai.com", "https://api.anthropic.com"] }, null, 2) + "\n");
const bn = (...x) => execFileSync("node", [path.join(SKILL, "scripts/build_network.mjs"), "procurement_desk.hocon", "--manifest", "agent-manifest.json", ...x], { cwd: OUT }).toString();
cpSync(path.join(OUT, "caller.hocon"), path.join(OUT, "procurement_desk.hocon"));
bn(); const out = bn("--check");
writeFileSync(path.join(OUT, "_headers"), "/agent-manifest.json\n  Access-Control-Allow-Origin: *\n/bridge/*\n  Access-Control-Allow-Origin: *\n/runtime/sandbox-worker.js\n  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'\n");
console.log("caller built:", OUT, "|", out.trim().split("\n").filter((l) => /Agents|OK|ERROR/.test(l)).join(" | "));
