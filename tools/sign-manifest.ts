// Signer CLI. Signs an OFFICIAL agent-manifest.json site without modifying it.
//
//   npm run sign -- keygen --kid 2026-12-a --out ./keys
//   npm run sign -- sign --dir ./vendors/a --origin https://vendor-a.example --key ./keys/2026-12-a.private.jwk.json --kid 2026-12-a [--days 30]
//
// Writes <dir>/agent-manifest.sig.json and merges <dir>/.well-known/trustmesh-keys.json.
// Keep *.private.jwk.json out of git and out of the deployed folder.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { generateKey, signSidecar } from "../packages/sdk/src/sign.js";
import type { ArtifactFormat, KeySet, PublicKeyEntry } from "../packages/sdk/src/index.js";

function args(argv: string[]) {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith("--")) out[a.slice(2)] = argv[i + 1] && !argv[i + 1]!.startsWith("--") ? argv[++i]! : "true";
  }
  return out;
}

const need = (o: Record<string, string>, k: string) => {
  const v = o[k];
  if (!v) throw new Error(`missing --${k}`);
  return v;
};

async function keygen(o: Record<string, string>) {
  const kid = need(o, "kid");
  const outDir = o.out ?? "./keys";
  const k = await generateKey(kid);
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, `${kid}.private.jwk.json`), JSON.stringify(k.privateJwk, null, 2), { mode: 0o600 });
  await writeFile(join(outDir, `${kid}.public.txt`), k.publicKey + "\n");
  console.log(`key ${kid} written to ${outDir} (private key mode 600). Public key: ${k.publicKey}`);
}

async function sign(o: Record<string, string>) {
  const dir = need(o, "dir");
  const origin = need(o, "origin");
  const kid = need(o, "kid");
  const jwk = JSON.parse(await readFile(need(o, "key"), "utf8")) as JsonWebKey;
  const days = Number(o.days ?? 30);
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + days * 86_400_000);

  const manifestText = await readFile(join(dir, "agent-manifest.json"), "utf8");
  const manifest = JSON.parse(manifestText) as { networks?: { hocon?: string }[] };
  const artifacts: Parameters<typeof signSidecar>[0]["artifacts"] = {
    "agent-manifest.json": { content: manifestText, format: "json", role: "manifest" },
  };
  for (const n of manifest.networks ?? []) {
    if (!n.hocon) throw new Error("a network has no hocon path");
    if (/^https?:/i.test(n.hocon)) throw new Error(`network ${n.hocon} is remote; sign it on its own origin`);
    const format: ArtifactFormat = n.hocon.endsWith(".json") ? "json" : "text";
    artifacts[n.hocon.replace(/^\.\//, "")] = { content: await readFile(join(dir, n.hocon), "utf8"), format, role: "network" };
  }
  if (existsSync(join(dir, "links.json"))) artifacts["links.json"] = { content: await readFile(join(dir, "links.json"), "utf8"), format: "json", role: "links" };

  const sidecar = await signSidecar({ origin, kid, privateJwk: jwk, issuedAt, expiresAt, artifacts });
  await writeFile(join(dir, "agent-manifest.sig.json"), JSON.stringify(sidecar, null, 2) + "\n");

  // merge the public key (an Ed25519 private JWK carries it in "x")
  const keysPath = join(dir, ".well-known", "trustmesh-keys.json");
  await mkdir(dirname(keysPath), { recursive: true });
  const existing: KeySet = existsSync(keysPath) ? (JSON.parse(await readFile(keysPath, "utf8")) as KeySet) : { keys: [] };
  const entry: PublicKeyEntry = {
    kid,
    alg: "Ed25519",
    public_key: String(jwk.x),
    not_before: o["key-not-before"] ?? issuedAt.toISOString(),
    not_after: new Date(issuedAt.getTime() + 365 * 86_400_000).toISOString(),
  };
  const prior = existing.keys.find((k) => k.kid === kid);
  if (prior) entry.not_before = prior.not_before;
  await writeFile(keysPath, JSON.stringify({ keys: [...existing.keys.filter((k) => k.kid !== kid), entry] }, null, 2) + "\n");
  console.log(`signed ${Object.keys(artifacts).length} artifact(s) for ${origin}; valid until ${expiresAt.toISOString()}`);
}

const [cmd, ...rest] = process.argv.slice(2);
const o = args(rest);
try {
  if (cmd === "keygen") await keygen(o);
  else if (cmd === "sign") await sign(o);
  else console.log("usage: sign-manifest.ts keygen --kid K [--out dir] | sign --dir D --origin URL --key FILE --kid K [--days N]");
} catch (e) {
  console.error("error:", (e as Error).message);
  process.exit(1);
}
