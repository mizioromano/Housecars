#!/usr/bin/env python3
"""Prepara i suoni in assets/audio. Uso: python3 tools/audio.py <pacchetto game-sound-effects> <pacchetto @fastmotion/sfx> <CC0-Public-Domain-Sounds>
Registrazioni CC0 (Kenney, OpenGameArt, Freesound, SFX Kit di Wyzowl, Benjamin Burnes). Nessun suono è sintetizzato: solo taglio, livelli e montaggio."""
import subprocess, sys, wave
from pathlib import Path
import numpy as np
SR = 44100; out = Path(__file__).resolve().parent.parent / 'assets/audio'; out.mkdir(parents=True, exist_ok=True)
G = Path(sys.argv[1]) / 'package/public/sounds'; F = Path(sys.argv[2]) / 'package/sounds'; rng = np.random.default_rng(32)
P = Path(sys.argv[3]); K = P / 'Micro Pack - Kitchen Knives'; J = P / 'bb - Japanese Pull Saw (Oct 2021)'; M = P / 'bb - Smol Mechanisms (May 2021)'

def load(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def save(name, x, peak=.7):
    x = x / np.abs(x).max() * peak
    with wave.open(str(out / f'{name}.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
def mp3(name): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out / f'{name}.wav', '-b:a', '80k', out / f'{name}.mp3'], check=True); (out / f'{name}.wav').unlink()
def shot(name, p, long=False, rate=1, maxs=None, fade=.02):
    x = load(p); i = np.argmax(np.abs(x) > np.abs(x).max() * .04); x = x[max(0, i - 40):]
    if maxs: x = x[:int(maxs * SR)]
    n = min(len(x), int(fade * SR)); x[-n:] *= np.linspace(1, 0, n); save(name, x); long and mp3(name)

# --- Ferro che striscia: spezzoni veri di lame e metallo, pareggiati di livello e ricuciti in un ciclo.
def level(x, w=.05, top=5):
    """Pareggia il volume nel tempo senza toccare il timbro."""
    n = int(w * SR); k = np.hanning(n) / np.hanning(n).sum(); e = np.sqrt(np.convolve(x * x, k, 'same')); ref = np.quantile(e, .8); return x * np.clip(ref / (e + 1e-6), .3, top), e
def chunks(p, lo=.12, cut=140):
    x = load(p); X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); x = np.fft.irfft(X * np.clip(f / cut - .5, 0, 1), len(x)); y, e = level(x); on = e > e.max() * lo; out_ = []; i = 0
    while i < len(x):
        if on[i]:
            j = i
            while j < len(x) and on[j]: j += 1
            if j - i > .16 * SR: c = y[i:j]; out_.append(c / c.std())
            i = j
        else: i += 1
    return out_
