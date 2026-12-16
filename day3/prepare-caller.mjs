// Caller site for the Day-3 proof: a COPY of the official guesthouse whose manifest allows the three vendor origins.
// Only agent-manifest.json (allowed_peers) differs; the runtime stays byte-identical.
import { cpSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OFF = process.env.AGENTIC_WEB ?? "/home/claude/official/agentic-web";
const dir = path.join(HERE, "work/caller");
rmSync(dir, { recursive: true, force: true });
cpSync(path.join(OFF, "examples/guesthouse_agentified"), dir, { recursive: true });
const f = path.join(dir, "agent-manifest.json");
const m = JSON.parse(readFileSync(f, "utf8"));
m.allowed_peers = ["http://localhost:8101", "http://localhost:8102", "http://localhost:8103"];
writeFileSync(f, JSON.stringify(m, null, 2) + "\n");
console.log("caller ready:", dir);
