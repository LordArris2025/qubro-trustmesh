// Manifest Verifier. Proves: the artifacts were signed by the holder of the key served from the
// SAME origin they were fetched from, and were not altered. Does NOT prove the vendor is honest.
import { artifactDigest, canonicalize, utf8 } from "./canonical.js";
import { inspectNetworkDefinition } from "./guard.js";
import { DEFAULT_MIN_SCORE, WEIGHTS, freshnessScore, schemaScore, scopeScore, total, zero } from "./scorer.js";
import { verifyBytes } from "./sign.js";
import { MemoryPinStore } from "./types.js";
import type { ArtifactEntry, Finding, GateCode, KeySet, PinStore, SidecarPayload, SignatureSidecar, TrustVerdict } from "./types.js";

export interface VerifyOptions {
  fetch?: typeof fetch;
  now?: () => Date;
  pins?: PinStore;
  minScore?: number;
  /** Optional MIT NANDA index lookup. Worth 10 points when it returns true. */
  endorsement?: (origin: string) => Promise<boolean> | boolean;
  isQuarantined?: (origin: string) => boolean;
}

export interface VerifiedEndpoint {
  verdict: TrustVerdict;
  base: string;
  manifestUrl: string;
  /** Exact manifest text that was verified; serve this to the runtime to avoid TOCTOU. */
  manifestText?: string;
  /** Absolute artifact URL -> signed digest. */
  artifacts: Map<string, ArtifactEntry>;
}

const CLOCK_SKEW_MS = 5 * 60_000;

class Gate extends Error {
  constructor(public code: GateCode, public detail: string, public findings: Finding[] = []) {
    super(`${code}: ${detail}`);
  }
}

