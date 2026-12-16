// Browser entry. Bundle this file and load it with a plain <script> tag BEFORE the official runtime.
// It wraps globalThis.fetch with the TrustMesh guard; the runtime itself stays unmodified.
import { createGuardedFetch } from "./fetchGuard.js";
import { TrustMeshGuard } from "./trustmesh.js";
import type { GuardOptions } from "./trustmesh.js";
import { verifyChain } from "./ledger.js";
import { runBenchmark, runCase, attackDetected, buildReply, buildDefinition } from "./bench.js";
import { inspectReply, inspectNetworkDefinition } from "./guard.js";

export interface InstallOptions extends GuardOptions {
  /** Origin of the page that runs the runtime. Default: location.origin. */
  pageOrigin?: string;
  /** Non-peer origins that must never be verified or quarantined (the visitor's LLM router). */
  passthroughOrigins?: string[];
}

export function installTrustMesh(opts: InstallOptions = {}): TrustMeshGuard {
  const pageOrigin = opts.pageOrigin ?? location.origin;
  const baseFetch = globalThis.fetch.bind(globalThis);
  const guard = new TrustMeshGuard({ ...opts, fetch: opts.fetch ?? baseFetch });
  globalThis.fetch = createGuardedFetch(guard, { baseFetch, pageOrigin, passthroughOrigins: opts.passthroughOrigins });
  (globalThis as unknown as { __trustmesh?: unknown }).__trustmesh = { guard, version: 6 };
  return guard;
}

export { TrustMeshGuard, createGuardedFetch, verifyChain, runBenchmark, runCase, attackDetected, buildReply, buildDefinition, inspectReply, inspectNetworkDefinition };
