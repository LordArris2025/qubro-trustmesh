# Devpost text for Qubro TrustMesh

Paste each section into the matching Devpost field. Items marked CONFIRM need your check before you submit (see the end).

---

**Stage 1 check:** the organisers' script `node conformance/check_site.mjs <site url>` ends with `Result: PASS` on our live procurement desk (https://qubro-tm-desk.vercel.app/, run on 18 Dec 2026) and on local copies of vendor sites A, B and C. The only warning is that the desk reads a partner's public manifest before asking the visitor (the partner's network still runs only after consent). The one real-model request was skipped because no key was set. Run it yourself: `node conformance/check_site.mjs https://qubro-tm-desk.vercel.app/`. Screenshots of this run: the last three images in the gallery, the repository folder https://github.com/LordArris2025/qubro-trustmesh/tree/main/docs/screenshots (stage1-script-1 to 3), and page 3 of the judges guide in the Judges Pack.

---

## Project name
Qubro TrustMesh

## Tagline (one line)
A padlock for AI agents: verify who an agentic website is, and contain what it sends back, in the browser.

## Elevator pitch
Agentic websites let your browser run another site's AI agents. That is powerful and risky: anyone can claim to be a vendor, and a reply can try to hijack your agent. Qubro TrustMesh sits in front of the official agentic-web runtime (which we do not modify) and checks every peer before it runs and every reply before your agent sees it. Static hosting only, no backend.

---

## Inspiration
The open agentic web lets a site publish an agent network that other sites, and visitors, can run. The specification says plainly that a peer's network definition is untrusted input. We asked a practical question: what would a careful buyer's browser need before it let a stranger's agent run? Three things: proof of who published it, a hard limit on what it can send back, and a record you can check afterwards.

## What it does
**Verify who.** A vendor publishes an Ed25519 signature file next to its official `agent-manifest.json` (the manifest itself is not changed). Before the runtime loads a peer, our guarded `fetch` checks the signature, the origin, the expiry and the digests of the manifest, network and links files. A peer that fails gets HTTP 403 and its agents never run. In the demo, the rogue vendor copies another site's valid signature and is blocked with `ORIGIN_MISMATCH`.

**Contain what.** A vendor reply can only fill five typed fields: price, currency, delivery time, items and terms. Everything else is dropped. Free-text fields are scanned for injection patterns, and the buyer's agent never reads raw vendor text. The vendors are ranked by plain code (cheapest inside the budget and deadline, then earliest, then trust score), not by a model.

**Prove it.** Every decision is written to a hash-chained evidence ledger you can download. Edit one entry and the chain visibly breaks. Personal details are redacted before anything leaves the page.

**Attack Playground and benchmark.** Fire your own poisoned reply at the firewall and see which of four stages stops it, side by side with what an unprotected agent would have read. Two labelled benchmark sets run in the browser, and the misses are shown, not hidden.

## How it fits the open agentic web specification
- Each vendor site (https://qubro-tm-a.vercel.app and https://qubro-tm-b.vercel.app) publishes an official `agent-manifest.json` and a two-agent network (a sales agent that calls a rates agent), served over HTTPS with the official runtime copied unmodified.
- The rates agent uses one grounded capability: a registered site action, `get_rate`, which computes the price in code. The same read is shared with other agentic sites through the official action bridge.
- The procurement desk's own agent also has one grounded capability: a registered site action, `verify_vendor`, which runs TrustMesh's verification on one allowed vendor site and returns the verdict. The visitor's chat in the desk's AI model settings uses the stock runtime panel and the published router.
- The procurement desk (https://qubro-tm-desk.vercel.app) is the caller. It loads a named network from a second origin only after verification, keeps the visitor's key and router with the caller, and shows visible errors for a denied origin, a replayed signature, a cycle and an exceeded budget.
- We ran the seven interoperability checks from the specification against our own vendors in real Chromium on the unmodified runtime: 21 checks pass (`day6/spec-checks.mjs`). The runtime's own tests also pass. We also ran the organisers' Stage 1 conformance script (`conformance/check_site.mjs` from cognizant-ai-labs/agentic-web): PASS on the live procurement desk and on local copies of the three vendor sites.

## How we built it
TypeScript, WebCrypto only, no runtime dependencies, Apache-2.0. A small SDK (verifier, scorer, reply firewall, redactor, ledger, guarded fetch) hooks into the official runtime by wrapping `fetch` before the runtime starts. The vendor sites, the procurement desk and the Playground are static files deployed on Vercel. Tests: 83 unit tests, plus end-to-end checks in real Chromium (17 for the desk, 12 for the Playground, 21 for the specification checks, 39 for the site action).

## Built during the Submission Period
The idea began as a design document. All the code, the sites, the tests, the benchmark and the deployment were written during the Submission Period (December 2026) by one developer. CONFIRM this sentence is true for you.

## Tools shared with the community
- The SDK is open source under Apache-2.0 and can be dropped into any agentic site: install it with `npm install qubro-trustmesh` (https://www.npmjs.com/package/qubro-trustmesh).
- A signer command-line tool for any site that uses the official manifest.
- The benchmark corpora (two labelled sets of attacks and honest replies), so other projects can measure their own defenses.

## Challenges
- The runtime loads peers by itself, so the guard had to wrap `fetch` before the runtime starts and still let the model router pass through.
- Hosts do not send CORS headers for new files by default, so the signature sidecar and key file were hidden from browsers until we added headers on every site.
- A first version of the signatures would have expired two days after the deadline. We found it in review and sign for 120 days.
- Our own benchmark: the tuned set reached 20/20, but that proves little. The fair number is the held-out set.

## Accomplishments we are proud of
- The runtime is untouched and the official manifest is untouched. TrustMesh is an extension, not a fork.
- Most attacks are stopped by structure (the schema lock), not by guessing at wording.
- The numbers are honest and published with the misses.

## What we learned
A signature proves control of a domain, not honesty, so verification and containment have to work together. And a defense you can attack in public is more convincing than one you only describe.

## Honest limits
- **Benchmark:** the scanner catches **13 of 20** attacks on the held-out set with **0 false alarms**. It caught 20 of 20 on the set it was tuned on, which is not a fair figure. Both sets were written by the scanner's author. The scanner is a second line; the schema lock is the first.
- A valid signature is not proof of honesty.
- The signature covers the manifest, network and links files. The site action modules are loaded as code outside the guarded fetch and are not signed.
- The demo mode uses a scripted vendor model so it runs without an AI key. Live mode was tested with one real model family (Meta Muse Spark, through its OpenAI-compatible API): in a browser run on the public desk with muse-spark-1.2 both vendors answered in the strict JSON contract and passed the firewall, and in a 10-run terminal probe muse-spark-1.2 and muse-spark-1.3 each returned valid replies 10 of 10 times (median 2.0 s and 6.5 s). That is a small sample of one model, not a guarantee for other models.
- Redaction is pattern based and can miss unusual formats. We make no claim of being first or complete.

## What's next
Signing the action modules, more attack families in the benchmark, endorsement lookup from an identity registry, and a hosted verifier page that checks any agentic site.

## Built with
TypeScript, WebCrypto (Ed25519), Node, Chromium and Playwright for tests, Vercel (static hosting), the official `agentic-web` runtime.

---

## Testing instructions for judges (no account, no key, free)
1. Open https://qubro-tm-desk.vercel.app
2. Click **Find and verify vendors**. Swiftline and Harbor show Trusted. Cheapo Cargo is blocked before it runs (`ORIGIN_MISMATCH`).
3. Click **Allow and ask 2 verified vendors**. The winner and the evidence ledger appear. Click **Edit one entry and re-check** to see the chain break.
4. Open **Demo controls**, set Harbor to `poisoned`, and run again to see the poisoned reply quarantined.
5. Open **Attack playground**, pick or paste a payload, click **Fire**, then **Run benchmark**.
6. Optional: choose **Live** mode, open AI model settings, and add your own AI key (or use Connect with Otari). The key stays in your browser. We tested Live mode with Meta Muse Spark 1.2.
Public files: https://qubro-tm-a.vercel.app/agent-manifest.json , https://qubro-tm-b.vercel.app/agent-manifest.json , and the runtime under `/runtime/` on each site.

## Links to fill in
- Website: https://qubro-tm-desk.vercel.app
- Code: your GitHub repo URL (must be Public)
- Video: https://youtu.be/HIfaf7kgPqc (must stay Public)
- Screenshots: `docs/screenshots/` (five images)

---

## CONFIRM before submitting
1. "Built during the Submission Period": true for you?
2. npm: published as qubro-trustmesh 35.0.0 (done).
3. Real-key test: done with muse-spark-1.2 (confirmed in the panel badge).
4. Repo is Public, video is Public on YouTube.
