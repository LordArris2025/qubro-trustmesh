#!/bin/bash
# Rebuild the judges guide PDF (needs python3 + playwright chromium).
cd "$(dirname "$0")" && python3 ../blueprint/render.py judges-guide.html ../Qubro_TrustMesh_Judges_Guide.pdf
