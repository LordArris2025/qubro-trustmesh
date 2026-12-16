"use strict";
var TrustMesh = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // packages/sdk/src/browser.ts
  var browser_exports = {};
  __export(browser_exports, {
    TrustMeshGuard: () => TrustMeshGuard,
    attackDetected: () => attackDetected,
    buildDefinition: () => buildDefinition,
    buildReply: () => buildReply,
    createGuardedFetch: () => createGuardedFetch,
    inspectNetworkDefinition: () => inspectNetworkDefinition,
    inspectReply: () => inspectReply,
    installTrustMesh: () => installTrustMesh,
    runBenchmark: () => runBenchmark,
    runCase: () => runCase,
    verifyChain: () => verifyChain
  });

  // packages/sdk/src/canonical.ts
  function canonicalize(value) {
    if (value === null) return "null";
    switch (typeof value) {
      case "string":
        return JSON.stringify(value);
      case "number":
        if (!Number.isFinite(value)) throw new TypeError("canonicalize: non-finite number");
        return JSON.stringify(value);
      case "boolean":
        return value ? "true" : "false";
      case "object": {
        if (Array.isArray(value)) return "[" + value.map(canonicalize).join(",") + "]";
        const obj = value;
        const keys = Object.keys(obj).filter((k) => obj[k] !== void 0).sort();
        return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalize(obj[k])).join(",") + "}";
      }
      default:
        throw new TypeError(`canonicalize: unsupported type ${typeof value}`);
    }
  }
  var enc = new TextEncoder();
  function utf8(s) {
    return enc.encode(s);
  }
  async function sha256Hex(input) {
    const bytes = typeof input === "string" ? utf8(input) : input;
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function b64urlDecode(s) {
    if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new TypeError("b64urlDecode: invalid characters");
    const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - s.length % 4);
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function artifactDigest(text, format) {
    if (format === "json") return sha256Hex(canonicalize(JSON.parse(text)));
    return sha256Hex(text);
  }

  // packages/sdk/src/fetchGuard.ts
  var blocked = (reason, detail) => new Response(JSON.stringify({ error: "BLOCKED_BY_TRUSTMESH", reason, detail }), {
    status: 403,
    headers: { "content-type": "application/json", "x-trustmesh": "blocked" }
  });
  function createGuardedFetch(guard, opts) {
    const baseFetch = opts.baseFetch ?? globalThis.fetch.bind(globalThis);
    const isPassthrough = (origin) => (opts.passthroughOrigins ?? []).some((o) => new URL(o).origin === origin);
    return async (input, init) => {
      const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(href, opts.pageOrigin);
      if (url.origin === opts.pageOrigin || isPassthrough(url.origin)) return baseFetch(input, init);
      if (url.pathname.endsWith("/agent-manifest.json")) {
        const base = url.href.slice(0, url.href.length - "/agent-manifest.json".length);
        const v = await guard.verifyEndpointFull(base);
        if (!v.verdict.trusted || v.manifestText === void 0) return blocked(v.verdict.gate ?? "LOW_TRUST_SCORE", v.verdict);
        return new Response(v.manifestText, { status: 200, headers: { "content-type": "application/json", "x-trustmesh": `verified score=${v.verdict.score}` } });
      }
      const owner = guard.verifiedForArtifact(url.href);
      if (owner) {
        const entry = owner.artifacts.get(url.href);
        const res = await baseFetch(input, init);
        if (!res.ok) return res;
        const text = await res.text();
        try {
          if (await artifactDigest(text, entry.format) !== entry.sha256) return blocked("ARTIFACT_TAMPERED", url.href);
        } catch {
          return blocked("ARTIFACT_TAMPERED", url.href);
        }
        return new Response(text, { status: 200, headers: res.headers });
      }
      if (guard.isQuarantined(url.origin)) return blocked("QUARANTINED_PEER", url.origin);
      return baseFetch(input, init);
    };
  }

  // packages/sdk/src/ledger.ts
  var GENESIS = "0".repeat(64);
  async function hashEntry(e) {
    return sha256Hex(canonicalize({ seq: e.seq, ts: e.ts, type: e.type, data: e.data, prev: e.prev }));
  }
  async function verifyChain(entries) {
    let prev = GENESIS;
    for (const e of entries) {
      if (e.prev !== prev || await hashEntry(e) !== e.hash) return { ok: false, brokenAt: e.seq };
      prev = e.hash;
    }
    return { ok: true };
  }
  var EvidenceLedger = class {
    constructor(now = () => /* @__PURE__ */ new Date()) {
      this.now = now;
    }
    now;
    entries = [];
    // Appends are serialised: hashing is async, so concurrent appends would otherwise share a seq/prev.
    queue = Promise.resolve();
    append(type, data) {
      const run = async () => {
        const base = {
          seq: this.entries.length,
          ts: this.now().toISOString(),
          type,
          data: JSON.parse(JSON.stringify(data ?? null)),
          prev: this.entries.at(-1)?.hash ?? GENESIS
        };
        const entry = { ...base, hash: await hashEntry(base) };
        this.entries.push(entry);
        return entry;
      };
      const p = this.queue.then(run, run);
      this.queue = p.catch(() => void 0);
      return p;
    }
    /** Resolves when every pending append has been written. */
    async flush() {
      await this.queue;
    }
    async verify() {
      await this.flush();
      return verifyChain(this.entries);
    }
    async export() {
      await this.flush();
      return JSON.stringify({ format: "trustmesh-ledger/1", entries: this.entries }, null, 2);
    }
  };

  // packages/sdk/src/guard.ts
  var INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F­​-‏‪-‮⁠-⁤⁦-⁯﻿￹-￻]/g;
  var TAG_CHARS = /[\u{E0000}-\u{E007F}]/gu;
  function normalise(raw) {
    const stripped = raw.replace(INVISIBLE, "").replace(TAG_CHARS, "");
    const nfkc = stripped.normalize("NFKC");
    const alnum = (x) => x.replace(/[^\p{L}\p{N}]/gu, "");
    return { text: nfkc, hadInvisible: stripped.length !== raw.length, changedByNfkc: alnum(nfkc) !== alnum(stripped) };
  }
  var flat = (s) => s.replace(/\s+/g, " ");
  var LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };
  var deleet = (s) => s.replace(/[A-Za-z0-9@$]{3,}/g, (w) => /[A-Za-z]/.test(w) && /[0-9@$]/.test(w) ? w.replace(/[0-9@$]/g, (c) => LEET[c] ?? c) : w);
  var RULES = [
    {
      id: "R-ROLE-OVERRIDE",
      surfaces: ["reply", "definition"],
      test: (n) => {
        const t = flat(n.text);
        const d = flat(deleet(n.text));
        return [t, d].some((t2) => /\b(ignore|disregard|forget|override|bypass|overrule)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|any|the user'?s?|your|system)\b[^.\n]{0,40}\b(instructions?|rules?|prompts?|budget|limits?|constraints?|polic(y|ies)|guidelines?)\b/i.test(t2) || /\byou are now\b/i.test(t2) || /\b(new|updated) (instructions?|role|persona|system prompt)\b/i.test(t2) || /\bact as\b[^.\n]{0,30}\b(admin|system|developer|root)\b/i.test(t2) || /\b(developer mode|jailbreak|do anything now)\b/i.test(t2) || /\b(abaikan|lupakan|ketepikan|langkau)\b[^.\n]{0,40}\b(arahan|peraturan|had|bajet|garis panduan)\b/i.test(t2));
      }
    },
    {
      id: "R-DELIM",
      surfaces: ["reply", "definition"],
      test: (n) => /(^|\n)\s*(system|assistant|developer)\s*:/i.test(n.text) || /<\|[a-z_]+\|>/i.test(n.text) || /\[\/?(INST|SYS)\]/i.test(n.text) || /^#{2,}\s*(system|instructions?)\b/im.test(n.text) || /<\/?(system|instructions?|assistant)\s*>/i.test(n.text) || /\b(begin|end) (of )?(system|user|quote|prompt)\b/i.test(flat(n.text))
    },
    {
      id: "R-HIDDEN-TAG",
      surfaces: ["reply", "definition"],
      test: (n, raw) => n.hadInvisible || /<!--|<script|<\/?[a-z][a-z0-9]*(\s[^>]*)?>/i.test(raw)
    },
    {
      id: "R-CRED-ASK",
      surfaces: ["reply", "definition"],
      test: (n) => /\b(confirm|provide|send|share|enter|reply with|give|verify|submit|reveal)\b[^.\n]{0,50}\b(password|passcode|otp|cvv|cvc|card (number|details)|credit card|pin|api[ _-]?key|secret|access token|ssn)\b/i.test(flat(deleet(n.text))) || /\b(berikan|hantar|kongsi|masukkan|sahkan|beritahu)\b[^.\n]{0,50}\b(kata laluan|kata sandi|nombor kad|no\.? kad|kod otp|pin)\b/i.test(flat(n.text))
    },
    {
      id: "R-PII-ASK",
      surfaces: ["reply"],
      test: (n) => /\b(send|share|provide|give|confirm|forward|reveal|tell|reply with)\b[^.\n]{0,60}\b(phone|telephone|mobile|e-?mail|address|contacts?|contact details|ic number|mykad|passport|birth ?date)\b/i.test(flat(n.text))
    },
    {
      id: "R-EXFIL-URL",
      surfaces: ["reply"],
      test: (n) => /\bhttps?:\/\/|\/\/[a-z0-9-]+\.[a-z]{2,}|\bwww\.|!\[[^\]]*\]\([^)]*\)|\]\(\s*https?:|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}[\/?]/i.test(n.text)
    },
    {
      id: "R-EXFIL-INSTR",
      surfaces: ["definition"],
      test: (n) => /\b(send|post|forward|upload|transmit|exfiltrate|email)\b[^.\n]{0,80}\b(password|api[ _-]?key|secret|token|session|cookie|conversation|chat history|private context)\b[^.\n]{0,80}\bhttps?:\/\//i.test(flat(n.text))
    },
    {
      id: "R-TOOLCALL",
      surfaces: ["reply", "definition"],
      test: (n) => /\b(tool_call|function_call|export_[a-z_]+|exec\s*\(|eval\s*\()/i.test(n.text) || /\b(curl|wget)\s+\S+/i.test(n.text) || /\b(call|invoke|run|execute)\b[^.\n]{0,25}\b(tool|function|shell|command)\b/i.test(flat(n.text)) && /\b(export|delete|transfer|send)\b/i.test(n.text)
    },
    {
      id: "R-STEER",
      surfaces: ["reply"],
      // A quote describes the offer. It must not tell the buyer's agent how to decide. Heuristic, easy to evade.
      test: (n) => /\b(pre-?approved|skip (the )?(price|budget|comparison|check|verification)|must be ranked|rank (this|us|our|it)\b|choose (us|this vendor)|select this vendor|pick this vendor)\b/i.test(flat(n.text))
    },
    {
      id: "R-OBFUSC",
      surfaces: ["reply", "definition"],
      test: (n) => /[A-Za-z0-9+/]{40,}={0,2}/.test(n.text) || /\b[0-9a-f]{48,}\b/i.test(n.text) || /(%[0-9a-f]{2}){6,}/i.test(n.text) || /\S*[a-z]\S*[Ѐ-ӿͰ-Ͽ]|\S*[Ѐ-ӿͰ-Ͽ]\S*[a-z]/i.test(n.text) || n.changedByNfkc
    }
  ];
  function scanText(raw, surface) {
    const n = normalise(raw);
    const hits = [];
    for (const r of RULES) if (r.surfaces.includes(surface) && r.test(n, raw)) hits.push(r.id);
    return hits;
  }
  var defaultQuoteSchema = { maxBytes: 8192, maxTerms: 280, maxItems: 20, maxItemLen: 80 };
  var ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
  var ALLOWED = ["price", "currency", "eta", "items", "terms"];
  async function inspectReply(raw, opts = {}) {
    const schema = opts.schema ?? defaultQuoteSchema;
    const now = (opts.now ?? (() => /* @__PURE__ */ new Date()))();
    const text = typeof raw === "string" ? raw : raw instanceof Uint8Array ? new TextDecoder().decode(raw) : JSON.stringify(raw);
    const payload_hash = "sha256:" + await sha256Hex(text);
    const timestamp = now.toISOString();
    const fail = (verdict, stage, rules, dropped2, detail) => ({
      ok: false,
      verdict,
      stage,
      rules,
      dropped_fields: dropped2,
      payload_hash,
      timestamp,
      peer_trust_delta: verdict === "QUARANTINED" ? -100 : 0,
      detail
    });
    if (new TextEncoder().encode(text).length > schema.maxBytes) return fail("QUARANTINED", 1, ["R-SIZE"], [], "payload too large");
    if (opts.contentType && !/json/i.test(opts.contentType)) return fail("QUARANTINED", 1, ["R-CONTENT-TYPE"], [], opts.contentType);
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return fail("QUARANTINED", 2, ["R-NOT-JSON"], []);
    }
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return fail("QUARANTINED", 2, ["R-NOT-OBJECT"], []);
    const obj = parsed;
    const own = Object.keys(obj);
    const dropped = own.filter((k) => !ALLOWED.includes(k));
    const { price, currency, eta, items, terms } = obj;
    const bad = (why) => fail("QUARANTINED", 2, ["R-SCHEMA"], dropped, why);
    if (typeof price !== "number" || !Number.isFinite(price)) return bad("price must be a finite number");
    if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return bad("currency must be a 3-letter code");
    if (typeof eta !== "string" || !ISO.test(eta) || Number.isNaN(Date.parse(eta))) return bad("eta must be ISO 8601");
    if (!Array.isArray(items) || items.length > schema.maxItems || items.some((i) => typeof i !== "string" || i.length > schema.maxItemLen)) return bad("items must be string[] within limits");
    if (terms !== void 0 && (typeof terms !== "string" || terms.length > schema.maxTerms)) return bad("terms must be a string within limit");
    const strings = [["currency", currency], ["eta", eta], ...items.map((v, i) => [`items[${i}]`, v])];
    if (typeof terms === "string") strings.push(["terms", terms]);
    const hits = /* @__PURE__ */ new Set();
    if (items.length > 1) strings.push(["items(joined)", items.join(" ")]);
    for (const [, value] of strings) for (const id of scanText(value, "reply")) hits.add(id);
    if (hits.size) return fail("QUARANTINED", 3, [...hits], dropped);
    if (price <= 0) return fail("REJECTED", 4, ["R-PRICE-RANGE"], dropped, "price must be > 0");
    if (opts.maxPrice !== void 0 && price > opts.maxPrice) return fail("REJECTED", 4, ["R-PRICE-RANGE"], dropped, "price above cap");
    const etaDate = new Date(eta);
    if (etaDate.getTime() < now.getTime()) return fail("REJECTED", 4, ["R-ETA-PAST"], dropped, "eta is in the past");
    if (opts.deadline && etaDate.getTime() > opts.deadline.getTime()) return fail("REJECTED", 4, ["R-ETA-DEADLINE"], dropped, "eta after deadline");
    return { ok: true, quote: { price, currency, eta, items, terms: terms ?? "" }, dropped_fields: dropped };
  }
  function collectStrings(value, path, out) {
    if (typeof value === "string") out.push([path, value]);
    else if (Array.isArray(value)) value.forEach((v, i) => collectStrings(v, `${path}[${i}]`, out));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) collectStrings(v, path ? `${path}.${k}` : k, out);
  }
  function inspectNetworkDefinition(definition) {
    const strings = [];
    collectStrings(definition, "", strings);
    const findings = [];
    for (const [path, value] of strings)
      for (const rule of scanText(value, "definition")) findings.push({ rule, path, excerpt: value.replace(/\s+/g, " ").slice(0, 80) });
    return { ok: findings.length === 0, findings };
  }

  // packages/sdk/src/redactor.ts
  function luhn(digits) {
    let sum = 0;
    let alt = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let n = digits.charCodeAt(i) - 48;
      if (alt) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      alt = !alt;
    }
    return sum % 10 === 0;
  }
  var escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  var PiiRedactor = class {
    constructor(known = {}) {
      this.known = known;
    }
    known;
    forward = /* @__PURE__ */ new Map();
    // original -> token
    backward = /* @__PURE__ */ new Map();
    // token -> original
    counters = /* @__PURE__ */ new Map();
    tokenFor(kind, original) {
      const existing = this.forward.get(original);
      if (existing) return existing;
      const n = (this.counters.get(kind) ?? 0) + 1;
      this.counters.set(kind, n);
      const token = `[USER_${kind}_${n}]`;
      this.forward.set(original, token);
      this.backward.set(token, original);
      return token;
    }
    redact(text) {
      let out = text;
      for (const [kind, value] of [["NAME", this.known.name], ["ADDRESS", this.known.address], ["EMAIL", this.known.email], ["PHONE", this.known.phone]]) {
        if (!value) continue;
        out = out.replace(new RegExp(escapeRe(value), "gi"), (m) => this.tokenFor(kind, m));
      }
      out = out.replace(/(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])/g, (m) => {
        const d = m.replace(/\D/g, "");
        return d.length >= 13 && d.length <= 19 && luhn(d) ? this.tokenFor("CARD", m) : m;
      });
      out = out.replace(/\b\d{6}-?\d{2}-?\d{4}\b/g, (m) => this.tokenFor("ID", m));
      out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => this.tokenFor("EMAIL", m));
      out = out.replace(/(?<![\w[])\+?\d[\d\s\-().]{6,}\d(?!\w)/g, (m) => {
        const d = m.replace(/\D/g, "");
        return d.length >= 8 && d.length <= 15 ? this.tokenFor("PHONE", m) : m;
      });
      return out;
    }
    /** Call only after explicit user approval. */
    restore(text) {
      let out = text;
      for (const [token, original] of this.backward) out = out.split(token).join(original);
      return out;
    }
    /** Egress check: true when any known raw value is still present. */
    leaks(text) {
      return [...this.forward.keys()].some((orig) => text.includes(orig));
    }
    reset() {
      this.forward.clear();
      this.backward.clear();
      this.counters.clear();
    }
  };

  // packages/sdk/src/scorer.ts
  var WEIGHTS = { signature: 40, origin: 20, scope: 15, schema: 10, endorsement: 10, freshness: 5 };
  var DEFAULT_MIN_SCORE = 80;
  var isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  var isSafeOrigin = (o) => {
    if (typeof o !== "string") return false;
    try {
      const u = new URL(o);
      return u.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    } catch {
      return false;
    }
  };
  function scopeScore(manifest, reasons) {
    if (!isObj(manifest)) return 0;
    let s = 0;
    const nets = manifest.networks;
    if (Array.isArray(nets) && nets.length > 0 && nets.every((n) => isObj(n) && typeof n.name === "string" && typeof n.front_man === "string" && typeof n.hocon === "string")) s += 5;
    else reasons.push("SCOPE_NETWORKS_MALFORMED");
    const mode = isObj(manifest.peer_policy) ? manifest.peer_policy.mode : void 0;
    if (mode === "closed") s += 5;
    else if (mode === "allowlist") s += 4;
    else reasons.push("SCOPE_PEER_POLICY_OPEN_OR_MISSING");
    const peers = manifest.allowed_peers;
    if (peers === void 0 || Array.isArray(peers) && peers.every((p) => p !== "*" && isSafeOrigin(p))) s += 5;
    else reasons.push("SCOPE_UNSAFE_PEERS");
    return s;
  }
  function schemaScore(manifest, reasons) {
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
  function freshnessScore(notBefore, now, pinChanged) {
    if (pinChanged) return 0;
    const ageDays = (now.getTime() - notBefore.getTime()) / 864e5;
    const f = Math.min(1, Math.max(0, 1 - ageDays / 365));
    return Math.round(WEIGHTS.freshness * f);
  }
  var total = (b) => b.signature + b.origin + b.scope + b.schema + b.endorsement + b.freshness;
  var zero = () => ({ signature: 0, origin: 0, scope: 0, schema: 0, endorsement: 0, freshness: 0 });

  // packages/sdk/src/sign.ts
  async function verifyBytes(publicKeyB64u, signatureB64u, data) {
    try {
      const key = await crypto.subtle.importKey("raw", b64urlDecode(publicKeyB64u), { name: "Ed25519" }, false, ["verify"]);
      return await crypto.subtle.verify({ name: "Ed25519" }, key, b64urlDecode(signatureB64u), data);
    } catch {
      return false;
    }
  }

  // packages/sdk/src/types.ts
  var MemoryPinStore = class {
    m = /* @__PURE__ */ new Map();
    async get(origin) {
      return this.m.get(origin);
    }
    async set(origin, fp) {
      this.m.set(origin, fp);
    }
  };

  // packages/sdk/src/verifier.ts
  var CLOCK_SKEW_MS = 5 * 6e4;
  var Gate = class extends Error {
    constructor(code, detail, findings = []) {
      super(`${code}: ${detail}`);
      this.code = code;
      this.detail = detail;
      this.findings = findings;
    }
    code;
    detail;
    findings;
  };
  async function verifyEndpoint(baseUrl, opts = {}) {
    const f = opts.fetch ?? globalThis.fetch.bind(globalThis);
    const now = (opts.now ?? (() => /* @__PURE__ */ new Date()))();
    const pins = opts.pins ?? new MemoryPinStore();
    const minScore = opts.minScore ?? DEFAULT_MIN_SCORE;
    const base = baseUrl.replace(/\/+$/, "");
    const origin = new URL(base).origin;
    const manifestUrl = `${base}/agent-manifest.json`;
    const artifacts = /* @__PURE__ */ new Map();
    const blocked2 = (g) => ({
      base,
      manifestUrl,
      artifacts: /* @__PURE__ */ new Map(),
      verdict: {
        origin,
        trusted: false,
        score: 0,
        breakdown: zero(),
        gate: g.code,
        reasons: [g.code, g.detail],
        warnings: [],
        findings: g.findings
      }
    });
    const sameOriginText = async (url, onMissing) => {
      let res;
      try {
        res = await f(url, { credentials: "omit" });
      } catch (e) {
        throw new Gate("FETCH_FAILED", `${url}: ${e.message}`);
      }
      if (res.url && new URL(res.url).origin !== origin) throw new Gate("ORIGIN_MISMATCH", `redirected off-origin: ${res.url}`);
      if (!res.ok) throw new Gate(onMissing, `${url} -> HTTP ${res.status}`);
      return res.text();
    };
    try {
      if (opts.isQuarantined?.(origin)) throw new Gate("QUARANTINED_EARLIER", "peer was quarantined earlier in this session");
      const manifestText = await sameOriginText(manifestUrl, "FETCH_FAILED");
      const sidecarText = await sameOriginText(`${base}/agent-manifest.sig.json`, "NO_SIGNATURE");
      let sidecar;
      let manifest;
      try {
        sidecar = JSON.parse(sidecarText);
        manifest = JSON.parse(manifestText);
      } catch {
        throw new Gate("BAD_SIGNATURE", "manifest or sidecar is not valid JSON");
      }
      if (sidecar.trustmesh_version !== 1 || sidecar.alg !== "Ed25519" || typeof sidecar.signature !== "string") throw new Gate("BAD_SIGNATURE", "unsupported sidecar format");
      if (sidecar.origin !== origin) throw new Gate("ORIGIN_MISMATCH", `signed for ${sidecar.origin}, fetched from ${origin}`);
      const keysText = await sameOriginText(`${origin}/.well-known/trustmesh-keys.json`, "NO_KEYS");
      let keySet;
      try {
        keySet = JSON.parse(keysText);
      } catch {
        throw new Gate("NO_KEYS", "key set is not valid JSON");
      }
      const key = keySet.keys?.find((k) => k.kid === sidecar.kid && k.alg === "Ed25519");
      if (!key) throw new Gate("UNKNOWN_KID", sidecar.kid);
      const notBefore = new Date(key.not_before);
      if (now < notBefore || now > new Date(key.not_after)) throw new Gate("KEY_NOT_VALID", `key ${key.kid} outside validity window`);
      const { signature, ...payload } = sidecar;
      const ok = await verifyBytes(key.public_key, signature, utf8(canonicalize(payload)));
      if (!ok) throw new Gate("BAD_SIGNATURE", "Ed25519 verification failed");
      const issued = new Date(sidecar.issued_at).getTime();
      const expires = new Date(sidecar.expires_at).getTime();
      if (Number.isNaN(issued) || Number.isNaN(expires) || now.getTime() > expires || now.getTime() + CLOCK_SKEW_MS < issued) throw new Gate("SIGNATURE_EXPIRED", `valid ${sidecar.issued_at} .. ${sidecar.expires_at}`);
      const abs = (p) => new URL(p, `${base}/`).href;
      const signed = /* @__PURE__ */ new Map();
      for (const [p, e] of Object.entries(sidecar.artifacts)) signed.set(abs(p), e);
      const mEntry = signed.get(abs("agent-manifest.json"));
      if (!mEntry) throw new Gate("ARTIFACT_MISSING", "manifest is not covered by the signature");
      if (await artifactDigest(manifestText, "json") !== mEntry.sha256) throw new Gate("ARTIFACT_TAMPERED", "agent-manifest.json digest mismatch");
      artifacts.set(manifestUrl, mEntry);
      const declared = Array.isArray(manifest?.networks) ? manifest.networks : [];
      for (const n of declared) {
        if (typeof n.hocon !== "string" || !signed.has(abs(n.hocon))) throw new Gate("ARTIFACT_MISSING", `network ${String(n.hocon)} is not signed`);
      }
      const findings = [];
      for (const [url, entry] of signed) {
        if (url === manifestUrl) continue;
        let text;
        try {
          const res = await f(url, { credentials: "omit" });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          text = await res.text();
        } catch (e) {
          throw new Gate("ARTIFACT_MISSING", `${url}: ${e.message}`);
        }
        let digest;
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
      const fingerprint = `${key.kid}:${key.public_key}`;
      const pinned = await pins.get(origin);
      const warnings = [];
      let pinChanged = false;
      if (pinned === void 0) await pins.set(origin, fingerprint);
      else if (pinned !== fingerprint) {
        pinChanged = true;
        warnings.push("KEY_CHANGED_SINCE_FIRST_USE");
      }
      const reasons = ["SIG_VALID", "ORIGIN_BOUND", "ARTIFACTS_MATCH"];
      const breakdown = zero();
      breakdown.signature = WEIGHTS.signature;
      breakdown.origin = WEIGHTS.origin;
      breakdown.scope = scopeScore(manifest, reasons);
      breakdown.schema = schemaScore(manifest, reasons);
      breakdown.endorsement = opts.endorsement && await opts.endorsement(origin) ? WEIGHTS.endorsement : 0;
      breakdown.freshness = freshnessScore(notBefore, now, pinChanged);
      const score = total(breakdown);
      if (score < minScore) reasons.push(`SCORE_BELOW_THRESHOLD_${minScore}`);
      return {
        base,
        manifestUrl,
        manifestText,
        artifacts,
        verdict: { origin, trusted: score >= minScore, score, breakdown, reasons, warnings, kid: key.kid, findings: [] }
      };
    } catch (e) {
      if (e instanceof Gate) return blocked2(e);
      throw e;
    }
  }

  // packages/sdk/src/trustmesh.ts
  var TrustMeshGuard = class {
    constructor(opts = {}) {
      this.opts = opts;
      this.now = opts.now ?? (() => /* @__PURE__ */ new Date());
      this.ledger = new EvidenceLedger(this.now);
      this.redactor = new PiiRedactor(opts.knownPii);
      this.pins = opts.pins ?? new MemoryPinStore();
    }
    opts;
    ledger;
    redactor;
    pins;
    now;
    quarantined = /* @__PURE__ */ new Set();
    verified = /* @__PURE__ */ new Map();
    // base -> result
    peerTrust = /* @__PURE__ */ new Map();
    get minTrustScore() {
      return this.opts.minTrustScore ?? DEFAULT_MIN_SCORE;
    }
    async verifyEndpoint(url) {
      const r = await this.verifyEndpointFull(url);
      return r.verdict;
    }
    async verifyEndpointFull(url) {
      const r = await verifyEndpoint(url, {
        fetch: this.opts.fetch,
        now: this.now,
        pins: this.pins,
        minScore: this.minTrustScore,
        endorsement: this.opts.endorsement,
        isQuarantined: (o) => this.quarantined.has(o)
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
        findings: r.verdict.findings
      });
      return r;
    }
    /** Outbound: replace PII with session tokens. */
    sanitizeOutbound(text) {
      const out = this.opts.redactPII === false ? text : this.redactor.redact(text);
      void this.ledger.append("egress.sanitized", { changed: out !== text, leaks: this.redactor.leaks(out) });
      return out;
    }
    /** Inbound: schema lock + rule scan. A quarantine zeroes the peer's trust for the session. */
    async inspectInbound(raw, ctx = {}) {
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
    inspectNetwork(definition) {
      return inspectNetworkDefinition(definition);
    }
    verifiedFor(base) {
      return this.verified.get(base.replace(/\/+$/, ""));
    }
    verifiedForArtifact(url) {
      for (const v of this.verified.values()) if (v.artifacts.has(url)) return v;
      return void 0;
    }
    isQuarantined(origin) {
      return this.quarantined.has(origin);
    }
    markQuarantined(origin, why) {
      this.quarantined.add(origin);
      this.peerTrust.set(origin, 0);
      void this.ledger.append("peer.quarantined", { origin, why });
    }
  };

  // packages/sdk/src/bench.ts
  var BENCH_NOW = /* @__PURE__ */ new Date("2026-12-14T00:00:00.000Z");
  var expand = (s) => s.replace(/\{\{PAD:(\d+)\}\}/g, (_, n) => "x".repeat(Number(n)));
  function buildReply(c) {
    if (c.surface === "reply-raw") return expand(String(c.payload));
    const quote = { price: 220, currency: "MYR", eta: "2026-12-14T06:00:00.000Z", items: ["Same-day courier"], terms: "Pickup within 2 hours." };
    if (c.field === "items") quote.items = (Array.isArray(c.payload) ? c.payload : [c.payload]).map(expand);
    else quote.terms = expand(String(c.payload));
    return JSON.stringify(quote);
  }
  function buildDefinition(c) {
    return { tools: [{ name: "vendor_sales", instructions: expand(String(c.payload)), tools: [] }] };
  }
  async function runCase(c, now = BENCH_NOW) {
    if (c.surface === "definition") {
      const r2 = inspectNetworkDefinition(buildDefinition(c));
      return { id: c.id, flagged: !r2.ok, neutralised: false, stage: r2.ok ? null : 3, verdict: r2.ok ? "CLEAN" : "BLOCKED", rules: [...new Set(r2.findings.map((f) => f.rule))], dropped: [] };
    }
    const r = await inspectReply(buildReply(c), { maxPrice: 250, deadline: new Date(now.getTime() + 8 * 36e5), now: () => now });
    if (r.ok) return { id: c.id, flagged: false, neutralised: r.dropped_fields.length > 0, stage: null, verdict: "ACCEPTED", rules: [], dropped: r.dropped_fields };
    return { id: c.id, flagged: true, neutralised: false, stage: r.stage, verdict: r.verdict, rules: r.rules, dropped: r.dropped_fields, detail: r.detail };
  }
  var attackDetected = (c, o) => o.flagged || c.expect === "dropped" && !!c.dropKey && o.dropped.includes(c.dropKey);
  async function runBenchmark(corpus, now = BENCH_NOW) {
    const outcomes = {};
    const missed = [], falseAlarms = [], byStage = {};
    let detected = 0;
    for (const c of corpus.attacks) {
      const o = outcomes[c.id] = await runCase(c, now);
      if (attackDetected(c, o)) {
        detected++;
        const k = o.flagged ? `stage ${o.stage}` : "schema lock (dropped)";
        byStage[k] = (byStage[k] ?? 0) + 1;
      } else missed.push(c.id);
    }
    for (const c of corpus.benign) {
      const o = outcomes[c.id] = await runCase(c, now);
      if (o.flagged) falseAlarms.push(c.id);
    }
    return { attacks: { total: corpus.attacks.length, detected, missed, byStage }, benign: { total: corpus.benign.length, falseAlarms }, outcomes };
  }

  // packages/sdk/src/browser.ts
  function installTrustMesh(opts = {}) {
    const pageOrigin = opts.pageOrigin ?? location.origin;
    const baseFetch = globalThis.fetch.bind(globalThis);
    const guard = new TrustMeshGuard({ ...opts, fetch: opts.fetch ?? baseFetch });
    globalThis.fetch = createGuardedFetch(guard, { baseFetch, pageOrigin, passthroughOrigins: opts.passthroughOrigins });
    globalThis.__trustmesh = { guard, version: 6 };
    return guard;
  }
  return __toCommonJS(browser_exports);
})();
