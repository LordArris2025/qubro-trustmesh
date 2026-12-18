#!/usr/bin/env python3
"""oaw_check.py: pre-flight checker for the Open Agentic Web Challenge (Cognizant AI Lab, MIT NANDA, Mozilla Otari, AWS).
It only READS files (and, with --check-urls, does plain GET requests). It never runs the project and never edits anything.

It mirrors how the official rules judge an entry (rules sections 4 to 6):
  1. Stage 1, pass/fail: is it a conforming open agentic website (manifest .json, runtime, interface, optional LLM-key
     interface, interaction), plus the submission basics a scan can see (English, no secrets, licence, screenshots).
  2. Stage 2, four equal criteria, simulated 0 to 25 each: Technological Implementation, Design, Potential Impact,
     Quality of the Idea. A point means "a scan can see it", not "the judges will love it". The real panel may use humans.
  3. MANUAL list: what no scan can know (video length and content, public YouTube, live link really works ...).

Usage:   bash tools/semak.sh   (one command: clones the public repo, runs everything)
         python3 -I tools/oaw_check.py [folder] [--card] [--why] [--check-urls] [--json out.json]
Exit code 1 when any Stage 1 check fails.
"""
import json, os, re, sys, subprocess, tempfile, urllib.request, urllib.error

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
FLAGS = {a for a in sys.argv[1:] if a.startswith("--")}
ROOT = os.path.abspath(ARGS[0] if ARGS else os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SKIP_DIRS = {"node_modules", ".git", "reference", "dist", "build", "__pycache__", ".tmp", "keys", "work"}
YOUTUBE = re.compile(r"https?://(?:youtu\.be/|www\.youtube\.com/watch\?v=)[\w-]{6,}")

def p(*a): return os.path.join(ROOT, *a)
def exists(*a): return os.path.exists(p(*a))
def read(path, limit=2_000_000):
    try:
        with open(path, "r", encoding="utf-8", errors="ignore") as f: return f.read(limit)
    except OSError: return ""
def jload(path):
    try:
        with open(path, encoding="utf-8") as f: return json.load(f)
    except Exception: return None
def walk(sub="", exts=None, skip_runtime=False):
    base = p(sub) if sub else ROOT
    for d, dirs, files in os.walk(base):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS and not (skip_runtime and x == "runtime")]
        for fn in files:
            if exts is None or fn.lower().endswith(exts): yield os.path.join(d, fn)

# ---------- evidence ----------
sites = sorted(d for d in os.listdir(p("deploy")) if exists("deploy", d, "agent-manifest.json")) if exists("deploy") else []
def man(s): return jload(p("deploy", s, "agent-manifest.json")) or {}
readme = read(p("README.md"))
first_lines = "\n".join(readme.splitlines()[:40])
docs_text = {f: read(f) for f in list(walk("docs", (".md", ".txt"))) + [p("README.md"), p("CHANGELOG.md"), p("DEPLOY.md"), p("HANDOVER.md")] if os.path.exists(f)}
tests_n = sum(len(re.findall(r"\b(?:it|test)(?:\.each)?\(", read(f))) for f in walk("packages", (".ts", ".js")) if "test" in f.lower())
e2e = {d: exists(d, "run.mjs") or exists(d, "spec-checks.mjs") for d in ("day3", "day4", "day5", "day6")}
spec = jload(p("day6", "results", "spec-checks.json")) or {}
sdk = jload(p("packages", "sdk", "package.json")) or {}
shots = [f for f in walk("docs/screenshots", (".png", ".jpg", ".jpeg"))] if exists("docs", "screenshots") else []

S1, S2, MANUAL = [], {}, []   # S1: (id, ok, title, detail) ; S2: criterion -> [(pts, got, title, detail)]
def s1(i, ok, title, detail=""): S1.append((i, ok, title, detail))
def s2(crit, pts, ok, title, detail=""): S2.setdefault(crit, []).append((pts, pts if ok else 0, title, detail))

# ---------- Stage 1 ----------
s1("1.1", bool(sites), "Public site folder(s) with an official agent-manifest.json", ", ".join(sites) or "none under deploy/")
bad = []
for s in sites:
    m = man(s); nets = m.get("networks") or []
    if not nets: bad.append(f"{s}: no networks[]")
    for n in nets:
        for k in ("name", "front_man", "hocon"):
            if not n.get(k): bad.append(f"{s}: network missing {k}")
        h = n.get("hocon", "")
        if h and not exists("deploy", s, h.lstrip("./")): bad.append(f"{s}: {h} not found")
        else:
            nd = jload(p("deploy", s, h.lstrip("./"))) or {}
            names = {t.get("name") for t in nd.get("tools", [])}
            if n.get("front_man") and names and n["front_man"] not in names: bad.append(f"{s}: front_man {n['front_man']} not among agents")
