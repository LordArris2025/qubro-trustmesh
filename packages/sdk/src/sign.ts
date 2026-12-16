// Pure signing helpers (browser-safe). File IO lives in tools/sign-manifest.ts.
import { artifactDigest, b64urlDecode, b64urlEncode, canonicalize, utf8 } from "./canonical.js";
import type { ArtifactFormat, KeySet, PublicKeyEntry, SidecarPayload, SignatureSidecar } from "./types.js";

export interface GeneratedKey {
  kid: string;
  privateJwk: JsonWebKey;
  publicKey: string; // base64url raw
}

export async function generateKey(kid: string): Promise<GeneratedKey> {
  const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { kid, privateJwk, publicKey: b64urlEncode(raw) };
}

export function keySetFor(entries: PublicKeyEntry[]): KeySet {
  return { keys: entries };
}

export interface SignInput {
  origin: string;
  kid: string;
  privateJwk: JsonWebKey;
  issuedAt: Date;
  expiresAt: Date;
  /** path -> content. */
  artifacts: Record<string, { content: string; format: ArtifactFormat; role: "manifest" | "network" | "links" | "other" }>;
}

export function signingBytes(payload: SidecarPayload): Uint8Array {
  return utf8(canonicalize(payload));
}

export async function signSidecar(input: SignInput): Promise<SignatureSidecar> {
  const artifacts: SidecarPayload["artifacts"] = {};
  for (const [path, a] of Object.entries(input.artifacts)) {
    artifacts[path] = { sha256: await artifactDigest(a.content, a.format), format: a.format, role: a.role };
  }
  const payload: SidecarPayload = {
    trustmesh_version: 1,
    origin: new URL(input.origin).origin,
    kid: input.kid,
    alg: "Ed25519",
    issued_at: input.issuedAt.toISOString(),
    expires_at: input.expiresAt.toISOString(),
    artifacts,
  };
  const key = await crypto.subtle.importKey("jwk", input.privateJwk, { name: "Ed25519" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, key, signingBytes(payload) as BufferSource));
  return { ...payload, signature: b64urlEncode(sig) };
}

export async function verifyBytes(publicKeyB64u: string, signatureB64u: string, data: Uint8Array): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey("raw", b64urlDecode(publicKeyB64u) as BufferSource, { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, b64urlDecode(signatureB64u) as BufferSource, data as BufferSource);
  } catch {
    return false;
  }
}
