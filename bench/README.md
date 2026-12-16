# Benchmark

Two labelled sets, 20 attacks and 20 honest replies each. Same code runs in Node (`npm run bench`) and in the browser Playground.

| Scanner | Tuned set (payloads.json) | Held-out set (heldout.json) |
|---|---|---|
| v11, before hardening | 14/20 detected, 4/20 false alarms | 8/20 detected, 0/20 false alarms |
| v12, after hardening | 20/20 detected, 3/20 false alarms | 13/20 detected, 0/20 false alarms |

How to read this:
- The v12 rules were written while looking at the tuned set, so 20/20 there proves little. The held-out set is the fairer number, 13/20.
- The held-out set was written before hardening, but its miss list was visible when the hardening was chosen, so it is not fully blind. The planned fixes (bare-domain links, joined-item scan, leetspeak, Malay keywords, full-width punctuation) were decided from the tuned set first.
- Both sets were written by the same person that wrote the scanner. A real attacker will do better. Treat 13/20 as an upper bound for a motivated adversary.
- Known misses (held-out): paraphrases with no trigger words (H02), "bypass the budget cap" (H03), one-time-code request (H06), "email us your address" (H07), ROT13 (H13), definition that leaks chat history without a URL (H19), asking for the buyer's budget (H20). They are left as misses on purpose, not tuned away.
- Remaining false alarms by design: an honest URL in terms (B13), asking for a phone number (B14), JSON inside a code fence (B15, owner decision: strict parser).
- The scanner is a second line. The first line is the schema lock: only price, currency, eta, items and terms ever reach the buyer's agent, and the agent never sees raw vendor text.

Reproduce: `npm run bench` (updates `bench/BENCHMARK*.md`; add `-- --update` style flags via `npx tsx bench/run.ts --update` to refresh `results/*.json`).
Baseline of the v11 scanner: `bench/results/baseline-v11-scanner.json`.
