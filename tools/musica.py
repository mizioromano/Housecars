#!/usr/bin/env python3
"""Prepara le musiche in assets/musica. Uso: python3 tools/musica.py <titolo.mp3> <menu.mp3> <gara.mp3>
Brani dell'autore del gioco (Lyria). Menu e gara diventano cicli: si cerca il punto in cui il brano torna su sé stesso a tempo, poi si cuce con una dissolvenza.
Attorno al ciclo si tengono 0,25 s in più per parte, così il ritardo dell'mp3 non fa sentire lo stacco (LOOP in js/audio.js). Il titolo è l'apertura del brano cucita al finale."""
import json, subprocess, sys, wave
from pathlib import Path
import numpy as np
SR = 44100; HOP = 441; PAD = .25; out = Path(__file__).resolve().parent.parent / 'assets/musica'; out.mkdir(exist_ok=True)
def load(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float).reshape(-1, 2)
def features(x):
    m = x.mean(1); n = 4096; w = np.hanning(n); k = (len(m) - n) // HOP; f = np.fft.rfftfreq(n, 1 / SR); edges = np.geomspace(50, 9000, 61); band = np.searchsorted(edges, f); F = np.zeros((k, 60))
    for i in range(k):
        X = np.abs(np.fft.rfft(m[i * HOP:i * HOP + n] * w)); F[i] = [0] * 60; np.add.at(F[i], band[(band > 0) & (band < 61)] - 1, X[(band > 0) & (band < 61)])
    F = np.log1p(F); on = np.maximum(0, np.diff(F, axis=0, prepend=F[:1])).sum(1); return F, on
def tempo(on):
    o = on - on.mean(); ac = np.fft.irfft(np.abs(np.fft.rfft(o, 2 * len(o))) ** 2)[:600]; lag = np.arange(600); ok = (lag >= 30) & (lag <= 100); s = ac.copy()
    for k in (2, 4): s[:600 // k] += ac[::k][:600 // k]
    s[~ok] = -1e18; p = int(s.argmax()); return p # periodo della battuta in centesimi di secondo
def joint(x, F, a, b, win=3.0):
    """Coppia (i, j) più simile: dopo i il brano suona come dopo j."""
    n = int(win * 100); best = (-9, 0, 0); G = F - F.mean(0); G /= G.std(0) + 1e-6
    for i in range(int(a[0] * 100), int(a[1] * 100), 2):
        A = G[max(0, i - n // 2):i + n]; h = i - max(0, i - n // 2)
        for j in range(int(b[0] * 100), min(int(b[1] * 100), len(G) - n), 2):
            B = G[j - h:j + n]; s = (A * B).mean()
            if s > best[0]: best = (s, i, j)
    s, i, j = best; i *= HOP; j *= HOP; m = x.mean(1); q = int(.15 * SR); r = int(.03 * SR); A = m[i:i + q]; c = [float(np.dot(A, m[j + d:j + d + q]) / (np.linalg.norm(A) * np.linalg.norm(m[j + d:j + d + q]) + 1e-9)) for d in range(-r, r, 2)]; d = int(np.argmax(c)) * 2 - r # allineamento al campione
    return i, j + d, s, max(c)
def mix(old, new, secs=.06): n = int(secs * SR); t = np.linspace(0, np.pi / 2, n)[:, None]; return old[:n] * np.cos(t) + new[:n] * np.sin(t), n
def save(name, x, peak=.89):
    x = x / np.abs(x).max() * peak; p = out / f'{name}.wav'
    with wave.open(str(p), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-map_metadata', '-1', '-b:a', '112k', out / f'{name}.mp3'], check=True); p.unlink()
def loop(name, src, a, b):
    x = load(src); F, on = features(x); i, j, s, c = joint(x, F, a, b); y = x[i:j].copy(); seam, n = mix(x[j:], x[i:]); y[:n] = seam # la testa del ciclo nasce dalla coda
    k = int(PAD * SR); save(name, np.concatenate([y[-k:], y, y[:k]])); print(name, 'battito', tempo(on), 'da', round(i / SR, 2), 'a', round(j / SR, 2), 'durata', round((j - i) / SR, 4), 'somiglianza', round(s, 2), 'onda', round(c, 2)); return (j - i) / SR
def title(src):
    x = load(src); F, on = features(x); e = np.abs(x).max(1); end = np.nonzero(e > .004)[0][-1]; i, j, s, c = joint(x, F, (10, 16), (end / SR - 11, end / SR - 5), 2); seam, n = mix(x[i:], x[j:]); y = np.concatenate([x[:i], seam, x[j + n:end]]); y[-2000:] *= np.linspace(1, 0, 2000)[:, None]
    save('titolo', y); print('titolo', 'battito', tempo(on), 'taglio', round(i / SR, 2), round(j / SR, 2), 'durata', round(len(y) / SR, 2), 'somiglianza', round(s, 2), 'onda', round(c, 2))
if __name__ == '__main__':
    title(sys.argv[1]); L = {'menu': loop('menu', sys.argv[2], (0, 12), (40, 57)), 'gara': loop('gara', sys.argv[3], (0, 20), (85, 116))}; print('LOOP', json.dumps({k: round(v, 5) for k, v in L.items()}))
