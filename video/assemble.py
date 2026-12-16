# Joins the intro slides, the recorded demo and the closing card into one video with narration and burned captions.
# Run from the work folder that holds narration.json, narr.wav, rec/, img/ (see make-video.sh).
import json, subprocess, re, glob, os
n = json.load(open("narration.json")); meta = json.load(open("rec/meta.json"))
run = lambda a: subprocess.run(a, check=True)
ENC = ["-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p"]
os.makedirs("seg", exist_ok=True); parts = []
for s in n:
    if s["kind"] in ("still", "card"):
        d = s["dur"]; img = s.get("img", "img/card.png"); t = f"seg/{s['id']}.tmp.mp4"
        run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", img, "-vf", f"format=yuv420p,loop=-1:1,trim=duration={d:.3f},fade=t=in:st=0:d=0.25,fade=t=out:st={d-0.25:.3f}:d=0.25", *ENC, "-r", "30", t]); parts.append((f"seg/{s['id']}.mp4", t))
D = sum(s["dur"] for s in n if s["kind"] == "demo")
run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(meta["lead"]), "-i", glob.glob("rec/page@*.webm")[0], "-vf", f"fps=30,format=yuv420p,trim=duration={D:.3f},fade=t=in:st=0:d=0.25", *ENC, "seg/demo.tmp.mp4"]); parts.append(("seg/demo.mp4", "seg/demo.tmp.mp4"))
for o, t in parts: os.rename(t, o)
order = []
for s in n:
    p = "seg/demo.mp4" if s["kind"] == "demo" else f"seg/{s['id']}.mp4"
    if not order or order[-1] != p: order.append(p)
open("vlist.txt", "w").write("".join(f"file '{o}'\n" for o in order))
run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "vlist.txt", "-c", "copy", "noaud.tmp.mp4"]); os.rename("noaud.tmp.mp4", "noaud.mp4")
def ts(t): return f"{int(t//3600):02d}:{int(t%3600//60):02d}:{t%60:06.3f}".replace(".", ",")
out = []; c = 0; i = 1
for s in n:
    cur = []; chunks = []; dur = s["dur"] - 0.5
    for w in s["text"].split():
        cur.append(w)
        if len(cur) >= 11 or (re.search(r"[.,?:]$", w) and len(cur) >= 6): chunks.append(" ".join(cur)); cur = []
    if cur: (chunks.__setitem__(-1, chunks[-1] + " " + " ".join(cur)) if chunks and len(cur) < 4 else chunks.append(" ".join(cur)))
    tot = sum(len(x) for x in chunks); t = c
    for x in chunks:
        d = dur * len(x) / tot; out.append(f"{i}\n{ts(t)} --> {ts(t+d)}\n{x}\n"); i += 1; t += d
    c += s["dur"]
open("subs.srt", "w").write("\n".join(out))
run(["ffmpeg", "-y", "-loglevel", "error", "-i", "noaud.mp4", "-i", "narr.wav", "-vf", "subtitles=subs.srt:force_style='FontName=DejaVu Sans,FontSize=10,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1.5,Shadow=0,Alignment=2,MarginV=14',format=yuv420p", "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", "final.tmp.mp4"]); os.rename("final.tmp.mp4", "final.mp4")
print("final.mp4", round(c, 1), "s")
