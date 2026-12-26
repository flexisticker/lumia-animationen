#!/usr/bin/env python3
"""Entfernt einen fest stehenden, halbdurchsichtigen dunklen Kasten aus einer Hintergrund-Schleife (kostenlos, ohne neue Erzeugung).

Idee: Aus dem Standbild (Median der Bilder) wird an der Kastenkante gemessen, wie stark abgedunkelt ist. Daraus entsteht das saubere
Standbild und die Differenz „sauber minus dunkel“, die auf jedes Bild addiert wird (Bewegung bleibt erhalten).
Aufruf: kasten-weg.py <ein.mp4> <aus.mp4|aus.png> <name>     (aus.png = nur das saubere Standbild)
Nur einmal auf das Original anwenden; Originale in der Git-Historie vor dem 26.12.2026.
"""
import subprocess, sys, json
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates, distance_transform_edt

# Ecken im Uhrzeigersinn ab links oben, in Bildpunkten. rauch = davor zieht Rauch vorbei (dort weniger aufhellen)
KASTEN = {
    'skerrion': dict(ecken=[(353, 857), (727, 857), (727, 1063), (353, 1063)]),
    'jumprun': dict(ecken=[(362, 780), (717.5, 780), (717.5, 1000.5), (362, 1000.5)]),
    'scifi-quer': dict(ecken=[(727.5, 408), (1192, 408), (1192, 672), (727.5, 672)], glas=(0, 274)),
    'strategie': dict(ecken=[(401, 1010), (682, 1010), (728, 1155.5), (349, 1155.5)], rauch=True, hell=(50, 66), naht=6),
    'rpg': dict(ecken=[(270, 824.5), (830, 824.5), (830, 1112.5), (270, 1112.5)], weich=(90, 110), nur=(350, 740), bmin=-12),
    'scifi': dict(rahmen=[(423, 445, 684, 1040), (643, 667, 684, 966), (423, 667, 682, 713)]),
}

def lesen(f, w, h, jedes=1):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'select=not(mod(n\\,{jedes}))', '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    while len(b := p.stdout.read(w * h * 3)) == w * h * 3: yield np.frombuffer(b, np.uint8).reshape(h, w, 3)

