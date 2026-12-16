// Hook for the OFFICIAL runtime: it loads peers with plain fetch() (remote.js). Install this guarded
// fetch BEFORE the runtime starts and the runtime stays unmodified. Cross-origin agent-manifest.json
// requests are verified first, signed artifacts are re-hashed on every load (closes TOCTOU), and
// anything unverified from a peer origin is refused with HTTP 403 + a TrustMesh reason.
import { artifactDigest } from "./canonical.js";
import type { TrustMeshGuard } from "./trustmesh.js";

export interface FetchGuardOptions {
  baseFetch?: typeof fetch;
  /** The origin of the page running the runtime. Same-origin requests pass through. */
  pageOrigin: string;
  /**
   * Origins that are NOT agent peers, e.g. the visitor's LLM router. The official runtime probes
   * `<router origin>/agent-manifest.json` (isPublishedMockRouter), which would otherwise be treated as
   * a peer manifest, blocked and the router quarantined. Found in the Day-2 browser run.
   */
  passthroughOrigins?: string[];
}

const blocked = (reason: string, detail: unknown) =>
  new Response(JSON.stringify({ error: "BLOCKED_BY_TRUSTMESH", reason, detail }), {
    status: 403,
    headers: { "content-type": "application/json", "x-trustmesh": "blocked" },
  });

export function createGuardedFetch(guard: TrustMeshGuard, opts: FetchGuardOptions): typeof fetch {
  const baseFetch = opts.baseFetch ?? globalThis.fetch.bind(globalThis);
  // Read at call time: the page may add the visitor's chosen router origin after the guard is installed.
  const isPassthrough = (origin: string) => (opts.passthroughOrigins ?? []).some((o) => new URL(o).origin === origin);
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(href, opts.pageOrigin);
    if (url.origin === opts.pageOrigin || isPassthrough(url.origin)) return baseFetch(input, init);

    if (url.pathname.endsWith("/agent-manifest.json")) {
      const base = url.href.slice(0, url.href.length - "/agent-manifest.json".length);
      const v = await guard.verifyEndpointFull(base);
      if (!v.verdict.trusted || v.manifestText === undefined) return blocked(v.verdict.gate ?? "LOW_TRUST_SCORE", v.verdict);
      return new Response(v.manifestText, { status: 200, headers: { "content-type": "application/json", "x-trustmesh": `verified score=${v.verdict.score}` } });
    }

    const owner = guard.verifiedForArtifact(url.href);
    if (owner) {
      const entry = owner.artifacts.get(url.href)!;
      const res = await baseFetch(input, init);
      if (!res.ok) return res;
      const text = await res.text();
      try {
        if ((await artifactDigest(text, entry.format)) !== entry.sha256) return blocked("ARTIFACT_TAMPERED", url.href);
      } catch {
        return blocked("ARTIFACT_TAMPERED", url.href);
      }
      return new Response(text, { status: 200, headers: res.headers });
    }

    // Other cross-origin traffic (e.g. the LLM router) is not an agent artifact. If it targets a
    // quarantined peer origin, refuse; otherwise let the runtime's own consent/CORS rules apply.
    if (guard.isQuarantined(url.origin)) return blocked("QUARANTINED_PEER", url.origin);
    return baseFetch(input, init);
  };
}
