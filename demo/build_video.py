#!/usr/bin/env python3
"""Assemble bagipay-demo.mp4: stills paced to per-segment TTS narration."""
import subprocess
import sys
from pathlib import Path

DEMO = Path(__file__).parent
FPS = 30

# (image, duration seconds) — durations match seg1..seg5 narration lengths
PLAN = [
    ("shot-landing.png", 7.92),        # seg1 a
    ("shot-connected.png", 7.92),      # seg1 b
    ("shot-send.png", 9.00),           # seg2 a
    ("shot-request-qr.png", 8.00),     # seg2 b
    ("shot-pay.png", 6.04),            # seg2 c
    ("shot-split.png", 11.00),         # seg3 a
    ("shot-split-links2.png", 10.64),  # seg3 b
    ("card-memo.png", 25.40),          # seg4
    ("card-end.png", 14.52),           # seg5
]


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print("FAILED:", " ".join(cmd[:4]), "...")
        print(r.stderr[-1200:])
        sys.exit(1)


clips = []
for i, (img, dur) in enumerate(PLAN, 1):
    frames = int(round(dur * FPS))
    out = DEMO / f"clip{i}.mp4"
    vf = (
        f"scale=2560:1440,"
        f"zoompan=z='1.0+0.10*on/{frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
        f":d={frames}:s=1280x720"
    )
    run([
        "ffmpeg", "-v", "error", "-loop", "1", "-i", str(DEMO / img),
        "-vf", vf, "-t", str(dur), "-r", str(FPS),
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium",
        "-y", str(out),
    ])
    clips.append(out)
    print(f"clip{i}: {img} {dur}s ok")

concat_list = DEMO / "clips.txt"
concat_list.write_text("".join(f"file '{c}'\n" for c in clips))
silent = DEMO / "video-silent.mp4"
run([
    "ffmpeg", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(concat_list),
    "-c", "copy", "-y", str(silent),
])
print("silent concat ok")

# Voiceover: concat the 5 segment mp3s
vo_list = DEMO / "vo.txt"
vo_list.write_text("".join(f"file '{DEMO / f'seg{n}.mp3'}'\n" for n in range(1, 6)))
voice = DEMO / "voiceover.mp3"
run([
    "ffmpeg", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(vo_list),
    "-c:a", "libmp3lame", "-q:a", "2", "-y", str(voice),
])
print("voiceover ok")

final = DEMO / "bagipay-demo.mp4"
run([
    "ffmpeg", "-v", "error", "-i", str(silent), "-i", str(voice),
    "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
    "-c:a", "aac", "-b:a", "160k", "-shortest", "-y", str(final),
])
print("final:", final)
