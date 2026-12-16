// Facade: the 3-line API from the blueprint, plus session-level quarantine and the evidence ledger.
import { EvidenceLedger } from "./ledger.js";
import { defaultQuoteSchema, inspectNetworkDefinition, inspectReply } from "./guard.js";
import type { InspectOptions, InspectResult, QuoteSchema } from "./guard.js";
import { PiiRedactor } from "./redactor.js";
import type { KnownPii } from "./redactor.js";
import { DEFAULT_MIN_SCORE } from "./scorer.js";
import { verifyEndpoint } from "./verifier.js";
import type { VerifiedEndpoint, VerifyOptions } from "./verifier.js";
import { MemoryPinStore } from "./types.js";
import type { PinStore } from "./types.js";

export interface GuardOptions {
  minTrustScore?: number;
  redactPII?: boolean;
  knownPii?: KnownPii;
  quoteSchema?: QuoteSchema;
  fetch?: typeof fetch;
  now?: () => Date;
  pins?: PinStore;
  endorsement?: VerifyOptions["endorsement"];
}

export class TrustMeshGuard {
  readonly ledger: EvidenceLedger;
  readonly redactor: PiiRedactor;
  private readonly pins: PinStore;
  private readonly now: () => Date;
  private readonly quarantined = new Set<string>();
  private readonly verified = new Map<string, VerifiedEndpoint>(); // base -> result
  readonly peerTrust = new Map<string, number>();

  constructor(private opts: GuardOptions = {}) {
    this.now = opts.now ?? (() => new Date());
    this.ledger = new EvidenceLedger(this.now);
    this.redactor = new PiiRedactor(opts.knownPii);
    this.pins = opts.pins ?? new MemoryPinStore();
  }

  get minTrustScore(): number {
    return this.opts.minTrustScore ?? DEFAULT_MIN_SCORE;
  }

  async verifyEndpoint(url: string): Promise<VerifiedEndpoint["verdict"]> {
    const r = await this.verifyEndpointFull(url);
    return r.verdict;
  }

  async verifyEndpointFull(url: string): Promise<VerifiedEndpoint> {
    const r = await verifyEndpoint(url, {
      fetch: this.opts.fetch,
      now: this.now,
      pins: this.pins,
      minScore: this.minTrustScore,
      endorsement: this.opts.endorsement,
      isQuarantined: (o) => this.quarantined.has(o),
    });
    this.verified.set(r.base, r);
    if (r.verdict.gate && r.verdict.gate !== "QUARANTINED_EARLIER") this.markQuarantined(r.verdict.origin, "verifier:" + r.verdict.gate);
    this.peerTrust.set(r.verdict.origin, r.verdict.score);
    await this.ledger.append("peer.verified", {
      origin: r.verdict.origin,
      trusted: r.verdict.trusted,
      score: r.verdict.score,
      gate: r.verdict.gate ?? null,
      reasons: r.verdict.reasons,
      warnings: r.verdict.warnings,
      findings: r.verdict.findings,
    });
    return r;
  }

  /** Outbound: replace PII with session tokens. */
  sanitizeOutbound(text: string): string {
    const out = this.opts.redactPII === false ? text : this.redactor.redact(text);
    void this.ledger.append("egress.sanitized", { changed: out !== text, leaks: this.redactor.leaks(out) });
    return out;
  }

  /** Inbound: schema lock + rule scan. A quarantine zeroes the peer's trust for the session. */
  async inspectInbound(raw: string | Uint8Array | object, ctx: { origin?: string } & InspectOptions = {}): Promise<InspectResult> {
    const { origin, ...opts } = ctx;
    const r = await inspectReply(raw, { schema: this.opts.quoteSchema ?? defaultQuoteSchema, now: this.now, ...opts });
    if (!r.ok) {
      if (r.verdict === "QUARANTINED" && origin) this.markQuarantined(origin, `reply:${r.rules.join("+")}`);
      await this.ledger.append("reply.blocked", { origin: origin ?? null, verdict: r.verdict, stage: r.stage, rules: r.rules, dropped_fields: r.dropped_fields, payload_hash: r.payload_hash, peer_trust_delta: r.peer_trust_delta });
    } else {
      await this.ledger.append("reply.accepted", { origin: origin ?? null, dropped_fields: r.dropped_fields, price: r.quote.price, eta: r.quote.eta });
    }
    return r;
  }

  inspectNetwork(definition: unknown) {
    return inspectNetworkDefinition(definition);
  }

  verifiedFor(base: string): VerifiedEndpoint | undefined {
    return this.verified.get(base.replace(/\/+$/, ""));
  }

  verifiedForArtifact(url: string): VerifiedEndpoint | undefined {
    for (const v of this.verified.values()) if (v.artifacts.has(url)) return v;
    return undefined;
  }

  isQuarantined(origin: string): boolean {
    return this.quarantined.has(origin);
  }

  private markQuarantined(origin: string, why: string) {
    this.quarantined.add(origin);
    this.peerTrust.set(origin, 0);
    void this.ledger.append("peer.quarantined", { origin, why });
  }
}
