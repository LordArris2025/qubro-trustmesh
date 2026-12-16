# Qubro TrustMesh: v3 delta (supersedes parts of the v2 blueprint)

Status: 2026-12-12. Deadline: Devpost closes **2027-01-11** (per the Cognizant challenge page).
Source of truth for the spec: `cognizant-ai-labs/agentic-web`, `docs/worldwide_agentic_web_mvp_spec.md`
(MVP Profile 0.3, 18 Nov 2026). The README warns the repo changes often, and the official validator was not
published when this was written. Re-check the repo on Day 2 and before submitting.

## 1. Why v3 exists

The v2 blueprint was written before the official spec was read. Reading it changed four things.

| # | v2 blueprint | Official spec / reference runtime | v3 decision |
|---|---|---|---|
| 1 | `agent.json` at `/.well-known/agent.json` | `agent-manifest.json` index (`brand`, `networks[{name, front_man, hocon, ...}]`, `llm_router`, `allowed_peers`, `peer_policy`, ...); agents live in `<name>.network.json` (Neuro SAN HOCON as JSON) | Use the official manifest **untouched**. |
| 2 | Own `runtime.js` (Web Worker, orchestrator, router adapter) | No `runtime.js` contract. Reference runtime = `skills/agentify-website/runtime/` (copy, do not edit). It already has consent cards, BYOK/Otari, cycle and step limits. | **Use the official runtime unmodified.** Hook TrustMesh in with a guarded `fetch`. |
| 3 | Signature inside the manifest | Signing is not in the spec ("future extension") | **Detached sidecar** `agent-manifest.sig.json` + `/.well-known/trustmesh-keys.json`. The official manifest stays valid. |
| 4 | Firewall scans vendor replies | Peer network definitions (their instructions) are loaded into the caller's model; the spec calls them "untrusted input" | Guard scans **both**: the peer's network definition (at load time) and the peer's replies (at run time). |

Unchanged: the three pillars, hard gates, score weights (40/20/15/10/10/5, threshold 80), schema-lock to
`price/currency/eta/items/terms`, local PII redactor, hash-chained ledger, Attack Playground and the
20-payload benchmark with honest misses, static hosting only.

## 2. Architecture

```
 Caller page (our TrustMesh workspace, static)
   |  installs createGuardedFetch(guard)  BEFORE the runtime starts
   v
 Official runtime (copied unchanged) --fetch()--> [ guarded fetch ] --> peer origin
                                                      |
                                    verifyEndpoint(): manifest + sidecar + keys (same origin)
                                    Ed25519 verify, origin binding, expiry, artifact digests,
                                    network-definition scan, TOFU key pin, score
                                                      |
                                       trusted  -> serve the exact verified bytes (re-hash every load)
                                       blocked  -> HTTP 403 {error: BLOCKED_BY_TRUSTMESH, reason}
 Peer reply (text from the peer's front agent)
   -> inspectInbound(): size/type -> JSON + schema lock -> rule scan -> value sanity
   -> clean typed Quote -> deterministic ranking in code (LLM only explains)
 Every decision -> EvidenceLedger (hash chain)
```

Why a guarded `fetch` works: the official `remote.js` loads peers with plain `fetch()`
(`/agent-manifest.json`, then the network file). Anything installed on `globalThis.fetch` before the runtime
starts sees those requests. **Not yet proven in a real browser**: Day 2 task.

## 3. Signed sidecar (TrustMesh extension)

`/agent-manifest.sig.json`
```json
{
  "trustmesh_version": 1,
  "origin": "https://vendor-a.example",
  "kid": "2026-12-a",
  "alg": "Ed25519",
  "issued_at": "2026-12-12T00:00:00.000Z",
  "expires_at": "2027-01-11T00:00:00.000Z",
  "artifacts": {
    "agent-manifest.json":       { "sha256": "...", "format": "json", "role": "manifest" },
    "vendor_a.network.json":     { "sha256": "...", "format": "json", "role": "network" },
    "links.json":                { "sha256": "...", "format": "json", "role": "links" }
  },
  "signature": "<base64url Ed25519 over canonical JSON of everything above>"
}
```
`/.well-known/trustmesh-keys.json`: `{"keys":[{"kid","alg":"Ed25519","public_key","not_before","not_after"}]}`.
JSON artifacts are hashed over canonical JSON (sorted keys), so CDN whitespace changes do not break them.

Verification order, each a **hard gate** (score 0, peer quarantined for the session):
`NO_SIGNATURE`, `ORIGIN_MISMATCH` (includes off-origin redirects), `NO_KEYS`, `UNKNOWN_KID`, `KEY_NOT_VALID`,
`BAD_SIGNATURE`, `SIGNATURE_EXPIRED` (also fixes the v2 gap: replay protection needs `issued_at`/`expires_at`),
`ARTIFACT_MISSING` (a declared network that is not signed), `ARTIFACT_TAMPERED`, `NETWORK_INJECTION`.
Soft signals: `KEY_CHANGED_SINCE_FIRST_USE` (warning, freshness 0), scope sanity, schema conformity,
optional NANDA endorsement (+10).