s1("1.2", sites and not bad, "Manifest names networks with name, front_man and an existing network file", "; ".join(bad[:4]) or f"{len(sites)} manifests checked")
s1("1.3", sites and all(exists("deploy", s, "runtime", "index.js") and exists("deploy", s, "runtime", "sandbox-worker.js") for s in sites), "Runtime that runs the network in the browser (runtime/index.js + sandbox-worker.js) on every site")
def boots(s):
    t = "".join(read(p("deploy", s, n)) for n in ("index.html", "app.js", "site.js"))
    return "runtime/index.js" in t and "boot(" in t
s1("1.4", sites and all(boots(s) for s in sites), "Interface to interact with the network (page loads runtime/index.js and calls boot)", "every site boots the runtime" if sites and all(boots(s) for s in sites) else "a site does not call boot()")
s1("1.5", sites and all(man(s).get("llm_router") for s in sites) and exists("deploy", sites[0] if sites else "x", "runtime", "byok.js"), "Interface to configure LLM and keys (llm_router in manifest + byok.js)")
inter = [s for s in sites if man(s).get("allowed_peers") or man(s).get("actions")]
s1("1.6", bool(inter), "Interacts with the site and/or other agentic websites (allowed_peers or actions)", ", ".join(inter) or "no peers or actions declared")
s1("1.7", exists("LICENSE") and "apache" in read(p("LICENSE"), 5000).lower() or exists("LICENSE"), "Open licence file")
s1("1.8", len(readme) > 3000 and bool(first_lines), "README explains the project (more than 3 KB)", f"{len(readme)} bytes")
lang_hits = []
MALAY = re.compile(r"\b(dan|yang|untuk|dengan|tidak|boleh|saya|kau|aku|sudah|belum|ialah|adalah)\b", re.I)
for f, t in docs_text.items():
    if len(MALAY.findall(t)) >= 8: lang_hits.append(os.path.relpath(f, ROOT))
s1("1.9", not lang_hits, "All published material is in English (rule: English or translated)", ", ".join(lang_hits) or "no Malay-heavy docs found")
secret = re.compile(r"BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|\"d\":\s*\"[A-Za-z0-9_-]{40,}\"|sk-[A-Za-z0-9]{24,}|AIza[0-9A-Za-z_-]{30,}")
leaks = [os.path.relpath(f, ROOT) for f in walk("", (".json", ".js", ".mjs", ".ts", ".md", ".txt", ".html", ".sh", ".py", ".env")) if secret.search(read(f, 400_000))]
leaks += [os.path.relpath(f, ROOT) for f in walk("") if f.endswith((".private.jwk.json", ".env", ".onnx"))]
s1("1.10", not leaks, "No secrets, private keys or model files in the published tree", ", ".join(sorted(set(leaks))[:5]) or "clean")
s1("1.11", len(shots) >= 1, "At least one screenshot of the website", f"{len(shots)} in docs/screenshots")
s1("1.12", bool(YOUTUBE.search(readme)), "Demo video link on YouTube is visible in the README", (YOUTUBE.search(readme) or [None])[0] if YOUTUBE.search(readme) else "no YouTube link")
live = re.search(r"https://[\w.-]+\.(?:vercel\.app|netlify\.app|pages\.dev|github\.io|onrender\.com)\S*", readme)
s1("1.13", bool(live), "Public site URL is in the README", live.group(0).rstrip(".,)") if live else "none")
def grounded(sd):
    m = man(sd); at = (m.get("actions") or {}).get("agentTools") or []
    names = {f"website_{a}" for a in at if isinstance(a, str)}
    for n in os.listdir(p("deploy", sd)):
        if n.endswith(".network.json"):
            nd = jload(p("deploy", sd, n)) or {}
            for t in nd.get("tools", []):
                if names & set(t.get("tools", [])): return True
    return False
nog = [x for x in sites if not grounded(x)]
s1("1.15", sites and not nog, "Every site's agents can call a grounded capability (official check N10: actions.agentTools + website_ tool in the network)", ", ".join(nog) or "all sites")
brand = []
for f, t in docs_text.items():
    if re.search(r"\b(claude|anthropic|chatgpt|copilot)\b", t, re.I) and not f.endswith("CHANGELOG.md"): brand.append(os.path.relpath(f, ROOT))
s1("1.14", not brand, "No AI-assistant names in the documents (owner's decision)", ", ".join(brand) or "clean")

