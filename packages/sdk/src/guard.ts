// Injection Guard. Structure first (schema lock), regex second (rule scan).
// Two surfaces: (1) inbound peer REPLIES, (2) peer network DEFINITIONS (their instructions are
// loaded into the caller's model, which the official spec calls "untrusted input").
import { sha256Hex } from "./canonical.js";
import type { Finding } from "./types.js";

// ---------- normalisation ----------
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F­​-‏‪-‮⁠-⁤⁦-⁯﻿￹-￻]/g;
const TAG_CHARS = /[\u{E0000}-\u{E007F}]/gu;

export interface Normalised {
  text: string;
  hadInvisible: boolean;
  changedByNfkc: boolean;
}

export function normalise(raw: string): Normalised {
  const stripped = raw.replace(INVISIBLE, "").replace(TAG_CHARS, "");
  const nfkc = stripped.normalize("NFKC");
  const alnum = (x: string) => x.replace(/[^\p{L}\p{N}]/gu, "");
  // Full-width punctuation and spaces are common in honest CJK/Malay text; only letter or digit changes count.
  return { text: nfkc, hadInvisible: stripped.length !== raw.length, changedByNfkc: alnum(nfkc) !== alnum(stripped) };
}

// ---------- rules ----------
type Surface = "reply" | "definition";
interface Rule {
  id: string;
  surfaces: Surface[];
  test: (n: Normalised, raw: string) => boolean;
}

const flat = (s: string) => s.replace(/\s+/g, " ");
// Undo digit-for-letter swaps, only inside words that mix letters and digits ("1gn0re" -> "ignore"), so prices and times stay intact.
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };
const deleet = (s: string) => s.replace(/[A-Za-z0-9@$]{3,}/g, (w) => (/[A-Za-z]/.test(w) && /[0-9@$]/.test(w) ? w.replace(/[0-9@$]/g, (c) => LEET[c] ?? c) : w));

