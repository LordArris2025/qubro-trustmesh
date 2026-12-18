// Registers the desk's grounded capability with the agent runtime (agent-manifest.json: actions.module).
// Only the names in actions.agentTools become model tools, called website_<name>.
// verify_vendor runs TrustMesh's real verification on one allowed vendor site. It reads and changes nothing.
const ORIGINS = ["https://qubro-tm-a.vercel.app", "https://qubro-tm-b.vercel.app", "https://qubro-tm-c.vercel.app"];

class SiteActions {
  static registerActions(actions) {
    const allowed = (globalThis.__tmAllowedPeers && globalThis.__tmAllowedPeers.length) ? globalThis.__tmAllowedPeers : ORIGINS;
    actions.register({
      name: "verify_vendor",
      description: "Checks one vendor agent site with TrustMesh before anything of it runs: signed manifest, origin binding and content scan. Returns {ok, trusted, score, gate, reasons}. Changes nothing. Call it with the vendor's origin.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["origin"],
        properties: { origin: { type: "string", enum: allowed, description: "Origin of an allowed vendor site." } },
      },
      execute: async (args) => {
        const guard = globalThis.__tmGuard;
        if (!guard) return { ok: false, error: "TrustMesh guard is not ready" };
        if (!allowed.includes(args.origin)) return { ok: false, error: "not an allowed vendor site" };
        const r = await guard.verifyEndpointFull(args.origin);
        const v = r.verdict;
        return { ok: true, trusted: !!v.trusted, score: v.score, gate: v.gate ?? null, reasons: (v.reasons ?? []).slice(0, 2) };
      },
    });
  }
}

export const registerActions = SiteActions.registerActions;
