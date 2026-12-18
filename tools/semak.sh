#!/usr/bin/env bash
# semak.sh : ONE command. Downloads the PUBLIC GitHub repo (as a judge would see it), then checks that copy:
#   1) Stage 1 gate + simulated Stage 2 score   2) live sites + signatures   3) live URLs and the public YouTube video
# Run from the project folder:   bash tools/semak.sh
# It never pushes and never edits your files.
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; PRIV="$(dirname "$HERE")"
REPO="https://github.com/LordArris2025/qubro-trustmesh.git"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
say() { printf '\n\033[1m=== %s\033[0m\n' "$*"; }
FAIL=0
say "1/5 Download the public repo"
git clone -q --depth 1 "$REPO" "$TMP/pub" || { echo "STOP: cannot clone $REPO"; exit 1; }
PUBV="$(tr -d '[:space:]' < "$TMP/pub/VERSION")"; LOCV="$(tr -d '[:space:]' < "$PRIV/VERSION")"
echo "public repo: v$PUBV   local: v$LOCV"
if [[ "$PUBV" != "$LOCV" ]]; then echo "WARNING: GitHub is not at your local version. Run ./sync.sh then ./push.sh first."; FAIL=1; fi
say "2/5 Stage 1 gate and score (on the public copy)"
python3 -I "$HERE/oaw_check.py" "$TMP/pub" --why --check-urls || FAIL=1
say "3/5 Live sites and signatures"
( cd "$PRIV" && npx tsx tools/check-live.mjs ) | tail -20 ; [[ ${PIPESTATUS[0]} -eq 0 ]] || FAIL=1
say "4/5 Official Stage 1 script (the one the judges run) on the live desk"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
if [[ "$NODE_MAJOR" -lt 22 ]]; then
  echo "SKIPPED: needs Node.js 22 or newer (you have $NODE_MAJOR). Install it, then run again."; FAIL=1
else
  git clone -q --depth 1 https://github.com/cognizant-ai-labs/agentic-web.git "$TMP/official" || { echo "STOP: cannot clone the official repo"; exit 1; }
  echo "(takes a few minutes; it opens headless Chrome)"
  ( cd "$TMP/official" && node conformance/check_site.mjs https://qubro-tm-desk.vercel.app/ ) 2>&1 | grep -E "^(PASS|FAIL|REVIEW|WARN|INFO|Result)|^          [A-Z]" | grep -vE "^          (INFO)" | cut -c1-260
  [[ ${PIPESTATUS[0]} -eq 0 ]] || FAIL=1
fi
say "5/5 Result"
if [[ $FAIL -eq 0 ]]; then printf '\033[32mALL GOOD. Remaining by hand: the CHECK BY HAND list above.\033[0m\n'; else printf '\033[31mSOMETHING FAILED. Read the FAIL / WARNING lines above.\033[0m\n'; fi
exit $FAIL
