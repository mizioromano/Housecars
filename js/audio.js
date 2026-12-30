// Suoni: registrazioni vere (urti, plastica, pubblico) e un motorino elettrico a spazzole campionato in ciclo,
// tutto collocato nello spazio e con il riverbero di una stanza. I file nascono da tools/audio.py.
const SHOTS = 'dadi1 dadi2 dadi3 plastica1 plastica2 plastica3 legno1 legno2 legno3 colpo1 colpo2 colpo3 asse1 asse2 asse3 incastro1 incastro2 incastro3 incastro4 incastro5 giunto1 giunto2 giunto3 motore rotola gomme crepita.mp3 petardo.mp3 applausi.mp3 folla.mp3'.split(' ');
const rnd = (a, b) => a + Math.random() * (b - a), pick = (n, k) => n + (1 + Math.floor(Math.random() * k));

export class Sound {
  /** ctx facoltativo: serve alle prove con OfflineAudioContext. */
  start(ctx) {
    if (this.c) { this.c.resume?.(); return this.ready; }
    const c = this.c = ctx || new (window.AudioContext || webkitAudioContext)({ latencyHint: 'interactive' }); this.B = {}; this.cars = [];
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = .002; lim.release.value = .16; lim.connect(c.destination);
    this.out = c.createGain(); this.out.gain.value = .85; this.out.connect(lim);
    const rv = c.createConvolver(), g = c.createGain(); rv.buffer = this.room(); g.gain.value = .3; rv.connect(g).connect(lim); this.rev = c.createGain(); this.rev.connect(rv);
    return this.ready = Promise.all(SHOTS.map(async f => { const n = f.replace('.mp3', ''), r = await fetch(new URL(`../assets/audio/${f.includes('.') ? f : f + '.wav'}`, import.meta.url)); if (!r.ok) throw new Error(f); this.B[n] = await c.decodeAudioData(await r.arrayBuffer()); })).then(() => { this.cars = [this.motor(0), this.motor(1)]; }).catch(e => console.warn('Audio non disponibile:', e.message));
  }
  room() { // riverbero corto da salotto: prime riflessioni + coda che si scurisce
    const c = this.c, n = Math.floor(c.sampleRate * .42), b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, a = .55 * Math.exp(-t * 60) + .08; lp += ((Math.random() * 2 - 1) - lp) * a; d[i] = t < .006 ? 0 : lp * Math.exp(-t * 13) * .55; } for (const [t, a] of [[.007, .5], [.011, .42], [.016, .35], [.023, .26], [.031, .2]]) d[Math.floor((t + k * .0013) * c.sampleRate)] += a; }
    return b;
  }
  pan(v) { const p = this.c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.3; p.rolloffFactor = .85; if (v) this.at(p, v, 0); p.connect(this.out); p.connect(this.rev); return p; }
  at(p, v, tau = .025) { const t = this.c.currentTime; for (const k of ['x', 'y', 'z']) { const a = p['position' + k.toUpperCase()]; tau ? a.setTargetAtTime(v[k], t, tau) : a.value = v[k]; } }
  loop(n, rate = 1) { const s = this.c.createBufferSource(); s.buffer = this.B[n]; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * s.buffer.duration); return s; }
  gain(v = 0) { const g = this.c.createGain(); g.gain.value = v; return g; }
  filt(type, f, q = .7, db = 0) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; return b; }

  motor(k) {
    const p = this.pan(), m = this.loop('motore', .1), g = this.gain(), lp = this.filt('lowpass', 1200, .6);
    // la carrozzeria di plastica colora il motore con risonanze fisse, che non seguono i giri
    const body = [this.filt('highpass', 150), this.filt('peaking', k ? 520 : 430, 2.4, 7), this.filt('peaking', k ? 1450 : 1180, 3, 6), this.filt('peaking', 3100, 2, 3)];
    [m, ...body, lp, g, p].reduce((a, b) => (a.connect(b), b));
    const r = this.loop('rotola'), rg = this.gain(), s = this.loop('gomme', 1.5), sg = this.gain(), sf = this.filt('highpass', 700); r.connect(rg).connect(p); s.connect(sf).connect(sg).connect(p);
    return { k, p, m, g, lp, r, rg, s, sg, rate: .1 };
  }
  /** Chiamata a ogni fotogramma: v m/s, gas 0…1, slip = scivolata della coda. */
  car(k, v, gas, slip, pos) {
    const m = this.cars?.[k]; if (!m) return; const t = this.c.currentTime, set = (a, x, tau) => a.setTargetAtTime(x, t, tau), mine = k ? .6 : 1;
    let dop = 1; if (pos) { this.at(m.p, pos); if (this.ear) { const d = Math.hypot(pos.x - this.ear.x, pos.y - this.ear.y, pos.z - this.ear.z), dt = t - (m.t ?? t); if (dt > .004) { m.vr = (m.vr || 0) * .7 + .3 * Math.max(-5, Math.min(5, (d - m.d) / dt)); m.d = d; m.t = t; } else if (m.t === undefined) { m.t = t; m.d = d; } dop = 1 - (m.vr || 0) * .014; } } // effetto Doppler, accentuato: in scala le auto sono velocissime
    const x = Math.min(1, v / 4), run = v > .03 ? 1 : 0;
    set(m.m.playbackRate, Math.max(.05, (.10 + v * .45) * (k ? 1.07 : 1) * dop), .02);
    set(m.g.gain, run * mine * (.08 + .24 * x ** .7) * (.45 + .55 * gas), .03); set(m.lp.frequency, 700 + 2600 * x + 6500 * gas * (.35 + .65 * x), .04);
    set(m.r.playbackRate, .55 + x * .8, .03); set(m.rg.gain, run * mine * .34 * x ** 1.3, .03);
    set(m.s.playbackRate, 1.35 + Math.min(.5, slip * 1.5), .04); set(m.sg.gain, mine * Math.min(.26, Math.max(0, slip - .05) * 1.5) * Math.min(1, v), .03);
  }
  hush() { this.cars?.forEach((m, k) => this.car(k, 0, 0, 0)); }
  play(n, { pos, to, vol = 1, rate = 1, delay = 0, dur } = {}) {
    const b = this.B?.[n]; if (!b) return; const c = this.c, s = c.createBufferSource(), g = this.gain(vol), t = c.currentTime + delay; s.buffer = b; s.playbackRate.value = rate; s.connect(g);
    if (to) g.connect(to); else if (pos) { const p = this.pan(pos); g.connect(p); s.onended = () => p.disconnect(); } else { g.connect(this.out); g.connect(this.rev); }
    if (dur) { const o = Math.random() * Math.max(0, b.duration - dur); g.gain.setValueAtTime(vol, t + dur * .5); g.gain.linearRampToValueAtTime(0, t + dur); s.start(t, o, dur); } else s.start(t);
  }
  /** Le ruote sui giunti tra i pezzi: due colpetti, prima l'asse davanti e poi quello dietro. */
  joint(k, v) { const m = this.cars?.[k]; if (!m) return; const vol = Math.min(.5, .1 + v * .1) * (k ? .5 : 1), r = rnd(.85, 1.05); for (const [d, a] of [[0, 1], [.09 / Math.max(.4, v), .75]]) this.play(pick('giunto', 3), { to: m.p, vol: vol * a, rate: r, delay: d }); }
  spark(k) { const m = this.cars?.[k]; if (m) this.play('crepita', { to: m.p, vol: k ? .04 : .08, rate: rnd(1.2, 1.8), dur: rnd(.04, .1) }); }
  snap(pos) { this.play(pick('incastro', 5), { pos, vol: rnd(.9, 1.4), rate: rnd(.8, 1.05) }); this.play(pick('legno', 3), { pos, vol: rnd(.35, .55), rate: rnd(1.1, 1.5), delay: .008 }); }
  hit(i, pos) { // i = forza dell'urto 0…1
    this.play(pick('colpo', 3), { pos, vol: .4 + i * 1.5, rate: rnd(.95, 1.3) - i * .15 }); this.play(pick('plastica', 3), { pos, vol: .35 + i * 1.2, rate: rnd(.8, 1.1), delay: .004 });
    if (i > .35) this.play(pick('asse', 3), { pos, vol: i * 1.4, rate: rnd(1.1, 1.4) });
  }
  tumble(pos) { this.play(pick('dadi', 3), { pos, vol: 1.7, rate: rnd(.8, .95) }); }
  beep(f, dur, vol = .11) { if (!this.c) return; const c = this.c, t = c.currentTime, g = this.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0008, t + dur); for (const [m, a] of [[1, 1], [2, .28], [3, .1]]) { const o = c.createOscillator(), q = this.gain(a); o.frequency.value = f * m; o.connect(q).connect(g); o.start(t); o.stop(t + dur + .02); } g.connect(this.out); g.connect(this.rev); }
  best() { this.play('incastro1', { vol: .35, rate: 1.6 }); this.beep(1175, .12, .04); }
  finish(won, pos) { if (won) { this.play('petardo', { pos, vol: .9 }); this.play('folla', { vol: .5 }); this.play('applausi', { vol: .8, delay: .15 }); } else this.play('applausi', { vol: .4, delay: .1 }); }
}
