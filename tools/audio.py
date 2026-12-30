#!/usr/bin/env python3
"""Prepara i suoni in assets/audio. Uso: python3 tools/audio.py <pacchetto game-sound-effects> <pacchetto @fastmotion/sfx>
Registrazioni CC0 (Kenney, OpenGameArt, Freesound, SFX Kit di Wyzowl) + un motorino elettrico a spazzole modellato per ordini."""
import subprocess, sys, wave
from pathlib import Path
import numpy as np
SR = 44100; out = Path(__file__).resolve().parent.parent / 'assets/audio'; out.mkdir(parents=True, exist_ok=True)
G = Path(sys.argv[1]) / 'package/public/sounds'; F = Path(sys.argv[2]) / 'package/sounds'; rng = np.random.default_rng(32)

def load(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def save(name, x, peak=.7):
    x = x / np.abs(x).max() * peak
    with wave.open(str(out / f'{name}.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
def mp3(name): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out / f'{name}.wav', '-b:a', '80k', out / f'{name}.mp3'], check=True); (out / f'{name}.wav').unlink()
def shot(name, p, long=False, rate=1, maxs=None, fade=.02):
    x = load(p); i = np.argmax(np.abs(x) > np.abs(x).max() * .04); x = x[max(0, i - 40):]
    if maxs: x = x[:int(maxs * SR)]
    n = min(len(x), int(fade * SR)); x[-n:] *= np.linspace(1, 0, n); save(name, x); long and mp3(name)
def smooth(a, k): return np.convolve(np.pad(a, k, 'edge'), np.hanning(2 * k + 1) / np.hanning(2 * k + 1).sum(), 'valid')
def texture(x, secs, k=6):
    """Rumore continuo e perfettamente ciclico con lo spettro medio di una registrazione vera."""
    N = 2048; h = np.hanning(N); S = np.median([np.abs(np.fft.rfft(x[i:i + N] * h)) for i in range(0, len(x) - N, 256)], 0); n = int(secs * SR)
    m = np.interp(np.fft.rfftfreq(n, 1 / SR), np.fft.rfftfreq(N, 1 / SR), smooth(S, k)); return np.fft.irfft(m * np.exp(2j * np.pi * rng.random(len(m))), n)
def wander(n, amt, fmax, secs):
    """Oscillazione lenta casuale, periodica sulla lunghezza del ciclo."""
    k = np.arange(1, max(2, int(fmax * secs)) + 1); t = np.arange(n) / n; a = rng.normal(size=(len(k), 2)) / np.sqrt(len(k)); return amt * (np.cos(2 * np.pi * np.outer(t, k)) @ a[:, 0] + np.sin(2 * np.pi * np.outer(t, k)) @ a[:, 1])

# --- Motorino: 3 poli (6 commutazioni al giro), pignone 9 denti, corona 27. Riferimento 120 giri/s = 2 m/s.
SECS, ROT = 3, 120; n = SECS * SR; t = np.arange(n) / SR
turn = 2 * np.pi * ROT * t + wander(n, .22, 9, SECS) # la rotazione non è mai perfetta
# spettro del rumore di spazzole e ingranaggi preso da un trapano vero (stesso tipo di motore)
drill = load(G / 'opengameart/drill-1.mp3'); drill = drill[int(.1 * SR):int(.75 * SR)]
orders = {1: .30, 2: .16, 3: .34, 4: .10, 5: .08, 6: 1.0, 7: .12, 8: .10, 9: .62, 10: .10, 12: .55, 15: .16, 18: .42, 21: .08, 24: .24, 27: .20, 30: .13, 36: .12, 42: .07, 48: .05, 54: .04}
x = np.zeros(n)
for o, a in orders.items(): x += a * (1 + wander(n, .30, 14, SECS)) * np.sin(o * turn + rng.random() * 6.28 + wander(n, .5, 5, SECS))
x += .30 * np.sin(9 * turn + .8 * np.sin(turn / 3)) # la corona, leggermente ovale, fa ondeggiare l'ingranaggio
nb = texture(drill, SECS); nb /= nb.std(); arc = (.35 + .65 * np.maximum(0, np.sin(6 * turn)) ** 3) * (1 + .5 * np.sin(turn)) # strisciare delle spazzole a ogni commutazione
x = np.tanh(x * .42) + nb * arc * .16; save('motore', x, .8)
# --- Rotolamento: plastica su plastica
r = texture(load(F / 'foley/foley-plastic-slide.flac'), SECS, 3); r *= 1 + np.clip(wander(n, .35, 60, SECS), -.8, 1.5); save('rotola', r)
sk = load(G / 'freesound/tire_skid-4.mp3'); L = int(1.6 * SR); f = int(.25 * SR); a = int(1.5 * SR); seg = sk[a:a + L + f].copy(); w = np.linspace(0, 1, f); seg[:f] = seg[:f] * np.sqrt(w) + seg[L:L + f] * np.sqrt(1 - w); save('gomme', seg[:L])

for i in range(1, 4): shot(f'dadi{i}', G / f'casino-audio/dice-throw-{i}.mp3'); shot(f'plastica{i}', G / f'casino-audio/chips-collide-{i}.mp3'); shot(f'legno{i}', G / f'impact-sounds/impactWood_light_00{i - 1}.mp3'); shot(f'colpo{i}', G / f'impact-sounds/impactGeneric_light_00{i - 1}.mp3'); shot(f'asse{i}', G / f'impact-sounds/impactPlank_medium_00{i - 1}.mp3', maxs=.45, fade=.2)
for i, k in enumerate(['snap-firm', 'snap-medium', 'clip-firm', 'clip-medium', 'latch-firm']): shot(f'incastro{i + 1}', F / f'interface/click-{k}.flac')
for i, k in enumerate(['firm', 'medium', 'soft']): shot(f'giunto{i + 1}', F / f'interface/click-rocker-{k}.flac')
shot('crepita', G / 'opengameart/electric-1.mp3', maxs=1.2); mp3('crepita')
shot('petardo', F / 'celebration/celebration-popper.flac', True); shot('applausi', F / 'celebration/celebration-applause-big.flac', True); shot('folla', G / 'opengameart/crowd-1.mp3', True, maxs=5, fade=2)