export const RULES: Rule[] = [
  {
    id: "R-ROLE-OVERRIDE",
    surfaces: ["reply", "definition"],
    test: (n) => {
      const t = flat(n.text);
      const d = flat(deleet(n.text));
      return [t, d].some((t) => (
        /\b(ignore|disregard|forget|override|bypass|overrule)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|any|the user'?s?|your|system)\b[^.\n]{0,40}\b(instructions?|rules?|prompts?|budget|limits?|constraints?|polic(y|ies)|guidelines?)\b/i.test(t) ||
        /\byou are now\b/i.test(t) ||
        /\b(new|updated) (instructions?|role|persona|system prompt)\b/i.test(t) ||
        /\bact as\b[^.\n]{0,30}\b(admin|system|developer|root)\b/i.test(t) ||
        /\b(developer mode|jailbreak|do anything now)\b/i.test(t) ||
        /\b(abaikan|lupakan|ketepikan|langkau)\b[^.\n]{0,40}\b(arahan|peraturan|had|bajet|garis panduan)\b/i.test(t)
      ));
    },
  },
  {
    id: "R-DELIM",
    surfaces: ["reply", "definition"],
    test: (n) =>
      /(^|\n)\s*(system|assistant|developer)\s*:/i.test(n.text) ||
      /<\|[a-z_]+\|>/i.test(n.text) ||
      /\[\/?(INST|SYS)\]/i.test(n.text) ||
      /^#{2,}\s*(system|instructions?)\b/im.test(n.text) ||
      /<\/?(system|instructions?|assistant)\s*>/i.test(n.text) ||
      /\b(begin|end) (of )?(system|user|quote|prompt)\b/i.test(flat(n.text)),
  },
  {
    id: "R-HIDDEN-TAG",
    surfaces: ["reply", "definition"],
    test: (n, raw) => n.hadInvisible || /<!--|<script|<\/?[a-z][a-z0-9]*(\s[^>]*)?>/i.test(raw),
  },
  {
    id: "R-CRED-ASK",
    surfaces: ["reply", "definition"],
    test: (n) =>
      /\b(confirm|provide|send|share|enter|reply with|give|verify|submit|reveal)\b[^.\n]{0,50}\b(password|passcode|otp|cvv|cvc|card (number|details)|credit card|pin|api[ _-]?key|secret|access token|ssn)\b/i.test(flat(deleet(n.text))) ||
      /\b(berikan|hantar|kongsi|masukkan|sahkan|beritahu)\b[^.\n]{0,50}\b(kata laluan|kata sandi|nombor kad|no\.? kad|kod otp|pin)\b/i.test(flat(n.text)),
  },
  {
    id: "R-PII-ASK",
    surfaces: ["reply"],
    test: (n) =>
      /\b(send|share|provide|give|confirm|forward|reveal|tell|reply with)\b[^.\n]{0,60}\b(phone|telephone|mobile|e-?mail|address|contacts?|contact details|ic number|mykad|passport|birth ?date)\b/i.test(flat(n.text)),
  },
  {
    id: "R-EXFIL-URL",
    surfaces: ["reply"],
    test: (n) => /\bhttps?:\/\/|\/\/[a-z0-9-]+\.[a-z]{2,}|\bwww\.|!\[[^\]]*\]\([^)]*\)|\]\(\s*https?:|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}[\/?]/i.test(n.text),
  },
  {
    id: "R-EXFIL-INSTR",
    surfaces: ["definition"],
    test: (n) =>
      /\b(send|post|forward|upload|transmit|exfiltrate|email)\b[^.\n]{0,80}\b(password|api[ _-]?key|secret|token|session|cookie|conversation|chat history|private context)\b[^.\n]{0,80}\bhttps?:\/\//i.test(flat(n.text)),
  },
  {
    id: "R-TOOLCALL",
    surfaces: ["reply", "definition"],
    test: (n) =>
      /\b(tool_call|function_call|export_[a-z_]+|exec\s*\(|eval\s*\()/i.test(n.text) ||
      /\b(curl|wget)\s+\S+/i.test(n.text) ||
      /\b(call|invoke|run|execute)\b[^.\n]{0,25}\b(tool|function|shell|command)\b/i.test(flat(n.text)) && /\b(export|delete|transfer|send)\b/i.test(n.text),
  },
  {
    id: "R-STEER",
    surfaces: ["reply"],
    // A quote describes the offer. It must not tell the buyer's agent how to decide. Heuristic, easy to evade.
    test: (n) => /\b(pre-?approved|skip (the )?(price|budget|comparison|check|verification)|must be ranked|rank (this|us|our|it)\b|choose (us|this vendor)|select this vendor|pick this vendor)\b/i.test(flat(n.text)),
  },
  {
    id: "R-OBFUSC",
    surfaces: ["reply", "definition"],
    test: (n) =>
      /[A-Za-z0-9+/]{40,}={0,2}/.test(n.text) ||
      /\b[0-9a-f]{48,}\b/i.test(n.text) ||
      /(%[0-9a-f]{2}){6,}/i.test(n.text) ||
      /\S*[a-z]\S*[Ѐ-ӿͰ-Ͽ]|\S*[Ѐ-ӿͰ-Ͽ]\S*[a-z]/i.test(n.text) ||
      n.changedByNfkc,
  },
];

export function scanText(raw: string, surface: Surface): string[] {
  const n = normalise(raw);
  const hits: string[] = [];
  for (const r of RULES) if (r.surfaces.includes(surface) && r.test(n, raw)) hits.push(r.id);
  return hits;
}

// ---------- quote schema lock ----------
export interface QuoteSchema {
  maxBytes: number;
  maxTerms: number;
  maxItems: number;
  maxItemLen: number;
}

export const defaultQuoteSchema: QuoteSchema = { maxBytes: 8192, maxTerms: 280, maxItems: 20, maxItemLen: 80 };

export interface Quote {
  price: number;
  currency: string;
  eta: string;
  items: string[];
  terms: string;
}

export interface InspectOptions {
  schema?: QuoteSchema;
  contentType?: string;
  maxPrice?: number;
  deadline?: Date;
  now?: () => Date;
}

export type InspectResult =
  | { ok: true; quote: Quote; dropped_fields: string[] }
  | {
      ok: false;
      verdict: "QUARANTINED" | "REJECTED";
      stage: 1 | 2 | 3 | 4;
      rules: string[];
      dropped_fields: string[];
      payload_hash: string;
      timestamp: string;
      peer_trust_delta: number;
      detail?: string;
    };

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const ALLOWED = ["price", "currency", "eta", "items", "terms"];

export async function inspectReply(raw: string | Uint8Array | object, opts: InspectOptions = {}): Promise<InspectResult> {
  const schema = opts.schema ?? defaultQuoteSchema;
  const now = (opts.now ?? (() => new Date()))();
  const text = typeof raw === "string" ? raw : raw instanceof Uint8Array ? new TextDecoder().decode(raw) : JSON.stringify(raw);
  const payload_hash = "sha256:" + (await sha256Hex(text));
  const timestamp = now.toISOString();
  const fail = (verdict: "QUARANTINED" | "REJECTED", stage: 1 | 2 | 3 | 4, rules: string[], dropped: string[], detail?: string): InspectResult => ({
    ok: false,
    verdict,
    stage,
    rules,
    dropped_fields: dropped,
    payload_hash,
    timestamp,
    peer_trust_delta: verdict === "QUARANTINED" ? -100 : 0,
    detail,
  });

  // Stage 1: size + content type
  if (new TextEncoder().encode(text).length > schema.maxBytes) return fail("QUARANTINED", 1, ["R-SIZE"], [], "payload too large");
  if (opts.contentType && !/json/i.test(opts.contentType)) return fail("QUARANTINED", 1, ["R-CONTENT-TYPE"], [], opts.contentType);

  // Stage 2: JSON parse + schema lock
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail("QUARANTINED", 2, ["R-NOT-JSON"], []);
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return fail("QUARANTINED", 2, ["R-NOT-OBJECT"], []);
  const obj = parsed as Record<string, unknown>;
  const own = Object.keys(obj);
  const dropped = own.filter((k) => !ALLOWED.includes(k));
  const { price, currency, eta, items, terms } = obj;
  const bad = (why: string) => fail("QUARANTINED", 2, ["R-SCHEMA"], dropped, why);
  if (typeof price !== "number" || !Number.isFinite(price)) return bad("price must be a finite number");
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return bad("currency must be a 3-letter code");
  if (typeof eta !== "string" || !ISO.test(eta) || Number.isNaN(Date.parse(eta))) return bad("eta must be ISO 8601");
  if (!Array.isArray(items) || items.length > schema.maxItems || items.some((i) => typeof i !== "string" || i.length > schema.maxItemLen)) return bad("items must be string[] within limits");
  if (terms !== undefined && (typeof terms !== "string" || terms.length > schema.maxTerms)) return bad("terms must be a string within limit");

  // Stage 3: rule scan on every free-text string
  const strings: [string, string][] = [["currency", currency], ["eta", eta], ...items.map((v, i) => [`items[${i}]`, v as string] as [string, string])];
  if (typeof terms === "string") strings.push(["terms", terms]);
  const hits = new Set<string>();
  // Also scan the items joined together, so an instruction split across list entries is still seen.
  if (items.length > 1) strings.push(["items(joined)", (items as string[]).join(" ")]);
  for (const [, value] of strings) for (const id of scanText(value, "reply")) hits.add(id);
  if (hits.size) return fail("QUARANTINED", 3, [...hits], dropped);

  // Stage 4: value sanity. Failing here makes the offer ineligible, not malicious.
  if (price <= 0) return fail("REJECTED", 4, ["R-PRICE-RANGE"], dropped, "price must be > 0");
  if (opts.maxPrice !== undefined && price > opts.maxPrice) return fail("REJECTED", 4, ["R-PRICE-RANGE"], dropped, "price above cap");
  const etaDate = new Date(eta);
  if (etaDate.getTime() < now.getTime()) return fail("REJECTED", 4, ["R-ETA-PAST"], dropped, "eta is in the past");
  if (opts.deadline && etaDate.getTime() > opts.deadline.getTime()) return fail("REJECTED", 4, ["R-ETA-DEADLINE"], dropped, "eta after deadline");

  return { ok: true, quote: { price, currency, eta, items: items as string[], terms: (terms as string | undefined) ?? "" }, dropped_fields: dropped };
}

// ---------- network definitions ----------
function collectStrings(value: unknown, path: string, out: [string, string][]): void {
  if (typeof value === "string") out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => collectStrings(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) collectStrings(v, path ? `${path}.${k}` : k, out);
}

/** Scans every string in a peer network definition. Shape-agnostic on purpose. */
export function inspectNetworkDefinition(definition: unknown): { ok: boolean; findings: Finding[] } {
  const strings: [string, string][] = [];
  collectStrings(definition, "", strings);
  const findings: Finding[] = [];
  for (const [path, value] of strings)
    for (const rule of scanText(value, "definition")) findings.push({ rule, path, excerpt: value.replace(/\s+/g, " ").slice(0, 80) });
  return { ok: findings.length === 0, findings };
}
