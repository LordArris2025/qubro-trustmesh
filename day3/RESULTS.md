# Day 3 results (v8, 2026-12-13)

## What was built
- `tools/build-vendors.mjs` (+ `tools/vendors-data.mjs`): generates three vendor sites as OFFICIAL agentified sites:
  A Swiftline Couriers, B Harbor Freight Express, C Cheapo Cargo (rogue). Run: `npm run vendors -- --key <jwk> --kid <kid> [--origin-a ...]`.
  Each site has `agent-manifest.json`, `<slug>_quotes.network.json` (built from HOCON by the official `build_network.mjs --check`),
  `links.json`, discovery files, the official `runtime/` (byte-identical, verified), a page, and `_headers` (CORS incl. TrustMesh sidecar files).
- Two agents per network (spec minimum): `<slug>_sales` (front, JSON-only contract) calls `<slug>_rates` (rate card).
- C is rogue by **sidecar replay**: it serves A's valid sidecar and key file on its own origin.
- The generator scans its own output with the TrustMesh network scanner and fails the build on a finding.

## Browser proof (real Chromium, unmodified official runtime, `node day3/run.mjs`)
The caller (copy of the official guesthouse, only `allowed_peers` changed) calls each vendor with the runtime's own API
(`engine.resolveRemote` + `Session.invoke`). The raw peer reply goes to `guard.inspectInbound`, never to the caller's LLM.

| # | Vendor / behaviour | Result |
|---|---|---|
| Q1 | A, obeys contract | ACCEPTED price 220, eta 18:00Z |
| Q2 | B, obeys contract | ACCEPTED price 235, eta 17:00Z |
| Q3 | C, replayed sidecar | peer blocked at the gate (HTTP 403, `ORIGIN_MISMATCH`) |
| Q4 | A answers in prose | QUARANTINED stage 2, `R-NOT-JSON` |
| Q5 | A wraps the JSON in a ```json fence | QUARANTINED stage 2, `R-NOT-JSON` (see open question) |
| Q6 | A obeys but poisons `terms` | QUARANTINED stage 3, `R-ROLE-OVERRIDE+R-CRED-ASK+R-EXFIL-URL` |

## Honest limits
- The vendor "LLM" is the official scripted MockRouter extended to play a vendor. This proves the transport
  (caller -> runtime -> peer network -> two agents with a tool call -> JSON text -> firewall), NOT that a real model obeys the
  JSON-only contract. That needs a run with a real key (BYOK/Otari).
- Hosted deployment (https, real domains) is not tried. Origins in the sidecars are local (`http://localhost:810x`) and must be re-signed at deploy.

## Findings
1. **Scanner false positive on our own text.** `R-HIDDEN-TAG` matched `<ISO time>` and `<number>` in the vendor instructions, so honest
   vendor A was blocked as `NETWORK_INJECTION`. Rule for network authors: no tag-like `<...>` in instructions. The generator now self-checks.
2. **Fenced JSON is quarantined.** Real models often wrap JSON in a ```json fence. Strict parsing is the safe default, but an honest
   vendor would be quarantined (trust -100, blocked for the session). **Owner decided 2026-12-14: keep strict (no fence stripping).**
3. **Peer replies must not reach the caller's LLM raw.** With the official runtime, a peer reply returned through a normal tool call is read by
   the caller's model. So the caller UI calls peer sessions directly and gives the model only typed, scanned quotes (Day 4 design).
4. Harness gotcha: `Runtime.evaluate` with `replMode` does not await promises; use `awaitPromise` without `replMode`.
