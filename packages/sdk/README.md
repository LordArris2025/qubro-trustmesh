# qubro-trustmesh

**A padlock for AI agents.** A browser-native trust layer for agentic websites: check who a peer agent is before it runs, and contain what it sends back. WebCrypto only, no runtime dependencies, static hosting only.

- **Signed manifests:** Ed25519 detached signature next to a site's `agent-manifest.json` (the manifest is not modified), origin binding, expiry, artifact digests.
- **Schema-locked reply firewall:** a peer can only fill `price`, `currency`, `eta`, `items`, `terms`. Free text is scanned, unknown fields are dropped.
- **PII redaction** on everything sent out, and a **hash-chained evidence ledger** you can export and re-verify.

## Install

```bash
npm install qubro-trustmesh
```

## Use

```ts
import { TrustMeshGuard, createGuardedFetch } from "qubro-trustmesh";

const guard = new TrustMeshGuard({ minTrustScore: 80 });

// Install before the official agentic-web runtime starts: every peer it loads is verified.
globalThis.fetch = createGuardedFetch(guard, { pageOrigin: location.origin });

// Or call it directly
const verdict = await guard.verifyEndpoint("https://vendor-a.example");
if (!verdict.trusted) return;
const reply = await guard.inspectInbound(rawPeerReply, { origin: "https://vendor-a.example", maxPrice: 250 });
```

## Honest limits

- A valid signature proves control of a domain, not honesty.
- The rule scan is a second line, not a complete injection detector: on a held-out set it caught 13 of 20 attacks with 0 false alarms. The schema lock is the first line.
- The signature covers the manifest, network and links files only; site action code is not signed.
- Live mode was tested with one model family (Meta Muse Spark 1.2). Other models are untested.

Source, demo, benchmark and the signer tool: https://github.com/LordArris2025/qubro-trustmesh

Apache-2.0
