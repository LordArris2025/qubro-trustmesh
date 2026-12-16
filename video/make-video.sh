#!/bin/bash
# Rebuilds the demo video (about 110 s): intro = deck slides 1-4, demo = real desk + Playground (demo mode), one still of the Live-mode test with a real model, slide 9, closing card.
# Voice: Kokoro "af_sarah" (open-source TTS, downloaded from GitHub, ~350 MB, not committed).
# Needs: python3 + pip kokoro-onnx soundfile pillow, ffmpeg, node + playwright (chromium), LibreOffice + pdftoppm (for the slide images).
# Run from the repo root:  bash video/make-video.sh   -> $WORK/final.mp4   (WORK defaults to /tmp/qubro-video)
set -e
ROOT=$(pwd); W=${WORK:-/tmp/qubro-video}; mkdir -p "$W/tts" "$W/img"; cp video/narration.json video/record.cjs video/card.cjs video/assemble.py "$W/"
[ -f "$W/tts/kokoro-v1.0.onnx" ] || curl -sL -o "$W/tts/kokoro-v1.0.onnx" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
[ -f "$W/tts/voices-v1.0.bin" ] || curl -sL -o "$W/tts/voices-v1.0.bin" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
# slide images from the deck (slides 1, 2, 3, 4, 9)
# the video copy of the deck has no author or event line on slide 1
(cd docs/deck && NO_BYLINE=1 OUT_FILE="$W/Qubro_TrustMesh_Deck.pptx" node build-deck.cjs >/dev/null)
soffice --headless --convert-to pdf --outdir "$W" "$W/Qubro_TrustMesh_Deck.pptx" >/dev/null 2>&1
for n in 1 2 3 4 9; do pdftoppm -png -r 128 -f $n -l $n "$W/Qubro_TrustMesh_Deck.pdf" "$W/img/raw$n"; python3 -c "
import glob;from PIL import Image
f=glob.glob('$W/img/raw$n-*.png')[0];Image.open(f).convert('RGB').resize((1280,720)).save('$W/img/slide0$n.png')"; done
npm run caller >/dev/null
node day2/serve.mjs caller/build 127.0.0.1 8100 >/dev/null 2>&1 &
for p in a:8101 b:8102 c:8103; do node day2/serve.mjs vendors/build/${p%%:*} localhost ${p##*:} --tm-cors >/dev/null 2>&1 & done; sleep 2
cp "$ROOT/video/live-test.png" "$W/img/live.png"
cd "$W"
python3 - <<'PY'
import json,soundfile as sf,numpy as np
from kokoro_onnx import Kokoro
k=Kokoro("tts/kokoro-v1.0.onnx","tts/voices-v1.0.bin"); n=json.load(open("narration.json"))
for s in n:
    a,sr=k.create(s["text"],voice="af_sarah",speed=1.0,lang="en-us"); a=np.concatenate([a,np.zeros(int(sr*0.5),dtype=a.dtype)])
    import soundfile; sf.write(f"tts/{s['id']}.wav",a,sr); s["dur"]=round(len(a)/sr,3)
json.dump(n,open("narration.json","w"),indent=1)
open("list.txt","w").write("".join(f"file 'tts/{s['id']}.wav'\n" for s in n))
PY
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c copy narr.wav
node record.cjs; node card.cjs; python3 assemble.py
pkill -f day2/serve.mjs || true