export async function verifyEndpoint(baseUrl: string, opts: VerifyOptions = {}): Promise<VerifiedEndpoint> {
  const f = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const now = (opts.now ?? (() => new Date()))();
  const pins = opts.pins ?? new MemoryPinStore();
  const minScore = opts.minScore ?? DEFAULT_MIN_SCORE;
  const base = baseUrl.replace(/\/+$/, "");
  const origin = new URL(base).origin;
  const manifestUrl = `${base}/agent-manifest.json`;
  const artifacts = new Map<string, ArtifactEntry>();

  const blocked = (g: Gate): VerifiedEndpoint => ({
    base,
    manifestUrl,
    artifacts: new Map(),
    verdict: {
      origin,
      trusted: false,
      score: 0,
      breakdown: zero(),
      gate: g.code,
      reasons: [g.code, g.detail],
      warnings: [],
      findings: g.findings,
    },
  });

  // Same-origin fetch: a redirect to another origin is an origin-binding failure.
  const sameOriginText = async (url: string, onMissing: GateCode): Promise<string> => {
    let res: Response;
    try {
      res = await f(url, { credentials: "omit" });
    } catch (e) {
      throw new Gate("FETCH_FAILED", `${url}: ${(e as Error).message}`);
    }
    if (res.url && new URL(res.url).origin !== origin) throw new Gate("ORIGIN_MISMATCH", `redirected off-origin: ${res.url}`);
    if (!res.ok) throw new Gate(onMissing, `${url} -> HTTP ${res.status}`);
    return res.text();
  };

  try {
    if (opts.isQuarantined?.(origin)) throw new Gate("QUARANTINED_EARLIER", "peer was quarantined earlier in this session");

    const manifestText = await sameOriginText(manifestUrl, "FETCH_FAILED");
    const sidecarText = await sameOriginText(`${base}/agent-manifest.sig.json`, "NO_SIGNATURE");

    let sidecar: SignatureSidecar;
    let manifest: unknown;
    try {
      sidecar = JSON.parse(sidecarText) as SignatureSidecar;
      manifest = JSON.parse(manifestText);
    } catch {
      throw new Gate("BAD_SIGNATURE", "manifest or sidecar is not valid JSON");
    }
    if (sidecar.trustmesh_version !== 1 || sidecar.alg !== "Ed25519" || typeof sidecar.signature !== "string") throw new Gate("BAD_SIGNATURE", "unsupported sidecar format");

    // Origin binding (hard gate)
    if (sidecar.origin !== origin) throw new Gate("ORIGIN_MISMATCH", `signed for ${sidecar.origin}, fetched from ${origin}`);

    // Key from the SAME origin
    const keysText = await sameOriginText(`${origin}/.well-known/trustmesh-keys.json`, "NO_KEYS");
    let keySet: KeySet;
    try {
      keySet = JSON.parse(keysText) as KeySet;
    } catch {
      throw new Gate("NO_KEYS", "key set is not valid JSON");
    }
    const key = keySet.keys?.find((k) => k.kid === sidecar.kid && k.alg === "Ed25519");
    if (!key) throw new Gate("UNKNOWN_KID", sidecar.kid);
    const notBefore = new Date(key.not_before);
    if (now < notBefore || now > new Date(key.not_after)) throw new Gate("KEY_NOT_VALID", `key ${key.kid} outside validity window`);

    // Signature (hard gate)
    const { signature, ...payload } = sidecar;
    const ok = await verifyBytes(key.public_key, signature, utf8(canonicalize(payload as SidecarPayload)));
    if (!ok) throw new Gate("BAD_SIGNATURE", "Ed25519 verification failed");

    // Replay window (hard gate)
    const issued = new Date(sidecar.issued_at).getTime();
    const expires = new Date(sidecar.expires_at).getTime();
    if (Number.isNaN(issued) || Number.isNaN(expires) || now.getTime() > expires || now.getTime() + CLOCK_SKEW_MS < issued) throw new Gate("SIGNATURE_EXPIRED", `valid ${sidecar.issued_at} .. ${sidecar.expires_at}`);

    // Artifact digests (hard gate)
    const abs = (p: string) => new URL(p, `${base}/`).href;
    const signed = new Map<string, ArtifactEntry>();
    for (const [p, e] of Object.entries(sidecar.artifacts)) signed.set(abs(p), e);

    const mEntry = signed.get(abs("agent-manifest.json"));
    if (!mEntry) throw new Gate("ARTIFACT_MISSING", "manifest is not covered by the signature");
    if ((await artifactDigest(manifestText, "json")) !== mEntry.sha256) throw new Gate("ARTIFACT_TAMPERED", "agent-manifest.json digest mismatch");
    artifacts.set(manifestUrl, mEntry);

    const declared = Array.isArray((manifest as { networks?: unknown })?.networks) ? ((manifest as { networks: { hocon?: unknown }[] }).networks) : [];
    for (const n of declared) {
      if (typeof n.hocon !== "string" || !signed.has(abs(n.hocon))) throw new Gate("ARTIFACT_MISSING", `network ${String(n.hocon)} is not signed`);
    }

    const findings: Finding[] = [];
    for (const [url, entry] of signed) {
      if (url === manifestUrl) continue;
      let text: string;
      try {
        const res = await f(url, { credentials: "omit" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        text = await res.text();
      } catch (e) {
        throw new Gate("ARTIFACT_MISSING", `${url}: ${(e as Error).message}`);
      }
      let digest: string;
      try {
        digest = await artifactDigest(text, entry.format);
      } catch {
        throw new Gate("ARTIFACT_TAMPERED", `${url} is not valid ${entry.format}`);
      }
      if (digest !== entry.sha256) throw new Gate("ARTIFACT_TAMPERED", `${url} digest mismatch`);
      artifacts.set(url, entry);
      if (entry.role === "network" && entry.format === "json") findings.push(...inspectNetworkDefinition(JSON.parse(text)).findings);
    }
    if (findings.length) throw new Gate("NETWORK_INJECTION", `${findings.length} suspicious string(s) in peer network definition`, findings);

    // TOFU key pinning
    const fingerprint = `${key.kid}:${key.public_key}`;
    const pinned = await pins.get(origin);
    const warnings: string[] = [];
    let pinChanged = false;
    if (pinned === undefined) await pins.set(origin, fingerprint);
    else if (pinned !== fingerprint) {
      pinChanged = true;
      warnings.push("KEY_CHANGED_SINCE_FIRST_USE");
    }

    // Score
    const reasons = ["SIG_VALID", "ORIGIN_BOUND", "ARTIFACTS_MATCH"];
    const breakdown = zero();
    breakdown.signature = WEIGHTS.signature;
    breakdown.origin = WEIGHTS.origin;
    breakdown.scope = scopeScore(manifest, reasons);
    breakdown.schema = schemaScore(manifest, reasons);
    breakdown.endorsement = opts.endorsement && (await opts.endorsement(origin)) ? WEIGHTS.endorsement : 0;
    breakdown.freshness = freshnessScore(notBefore, now, pinChanged);
    const score = total(breakdown);
    if (score < minScore) reasons.push(`SCORE_BELOW_THRESHOLD_${minScore}`);

    return {
      base,
      manifestUrl,
      manifestText,
      artifacts,
      verdict: { origin, trusted: score >= minScore, score, breakdown, reasons, warnings, kid: key.kid, findings: [] },
    };
  } catch (e) {
    if (e instanceof Gate) return blocked(e);
    throw e;
  }
}
