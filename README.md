<p align="center"><img src="brand/logo.svg" width="96" alt="Qubro TrustMesh logo"></p>

# Qubro TrustMesh

> **Stage 1 check:** the organisers' script `node conformance/check_site.mjs <site url>` ends with `Result: PASS` on our live procurement desk (https://qubro-tm-desk.vercel.app/, run on 18 Dec 2026) and on local copies of vendor sites A, B and C. The only warning is that the desk reads a partner's public manifest before asking the visitor (the partner's network still runs only after consent). The one real-model request was skipped because no key was set. Run it yourself: `node conformance/check_site.mjs https://qubro-tm-desk.vercel.app/`. Evidence: the three screenshots below and in [`docs/screenshots`](docs/screenshots) (`stage1-script-1` to `3`), and page 3 of the [judges guide](docs/Qubro_TrustMesh_Judges_Guide.pdf).

> **Judges:** start with the [judges guide (PDF, 3 pages)](docs/Qubro_TrustMesh_Judges_Guide.pdf): Stage 1 checklist, a 2-minute test, evidence per criterion, honest limits.

<p align="center"><img src="docs/screenshots/stage1-script-1-start.png" width="31%" alt="Organisers' Stage 1 script: start of the run on the live desk"> <img src="docs/screenshots/stage1-script-2-checks.png" width="31%" alt="Organisers' Stage 1 script: checks S1 to N5, all PASS"> <img src="docs/screenshots/stage1-script-3-result.png" width="31%" alt="Organisers' Stage 1 script: checks N10 to P6 and Result: PASS"></p>

<sub>Checks N6 to N9 fall between the second and third picture. The run is from 18 Dec 2026 on https://qubro-tm-desk.vercel.app/.</sub>

**A padlock for AI agents.** A browser-native trust layer for agentic websites: check who a peer agent is before it runs, and contain what it sends back. Static hosting only, no backend. It drops into the [`agentic-web`](https://github.com/cognizant-ai-labs/agentic-web) runtime through a guarded `fetch`, and the runtime itself is not modified.

1. **Signed manifests.** Ed25519 detached signature next to the site's `agent-manifest.json` (the manifest file is untouched), origin binding, expiry, artifact digests, key pinning on first use.
2. **Schema-locked reply firewall.** A peer can only fill `price`, `currency`, `eta`, `items`, `terms`. Free text is scanned, unknown fields are dropped, and your agent never reads raw peer text. Peer network definitions are scanned too.
3. **PII redaction** on everything sent out, and a **hash-chained evidence ledger** you can download and re-verify.
4. **Attack Playground and benchmark.** Fire a payload at the firewall, see which of the 4 stages stops it, and run two labelled sets in the browser.

## Honest numbers

| Scanner | Tuned set | Held-out set |
|---|---|---|
| Before hardening | 14/20 detected, 4/20 false alarms | 8/20 detected, 0/20 false alarms |
| Current | 20/20 detected, 3/20 false alarms | **13/20 detected, 0/20 false alarms** |

Quote the held-out figure. The rules were tuned while looking at the first set, and both sets were written by the author of the scanner. The misses are listed in [`bench/README.md`](bench/README.md), not hidden. The rule scan is a second line; the first line is the schema lock.

## Live demo

Procurement desk and Attack Playground: https://qubro-tm-desk.vercel.app . Vendor sites (official `agent-manifest.json`, two-agent network, signed): https://qubro-tm-a.vercel.app , https://qubro-tm-b.vercel.app , and a rogue one that replays a signature, https://qubro-tm-c.vercel.app . The demo mode needs no AI key (it uses a scripted vendor model); the Live mode takes your own key, kept in the browser.

Each vendor has one grounded capability, a registered site action `get_rate` that computes the price in code, also shared with other agent sites through the official action bridge. `node day6/spec-checks.mjs` runs the seven interoperability checks of the specification against these vendors (21 checks, localhost, scripted router, unmodified runtime). The desk's own agent has a grounded site action `verify_vendor` (TrustMesh verification of one allowed vendor). We also ran the organisers' Stage 1 conformance script (`conformance/check_site.mjs` from cognizant-ai-labs/agentic-web): PASS on the live procurement desk and on local copies of the three vendor sites.

Demo video (under 2 minutes): https://youtu.be/HIfaf7kgPqc

The SDK is on npm: `npm install qubro-trustmesh` (https://www.npmjs.com/package/qubro-trustmesh).

## Quick start

```bash
npm install
npm test            # unit tests
npm run demo        # verify vendors, block a rogue one, show the ledger
npm run bench       # the benchmark in Node (same code as the Playground)
npm run vendors     # build three signed vendor sites (needs a key, see below)
npm run caller      # build the procurement desk + Playground into caller/build
```

Sign a site that uses the official `agent-manifest.json` (the manifest is not modified; a sidecar `agent-manifest.sig.json` is written):

```bash
npm run sign -- keygen --kid 2026-12-a --out ./keys
npm run sign -- sign --dir ./site --origin https://your.site --key ./keys/2026-12-a.private.jwk.json --kid 2026-12-a
```

Never commit or publish files in `keys/`. They are git-ignored.

Hosting note: the sidecar `agent-manifest.sig.json` and `/.well-known/trustmesh-keys.json` must be served with CORS (`Access-Control-Allow-Origin: *`), otherwise browsers hide them and the peer is blocked.

Stage 1 is judged with the organisers' script, `node conformance/check_site.mjs <site url>` from the official repo; `tools/semak.sh` runs it for you. Pre-flight check against the challenge rules, one command: `bash tools/semak.sh` (downloads the public repo and checks that copy, then the live sites). Or only the scan: `python3 -I tools/oaw_check.py . --why`. It prints a Stage 1 pass/fail gate, a simulated Stage 2 score with the evidence found, and a list of items that need a human.

## Use

```ts
import { TrustMeshGuard, createGuardedFetch } from "qubro-trustmesh";

const guard = new TrustMeshGuard({ minTrustScore: 80, knownPii: { name: "Ana Silva" } });

// 1. Make the runtime verify every peer it loads (install before the runtime starts)
globalThis.fetch = createGuardedFetch(guard, { pageOrigin: location.origin });

// 2. Or call it directly
const verdict = await guard.verifyEndpoint("https://vendor-a.example");
if (!verdict.trusted) return;
const outbound = guard.sanitizeOutbound("call me on +60 12-345 6789");
const reply = await guard.inspectInbound(rawPeerReply, { origin: "https://vendor-a.example", maxPrice: 250 });
```

## What it does not do

* A valid signature proves control of a domain, not honesty. The firewall runs on every reply for that reason.
* PII redaction is pattern based and can miss unusual formats.
* The rule scan is not a complete injection detector. Paraphrases without trigger words, ROT13 and similar get through; see the benchmark.
* The reply parser is strict on purpose: a reply must be bare JSON, so a model that wraps JSON in a code fence is quarantined.
* Real-model compliance with the JSON-only reply contract was measured on one model family only: Meta Muse Spark 1.2 returned valid replies 10 of 10 times in a terminal probe (`tools/probe-model.mjs`) and both vendors answered correctly in a browser run on the public desk. Other models are untested. The demo mode uses a scripted vendor model.
* The signature covers the manifest, network and links files only. The site action modules (`site-actions.js`, `rates.js`, `bridge/bridge-actions.js`) are loaded as code outside the guarded fetch and are not signed.
* Other projects work on agent trust too. This is not a claim of being first or complete.

## Layout

`packages/sdk` (library, WebCrypto only, no runtime dependencies) · `tools` (signer, vendor and caller builders) · `caller` (procurement desk and Playground) · `bench` (corpora and results) · `day2`..`day6` (end-to-end and specification checks in real Chromium) · `docs` (blueprint PDF, pitch deck, design notes).

Project version: see `VERSION` (whole numbers). Changes: `CHANGELOG.md`.

License: Apache-2.0.

---

Built for the Open Agentic Web Challenge (Cognizant AI Lab, MIT NANDA, Mozilla Otari, AWS).
