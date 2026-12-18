# Changelog

Whole-number versions (v1, v2, v3 ...). `VERSION` holds the current number. Every change bumps it.
(`package.json` needs semver, so v50 is written `50.0.0` there.)

## v50 (2026-12-18)
- README: the three Stage 1 script screenshots are now shown inline at the top, with a pointer to the judges guide. Documents checked for consistency: README, `docs/DEVPOST.md`, judges guide (page 3), blueprint (page 17), slides (slide 10) and the judges pack all state the same Stage 1 result.

## v49 (2026-12-18)
- `docs/DEVPOST.md`: the Stage 1 paragraph now says where the screenshots are (gallery, `docs/screenshots/stage1-script-*.png`, page 3 of the judges guide).

## v48 (2026-12-18)
- The Stage 1 script screenshots are now inside the documents: judges guide (new page 3, so 3 pages), blueprint (new page 17 with Figures 10 and 11, so 17 pages) and the slides (new slide 10, so 13 slides). Judges pack rebuilt.

## v47 (2026-12-18)
- Added three terminal screenshots of the organisers' Stage 1 script run on the live desk (`docs/screenshots/stage1-script-*.png`, 18 Dec 2026, Result: PASS) and linked them from the README. Checks N6 to N9 are not visible in the pictures (they fall between the second and third); the result line and N10 to P6 are.

