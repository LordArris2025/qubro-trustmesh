// Verify a signed site folder as if it were served from <origin>. Serves files from disk.
//   npx tsx demo/verify-site-folder.ts <dir> <origin>
import { readFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import { verifyEndpoint } from "../packages/sdk/src/index.js";

const [dir, origin] = process.argv.slice(2);
if (!dir || !origin) throw new Error("usage: verify-site-folder.ts <dir> <origin>");

const diskFetch = (async (input: RequestInfo | URL) => {
  const u = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const rel = normalize(decodeURIComponent(u.pathname)).replace(/^(\.\.[/\\])+/, "");
  try {
    const res = new Response(await readFile(join(dir, rel)), { status: 200 });
    Object.defineProperty(res, "url", { value: u.href, configurable: true });
    return res;
  } catch {
    return new Response("not found", { status: 404 });
  }
}) as typeof fetch;

const r = await verifyEndpoint(origin, { fetch: diskFetch });
console.log(JSON.stringify(r.verdict, null, 2));
process.exit(r.verdict.trusted ? 0 : 2);
