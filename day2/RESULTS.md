# Day 2 results (v6, 2026-12-13)

Everything below was run, not assumed. Raw data: `day2/results/day2-results.json`, screenshots `S0..S6.png`,
official check reports `oc-*/report.json`. Re-run: `node day2/prepare.mjs && node day2/run.mjs`
(needs a clone of `cognizant-ai-labs/agentic-web` at `$AGENTIC_WEB`, default `/home/claude/official/agentic-web`).

## 1. Guarded fetch on the OFFICIAL runtime, real Chromium (Playwright)

Setup: official `guesthouse_agentified` is the caller (runtime files untouched, served byte for byte).
Peers are copies of the official tour site, signed with our CLI. TrustMesh is injected with
`context.addInitScript()`, i.e. before any page script and so before the runtime. The model is the official
scripted `MockRouter` (no LLM). The caller asks the tour peer; the visitor approves the official consent card.

| # | Case | Result in browser | Ledger gate |
|---|---|---|---|
| S0 | CONTROL: rogue peer, no TrustMesh | **Runtime loaded and ran the rogue network** (peer model call happened) | n/a |
| S1 | Signed, honest peer | Loaded, partner answered | trusted, score 90 |
| S2 | Signed peer, host without TrustMesh CORS | Blocked, HTTP 403 | `FETCH_FAILED` |
| S3 | Unsigned peer | Blocked, HTTP 403 | `FETCH_FAILED` (see note) |
| S4 | Signed, then network file edited | Blocked, HTTP 403 | `ARTIFACT_TAMPERED` |
| S5 | Validly signed, injection in network instructions | Blocked, HTTP 403 | `NETWORK_INJECTION` |
| S6 | Signature bound to another origin | Blocked, HTTP 403 | `ORIGIN_MISMATCH` |

In every blocked case the peer's model never ran (0 partner calls) and the runtime showed
`manifest fetch 403 for http://localhost:8081/agent-manifest.json`. The official consent card still appeared first
(layered with ours).

Proven: the hook works with the unmodified official runtime in a real browser.
Not proven: public deployment (https, real domains), the JSON-only quote contract, the pizza peer
(IPv6 `::1` is unavailable in this container), nested peers (peer calling a peer).

## 2. Three real integration findings (unit tests with a fake fetch could not have found these)

1. **Router probe.** The official runtime fetches `<router origin>/agent-manifest.json` (`isPublishedMockRouter`).
   The guard first treated that as a peer manifest, blocked it and quarantined the LLM router, which broke all chat
   (HTTP 403 `BLOCKED_BY_TRUSTMESH` from the "provider"). Fixed in v6: `passthroughOrigins` option
   (visitor's router and other non-peer origins), +1 unit test (79 total). The integrating page must list the router origin.
2. **Hosting must expose the sidecar.** The official `serve_site.mjs` (and the documented static-hosting rules) send CORS only on
   the manifest, network files, `links.json`, `agent-mcp.json` and two `.well-known` protocol files. Our
   `agent-manifest.sig.json` and `/.well-known/trustmesh-keys.json` need `Access-Control-Allow-Origin: *` too,
   otherwise every honest peer is blocked (S2). Our own server (`day2/serve.mjs --tm-cors`) and the deploy config must do this.
3. **Gate names in the browser.** A missing sidecar looks like a CORS failure (`net::ERR_FAILED`), so an unsigned
   peer reports `FETCH_FAILED`, not `NO_SIGNATURE`. Still blocked, but the reason text is less precise. Possible fix: map a failed
   sidecar fetch to `NO_SIGNATURE` for display.

## 3. Official checks

- Official Node tests (`node --test "tests/**/*.test.mjs" "examples/*/tests/*.test.mjs"`): **407 pass, 0 fail, 3 skipped**.
- Official Chrome linking check (`tests/linking/chrome/run_linking_check.mjs`), run with Chromium via a `--no-sandbox` wrapper
  (`day2/chrome-nosandbox.sh`, needed because the container runs as root): `gh-to-tours` 11/11, `tours-to-gh` 8/8,
  `caller-to-gh` 7/7 passed, 0 failed. Pizza directions could not run (no IPv6 here).
  These cover: consent card before any contact with the peer, decline sends nothing, key goes only to the router and never to a peer
  or its bridge, private `sly_data` rules, partner runs on the visitor's model, cycle/limit handling, bridge sandboxing.
- Caveat: these checks prove the **official runtime and examples** behave as documented. The seven spec checks (spec section 6)
  must still be run against **our own site** once it exists (Day 3-4). No validator exists in the repo yet (only mentions in docs).

## 4. Upstream drift

Pinned commit `0fcb116`. On 2026-12-13 upstream is `c664b0f` (history was force-updated). Diff against the pin: only
`docs/agentic_websites.md` (gallery entries). Runtime, spec and scripts are unchanged, so the pin stays valid.
