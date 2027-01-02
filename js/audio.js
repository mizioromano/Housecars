// Suoni: solo registrazioni vere (ferro che striscia, ingranaggio, urti, plastica, pubblico),
// collocate nello spazio con il riverbero di una stanza. I file nascono da tools/audio.py.
import { Music } from './musica.js?v=21';
const SHOTS = 'dadi1 dadi2 dadi3 plastica1 plastica2 plastica3 legno1 legno2 legno3 colpo1 colpo2 colpo3 asse1 asse2 asse3 incastro1 incastro2 incastro3 incastro4 incastro5 ferro stridio ingranaggio semaforo1 semaforo2 semaforo3 via.mp3 petardo.mp3 applausi.mp3 folla.mp3 pioggia'.split(' ');
const rnd = (a, b) => a + Math.random() * (b - a), pick = (n, k) => n + (1 + Math.floor(Math.random() * k));

export class Sound {
  on = { ferro: 1, ingranaggio: 1, stridio: 1, rivale: 1, urti: 1, pioggia: 1, musica: 1 }; // interruttori della pagina
  /** ctx facoltativo: serve alle prove con OfflineAudioContext. */
  start(ctx) {
    if (this.c) { this.c.resume?.(); return this.ready; }
    // 'playback': memoria audio più ampia, così un rallentamento del visore o del telefono non produce scatti
    const c = this.c = ctx || new (window.AudioContext || webkitAudioContext)({ latencyHint: 'playback' }); this.B = {}; this.cars = [];
    let lim; try { lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = .002; lim.release.value = .16; } catch { lim = c.createGain(); lim.gain.value = .6; } lim.connect(c.destination); // l'app per Quest non ha il compressore: volume più prudente
    this.out = c.createGain(); this.out.gain.value = .85; this.out.connect(lim);
    const rv = c.createConvolver(), g = c.createGain(); rv.buffer = this.room(); g.gain.value = .3; rv.connect(g).connect(lim); this.rev = c.createGain(); this.rev.connect(rv);
    this.tune = new Music(c, this.out); this.tune.on = !!this.on.musica; this.tune.play(this.song ?? null);
    return this.ready = Promise.all(SHOTS.map(async f => { const n = f.replace('.mp3', ''), r = await fetch(new URL(`../assets/audio/${f.includes('.') ? f : f + '.wav'}`, import.meta.url)); if (!r.ok) throw new Error(f); this.B[n] = await c.decodeAudioData(await r.arrayBuffer()); })).then(() => { this.cars = [this.motor(0), this.motor(1)]; const s = this.loop('pioggia', .9), g = this.gain(), lp = this.filt('lowpass', 2600, .5); s.connect(lp).connect(g).connect(this.out); this.wet = { g, lp }; }).catch(e => console.warn('Audio non disponibile:', e.message));
  }
  room() { // riverbero corto da salotto: prime riflessioni + coda che si scurisce
    const c = this.c, n = Math.floor(c.sampleRate * .42), b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, a = .55 * Math.exp(-t * 60) + .08; lp += ((Math.random() * 2 - 1) - lp) * a; d[i] = t < .006 ? 0 : lp * Math.exp(-t * 13) * .55; } for (const [t, a] of [[.007, .5], [.011, .42], [.016, .35], [.023, .26], [.031, .2]]) d[Math.floor((t + k * .0013) * c.sampleRate)] += a; }
    return b;
  }
  pan(v) { const p = this.c.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 1.3; p.rolloffFactor = .85; if (v) this.at(p, v, 0); p.connect(this.out); p.connect(this.rev); return p; }
  at(p, v, tau = .025) { const t = this.c.currentTime; for (const k of ['x', 'y', 'z']) { const a = p['position' + k.toUpperCase()]; tau ? a.setTargetAtTime(v[k], t, tau) : a.value = v[k]; } }
  loop(n, rate = 1) { const s = this.c.createBufferSource(); s.buffer = this.B[n]; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * s.buffer.duration); return s; }
  gain(v = 0) { const g = this.c.createGain(); g.gain.value = v; return g; }
  filt(type, f, q = .7, db = 0) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; return b; }

  motor(k) { // spazzole di ferro sulle rotaie + ingranaggio leggero di sottofondo
    const p = this.gain(1), side = this.c.createStereoPanner(), out = {}; p.connect(side).connect(this.out); const add = (n, ...f) => { const src = this.loop(n), g = this.gain(); [src, ...f, g, p].reduce((a, b) => (a.connect(b), b)); return { src, g }; };
    out.lp = this.filt('lowpass', 2500, .5); out.iron = add('ferro', this.filt('highpass', 260), out.lp); out.screech = add('stridio', this.filt('highpass', 700), this.filt('lowpass', 6500, .5)); out.gear = add('ingranaggio', this.filt('highpass', 200), this.filt('lowpass', 5200, .5));
    return { k, p, side, ...out };
  }
  /** Chiamata a ogni fotogramma: v m/s, gas 0…1, slip = scivolata della coda. */
  car(k, v, gas, slip, pos) {
    const m = this.cars?.[k]; if (!m) return; const t = this.c.currentTime, set = (a, x, tau) => a.setTargetAtTime(x, t, tau), mine = k ? (this.on.rivale ? .4 : 0) : 1; const on = this.on;
    if (pos && this.ear) { const dx = pos.x - this.ear.x, dy = pos.y - this.ear.y, dz = pos.z - this.ear.z, d = Math.hypot(dx, dy, dz) + .01, e = this.right || { x: 1, y: 0, z: 0 }; set(m.p.gain, 1.3 / (1.3 + .85 * Math.max(0, d - 1.3)), .06); set(m.side.pan, .75 * (dx * e.x + dy * e.y + dz * e.z) / d, .06); }
    const x = Math.min(1, v / 4), run = (v > .03 ? 1 : 0) * mine, bite = Math.min(1, Math.max(0, slip - .04) * 5);
    set(m.iron.src.playbackRate, (.62 + .5 * x) * (k ? .93 : 1), .05); set(m.iron.g.gain, on.ferro * run * .7 * x ** .85, .05); set(m.lp.frequency, 2200 + 6000 * x, .05);
    set(m.screech.src.playbackRate, .75 + .3 * x, .05); set(m.screech.g.gain, on.stridio * run * (.12 * x ** 2 + .5 * bite * Math.min(1, v)), .05); // in curva, quando la coda scivola, il ferro stride
    set(m.gear.src.playbackRate, Math.max(.4, (.55 + .6 * x) * (k ? 1.06 : 1)), .04); set(m.gear.g.gain, on.ingranaggio * run * (.10 + .10 * gas) * Math.min(1, v * 2), .05);
  }
  /** Musica voluta adesso: 'titolo' | 'menu' | 'gara' | null. Si può chiamare di continuo, anche prima di start(). */
  music(n) { this.song = n; if (this.tune) { this.tune.set(!!this.on.musica); this.tune.play(n); } }
  /** Pioggia: un fruscio che cresce avvicinandosi alla nuvola; quando l'auto è sul bagnato si sente anche l'acqua sotto le ruote. */
  rain(d, v) { if (!this.wet) return; const t = this.c.currentTime, on = this.on.pioggia; this.wet.g.gain.setTargetAtTime(on * ((isFinite(d) ? .16 / (1 + d * d * .8) : 0) + .16 * Math.min(1, v / 2.5)), t, .15); this.wet.lp.frequency.setTargetAtTime(2200 + 2200 * Math.min(1, v / 3), t, .1); }
  hush() { this.rain(Infinity, 0); this.cars?.forEach((m, k) => this.car(k, 0, 0, 0)); }
  play(n, { pos, to, vol = 1, rate = 1, delay = 0, dur } = {}) {
    const b = this.B?.[n]; if (!b || !this.on.urti) return; const c = this.c, s = c.createBufferSource(), g = this.gain(vol), t = c.currentTime + delay; s.buffer = b; s.playbackRate.value = rate; s.connect(g);
    if (to) g.connect(to); else if (pos) { const p = this.pan(pos); g.connect(p); s.onended = () => p.disconnect(); } else { g.connect(this.out); g.connect(this.rev); }
    if (dur) { const o = Math.random() * Math.max(0, b.duration - dur); g.gain.setValueAtTime(vol, t + dur * .5); g.gain.linearRampToValueAtTime(0, t + dur); s.start(t, o, dur); } else s.start(t);
  }
  snap(pos) { this.play(pick('incastro', 5), { pos, vol: rnd(.9, 1.4), rate: rnd(.8, 1.05) }); this.play(pick('legno', 3), { pos, vol: rnd(.35, .55), rate: rnd(1.1, 1.5), delay: .008 }); }
  hit(i, pos) { // i = forza dell'urto 0…1
    this.play(pick('colpo', 3), { pos, vol: .4 + i * 1.5, rate: rnd(.95, 1.3) - i * .15 }); this.play(pick('plastica', 3), { pos, vol: .35 + i * 1.2, rate: rnd(.8, 1.1), delay: .004 });
    if (i > .35) this.play(pick('asse', 3), { pos, vol: i * 1.4, rate: rnd(1.1, 1.4) });
  }
  tumble(pos) { this.play(pick('dadi', 3), { pos, vol: 1.7, rate: rnd(.8, .95) }); }
  warn(pos) { this.play(pick('semaforo', 3), { pos, vol: .7, rate: 1.5 }); }
  thunder(pos) { this.play('petardo', { pos, vol: 1, rate: .55 }); this.play(pick('asse', 3), { pos, vol: .7, rate: .5, delay: .05 }); } // registrazioni vere, rallentate
  light() { this.play(pick('semaforo', 3), { vol: .8 }); }
  go() { this.play('via', { vol: .5 }); }
  best() { this.play('via', { vol: .18, rate: 1.5 }); }
  finish(won, pos) { if (won) { this.play('petardo', { pos, vol: .9 }); this.play('folla', { vol: .5 }); this.play('applausi', { vol: .8, delay: .15 }); } else this.play('applausi', { vol: .4, delay: .1 }); }
}
