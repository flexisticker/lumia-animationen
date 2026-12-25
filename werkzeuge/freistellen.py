#!/usr/bin/env python3
"""Animationen (MP4, schwarzer Hintergrund) → WebM mit Alphakanal: Motiv voll deckend, nur das Schwarz drumherum durchsichtig.
Ein Freisteller-Modell (ISNet) erkennt das Motiv, alles andere (Leuchten, Rauch, Funken) wird nach Helligkeit durchsichtig.
Ersetzt den alten ffmpeg-lumakey (machte auch dunkle Stellen IM Motiv durchsichtig).
Aufruf: python3 werkzeuge/freistellen.py --modell <isnet.onnx> [--ziel <ordner>] [--neu] <datei.mp4> …
Modell: npm-Paket @imgly/background-removal-node@1.4.5, dist/resources.json „/models/medium“ (Teile aneinanderhängen). Läuft nur hier
beim Erzeugen, wird nicht mit ausgeliefert. Braucht numpy, scipy, pillow, openvino, ffmpeg."""
import argparse, json, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SCHRITT = 3   # Motiv in jedem 3. Bild erkennen, dazwischen überblenden

def groesse(f):
    j = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', f]))['streams'][0]
    return j['width'], j['height'], j['r_frame_rate']

def masken(netz, bilder):
    """Motiv-Masken (halbe Auflösung) für eine Liste von Bildern, mehrere gleichzeitig (OpenVINO, bf16 wo die CPU es kann)."""
    import openvino as ov
    n, aus = 1024, [None] * len(bilder)
    q = ov.AsyncInferQueue(netz)
    def fertig(r, i):
        y = r.get_output_tensor(0).data.squeeze().astype(np.float32); b = bilder[i]
        aus[i] = np.asarray(Image.fromarray(y).resize((b.shape[1] // 2, b.shape[0] // 2), Image.BILINEAR), np.float32)
    q.set_callback(fertig)
    for i, b in enumerate(bilder):
        x = (np.asarray(Image.fromarray(b).resize((n, n), Image.BILINEAR), np.float32) - 128) / 256
        q.start_async([x.transpose(2, 0, 1)[None]], i)
    q.wait_all()
    return np.stack(aus)

def freistellen(netz, quelle, ziel):
    w, h, fps = groesse(quelle)
    roh = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', quelle, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
    bilder = np.frombuffer(roh, np.uint8).reshape(-1, h, w, 3); n = len(bilder)
    stellen = sorted(set(list(range(0, n, SCHRITT)) + [n - 1]))
    # Bewegt sich zwischen zwei Stützstellen viel, wird dort jedes Bild erkannt (sonst hinkt die Maske hinterher → Geisterbild/Löcher)
    klein = np.stack([b[::8, ::8].max(2) for b in bilder]).astype(np.float32) / 255
    schnell = [(x, y) for x, y in zip(stellen, stellen[1:]) if np.abs(klein[x] - klein[y]).mean() > .035 and y - x > 1]
    stellen = sorted(set(stellen) | {i for x, y in schnell for i in range(x, y)})
    # Zweimal erkennen: normal und aufgehellt (dunkle Beine/Bäuche vor Schwarz findet nur die aufgehellte Fassung)
    auf = (np.sqrt(np.arange(256) / 255) * 255).astype(np.uint8)
    m, hellm = masken(netz, [bilder[i] for i in stellen]), masken(netz, [auf[bilder[i]] for i in stellen])
    stuetze = np.stack([nd.zoom(nd.uniform_filter(x[::4, ::4], 3), (x.shape[0] / len(x[::4]), x.shape[1] / len(x[0, ::4])), order=1) for x in m])
    m = np.maximum(m, hellm * np.clip((stuetze - .07) / .07, 0, 1))   # nur ergänzen, wo auch die normale Erkennung etwas sieht – sonst schwarzer Fleck um das Motiv
    ruhig = np.array([not any(x <= i <= y for x, y in schnell) for i in stellen], np.float32)[:, None, None]
    glatt = nd.gaussian_filter1d(nd.median_filter(m, size=(3, 1, 1), mode='nearest'), .6, axis=0, mode='nearest')  # Aussetzer der Erkennung glätten → kein Flackern
    lang = nd.median_filter(m[:, ::2, ::2], size=(7, 1, 1), mode='nearest').repeat(2, 1).repeat(2, 2)[:, :m.shape[1], :m.shape[2]]   # kurz verlorene Teile aus den Nachbarbildern ergänzen
    m = np.maximum(glatt, lang) * ruhig + m * (1 - ruhig)
    tmp = ziel + '.teil.webm'
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{w}x{h}', '-r', fps, '-i', '-', '-i', quelle,
        '-map', '0:v', '-map', '1:a?', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '1800k', '-maxrate', '2500k', '-bufsize', '5000k', '-crf', '34',
        '-cpu-used', '5', '-row-mt', '1', '-auto-alt-ref', '0', '-c:a', 'libopus', '-b:a', '128k', tmp], stdin=subprocess.PIPE)
    for i in range(n):
        k = min(np.searchsorted(stellen, i, 'right') - 1, len(stellen) - 2); a, b = stellen[k], stellen[k + 1]
        t = (i - a) / (b - a); mk = m[k] * (1 - t) + m[k + 1] * t
        mk = np.asarray(Image.fromarray(mk).resize((w, h), Image.BILINEAR), np.float32)
        c = bilder[i].astype(np.float32) / 255; hell = c.max(2)
        f = np.clip((mk - .28) / .35, 0, 1)
        # Ein-/Ausblendung aus dem Schwarz: Motiv wird durchsichtig statt dunkel (sonst dunkles Geisterbild)
        innen = hell[::4, ::4][f[::4, ::4] > .5]; blende = np.clip((np.percentile(innen, 97) - .02) / .4, 0, 1) if len(innen) > 50 else 1
        f = f * blende; g = np.clip((hell - .03) / .5, 0, 1)
        al = np.maximum(f, g)
        aussen = np.clip(c / np.maximum(g, .12)[..., None], 0, 1)     # Leuchten vom Schwarz entmischen, sonst dunkler Saum
        rgb = aussen * (1 - f[..., None]) + np.clip(c / max(blende, .15), 0, 1) * f[..., None]
        p.stdin.write((np.dstack([rgb, al]) * 255 + .5).astype(np.uint8).tobytes())
    p.stdin.close()
    if p.wait(): raise RuntimeError('ffmpeg: ' + quelle)
    os.replace(tmp, ziel)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--modell', required=True); ap.add_argument('--ziel'); ap.add_argument('--neu', action='store_true', help='vorhandene Zieldateien überspringen'); ap.add_argument('dateien', nargs='+'); o = ap.parse_args()
    import openvino as ov
    modell = ov.Core().read_model(o.modell); modell.reshape([1, 3, 1024, 1024])
    s = ov.Core().compile_model(modell, 'CPU', {'PERFORMANCE_HINT': 'THROUGHPUT', 'INFERENCE_PRECISION_HINT': 'bf16'})
    for q in o.dateien:
        z = os.path.join(o.ziel or os.path.dirname(q), os.path.splitext(os.path.basename(q))[0] + '.webm')
        if o.neu and os.path.exists(z): continue
        try: freistellen(s, q, z); print('ok', z, os.path.getsize(z) // 1024, 'KB', flush=True)
        except Exception as e: print('FEHLER', q, e, flush=True)
