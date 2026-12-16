// Shared types. The signed sidecar is a TrustMesh extension; it never modifies the official
// agent-manifest.json (MVP Profile 0.3), so a manifest stays valid for the official validator.

export type ArtifactFormat = "json" | "text";

export interface ArtifactEntry {
  sha256: string;
  format: ArtifactFormat;
  role: "manifest" | "network" | "links" | "other";
}

/** /agent-manifest.sig.json: detached signature next to the official manifest. */
export interface SignatureSidecar {
  trustmesh_version: 1;
  origin: string;
  kid: string;
  alg: "Ed25519";
  issued_at: string; // ISO 8601
  expires_at: string; // ISO 8601
  /** Paths relative to the site base, e.g. "agent-manifest.json", "./guesthouse.network.json". */
  artifacts: Record<string, ArtifactEntry>;
  signature: string; // base64url over canonicalize(sidecar without "signature")
}

export type SidecarPayload = Omit<SignatureSidecar, "signature">;

/** /.well-known/trustmesh-keys.json */
export interface KeySet {
  keys: PublicKeyEntry[];
}

export interface PublicKeyEntry {
  kid: string;
  alg: "Ed25519";
  public_key: string; // base64url, raw 32 bytes
  not_before: string;
  not_after: string;
}

export interface PinStore {
  get(origin: string): Promise<string | undefined>;
  set(origin: string, fingerprint: string): Promise<void>;
}

export class MemoryPinStore implements PinStore {
  private m = new Map<string, string>();
  async get(origin: string) {
    return this.m.get(origin);
  }
  async set(origin: string, fp: string) {
    this.m.set(origin, fp);
  }
}

export type GateCode =
  | "NO_SIGNATURE"
  | "NO_KEYS"
  | "UNKNOWN_KID"
  | "KEY_NOT_VALID"
  | "BAD_SIGNATURE"
  | "ORIGIN_MISMATCH"
  | "SIGNATURE_EXPIRED"
  | "ARTIFACT_TAMPERED"
  | "ARTIFACT_MISSING"
  | "NETWORK_INJECTION"
  | "QUARANTINED_EARLIER"
  | "FETCH_FAILED";

export interface ScoreBreakdown {
  signature: number; // max 40
  origin: number; // max 20
  scope: number; // max 15
  schema: number; // max 10
  endorsement: number; // max 10
  freshness: number; // max 5
}

export interface Finding {
  rule: string;
  path: string;
  excerpt: string;
}

export interface TrustVerdict {
  origin: string;
  trusted: boolean;
  score: number;
  breakdown: ScoreBreakdown;
  gate?: GateCode;
  reasons: string[];
  warnings: string[];
  kid?: string;
  findings: Finding[];
}
