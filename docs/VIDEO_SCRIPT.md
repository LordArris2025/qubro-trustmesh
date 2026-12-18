# Demo video script (about 100 s)

Voice: Kokoro `af_sarah` (synthetic, open source). Structure: intro on deck slides 1 to 4, live demo on the real desk and Attack Playground in demo mode, benchmark slide 9, closing card. The video does not show the GitHub link.

**I1** (10.5 s, still)

Qubro TrustMesh, a padlock for AI agents. A trust layer that runs in your browser, on top of the official Agentic Web runtime, which we never modify.

**I2** (10.2 s, still)

Soon, your agent will talk to strangers. Anyone can claim to be a vendor. A reply can hijack your agent. Even the network file is untrusted input.

**I3** (15.4 s, still)

TrustMesh does three things. Verify who: a signed file is checked in your browser. Contain what: only five typed fields can reach your agent, and free text is scanned. Prove it: an attack playground, and a benchmark that shows its misses.

**I4** (8.9 s, still)

Every request passes six gates, and each step goes into a hash-chained ledger. Ranking is plain code. No model reads vendor text.

**D1** (11.6 s, demo)

Here is the procurement desk. We verify three vendors. Swiftline and Harbor check out. Cheapo Cargo copied another site's signature, so it is blocked before its agent ever runs.

**D2** (5.3 s, demo)

Swiftline wins at two hundred twenty ringgit, chosen by code from typed fields.

**D3** (9.5 s, demo)

But signed does not mean safe. Here, Harbor's reply hides an instruction in the terms field. TrustMesh quarantines it, and the winner stays the same.

**D4** (3.6 s, demo)

Edit one ledger entry, and the chain visibly breaks.

**D5** (5.3 s, demo)

In the Attack Playground, you can fire your own injection and see which stage stops it.

**L1** (9.5 s, still: owner's screenshot of the Live-mode test, the Live-mode test screenshot)

We also ran it live with a real model, Meta Muse Spark 1.2. Both vendors answered in the strict format, and the firewall accepted both.

**C1** (11.9 s, still)

We publish the benchmark with the misses. On a test set written before hardening, we catch thirteen of twenty, with no false alarms. The scanner is a second line. The schema lock is the first.

**C2** (8.9 s, card)

It is open source under Apache 2.0, and runs on static hosting. Qubro TrustMesh. A padlock for AI agents.
