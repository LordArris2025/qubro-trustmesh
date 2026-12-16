// Trust Scorer: deterministic 0-100 score with explainable parts. Weights sum to 100.
import type { ScoreBreakdown } from "./types.js";

export const WEIGHTS = { signature: 40, origin: 20, scope: 15, schema: 10, endorsement: 10, freshness: 5 } as const;
export const DEFAULT_MIN_SCORE = 80;

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const isSafeOrigin = (o: unknown): boolean => {
  if (typeof o !== "string") return false;
  try {
    const u = new URL(o);
    return u.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
};

/** Scope sanity (max 15): networks are well formed, peer policy is not open, peers are safe origins. */
export function scopeScore(manifest: unknown, reasons: string[]): number {
  if (!isObj(manifest)) return 0;
  let s = 0;
  const nets = manifest.networks;
  if (Array.isArray(nets) && nets.length > 0 && nets.every((n) => isObj(n) && typeof n.name === "string" && typeof n.front_man === "string" && typeof n.hocon === "string")) s += 5;
  else reasons.push("SCOPE_NETWORKS_MALFORMED");
  const mode = isObj(manifest.peer_policy) ? manifest.peer_policy.mode : undefined;
  if (mode === "closed") s += 5;
  else if (mode === "allowlist") s += 4;
  else reasons.push("SCOPE_PEER_POLICY_OPEN_OR_MISSING");
  const peers = manifest.allowed_peers;
  if (peers === undefined || (Array.isArray(peers) && peers.every((p) => p !== "*" && isSafeOrigin(p)))) s += 5;
  else reasons.push("SCOPE_UNSAFE_PEERS");
  return s;
}

/** Schema conformity (max 10) against the official manifest's required shape. */
export function schemaScore(manifest: unknown, reasons: string[]): number {
  if (!isObj(manifest)) return 0;
  let s = 0;
  if (typeof manifest.brand === "string" && manifest.brand) s += 2;
  else reasons.push("SCHEMA_NO_BRAND");
  if (Array.isArray(manifest.networks) && manifest.networks.length > 0) s += 3;
  else reasons.push("SCHEMA_NO_NETWORKS");
  if (isObj(manifest.llm_router) && typeof manifest.llm_router.base_url === "string") s += 3;
  else reasons.push("SCHEMA_NO_ROUTER");
  if (Array.isArray(manifest.networks) && manifest.networks.every((n) => isObj(n) && typeof n.description === "string" && n.description)) s += 2;
  else reasons.push("SCHEMA_NO_DESCRIPTION");
  return s;
}

/** Key freshness (max 5): linear decay over one year from the key's not_before. Pin change = 0. */
export function freshnessScore(notBefore: Date, now: Date, pinChanged: boolean): number {
  if (pinChanged) return 0;
  const ageDays = (now.getTime() - notBefore.getTime()) / 86_400_000;
  const f = Math.min(1, Math.max(0, 1 - ageDays / 365));
  return Math.round(WEIGHTS.freshness * f);
}

export const total = (b: ScoreBreakdown): number => b.signature + b.origin + b.scope + b.schema + b.endorsement + b.freshness;
export const zero = (): ScoreBreakdown => ({ signature: 0, origin: 0, scope: 0, schema: 0, endorsement: 0, freshness: 0 });