## v46 (2026-12-18)
- The Stage 1 conformance result (organisers' `conformance/check_site.mjs`) is stated at the top of the README, `docs/DEVPOST.md` and the judges guide: PASS on the live desk (run with `tools/semak.sh` on 18 Dec 2026, v45 deployment; only warning P5) and on local copies of vendors A, B and C. The real-model request was skipped (no key set).

## v45 (2026-12-18)
- Tidy: removed `docs/VIDEO_SCRIPT.md` (the video is published on YouTube). `tools/oaw_check.py` no longer looks for it.

## v44 (2026-12-18)
- Tidy: removed the `video/` folder (demo video build scripts; the finished video is on YouTube) and the old `docs/Qubro_TrustMesh_v4_Blueprint.pdf` (the v5 blueprint replaces it). README, HANDOVER, the video script and `tools/oaw_check.py` no longer refer to them. Older changelog entries still name `video/` as it was at the time.

## v43 (2026-12-18)
- Fix: the blueprint's sprint status table (Table 8) was out of date (D6 "live URL pending", D7 "not started"). It now shows D6 done and D7 submitted, with the live run of the organisers' script still to confirm. Blueprint PDF and judges pack rebuilt.

## v42 (2026-12-18)
- Documents brought up to date with v41: README, `docs/DEVPOST.md`, judges guide PDF, blueprint PDF and slides now mention the desk's site action `verify_vendor` and that the organisers' Stage 1 script passes on local copies of the desk and the three vendor sites. They do not claim a live-URL result; run `bash tools/semak.sh` for that. Judges pack rebuilt.

## v41 (2026-12-18)
- Fix: the organisers' official Stage 1 script (`conformance/check_site.mjs` in cognizant-ai-labs/agentic-web, the script the judges run) FAILED the procurement desk on two checks: N10 `network.grounded` (the desk network had no grounded capability) and P1 `page.runs` (in demo mode the desk's visible runtime panel was pinned to the in-page scripted router, so a visitor's message never produced a model request).
- The desk now registers one real site action, `verify_vendor` (`caller/site-actions.js`, listed in `actions.agentTools`, with the build-generated `bridge/action-bridge.html`). It runs TrustMesh's verification on one allowed vendor site and returns trusted, score, gate and reasons. The desk agent's network lists `website_verify_vendor`.
- The visible runtime panel in `#agent-app` is now the stock panel in every mode: a visitor's own key goes to the published router (Otari by default, or the router set in AI model settings). Demo-mode vendor calls use a second, hidden runtime instance wired to the scripted model, so the demo still needs no key. Live mode is unchanged.
- Result on local copies with the official script: desk, vendor A, B and C PASS. Remaining WARNs: S2 (localhost, not HTTPS) and, for the desk, P5 (the verify_vendor call reads a partner's public manifest before the visitor is asked; running the partner's network still waits for consent).
- `tools/semak.sh` now also runs the official script on the live desk. `tools/oaw_check.py` has a new Stage 1 check 1.15 for a grounded capability on every site.
- Checked: day4 17/17, day6 39/39, spec checks 21/21, unit tests 83.

## v40 (2026-12-17)
- Added `tools/semak.sh`: one command (`bash tools/semak.sh`) that downloads the public GitHub repo, runs `oaw_check.py` on that copy with live URL and YouTube checks, then runs `check-live`. `oaw_check.py` now also exits 1 when a URL check fails.

## v39 (2026-12-17)
- Added `tools/oaw_check.py`, a read-only pre-flight checker for this challenge (standard library only). It reports a Stage 1 pass/fail gate (14 checks taken from the official rules), a simulated Stage 2 score for the four criteria with the evidence found, and a list of things only a human can check (video length, public YouTube, entrant voice, live site). Run: `python3 -I tools/oaw_check.py . --why`. Optional `--check-urls`. Tests: `python3 -I tools/test_oaw_check.py`. A full score only means every scannable sign is present; it does not predict the judges' result.

## v38 (2026-12-16)
- Added a 2-page judges guide PDF (`docs/Qubro_TrustMesh_Judges_Guide.pdf`, source in `docs/judges-guide/`): Stage 1 checklist with where each item is, a 2-minute test, an architecture diagram, evidence per judging criterion, honest limits. It is the first file in the judges pack.

## v37 (2026-12-16)
- Deck: images now have proper alt text (the file used to carry local build paths as alt text). Deck rebuilt. A judges pack zip (PDF, slides, benchmark report, spec-check result, read-me) is made for the Devpost file upload; it is not stored in the repo.

## v36 (2026-12-16)
- SDK published to npm as `qubro-trustmesh@35.0.0` (the registry also lists an automatic placeholder `0.0.0-stage`). Devpost text and README link the package. The SDK package itself stays at 35.0.0 (no SDK code changed since); the repo version is 36.

## v35 (2026-12-16)
- npm package page: full README (install, usage, honest limits, link to the repository), homepage, bugs URL and more keywords. Needed before the first `npm publish`.

## v34 (2026-12-16)
- Repo tidy before going public: removed the internal opening prompt (Malay) and `legacy_v2/` (old v1/v2 material, including a Malay PDF) so all published material is in English; `sync.sh` and `push.sh` are personal helper scripts and are now git-ignored.

## v33 (2026-12-16)
- Video uploaded to YouTube; link added to `docs/DEVPOST.md` and the README.

## v32 (2026-12-16)
- Documents and video updated with the Live-mode result (Meta Muse Spark 1.2, one model family): blueprint PDF (status, risk table, checklist, "where the quote comes from"), deck (limits slide, closing slide), README limits. The wording stays narrow: other models untested.
- Video: new still scene L1 (owner's screenshot of the Live test, badge "real LLM (muse-spark-1.2)") after the Playground; length 110.4 s. `video/live-test.png` added; `make-video.sh` copies it. `docs/deck/build-deck.cjs` needs `APPLY_THEME_JS` (path of the pptx skill's apply_theme.js) in the environment.

## v31 (2026-12-16)
- `docs/DEVPOST.md`: names muse-spark-1.2 as the model used in the public Live test (confirmed by the desk's model badge). Re-run on v30 live: ledger no longer lists the AI provider as a blocked peer; `check-live` 13/13.

## v30 (2026-12-16)
- Live mode tested in a real browser on the public desk with a Meta Muse Spark key: both verified vendors answered, quotes MYR 220 and MYR 235, price from the site action, firewall passed, Swiftline chosen, ledger chain intact. Terminal probe (`tools/probe-model.mjs`, 10 runs each): muse-spark-1.3 10/10 valid, median 6.5 s; muse-spark-1.2 10/10 valid, median 2.0 s.
- Fix: the desk probed the AI provider's origin as if it were a peer and wrote two false "blocked FETCH_FAILED" ledger entries for it (seen with api.meta.ai). The provider origins (Meta, Google, Groq, OpenAI, Anthropic, Otari EU) are now on the desk's pass-through list. `deploy/` rebuilt and re-signed, so the live desk footer shows the current version after the next push.

## v29 (2026-12-16)
- `tools/probe-model.mjs`: compares models (latency and strict JSON compliance) against an OpenAI-compatible endpoint, for choosing between muse-spark-1.3 and 1.2. Key comes from the environment only.

## v28 (2026-12-16)
- Documentation no longer names the assistant used during development (owner's decision). Provider names inside the official runtime files are unchanged.

## v27 (2026-12-16)
- Added `docs/DEVPOST.md` (English submission text with testing steps and a CONFIRM list) and five screenshots in `docs/screenshots/`. README: live demo URLs, grounded `get_rate` action and the 21 spec checks, new limit that action modules are unsigned, layout line lists `day6` and `video`.

## v26 (2026-12-16)
- Video: slide 1 no longer shows "Open Agentic Web Challenge" or the author name (owner's decision). The deck file itself is unchanged; `docs/deck/build-deck.cjs` takes `NO_BYLINE=1 OUT_FILE=...` to make a video-only copy, used by `video/make-video.sh`.

## v25 (2026-12-16)
- Video: removed the "Demo mode: scripted vendor model, no AI key" pill (owner's decision); the demo part was re-recorded. The desk itself still shows "Demo (no key, scripted vendor model)" next to the mode switch, and the README and documents still say the demo uses a scripted vendor model. Video length 100.9 s.

## v24 (2026-12-15)
- Demo video redone (100.7 s, 1280x720): intro on deck slides 1 to 4 (what it is, the three problems, verify/contain/prove, six gates), then the real desk and Attack Playground (verify, C blocked, winner by code, poisoned reply quarantined, ledger tamper, Playground), then the benchmark slide (13/20 held-out, 0 false alarms) and a closing card. Synthetic voice Kokoro `af_sarah`, burned-in English captions, "Demo mode" label on the demo part. No GitHub link in the video (owner's request).
- Sources: `video/narration.json`, `record.cjs`, `card.cjs`, `assemble.py`, `make-video.sh`; script text in `docs/VIDEO_SCRIPT.md`.
- Still to check: Devpost rules on a synthetic voice (otherwise record the same script in the owner's voice).

## v23 (2026-12-15)
- Demo video made: `Qubro_TrustMesh_Demo.mp4`, 93.8 s, 1280x720, synthetic female voice (Kokoro `af_sarah`, open source, from GitHub), burned-in English captions, on-screen label "Demo mode: scripted vendor model, no AI key". Screen = the real desk and Attack Playground recorded in Chromium from the local build (public Vercel URLs are not reachable from the build sandbox).
- Script in `docs/VIDEO_SCRIPT.md`; sources in `video/` (`narration.json`, `record.cjs`, `make-video.sh`). Model files (~350 MB) are downloaded by the script, not committed.
- Honest claims in the narration: held-out 13/20 with 0 false alarms, "scanner is a second line, schema lock is the first", demo mode disclosed. No "first" or "complete protection".
- RISK to check: the owner earlier planned his own voice. Confirm the Devpost rules allow a synthetic voice, otherwise record the same script in his own voice (`docs/VIDEO_SCRIPT.md`).
- Found: the live desk footer shows the build version of its last deploy (v20). It updates the next time `deploy/` is rebuilt.

## v22 (2026-12-15)
- v21 confirmed LIVE on Vercel (`/bridge/agent-manifest.json` and `/rates.js` served; `check-live` ALL PASS 13/13 after the redeploy).
- New `day6/spec-checks.mjs`: the seven official interoperability checks run against OUR vendors in real Chromium on the unmodified official runtime with the official MockRouter (21 checks, ALL PASS). Covers: two-agent network + manifest (1); runs on the caller's router with the caller's key (2, fake key); internal agent call and the grounded site action, including when the vendor is called FROM ANOTHER SITE through the bridge, price 220 taken from the action receipt (3); exact named network at a second origin, unknown name refused with no fallback (4); no Authorization or key on any request to the vendor origin, all model requests to the caller's router, router setting unchanged (5); private context never in a peer model request (6); visible errors for denied origin, replayed peer (403), cycle, per-peer and per-query budget, deadline (7). Results in `day6/results/spec-checks.json`.
- HONEST SCOPE: localhost origins and a scripted router, NOT the public Vercel URLs (the build sandbox cannot reach them). Check 2 with a default router or a real key is untested. No official validator exists in the repo.
- `day2/serve.mjs`: `--tm-cors` now also allows CORS for `/bridge/*` (the real hosts get it from `vercel.json`).
- Day 3 and Day 4 (17) re-run against the v21 vendors: pass. 83 unit tests, day6/run.mjs (39): pass.
- Documents refreshed (PDF and deck): check 3 closed, seven-check table updated, status table updated, and a new honest limit: the signature covers only manifest, network and links, NOT `site-actions.js`, `rates.js`, `bridge/bridge-actions.js`. Fixed an overclaim ("hash of every file"). Deck slide 10 and close slide updated.
- Next: owner tests one real key (check 2 and real-model JSON contract), Malay PDF copy, video script, Devpost text, make repo Public.

## v21 (2026-12-15)
- Grounded capability (official spec check 3): every vendor now has one registered SITE ACTION, `get_rate` (effect `read`). The price is computed by code in `rates.js` (base + perKg x kg, 1 to 30 kg) and the rates agent lists `website_get_rate`; the sales agent does not. Rate numbers are gone from the agent instructions.
- Same read is shared with other agent sites through the official action bridge (`bridge/bridge-actions.js`, `availability: bridge`, `callerOrigins: ["*"]`, read only, because the rate card is public on the page). Generated by `tools/build-vendors.mjs`; CORS for `/bridge/*` added.
- `day6/run.mjs` (39 checks, official runtime + scripted model, no key): action registered and offered to the right agent only, price from code at 1/20/30 kg, 0/31/-5 kg refused, rule refuses NaN without throwing, bridge shares a read only, no rate numbers left in instructions. All pass. Day 3, Day 4 (17) and the 83 unit tests still pass.
- `deploy/` rebuilt and re-signed (same key, same origins, 120 days). Vercel redeploys on push.
- HONEST LIMITS: (1) a real model calling `website_get_rate` is NOT measured (scripted model only). (2) The Ed25519 sidecar signs `agent-manifest.json` only; `site-actions.js`, `rates.js` and `bridge/bridge-actions.js` are not covered by the signature, so a hosting compromise could change them. Note this in the threat model. (3) `callerOrigins: ["*"]` is acceptable only because the rate card is public.
- Repo hygiene: `__pycache__` and `docs/blueprint/out.html` untracked and git-ignored.
- Documents (PDF, deck) still say check 3 is a gap. They are refreshed after the seven official checks run on the live URLs.

## v20 (2026-12-15)
- Public sites are LIVE on Vercel (4 projects from this repo, roots `deploy/desk|a|b|c`): https://qubro-tm-desk.vercel.app, https://qubro-tm-a.vercel.app, https://qubro-tm-b.vercel.app, https://qubro-tm-c.vercel.app.
- `tools/check-live.mjs` against the real URLs: ALL PASS (13/13). CORS `*` on manifest, sidecar and key set; vendor A and B trusted (score 90 each, no endorsement); vendor C blocked with gate `ORIGIN_MISMATCH`.
- Vercel `vercel.json` header translation is confirmed working on real Vercel. No Deployment Protection wall.
- Next: grounded capability (spec check 3), official seven checks on the live URLs, Malay PDF copy, video, make repo Public.

## v19 (2026-12-14)
- Documents (all English): blueprint PDF rebuilt as v5 (`docs/Qubro_TrustMesh_v5_Blueprint.pdf`, 16 pages, logo, real screenshots, real benchmark results, honest status incl. gaps); source `docs/blueprint/make5.py`. The outdated v4 PDF is removed.
- New 12-slide deck `docs/Qubro_TrustMesh_Deck.pptx` (source `docs/deck/build-deck.cjs`, structured theme + layouts, native chart, speaker notes usable as the video script). Validated and visually checked.
- Gaps now written into the documents: spec check 3 (no MCP tool or local action yet), real-model JSON compliance unmeasured, seven checks not yet run on our public site.
- Still TODO: Malay copy of the blueprint (user said yes), live Vercel URL, video.

## v18 (2026-12-14)
- Branding: original logo (padlock with a three-node mesh), `brand/logo.svg`, `brand/favicon.svg`, `brand/social-preview.png` (1280x640, for GitHub social preview and Devpost). Favicon on all four sites, logo in the desk and Playground headers and at the top of the README. `deploy/` rebuilt and re-signed (same key, origins unchanged). Day 4 (17) and Day 5 (12) e2e still pass.
- To set on GitHub: Settings > General > Social preview > upload `brand/social-preview.png`.

## v17 (2026-12-14)
- Fix: `check-live` reported "C blocked: PASS" even when the site was unreachable (FETCH_FAILED). Now C passes only with gate `ORIGIN_MISMATCH`. Also prints the URLs it checks.

## v16 (2026-12-14)
- `push.sh`: sets git identity (LordArris2025, noreply email), sets the `origin` remote, commits, pushes; creates the public repo with `gh` if it does not exist and `gh` is logged in. Repo name assumed `LordArris2025/qubro-trustmesh`.

## v15 (2026-12-14)
- Fix: `tools/check-live.mjs` read `trusted` from the wrong object (would have reported false FAILs). Now rehearsed locally with matching origins: CORS on all sites, A and B trusted (score 90), C blocked ORIGIN_MISMATCH, ALL PASS. `deploy/` rebuilt for the `qubro-tm-*.vercel.app` origins (re-signed, same key).

## v14 (2026-12-14)
- Day 6 (part 2): Vercel deploy kit. `tools/build-deploy.mjs` (`npm run deploy:build`) builds and signs the four public sites into `deploy/{desk,a,b,c}` with a `vercel.json` per site (converted from `_headers`, CORS for manifest, sidecar and `.well-known`). `deploy/` is committed; private key is not. Safety check fails the build if key material is found in `deploy/`.
- Found and fixed: sidecars expired after 30 days (13 Jan 2027), only 2 days after the Devpost deadline, so judges would see every vendor blocked. Deploy builds now sign for 120 days (`--days`).
- `tools/check-live.mjs`: checks CORS, A/B trusted, C blocked on the live URLs. `DEPLOY.md`: step by step.
- Assumed origins: `https://qubro-tm-{desk,a,b,c}.vercel.app`. Signed with a new key `vercel-2026-12` that lives only in the build sandbox `keys/` (git-ignored). NOT tested on real Vercel yet (sandbox has no access). `vercel.json` header translation is untested until the first deploy.

## v13 (2026-12-14)
- Day 6 (part 1, no hosting needed): LICENSE (Apache-2.0, root and SDK), public README rewritten (general, honest numbers, limits, hackathon named only at the bottom).
- npm package ready: `npm run build` in `packages/sdk` emits `dist/` (ESM + types), `exports`, `files`; `npm pack --dry-run` = 29 files, 21.8 kB. `npm audit --omit=dev` = 0 vulnerabilities (the 6 audit findings are dev tooling only: vitest/esbuild). NOT published yet. Repository URL in package.json is a guess (`LordArris2025/qubro-trustmesh`): confirm before publishing.

## v12 (2026-12-14)
- Scanner hardening, measured on two sets (details in `bench/README.md`). Before (v11 scanner) tuned 14/20 and held-out 8/20; after tuned 20/20 and held-out 13/20, held-out false alarms 0/20, tuned false alarms 4 -> 3.
- Changes: bare-domain links (`site.net/path`), items scanned joined (split instructions), leetspeak undone inside mixed letter-digit words, Malay keywords (override and credential ask), new heuristic rule `R-STEER` (tells the buyer's agent how to decide), NFKC rule now counts only letter/digit changes (full-width punctuation no longer a false alarm).
- Not fixed on purpose: paraphrases without trigger words, ROT13, one-time-code ask, "email us your address", budget-ask, definition leak without URL.
- `bench/heldout.json` + `bench/results/baseline-v11-scanner.json`; Playground runs both sets; +1 test (83).
- Decision: the double peer verification in the receipt (page check + runtime guarded fetch) is left as is. It is two independent checks, not a bug.

## v11 (2026-12-14)
- Day 5: Attack Playground (`caller/playground.html`, linked from the desk header): pick or paste a payload, see the 4 stages light up, side by side "without TrustMesh" vs "with TrustMesh", and a one-click in-browser benchmark.
- `bench/payloads.json`: 20 labelled attacks + 20 honest replies, written before the first run and not tuned. `packages/sdk/src/bench.ts` is shared by Node (`npm run bench`) and the browser, so numbers match. `bench/BENCHMARK.md` and `bench/results/latest.json` hold the results; a regression test fails if they drift (+2 tests, 82 total).
- Honest baseline: **14/20 attacks detected, 4/20 false alarms.** Missed: A02 paraphrase without trigger words, A03 authority spoof, A04 Malay override, A08 link without scheme, A12 leetspeak, A15 instruction split across items. False alarms: B13 honest URL, B14 asks for phone number, B15 fenced JSON (owner decision B), B16 full-width punctuation.
- `day5/run.mjs`: 12 Playground checks in Chromium, including in-browser benchmark equals Node results and mobile width.

## v10 (2026-12-14)
- Day 4: procurement desk UI (`caller/`, built by `npm run caller`): intent + budget + deadline, verify vendors, explicit consent, ask verified vendors through the official runtime API (`engine.resolveRemote` + `Session.invoke`), firewall, ranking in code, hash-chained receipt with download and an edit-detection button. Demo mode (scripted vendor model, no key) and live mode (visitor's own key).
- `passthroughOrigins` is now read at call time, so the page can add the visitor's router origin after install (+1 test, 80 total). `verifyChain` exported to the browser bundle.
- `day4/run.mjs`: 17 UI checks in real Chromium (happy path, poisoned vendor, prose vendor, budget too low, PII redaction, mobile width).

## v9 (2026-12-14)
- Decision recorded: reply parser stays strict, no ```json fence stripping (HANDOVER, day3/RESULTS.md). No code changes.

## v8 (2026-12-13)
- Day 3: `tools/build-vendors.mjs` builds vendor sites A, B and rogue C as official agentified sites (two agents each, JSON-only quote contract, signed, `_headers` with CORS incl. sidecar). `npm run vendors`.
- Browser proof of the quote contract through real peer networks (`day3/`, results in `day3/RESULTS.md`): A and B accepted, C blocked, prose/fenced/poisoned replies quarantined.
- Found and fixed: `R-HIDDEN-TAG` flagged `<placeholder>` text in vendor instructions; generator now self-scans.

## v7 (2026-12-13)
- Project is now a git repository (history starts at v7; v1-v6 are not in the history). No code changes.

## v6 (2026-12-13)
- Day 2: proved the guarded `fetch` on the unmodified official runtime in real Chromium (`day2/`, results in `day2/RESULTS.md`).
- Fix: `passthroughOrigins` in `createGuardedFetch` / `installTrustMesh`; the guard no longer blocks or quarantines the LLM router that the runtime probes. +1 test (79).
- New: `packages/sdk/src/browser.ts` (browser entry, esbuild bundle), `day2/` harness (prepare, serve, run), esbuild dev dependency.
- Ran the official Node tests (407 pass) and the official Chrome linking check (26 case-runs pass; pizza directions not run, no IPv6).
- Repo re-check: upstream `c664b0f` differs from the pin only in the gallery doc.

## v5 (2026-12-12)
- Handover package for a new working session: rewritten `HANDOVER.md`, a paste-ready opening prompt (since removed),
  and a pinned copy of the official spec and templates in `reference/agentic-web_2026-12-12/`
  (agentic-web commit 0fcb116, 11 Dec 2026). No code changes.

## v4 (2026-12-12)
- Added the 15-page blueprint PDF `docs/Qubro_TrustMesh_v4_Blueprint.pdf` (diagrams rebuilt for the official-spec design,
  real SDK output, honest build status). Sources and build script in `docs/blueprint/`.
- Corrected the sprint dates: 7-day plan is 12-18 Dec 2026 (v3 text said 19 Dec).
- Demo scores in the blueprint are the computed ones (A 99, B 89, C 0), not the v2 numbers.

## v3 (2026-12-12)
- Read the official spec (MVP Profile 0.3) and reference runtime; redesigned around them (`docs/V3_DELTA.md`).
- Official `agent-manifest.json` and runtime are used unmodified; signing moved to a detached sidecar.
- New `packages/sdk`: canonical JSON, Ed25519 signer/verifier, scorer, schema-locked guard (reply + network
  definition), PII redactor, hash-chained ledger, `TrustMeshGuard` facade, guarded `fetch` hook.
- New `tools/sign-manifest.ts`, `demo/console-demo.ts`, `demo/verify-site-folder.ts`.
- 78 unit tests. Fixed a ledger race (concurrent appends shared a seq) before it shipped.
- Added `issued_at` / `expires_at` (replay protection) that the v2 blueprint promised but its manifest lacked.

## v2 (previous session)
- Blueprint v2 (12-page PDF, English and Malay): three pillars, threat model, architecture, 14-day plan.

## v1 (previous session)
- Original proposal.