def quilt(pool, secs, seg=(.3, .8), fade=.16):
    """Accosta spezzoni a caso con dissolvenze incrociate; la fine si richiude sull'inizio."""
    n = int(secs * SR); f = int(fade * SR); y = np.zeros(n); i = 0; last = -1
    while i < n:
        k = rng.integers(len(pool));
        if k == last and len(pool) > 1: continue
        last = k; c = pool[k]; m = min(len(c), int(rng.uniform(*seg) * SR)); 
        if n - i < m * 1.5: m = min(len(c), n - i + f)
        o = rng.integers(len(c) - m + 1); c = c[o:o + m].copy(); q = min(f, m // 2); w = np.sin(np.linspace(0, np.pi / 2, q)); c[:q] *= w; c[-q:] *= w[::-1]
        np.add.at(y, (np.arange(m) + i) % n, c); i += m - q
    return y
def gather(root, names, **k): return [c for a in names for c in chunks(root / a, **k)]
soft = gather(K, ['Big Knife - Unsheath 2.wav', 'Big Knife - Sheath 1.wav', 'Small Knife - Sheath 1.wav', 'Small Knife - Scrape 2.wav', 'Big Knife - Unsheath 1.wav', 'Big Knife - Scrape 3.wav', 'Big Knife - Scrape 9.wav']) + gather(J, ['Scrape 01.wav', 'Scrape 02.wav'])
hard = gather(K, ['Big Knife - Scrape 2.wav', 'Big Knife - Scrape 4.wav', 'Big Knife - Scrape 5.wav', 'Big Knife - Scrape 8.wav', 'Small Knife - Scrape 6.wav', 'Unpleasant Scraping 2.wav'])
print('spezzoni di ferro:', len(soft), len(hard), 'secondi', round(sum(map(len, soft)) / SR, 1), round(sum(map(len, hard)) / SR, 1))
dense = lambda pool, secs, k: sum(quilt(pool, secs) for _ in range(k)) / np.sqrt(k) # due contatti insieme, come le due trecce
save('ferro', np.tanh(dense(soft, 5, 2) * .3)); save('stridio', np.tanh(dense(hard, 4, 3) * .3))

# --- Ingranaggio: scatti veri di un cricchetto
def clicks(p, w=.045):
    x = load(p); e = np.convolve(np.abs(x), np.ones(88) / 88, 'same'); th = e.max() * .22; r = []; i = 0
    while i < len(x):
        if e[i] > th: a = max(0, i - 130); c = x[a:a + int(w * SR)].copy(); c[-600:] *= np.linspace(1, 0, min(600, len(c))) if len(c) >= 600 else 1; r.append(c / np.abs(c).max()); i += int(.035 * SR)
        else: i += 1
    return r
teeth = [c for i in (2, 3, 4, 5) for c in clicks(M / f'Ratchet Muted {i}.wav')] + [c for i in (1, 2, 5) for c in clicks(M / f'Cable Coiler {i}.wav')]
teeth = [c for c in teeth if len(c) > 1200]; print('scatti di ingranaggio:', len(teeth)); n = 4 * SR; y = np.zeros(n); RATE = 1100
for k in range(4 * RATE): # così fitti e irregolari che gli scatti si fondono: ingranaggio che gira, niente ticchettio
    c = teeth[rng.integers(len(teeth))]; c = c / c.std() * rng.uniform(.7, 1); at = int((k + rng.uniform(-.5, .5)) / RATE * SR); np.add.at(y, (np.arange(len(c)) + at) % n, c)
y = np.tile(y, 3); y, _ = level(y, .02, 2); y = y[n:2 * n]
save('ingranaggio', y)
for i in range(1, 4): shot(f'dadi{i}', G / f'casino-audio/dice-throw-{i}.mp3'); shot(f'plastica{i}', G / f'casino-audio/chips-collide-{i}.mp3'); shot(f'legno{i}', G / f'impact-sounds/impactWood_light_00{i - 1}.mp3'); shot(f'colpo{i}', G / f'impact-sounds/impactGeneric_light_00{i - 1}.mp3'); shot(f'asse{i}', G / f'impact-sounds/impactPlank_medium_00{i - 1}.mp3', maxs=.45, fade=.2)
for i, k in enumerate(['snap-firm', 'snap-medium', 'clip-firm', 'clip-medium', 'latch-firm']): shot(f'incastro{i + 1}', F / f'interface/click-{k}.flac')
for i in (1, 2, 3): shot(f'semaforo{i}', M / f'Click Button {i}.wav')
shot('via', G / 'opengameart/bell-1.mp3', True, maxs=1.6, fade=.6)
shot('petardo', F / 'celebration/celebration-popper.flac', True); shot('applausi', F / 'celebration/celebration-applause-big.flac', True); shot('folla', G / 'opengameart/crowd-1.mp3', True, maxs=5, fade=2)

# --- Pioggia: registrazione vera e fitta (OpenGameArt, CC0), pareggiata perché resti un fruscio senza gocce che ticchettano, richiusa in ciclo.
def rain(p, secs=6, fade=1.2):
    x = load(p)[int(.8 * SR):]; X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); x = np.fft.irfft(X * np.clip(f / 160 - .5, 0, 1) / (1 + (f / 5200) ** 4), len(x)); x, _ = level(x, .03, 3)
    n, q = int(secs * SR), int(fade * SR); y = x[:n].copy(); w = np.sin(np.linspace(0, np.pi / 2, q)); y[:q] = y[:q] * w + x[n:n + q] * w[::-1]; y /= y.std(); return np.tanh(y * .45)
save('pioggia', rain(G / 'opengameart/rain-2.mp3')); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out / 'pioggia.wav', '-ar', '22050', out / 'p.wav'], check=True); (out / 'p.wav').replace(out / 'pioggia.wav')
