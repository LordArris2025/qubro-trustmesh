#!/bin/bash
# Rebuild the blueprint PDF. Needs python3 + playwright (chromium) and fonts Inter + DejaVu.
set -e
cd "$(dirname "$0")"
python3 make5.py && python3 render.py out.html ../Qubro_TrustMesh_v5_Blueprint.pdf
echo "Done -> docs/Qubro_TrustMesh_v5_Blueprint.pdf"
