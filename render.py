"""Captura quadros do player HTML (sem legenda/controles) e codifica um trecho em MP4.
uso: python render.py --ini 0 --fim 1704 --out chunk_00.mp4 [--fps 30]
"""
import argparse, base64, os, subprocess, time
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--ini", type=int, required=True)   # quadro inicial (inclusivo)
ap.add_argument("--fim", type=int, required=True)   # quadro final (exclusivo)
ap.add_argument("--out", required=True)
ap.add_argument("--fps", type=int, default=30)
a = ap.parse_args()
AQUI = os.path.dirname(os.path.abspath(__file__))
URL = "file:///" + os.path.join(AQUI, "video.html").replace("\\", "/").lstrip("/")
IMGS = sorted(f for f in os.listdir(os.path.join(AQUI, "img")) if f.endswith(".jpg"))

INIT = """
document.addEventListener('DOMContentLoaded', () => {
  const s = document.createElement('style');
  s.textContent = '#sub,#ctl{display:none!important} #fade{animation:none!important} #stagewrap{height:1080px}';
  document.head.appendChild(s);
});
"""
PASSO = """async ([t, fades]) => {
  window.__seek(t);
  let op = 0;
  for (const f of fades) { const d = t - f; if (d >= 0 && d < 0.2) op = 1 - d / 0.2; }
  document.getElementById('fade').style.opacity = op;
  const pend = [...document.images].filter(i => !i.complete || !i.naturalWidth);
  await Promise.all(pend.map(i => i.decode().catch(() => 0)));
}"""

ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(a.fps), "-i", "-",
                       "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", "-r", str(a.fps),
                       "-g", str(a.fps * 4), a.out], stdin=subprocess.PIPE)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--disable-gpu-vsync", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1920, "height": 1080})
    pg.add_init_script(INIT)
    pg.goto(URL); pg.wait_for_function("window.__seek && window.__S && window.__S.length > 0")
    pg.evaluate("window.dispatchEvent(new Event('resize'))")
    pg.evaluate("async (l) => { await Promise.all(l.map(f => { const i = new Image(); i.src = 'img/' + f; return i.decode().catch(() => 0); })); await document.fonts.ready; }", IMGS)
    fades = pg.evaluate("window.__S.filter((s, k) => k > 0 && s.nivel !== window.__S[k-1].nivel).map(s => s.vi)")
    cdp = pg.context.new_cdp_session(pg)
    t0 = time.time()
    for f in range(a.ini, a.fim):
        pg.evaluate(PASSO, [f / a.fps, fades])
        d = cdp.send("Page.captureScreenshot", {"format": "jpeg", "quality": 92, "clip": {"x": 0, "y": 0, "width": 1920, "height": 1080, "scale": 1}})
        ff.stdin.write(base64.b64decode(d["data"]))
        if (f - a.ini) % 300 == 0: print(f"quadro {f} ({f - a.ini}/{a.fim - a.ini}) {round((f - a.ini + 1) / (time.time() - t0), 2)} qps", flush=True)
    b.close()
ff.stdin.close(); ff.wait()
print("ok", a.out, a.fim - a.ini, "quadros em", int(time.time() - t0), "s")