What it proves: the files were signed by whoever controls the key served from that same origin, and were not
altered. What it does not prove: that the vendor is honest. The key and the signature come from the same
origin, so anyone who controls the domain controls both. That is why the firewall runs on every reply.

## 4. Firewall

Reply path: (1) size and content type, (2) JSON parse + schema lock (unknown fields dropped and listed),
(3) rule scan on every free-text string after NFKC and invisible-character stripping, (4) value sanity.
Verdicts: **QUARANTINED** (stages 1-3: malicious or malformed, trust delta -100, peer blocked for the session)
vs **REJECTED** (stage 4: offer ineligible, e.g. over budget or ETA after the deadline, no trust penalty).
Rules: `R-ROLE-OVERRIDE`, `R-DELIM`, `R-HIDDEN-TAG`, `R-CRED-ASK`, `R-PII-ASK`, `R-EXFIL-URL`, `R-TOOLCALL`,
`R-OBFUSC` (reply and definition), plus `R-EXFIL-INSTR` (definition only).
Residual risk: free text (`terms`, `items`) is length-limited, filtered and scanned, but no filter is perfect.
Ranking is deterministic code and vendor text can trigger no tool, so a missed payload has little to act on.

## 5. Conformance mapping (spec section 6: seven demonstrations, Stage 1 pass/fail)

Provided by the official runtime (per its README; **to be confirmed by running it, Day 2**): consent card per
third-party origin, BYOK key never sent to a peer, private context (`sly_data`) denied by default, visible errors
for an invalid network, a cycle, an over-budget request, and a denied origin.
Provided by us: signed identity, network-definition scan, schema-locked replies, PII redaction, evidence.
Our site must additionally publish its own `agent-manifest.json` + network, a UI to chat with the agents, and
an LLM/key settings UI (the runtime ships a settings panel with Otari and BYOK).

## 6. Status of this repo (v3)

| Item | State |
|---|---|
| `packages/sdk`: canonical, sign, verifier, scorer, guard, redactor, ledger, TrustMeshGuard, guarded fetch | done, 78 unit tests passing, typecheck clean |
| `tools/sign-manifest.ts` | done; signed the official guesthouse example, its manifest file stayed byte-identical |
| `demo/console-demo.ts` (Day-5 milestone) | done: verify A/B, block C, quarantine rogue reply, ledger tamper detection |
| False-positive check | the 5 official example network definitions all scan clean |
| Vendor nodes, caller UI, Playground, 20-payload benchmark, deploy | **not started** |

Computed scores in the demo: Vendor A **99** (NANDA-endorsed), Vendor B **89**, Vendor C **0**. The v2 story said
96 / 92. The scorer is deterministic, so either the story numbers change to the computed ones or the demo keys
are aged on purpose. Decision pending with the owner. Do not hard-code the numbers.

## 7. Open risks

1. Guarded-fetch hook not yet proven in a browser with the real runtime.
2. The quote scenario must fit the peer-network model: the peer's front agent answers in text, so each vendor
   network must be instructed to reply with JSON only, and our schema lock parses that. Not prototyped yet.
3. Validator behaviour is unknown: the official validator was not released. The sidecar is a separate file, so
   the manifest is untouched, but extra files on the origin are untested against it.
4. Repo and spec change often; pin the commit we built against (clone was taken 2026-12-12).
5. Client-side keys: the runtime stores BYOK keys in origin-scoped localStorage per the spec; keep strict CSP.

## 8. One-week plan (target finish 2026-12-18, buffer until 2027-01-11)

| Day | Work | Exit check |
|---|---|---|
| 1 (done) | Spec review, SDK core, signer, console demo, tests | `npm test`, `npm run demo` |
| 2 | Run the official guesthouse + partner example locally; install guarded fetch in a caller page; prove the 403 in a real browser (Playwright) | peer blocked in-browser, runtime unmodified |
| 3 | Three vendor nodes as official agentified sites (HOCON -> JSON via `build_network.mjs`), signed, static + CORS; JSON-only quote contract | A and B quote, C blocked |
| 4 | Caller workspace on the official runtime: intent + budget, live mesh view, receipt | one end-to-end negotiation |
| 5 | Attack Playground + `bench/payloads.json` (20 attacks + benign set) + runner; publish detected/20 and misses | benchmark page |
| 6 | Deploy public URL, README, npm package, screenshots | URL reachable, manifest + runtime reachable |
| 7 | Video script (<2 min, own voice), Devpost text, run the official checks | submission draft |