# ---------- Stage 2 ----------
T, D, I, Q = "Technological Implementation", "Design", "Potential Impact", "Quality of the Idea"
rt_ok = sites and all(exists("deploy", s, "runtime", "engine.js") for s in sites)
s2(T, 4, rt_ok and "unmodified" in readme.lower(), "Uses the official runtime and says it is unmodified")
s2(T, 3, any(len(read(p("deploy", s, n))) > 0 and len((jload(p("deploy", s, n)) or {}).get("tools", [])) >= 2 for s in sites for n in os.listdir(p("deploy", s)) if n.endswith(".network.json")), "A network with two or more agents")
s2(T, 3, any(exists("deploy", s, "site-actions.js") for s in sites) and any((man(s).get("actions") or {}).get("module") for s in sites), "Grounded capability: registered site action")
s2(T, 2, any((man(s).get("actions") or {}).get("bridge") for s in sites), "Action shared to other sites through the official bridge")
s2(T, 3, exists("packages", "sdk", "src", "fetchGuard.ts") and exists("packages", "sdk", "src", "verifier.ts"), "Real verification code (guarded fetch + verifier)")
s2(T, 3, tests_n >= 40, "Unit tests (40+ test blocks; parameterised blocks count once)", f"{tests_n} blocks found")
s2(T, 3, sum(e2e.values()) >= 3, "End-to-end checks in a browser", ", ".join(k for k, v in e2e.items() if v))
s2(T, 2, spec.get("fail") == 0 and spec.get("pass", 0) >= 7, "Specification checks recorded and all passing", f"{spec.get('pass')}/{(spec.get('pass') or 0) + (spec.get('fail') or 0)}")
s2(T, 2, bool(sdk) and all(k in (jload(p("package.json")) or {}).get("scripts", {}) for k in ("test", "deploy:build")), "Reproducible scripts (test, deploy:build)")
s2(D, 3, sites and all('name="viewport"' in read(p("deploy", s, "index.html")) for s in sites), "Responsive meta viewport on every site")
s2(D, 3, sites and all(re.search(r'<html[^>]*lang=', read(p("deploy", s, "index.html"))) for s in sites), "Page language set")
s2(D, 4, any("scripted" in read(p("deploy", s, "app.js")).lower() or exists("deploy", s, "demo-llm.js") for s in sites), "Works with no key (demo mode)")
s2(D, 3, "AI model settings" in read(p("deploy", "desk", "index.html")), "Key and model settings are reachable from the page")
s2(D, 3, "ORIGIN_MISMATCH" in read(p("deploy", "desk", "trustmesh.browser.js")) and "gate" in read(p("deploy", "desk", "app.js")), "Visible, specific reason for a blocked peer (gate name shown)")
s2(D, 3, len(shots) >= 3, "Three or more screenshots", f"{len(shots)}")
s2(D, 3, all(exists("brand", n) for n in ("logo.svg", "favicon.svg", "social-preview.png")), "Logo, favicon and social preview")
s2(D, 3, exists("day4", "results") and any("mobile" in f.lower() or "T6" in f for f in os.listdir(p("day4", "results"))), "Mobile layout checked")
s2(I, 5, bool(sdk.get("name")) and exists("packages", "sdk", "README.md") and len(read(p("packages", "sdk", "README.md"))) > 800, "SDK package with a real README")
s2(I, 4, bool(sdk) and not sdk.get("private") and bool(sdk.get("repository")) and bool(sdk.get("files")), "Publishable package metadata (not private, repository, files)")
s2(I, 3, exists("tools", "sign.ts") or exists("tools", "sign.mjs") or any(f.startswith("sign") for f in os.listdir(p("tools"))) if exists("tools") else False, "Signer tool for other sites")
s2(I, 5, exists("bench") and "miss" in read(p("bench", "README.md")).lower(), "Benchmark published with the misses")
s2(I, 3, any(exists("deploy", s, "playground.html") for s in sites), "Attack Playground others can use")
s2(I, 3, "npm install" in read(p("packages", "sdk", "README.md")) and "## Use" in readme, "Adoption docs (install and use)")
s2(I, 2, "Apache" in read(p("LICENSE"), 3000), "Permissive licence")
s2(Q, 5, any(re.search(r"threat|untrusted|attack", t, re.I) for t in docs_text.values()) and "padlock" in readme.lower(), "A specific problem and audience stated")
s2(Q, 5, "held-out" in readme.lower() and "13/20" in readme, "Honest, held-out evidence instead of a tuned number")
s2(Q, 5, "does not do" in readme.lower() or "limits" in readme.lower(), "Limits stated in the README")
s2(Q, 5, any(exists("docs", n) for n in os.listdir(p("docs")) if n.endswith(".pdf")) if exists("docs") else False, "Design document with architecture and risks")
s2(Q, 5, len(sites) >= 3 and exists("deploy", "desk", "demo-llm.js") and exists("video", "narration.json"), "A concrete demo that shows the idea in under two minutes")

