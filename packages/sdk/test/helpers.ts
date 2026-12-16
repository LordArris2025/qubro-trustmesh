import { canonicalize } from "../src/canonical.js";
import { generateKey, keySetFor, signSidecar } from "../src/sign.js";
import type { GeneratedKey } from "../src/sign.js";

export const NOW = new Date("2026-12-12T00:00:00Z");
export const DAY = 86_400_000;

/** A fake web: origin -> path -> body. Sets Response.url like a real fetch. */
export function virtualWeb(sites: Record<string, Record<string, string>>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const u = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const body = sites[u.origin]?.[u.pathname];
    const res = body === undefined ? new Response("not found", { status: 404 }) : new Response(body, { status: 200 });
    Object.defineProperty(res, "url", { value: u.href, configurable: true });
    return res;
  }) as typeof fetch;
}

export const manifestFor = (name: string, extra: Record<string, unknown> = {}) => ({
  brand: `${name} Assistant`,
  networks: [{ name, front_man: `${name}_front`, hocon: `./${name}.network.json`, description: `Quotes for ${name}.`, tags: ["agentified-website"] }],
  llm_router: { base_url: "https://api.otari.ai/api/v1", mock: false, byok_router: "https://api.otari.ai/api/v1" },
  allowed_peers: [],
  peer_policy: { mode: "closed", deny_origins: [] },
  ...extra,
});

export const networkFor = (name: string, instructions = "You quote catering prices. Reply with JSON only: price, currency, eta, items, terms.") => ({
  agents: [{ name: `${name}_front`, instructions, tools: [] }],
});

export interface SiteSpec {
  origin: string;
  name?: string;
  keyAgeDays?: number;
  issuedDaysAgo?: number;
  validDays?: number;
  instructions?: string;
  manifestExtra?: Record<string, unknown>;
}

export interface BuiltSite {
  origin: string;
  files: Record<string, string>;
  key: GeneratedKey;
  manifest: Record<string, unknown>;
  network: unknown;
}

export async function buildSite(spec: SiteSpec): Promise<BuiltSite> {
  const name = spec.name ?? "vendor";
  const key = await generateKey("2026-12-a");
  const manifest = manifestFor(name, spec.manifestExtra);
  const network = networkFor(name, spec.instructions);
  const manifestText = JSON.stringify(manifest, null, 2);
  const networkText = JSON.stringify(network, null, 2);
  const sidecar = await signSidecar({
    origin: spec.origin,
    kid: key.kid,
    privateJwk: key.privateJwk,
    issuedAt: new Date(NOW.getTime() - (spec.issuedDaysAgo ?? 1) * DAY),
    expiresAt: new Date(NOW.getTime() + (spec.validDays ?? 30) * DAY),
    artifacts: {
      "agent-manifest.json": { content: manifestText, format: "json", role: "manifest" },
      [`${name}.network.json`]: { content: networkText, format: "json", role: "network" },
    },
  });
  const keys = keySetFor([
    {
      kid: key.kid,
      alg: "Ed25519",
      public_key: key.publicKey,
      not_before: new Date(NOW.getTime() - (spec.keyAgeDays ?? 10) * DAY).toISOString(),
      not_after: new Date(NOW.getTime() + 365 * DAY).toISOString(),
    },
  ]);
  return {
    origin: spec.origin,
    key,
    manifest,
    network,
    files: {
      "/agent-manifest.json": manifestText,
      "/agent-manifest.sig.json": JSON.stringify(sidecar),
      "/.well-known/trustmesh-keys.json": JSON.stringify(keys),
      [`/${name}.network.json`]: networkText,
    },
  };
}

export const canon = canonicalize;
