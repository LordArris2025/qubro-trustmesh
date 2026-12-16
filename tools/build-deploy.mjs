// Builds the four public sites into deploy/ (committed to git, one Vercel project per folder).
//   npx tsx tools/build-deploy.mjs --key keys/K.private.jwk.json --kid K \
//       [--desk https://qubro-tm-desk.vercel.app --a https://qubro-tm-a.vercel.app --b ... --c ...]
// Only PUBLIC files land in deploy/ (signature sidecars, public keys). The private key stays where --key points.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const TM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const KEY = arg("key"), KID = arg("kid");
if (!KEY || !KID) { console.error("need --key and --kid"); process.exit(1); }
const O = { desk: arg("desk", "https://qubro-tm-desk.vercel.app"), a: arg("a", "https://qubro-tm-a.vercel.app"), b: arg("b", "https://qubro-tm-b.vercel.app"), c: arg("c", "https://qubro-tm-c.vercel.app") };
const TMP = path.join(TM, "deploy/.tmp"), OUT = path.join(TM, "deploy");
rmSync(OUT, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true });
const run = (f, ...a) => execFileSync("npx", ["tsx", path.join(TM, f), ...a], { cwd: TM, stdio: "pipe" }).toString();
run("tools/build-vendors.mjs", "--origin-a", O.a, "--origin-b", O.b, "--origin-c", O.c, "--key", KEY, "--kid", KID, "--days", arg("days", "120"), "--out", path.join(TMP, "v"));
run("tools/build-caller.mjs", "--out", path.join(TMP, "desk"), "--vendor", `a=${O.a}`, "--vendor", `b=${O.b}`, "--vendor", `c=${O.c}`);
for (const [id, src] of [["a", "v/a"], ["b", "v/b"], ["c", "v/c"], ["desk", "desk"]]) cpSync(path.join(TMP, src), path.join(OUT, id), { recursive: true });
rmSync(TMP, { recursive: true, force: true });
// _headers (Netlify/Cloudflare format) -> vercel.json
for (const id of ["a", "b", "c", "desk"]) {
  const dir = path.join(OUT, id), hdr = path.join(dir, "_headers"), headers = [];
  let cur = null;
  for (const line of readFileSync(hdr, "utf8").split("\n")) {
    if (!line.trim()) continue;
    if (!/^\s/.test(line)) { cur = { source: line.trim().replace(/\/\*$/, "/(.*)"), headers: [] }; headers.push(cur); }
    else { const m = line.trim().match(/^([^:]+):\s*(.*)$/); cur.headers.push({ key: m[1], value: m[2] }); }
  }
  writeFileSync(path.join(dir, "vercel.json"), JSON.stringify({ headers }, null, 2) + "\n");
}
// safety: no private key material anywhere in deploy/
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const bad = walk(OUT).filter((f) => /private/i.test(f) || /"d"\s*:/.test(readFileSync(f, "utf8").slice(0, 4000)) && /jwk/i.test(f));
if (bad.length) { console.error("PRIVATE KEY MATERIAL FOUND:", bad); process.exit(2); }
console.log("deploy built:", Object.entries(O).map(([k, v]) => `${k}=${v}`).join(" "));
