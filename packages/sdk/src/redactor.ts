// PII Redactor: local, in-memory. Outbound text gets session tokens; originals are restored only
// after the user approves (restore()). Pattern based, so unusual formats can be missed (disclosed).

export interface KnownPii {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
}

export function luhn(digits: string): boolean {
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

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export class PiiRedactor {
  private forward = new Map<string, string>(); // original -> token
  private backward = new Map<string, string>(); // token -> original
  private counters = new Map<string, number>();

  constructor(private known: KnownPii = {}) {}

  private tokenFor(kind: string, original: string): string {
    const existing = this.forward.get(original);
    if (existing) return existing;
    const n = (this.counters.get(kind) ?? 0) + 1;
    this.counters.set(kind, n);
    const token = `[USER_${kind}_${n}]`;
    this.forward.set(original, token);
    this.backward.set(token, original);
    return token;
  }

  redact(text: string): string {
    let out = text;
    // 1. exact values the user gave us
    for (const [kind, value] of [["NAME", this.known.name], ["ADDRESS", this.known.address], ["EMAIL", this.known.email], ["PHONE", this.known.phone]] as const) {
      if (!value) continue;
      out = out.replace(new RegExp(escapeRe(value), "gi"), (m) => this.tokenFor(kind, m));
    }
    // 2. card numbers (Luhn) before phones: digits overlap
    out = out.replace(/(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])/g, (m) => {
      const d = m.replace(/\D/g, "");
      return d.length >= 13 && d.length <= 19 && luhn(d) ? this.tokenFor("CARD", m) : m;
    });
    // 3. MyKad / national id style 6-2-4
    out = out.replace(/\b\d{6}-?\d{2}-?\d{4}\b/g, (m) => this.tokenFor("ID", m));
    // 4. e-mail
    out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => this.tokenFor("EMAIL", m));
    // 5. phone numbers (8-15 digits)
    out = out.replace(/(?<![\w[])\+?\d[\d\s\-().]{6,}\d(?!\w)/g, (m) => {
      const d = m.replace(/\D/g, "");
      return d.length >= 8 && d.length <= 15 ? this.tokenFor("PHONE", m) : m;
    });
    return out;
  }

  /** Call only after explicit user approval. */
  restore(text: string): string {
    let out = text;
    for (const [token, original] of this.backward) out = out.split(token).join(original);
    return out;
  }

  /** Egress check: true when any known raw value is still present. */
  leaks(text: string): boolean {
    return [...this.forward.keys()].some((orig) => text.includes(orig));
  }

  reset(): void {
    this.forward.clear();
    this.backward.clear();
    this.counters.clear();
  }
}
