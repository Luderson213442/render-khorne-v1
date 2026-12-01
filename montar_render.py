"""Prepara o repositório de render a partir da produção:
1) copia video.html, player.js/css, cenas.js, narr_live.js, assets/ e img/ (JPEG q85) para cá;
2) lê do player (window.__X) as partes de narração e o TOTAL e monta audio.m4a na mesma linha do tempo;
3) grava quadros.txt (TOTAL × 30 fps) e atualiza o default do workflow.
uso: python -X utf8 montar_render.py"""
import json, os, shutil, subprocess, wave
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); PROD = os.path.join(AQUI, "..", "producao")
for f in ("video.html", "player.js", "player.css", "cenas.js", "narr_live.js"):
    shutil.copy(os.path.join(PROD, f), os.path.join(AQUI, f))
if os.path.exists(os.path.join(AQUI, "assets")): shutil.rmtree(os.path.join(AQUI, "assets"))
shutil.copytree(os.path.join(PROD, "assets"), os.path.join(AQUI, "assets"), ignore=shutil.ignore_patterns("bruto", "*.log", "*.py", "previa.jpg"))
os.makedirs(os.path.join(AQUI, "img"), exist_ok=True)
for f in os.listdir(os.path.join(PROD, "img")):
    if f.endswith(".jpg"):
        d = os.path.join(AQUI, "img", f)
        if not os.path.exists(d) or os.path.getmtime(d) < os.path.getmtime(os.path.join(PROD, "img", f)):
            Image.open(os.path.join(PROD, "img", f)).convert("RGB").save(d, quality=85)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1920, "height": 1080})
    pg.goto("file:///" + os.path.join(AQUI, "video.html").replace("\\", "/")); pg.wait_for_timeout(3000)
    x = pg.evaluate("window.__X()"); b.close()
SR = 24000; T = float(x["T"]); buf = np.zeros(int(T * SR) + SR, dtype=np.float32)
for r in x["R"]:
    with wave.open(os.path.join(PROD, r["src"]), "rb") as w:
        sr, n, ch, sw = w.getframerate(), w.getnframes(), w.getnchannels(), w.getsampwidth()
        a = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768
    if ch > 1: a = a.reshape(-1, ch).mean(1)
    if sr != SR: a = np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a)
    i = int(r["ini"] * SR); buf[i:i + len(a)] += a[: len(buf) - i]
wav = os.path.join(AQUI, "audio.wav")
with wave.open(wav, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(buf, -1, 1) * 32767).astype(np.int16).tobytes())
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-af", "loudnorm=I=-16:TP=-1.5", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                os.path.join(AQUI, "audio.m4a")], check=True)
os.remove(wav)
q = int(T * 30); open(os.path.join(AQUI, "quadros.txt"), "w").write(str(q))
y = os.path.join(AQUI, ".github", "workflows", "render.yml"); s = open(y, encoding="utf8").read()
import re; s = re.sub(r'default: "\d+"', f'default: "{q}"', s); open(y, "w", encoding="utf8").write(s)
print("partes", len(x["R"]), "total", round(T, 1), "s", "quadros", q)
