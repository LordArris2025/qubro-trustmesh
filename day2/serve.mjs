// Tiny static server for the Day-2 browser proof. It copies the OFFICIAL serve_site.mjs CORS policy
// (only the public files get Access-Control-Allow-Origin: *) and can optionally add the two TrustMesh
// files (--tm-cors). Without that flag it shows what happens on a stock host.
//   node day2/serve.mjs <dir> <host> <port> [--tm-cors]
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const [dir, host, portStr, ...flags] = process.argv.slice(2);
const tmCors = flags.includes("--tm-cors");
const root = path.resolve(dir);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };

async function publicPaths() {
  const p = new Set(["/agent-manifest.json", "/links.json", "/agent-mcp.json"]);
  try {
    const m = JSON.parse(await readFile(path.join(root, "agent-manifest.json"), "utf8"));
    for (const n of m.networks ?? []) if (n.hocon && !/^[a-z][a-z0-9+.-]*:/i.test(n.hocon)) p.add("/" + n.hocon.replace(/^(\.\/|\/)+/, ""));
    const mm = String((m.linking ?? {}).protocol ?? "").match(/^([a-z][a-z0-9-]*)-link\/v1$/);
    if (mm) { p.add(`/.well-known/${mm[1]}.json`); p.add(`/.well-known/${mm[1]}-agent.json`); }
  } catch {}
  if (tmCors) { p.add("/agent-manifest.sig.json"); p.add("/.well-known/trustmesh-keys.json"); }
  return p;
}

http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(root, urlPath);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try { if ((await stat(file)).isDirectory()) file = path.join(file, "index.html"); } catch {}
  try {
    const body = await readFile(file);
    const headers = { "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "no-store" };
    if ((await publicPaths()).has(urlPath) || (tmCors && urlPath.startsWith("/bridge/"))) headers["Access-Control-Allow-Origin"] = "*";
    if (urlPath === "/runtime/sandbox-worker.js") headers["Content-Security-Policy"] = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";
    res.writeHead(200, headers).end(body);
  } catch { res.writeHead(404, { "Content-Type": "text/plain" }).end("not found"); }
}).listen(Number(portStr), host, () => console.log(`serving ${root} on ${host}:${portStr}${tmCors ? " (+trustmesh CORS)" : ""}`));
