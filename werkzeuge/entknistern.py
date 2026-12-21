#!/usr/bin/env python3
"""Vinyl-Knistern aus Musiktiteln entfernen:  entknistern.py <ein.mp3> <aus.mp3>
Kurze Impulse (< ca. 6 ms) im Hochton werden auf den Pegel der Umgebung gedrueckt; laengere Anschlaege (Hi-Hat, Snare, Zupfer) bleiben.
Danach adeclick (tiefere Plopps) und leichtes Rauschmindern. Immer vom Original ausgehen (Git-Historie), nicht mehrfach anwenden."""
import subprocess, sys
import numpy as np
SR, H = 44100, 32                                   # Huellkurve in 0,73-ms-Schritten
ein, aus = sys.argv[1:3]
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', ein, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
N = len(x); fr = np.fft.rfftfreq(N, 1 / SR)
def fenster(p, k, q):                                # gleitendes Quantil
    v = np.lib.stride_tricks.sliding_window_view(np.pad(p, k, mode='edge'), 2 * k + 1); return np.concatenate([np.quantile(v[i:i + 20000], q, axis=1) for i in range(0, len(v), 20000)])
rest = x.copy()
for lo, hi in ((1800, 4500), (4500, 9000), (9000, 22050)):
    m = 1 / (1 + np.exp(-(fr - lo) / (lo * .04))) * (1 if hi > 22000 else 1 / (1 + np.exp((fr - hi) / (hi * .04))))
    b = np.fft.irfft(np.fft.rfft(x, axis=0) * m[:, None], N, axis=0)
    n = N // H; p = np.abs(b[:n * H]).max(1).reshape(n, H).max(1) + 1e-7
    grund = fenster(p, 14, .5)                       # Umgebung +-10 ms: ein Knackser hebt den Median nicht, ein Anschlag schon
    g = np.where(p > 2.2 * grund, np.minimum(1, 1.1 * grund / p), 1.0)
    g = np.minimum(np.minimum(g, np.roll(g, 1)), np.roll(g, -1))   # Raender mitnehmen
    gs = np.interp(np.arange(N), (np.arange(n) + .5) * H, g)
    rest += b * (gs - 1)[:, None]
r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'adeclick=t=4,afftdn=nr=6:nf=-55,alimiter=limit=0.84:level=false', '-c:a', 'libmp3lame', '-b:a', '192k', aus], input=rest.astype(np.float32).tobytes()); sys.exit(r.returncode)