def abstand(ecken, w, h):
    """vorzeichenbehafteter Abstand zur Kante (innen positiv), Vieleck ist konvex"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); d = np.full((h, w), 1e9, np.float32)
    for (ax, ay), (bx, by) in zip(ecken, ecken[1:] + ecken[:1]):
        l = np.hypot(bx - ax, by - ay); d = np.minimum(d, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l)
    return d

def rand(ecken, bild):
    """Paare innen/außen entlang der Kante"""
    P, I, A = [], [], []
    for (ax, ay), (bx, by) in zip(ecken, ecken[1:] + ecken[:1]):
        l = np.hypot(bx - ax, by - ay); t = np.arange(8, l - 8, 2.0); tx, ty = (bx - ax) / l, (by - ay) / l; nx, ny = -ty, tx   # Normale nach innen
        def probe(s): return np.mean([[map_coordinates(bild[..., c], [ay + ty * t + ny * s * k, ax + tx * t + nx * s * k], order=1) for c in range(3)] for k in range(4, 10)], 0).T
        P.append(np.c_[ax + tx * t, ay + ty * t]); I.append(probe(1)); A.append(probe(-1))
    return P, I, A

def ohne_rahmen(M, K):
    """nur eine Rahmenlinie (kein dunkler Inhalt): Streifen quer zur Linie von beiden Seiten her überblenden"""
    C = M.copy(); g1 = lambda v: gaussian_filter1d(v, 5, axis=0)
    for x0, x1, y0, y1 in K['rahmen']:
        hoch = y1 - y0 > x1 - x0; n = (x1 - x0) if hoch else (y1 - y0); t = ((np.arange(n) + .5) / n)[:, None, None]
        l, r = (g1(C[y0:y1, x0 - 3:x0].mean(1)), g1(C[y0:y1, x1:x1 + 3].mean(1))) if hoch else (g1(C[y0 - 3:y0, x0:x1].mean(0)), g1(C[y1:y1 + 3, x0:x1].mean(0)))
        f = l[None] * (1 - t) + r[None] * t; C[y0:y1, x0:x1] = f.transpose(1, 0, 2) if hoch else f
    return C, None

def sauber(M, K):
    if K.get('rahmen'): return ohne_rahmen(M, K)
    h, w, _ = M.shape; E = [tuple(map(float, e)) for e in K['ecken']]; d = abstand(E, w, h); P, I, A = rand(E, M); i, a = np.concatenate(I), np.concatenate(A); C = M.copy(); gs = []
    if K.get('nur'): px = np.concatenate(P)[:, 0]; gilt = (px > K['nur'][0]) & (px < K['nur'][1])
    else: gilt = np.ones(len(i), bool)
    for c in range(3):   # Aufhellung je Farbe: außen = g · innen + b, Ausreißer (Gegenstände vor dem Kasten) zählen nicht
        g = gilt.copy()
        for _ in range(8):
            X = np.c_[i[g, c], np.ones(g.sum())]; k = np.linalg.lstsq(X, a[g, c], rcond=None)[0]; k[0] = np.clip(k[0], 1, 4); k[1] = np.median(a[g, c] - k[0] * i[g, c]); r = np.abs(a[:, c] - k[0] * i[:, c] - k[1]); g = gilt & (r < max(6, 1.5 * np.median(r[gilt])))
        if k[1] < K.get('bmin', -99): k = np.array([np.median((a[g, c] - K['bmin']) / np.maximum(i[g, c], 1)), K['bmin']])   # sonst kippt die dunkle Mitte in eine andere Farbe
        gs.append(k.round(2).tolist()); C[..., c] = k[0] * M[..., c] + k[1]
    print('Aufhellung', gs, file=sys.stderr)
    # Restunterschied an der Kante weich nach innen auslaufen lassen
    y0, y1, x0, x1 = (int(v) for v in (np.where((d > 0).any(1))[0][0], np.where((d > 0).any(1))[0][-1] + 1, np.where((d > 0).any(0))[0][0], np.where((d > 0).any(0))[0][-1] + 1))
    pts = np.concatenate(P)[gilt][::4]; g = np.array([k[0] for k in gs]); b = np.array([k[1] for k in gs]); rest = np.concatenate([gaussian_filter1d(np.clip(A_ - (g * I_ + b), -45, 45), 9, axis=0) for I_, A_ in zip(I, A)])[gilt][::4]
    yy, xx = np.mgrid[y0:y1:4, x0:x1:4]; q = (yy[..., None] - pts[:, 1]) ** 2 + (xx[..., None] - pts[:, 0]) ** 2; wg = 1 / (q + 60.0) ** 1.5; feld = (wg @ rest) / wg.sum(-1)[..., None]
    feld = np.stack([np.asarray(Image.fromarray(feld[..., c].astype(np.float32)).resize((x1 - x0, y1 - y0), Image.BICUBIC)) for c in range(3)], -1); C[y0:y1, x0:x1] += feld
    if K.get('glas'):   # Regentropfen auf der Scheibe: feine Struktur von einer anderen Stelle der Scheibe übernehmen
        dx, dy = K['glas']; T = np.roll(M, (-dy, -dx), (0, 1)); T = T - gaussian_filter(T, (9, 9, 0)); C += T * .9
    m = np.clip(d / 1.0 + .5, 0, 1)[..., None]
    if K.get('hell'): m = m * (1 - np.clip((gaussian_filter(M.mean(-1), 1) - K['hell'][0]) / (K['hell'][1] - K['hell'][0]), 0, 1))[..., None]   # Figuren vor dem Kasten sind nicht abgedunkelt
    if K.get('weich'): xs = np.arange(w); f = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1)); m = m * (f((xs - E[0][0]) / K['weich'][0]) * f((E[1][0] - xs) / K['weich'][1]))[None, :, None]
    C = M * (1 - m) + C * m
    # die Kante selbst (Mischpunkte) aus den Nachbarn quer zur Kante neu füllen
    naht = (np.abs(d) < K.get('naht', 3.6)) & (m[..., 0] < 2); ok = ~naht; dist, (iy, ix) = distance_transform_edt(naht, return_indices=True); F = C[iy, ix]; F = np.where(naht[..., None], gaussian_filter(F, (2.2, 2.2, 0)), C); return np.clip(F, 0, 255), d

def main():
    ein, aus, name = sys.argv[1:4]; K = KASTEN[name]; s = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'json', ein], capture_output=True).stdout)['streams'][0]; w, h = s['width'], s['height']
    M = np.median(np.stack(list(lesen(ein, w, h, 9))), 0).astype(np.float32)
    if K.get('rauch'): M0 = next(lesen(ein, w, h)).astype(np.float32); M = M0   # erstes Bild ist ohne Rauch
    C, d = sauber(M, K); D = C - M
    if aus.endswith('.png'): Image.fromarray(C.astype(np.uint8)).save(aus); return
    ys, xs = np.where(np.abs(D).max(-1) > .3); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; D = D[y0:y1, x0:x1]; M = M[y0:y1, x0:x1]; rng = np.random.default_rng(1)
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', '25', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-maxrate', '4M', '-bufsize', '8M', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-an', '-movflags', '+faststart', aus], stdin=subprocess.PIPE)
    for b in lesen(ein, w, h):
        b = b.copy(); t = b[y0:y1, x0:x1].astype(np.float32); e = 1.0
        if K.get('rauch'): e = 1 - np.clip((gaussian_filter(t.mean(-1), 6) - gaussian_filter(M.mean(-1), 6)) / 95, 0, 1)[..., None]
        b[y0:y1, x0:x1] = np.clip(t + D * e + rng.uniform(0, 1, t.shape), 0, 255).astype(np.uint8); p.stdin.write(b.tobytes())
    p.stdin.close(); sys.exit(p.wait())

if __name__ == '__main__': main()