MANUAL += [
    "Run the OFFICIAL Stage 1 script on the live desk: bash tools/semak.sh (step 4). It is what the judges run, and it must end with 'Result: PASS'.",
    "Video is under 2:00, on YouTube, set to Public (open it in a private window).",
    "Video shows the Project running in a web browser (yes if the screen recording is of the live site).",
    "Rule: video should include the ENTRANT explaining the Project. A synthetic narrator voice may not count; consider a short on-camera or own-voice intro.",
    "Video has no third-party trademarks or copyrighted music.",
    "The live site really works for a stranger: no login, no key needed for demo mode, Live mode works with a key.",
    "The text description has a paragraph on how the project follows the open agentic web specification.",
    "Public repo opens without login; public site stays up until the Judging Period ends (18 Jan 2027).",
]

# ---------- optional URL checks ----------
def http(url, method="GET"):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, method=method, headers={"User-Agent": "oaw-check"}), timeout=15)
        return r.status, dict(r.headers), r.read(200000)
    except urllib.error.HTTPError as e: return e.code, {}, b""
    except Exception as e: return 0, {}, str(e).encode()
URLCHK = []
if "--check-urls" in FLAGS:
    urls = set(re.findall(r"https://[\w.-]+\.vercel\.app", readme))
    for u in sorted(urls):
        st, h, _ = http(u + "/agent-manifest.json")
        ok = st == 200 and h.get("Access-Control-Allow-Origin") == "*"
        URLCHK.append((ok, f"{u}/agent-manifest.json", f"HTTP {st}, CORS {h.get('Access-Control-Allow-Origin')}"))
    for v in set(YOUTUBE.findall(readme)):
        st, _, body = http("https://www.youtube.com/oembed?url=" + v + "&format=json")
        URLCHK.append((st == 200, f"video {v}", "public (oEmbed 200)" if st == 200 else f"HTTP {st}: not public or not found"))

# ---------- report ----------
tot = {c: (sum(x[1] for x in v), sum(x[0] for x in v)) for c, v in S2.items()}
fails = [x for x in S1 if not x[1]]
total = sum(a for a, _ in tot.values())
out = []
out.append(f"HARD GATE (Stage 1): {'PASS' if not fails else 'FAIL'}   [{len(S1) - len(fails)}/{len(S1)} checks]")
if True:
    for i, ok, title, detail in S1:
        out.append(f"  [{'PASS' if ok else 'FAIL'}] {i} {title}" + (f"  ({detail})" if detail and (not ok or '--why' in FLAGS) else ""))
out.append(f"\nSTAGE 2 SIMULATED {total} / {sum(b for _, b in tot.values())}   (4 criteria, equal weight; a scan can see only part of it)")
for c, (a, b) in tot.items(): out.append(f"  {c:<32}{a:>3} / {b}")
fix = [(pts, t, d) for c, v in S2.items() for pts, got, t, d in v if got == 0]
if fix or fails:
    out.append("\nFIX NEXT")
    for i, ok, title, detail in fails: out.append(f"  BLOCKER  {i} {title}  <- {detail}")
    for pts, t, d in sorted(fix, reverse=True)[:8]: out.append(f"  +{pts}  {t}" + (f"  <- {d}" if d else ""))
if "--why" in FLAGS:
    out.append("\nEVIDENCE")
    for c, v in S2.items():
        for pts, got, t, d in v: out.append(f"  {c[:4]} {got}/{pts}  {t}" + (f"  ({d})" if d else ""))
if URLCHK:
    out.append("\nURL CHECKS")
    for ok, u, d in URLCHK: out.append(f"  [{'PASS' if ok else 'FAIL'}] {u}  {d}")
else:
    out.append("\n(run with --check-urls on a machine that can reach the public site to check the live URLs and the YouTube video)")
out.append("\nCHECK BY HAND (no scan can know)")
for m in MANUAL: out.append("  [ ?? ] " + m)
print("\n".join(out))
if "--json" in sys.argv:
    path = sys.argv[sys.argv.index("--json") + 1]
    json.dump({"stage1": [dict(id=i, ok=bool(ok), title=t, detail=d) for i, ok, t, d in S1], "stage2": {c: {"got": a, "max": b} for c, (a, b) in tot.items()}, "manual": MANUAL}, open(path, "w"), indent=1)
sys.exit(1 if fails or any(not x[0] for x in URLCHK) else 0)
