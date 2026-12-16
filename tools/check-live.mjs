// Checks the four deployed sites from any machine: CORS headers present, signatures verify, rogue C blocked.
//   npx tsx tools/check-live.mjs [--desk URL --a URL --b URL --c URL]
import { TrustMeshGuard } from "../packages/sdk/src/index.js";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const U = { desk: arg("desk", "https://qubro-tm-desk.vercel.app"), a: arg("a", "https://qubro-tm-a.vercel.app"), b: arg("b", "https://qubro-tm-b.vercel.app"), c: arg("c", "https://qubro-tm-c.vercel.app") };
let bad = 0;
console.log("Sites:", JSON.stringify(U));
 const ok = (n, c, d = "") => { if (!c) bad++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${d ? "  | " + d : ""}`); };
for (const [id, base] of Object.entries(U)) {
  const need = id === "desk" ? ["/agent-manifest.json"] : ["/agent-manifest.json", "/agent-manifest.sig.json", "/.well-known/trustmesh-keys.json"];
  for (const p of need) {
    const r = await fetch(base + p, { headers: { Origin: "https://example.org" } }).catch((e) => ({ status: 0, headers: new Headers(), err: String(e) }));
    ok(`${id} ${p} reachable with CORS`, r.status === 200 && r.headers.get("access-control-allow-origin") === "*", `status ${r.status} ACAO ${r.headers.get("access-control-allow-origin")}`);
  }
}
const guard = new TrustMeshGuard({});
for (const id of ["a", "b", "c"]) {
  const v = (await guard.verifyEndpointFull(U[id])).verdict;
  const want = id !== "c";
  // C must be blocked for the RIGHT reason (replayed signature), not because the site is unreachable.
  ok(`vendor ${id} ${want ? "trusted" : "blocked by ORIGIN_MISMATCH"}`, want ? v.trusted === true : v.trusted === false && v.gate === "ORIGIN_MISMATCH", `trusted=${v.trusted} score=${v.score} gate=${v.gate ?? "-"}`);
}
console.log(bad ? `${bad} FAILED` : "ALL PASS"); process.exit(bad ? 1 : 0);
