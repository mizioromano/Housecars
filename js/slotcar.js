// Fisica dell'auto nello slot: motore elettrico, magnete, aderenza, ribaltamento. Nessuna dipendenza.
export const CAR = {
  vMax: 4.1,      // m/s a vuoto con grilletto a fondo
  acc: 13,       // m/s² di spunto del motore
  roll: .55,      // attrito di rotolamento e dello spazzolino
  drag: .035,
  magnet: 4.6,    // m/s² di carico in più dato dal magnete sulle rotaie
  h: .0195, b: .0245, // altezza baricentro e semicarreggiata: decidono quando ti accappotti
  inertia: .0060, // inerzia al rollio per unità di massa (addolcita, per dare il tempo di reagire)
  crash: .92,     // rad: oltre non torna più giù
  mu: 1.15,
};
const G = 9.81;

/** Velocità limite e di riferimento. track.wet (facoltativo): tenuta laterale di ogni campione bagnato, 0 dove è asciutto. */
export function limits(track) {
  if (track.wet) { const w = track.wet; track.wet = null; limits(track); for (const l of track.lanes) l.vDry = l.vRef; track.wet = w; } else for (const l of track.lanes) l.vDry = null;
  for (const l of track.lanes) {
    const n = track.n, v = l.vLim = new Float32Array(n);
    for (let i = 0; i < n; i++) { let a = .3, b = 7; for (let k = 0; k < 18; k++) { const m = (a + b) / 2, f = forces(track, l, i, m), mu = track.wet?.[i]; if (mu && Math.abs(f.lat) > mu * f.nrm * .96 || Math.abs(f.lat) * CAR.h > f.nrm * CAR.b || f.nrm < 1) b = m; else a = m; } v[i] = a; }
    // in un tratto capovolto il limite è la velocità MINIMA, non quella massima
    for (let i = 0; i < n; i++) if (track.loop[i]) v[i] = 7;
    const p = l.vRef = Float32Array.from(v, x => Math.min(x, CAR.vMax));
    for (let k = 2 * n - 1; k >= 0; k--) { const i = k % n, j = (i + 1) % n; p[i] = Math.min(p[i], Math.sqrt(p[j] ** 2 + 2 * 3.1 * (l.s[i + 1] - l.s[i]))); }
  }
}
function forces(tr, l, i, v) {
  const a = i * 3, v2 = v * v, { K } = l, { U, R } = tr;
  const fx = v2 * K[a], fy = v2 * K[a + 1] + G, fz = v2 * K[a + 2];
  return { nrm: fx * U[a] + fy * U[a + 1] + fz * U[a + 2] + CAR.magnet, lat: fx * R[a] + fy * R[a + 1] + fz * R[a + 2], up: U[a + 1] };
}

export class SlotCar {
  constructor(track, lane) { this.setTrack(track, lane); }
  setTrack(track, lane) { this.track = track; this.lane = lane; this.reset(); }
  reset(s = -.12) {
    Object.assign(this, { s, v: 0, tilt: 0, tiltV: 0, side: 1, yaw: 0, yawV: 0, load: 0, nrm: G, lat: 0, trigger: 0, acc: 0, crashed: null, lap: s < 0 ? -1 : 0, slip: 0, stall: 0, skid: 0, wet: 0 });
    this.locate();
  }
  locate() {
    const l = this.track.lanes[this.lane], n = this.track.n, L = l.len; let s = ((this.s % L) + L) % L;
    let i = Math.min(n - 1, Math.floor(s / L * n)); while (l.s[i] > s) i--; while (l.s[i + 1] <= s && i < n - 1) i++;
    this.i = i; this.f = (s - l.s[i]) / (l.s[i + 1] - l.s[i]); return i;
  }
  /** Avanza di dt con grilletto 0…1. Ritorna 'crash' | 'lap' | null. */
  step(dt, trigger) {
    if (this.crashed) return null;
    const { track: tr } = this, l = tr.lanes[this.lane], C = CAR; this.trigger = trigger;
    const i = this.locate(), F = forces(tr, l, i, this.v), side = F.lat >= 0 ? -1 : 1, o = Math.abs(F.lat);
    // --- ribaltamento: pendolo inverso sulla ruota esterna
    if (this.tilt <= 0) this.side = side;
    const oo = side === this.side ? o : -o, ph = this.tilt, c = Math.cos(ph), s = Math.sin(ph);
    const nrm = F.nrm - C.magnet * Math.min(1, ph / .4); // alzandosi perde il magnete
    this.nrm = nrm; this.lat = F.lat; this.load = nrm > .2 ? o * C.h / (nrm * C.b) : 2;
    const tq = oo * (C.h * c + C.b * s) - nrm * (C.b * c - C.h * s);
    this.tiltV += tq / C.inertia * dt; if (ph > 0 && tq < 0) this.tiltV -= this.tiltV * 2 * dt;
    this.tilt += this.tiltV * dt; if (this.tilt <= 0) { this.tilt = 0; this.tiltV = 0; }
    // --- asfalto bagnato: oltre la tenuta l'auto scivola di lato, e se insiste esce dallo slot
    const wet = this.wet = tr.wet?.[i] || 0, over = wet && nrm > .2 ? o / (wet * nrm) : 0; this.skid = Math.max(0, this.skid + (over > 1 ? Math.min(14, (over - 1) * 13) : -3) * dt); if (over) this.load = Math.max(this.load, over);
    // --- coda che scivola prima del limite
    const want = (Math.max(0, (wet ? Math.min(this.load, 1.2) : this.load) - .55) * .5 + this.skid * .45) * -Math.sign(F.lat) * Math.min(1, this.v), k = 260, d = 20;
    this.yawV += ((want - this.yaw) * k - this.yawV * d) * dt; this.yaw += this.yawV * dt; this.slip = Math.abs(this.yaw);
    // --- lungo lo slot
    let m = C.acc * (trigger - this.v / C.vMax); if (m < 0) m *= .55; const grip = C.mu * (wet ? .55 : 1) * Math.max(0, nrm) * .75; m = Math.max(-grip, Math.min(grip, m));
    const g = -G * l.T[i * 3 + 1], v0 = this.v;
    let a = m + g - C.drag * this.v * Math.abs(this.v) - this.slip * 6 * Math.min(1, this.v);
    const fr = C.roll * dt; this.v += a * dt; this.v = Math.abs(this.v) < fr ? 0 : this.v - Math.sign(this.v) * fr;
    this.acc += ((this.v - v0) / dt - this.acc) * Math.min(1, dt * 14);
    this.s += this.v * dt; this.locate();
    if (Math.abs(this.v) < .06 && l.T[i * 3 + 1] ** 2 > .2) { if ((this.stall += dt) > .4) { this.crashed = 'drop'; return 'crash'; } } else this.stall = 0; // fermo sulla parete del giro della morte: cade
    if (this.skid > 1) { this.crashed = 'slide'; return 'crash'; }
    if (this.tilt > C.crash) { this.crashed = 'roll'; return 'crash'; }
    if (F.nrm < 0) { this.crashed = F.up < .3 ? 'drop' : 'fly'; return 'crash'; }
    const lap = Math.floor(this.s / l.len); if (lap > this.lap) { this.lap = lap; return 'lap'; }
    return null;
  }
  /** Punto sicuro dove rimettere l'auto dopo un incidente. */
  recover() {
    const tr = this.track, n = tr.n, l = tr.lanes[this.lane], back = Math.round(.75 / tr.ds); let i = this.i, base = Math.floor(this.s / l.len) * l.len;
    for (let k = 0; k < n; k++) {
      const j = (i - k + n) % n; let ok = tr.U[j * 3 + 1] > .85 && Math.abs(tr.T[j * 3 + 1]) < .3;
      for (let q = -8; ok && q < back; q += 4) if (tr.loop[(j + q + n) % n]) ok = false;
      if (ok) { let s = base + l.s[j]; if (s > this.s) s -= l.len; const lap = this.lap; this.reset(s); this.lap = Math.max(lap, Math.floor(s / l.len)); return; }
    }
    this.reset(base);
  }
}

/** Pilota automatico: segue il profilo di velocità con una bravura 0…1. */
export function autopilot(car, skill, blind) {
  const l = car.track.lanes[car.lane], n = car.track.n, look = Math.round(car.v * .07 / car.track.ds), v = (blind && l.vDry || l.vRef)[(car.i + look) % n] * skill;
  return Math.max(0, Math.min(1, v / CAR.vMax + (v - car.v) * 1.6 + .06));
}
/** Livelli del rivale. skill: quanto si avvicina al limite; giri: ogni quanti giri, in media, sbaglia e vola fuori; attesa: quanto aspetta chi è indietro; bagnato: quanto spesso non si accorge della pioggia. */
export const LEVELS = [
  { name: 'Facile', skill: .72, var: .07, giri: 1.5, esita: 1.2, attesa: .2, bagnato: .12 },
  { name: 'Media', skill: .81, var: .06, giri: 4, esita: .5, attesa: .08, bagnato: .05 },
  { name: 'Difficile', skill: .92, var: .03, giri: 10, esita: .12, attesa: 0, bagnato: .015 },
];
const loopAhead = c => { const t = c.track; for (let k = 0; k < 1.4 / t.ds; k += 3) if (t.loop[(c.i + k) % t.n]) return true; return false; };
const rainAhead = c => { const t = c.track; if (!t.wet) return false; for (let k = 0; k < 1.1 / t.ds; k += 3) if (t.wet[(c.i + k) % t.n]) return true; return false; };
/** Il rivale: guida bene quanto dice il livello, ogni tanto esita e ogni tanto non molla il gas prima della curva. */
export class Rival {
  constructor(level) { this.level = level; this.skill = level.skill; this.seg = null; this.oops = this.lift = 0; }
  /** gap: vantaggio sul giocatore, in giri. */
  gas(car, dt, gap = 0, rnd = Math.random) {
    const L = this.level, len = car.track.lanes[car.lane].len, seg = Math.floor(car.s / .5); if (rainAhead(car)) this.blind ??= rnd() < L.bagnato; else this.blind = null;
    if (seg !== this.seg) {
      this.seg = seg; this.skill = L.skill + (rnd() - .5) * L.var - Math.max(0, Math.min(.12, gap * L.attesa)); const p = .5 / len;
      if (car.lap >= 0 && !this.oops && rnd() < p / L.giri) this.oops = 4; else if (rnd() < p * L.esita && !loopAhead(car)) this.lift = .25 + rnd() * .5;
    }
    if (this.oops > 0) { this.oops = Math.max(0, this.oops - dt); return 1; } // errore: gas a fondo finché non esce (o gli va bene)
    if (this.lift > 0) { this.lift -= dt; return .12; }
    return autopilot(car, this.skill, this.blind);
  }
}
/** Un giro simulato: la pista deve essere percorribile su entrambe le corsie. */
export function validate(track) {
  limits(track); track.refLap = [];
  for (let k = 0; k < 2; k++) for (const skill of [.92, .72]) {
    const c = new SlotCar(track, k), dt = 1 / 240; let t = 0, done = false;
    for (; t < 60; t += dt) { const e = c.step(dt, autopilot(c, skill)); if (e === 'crash') return false; if (e === 'lap' && c.lap >= 1) { done = true; break; } }
    if (!done) return false; if (skill > .9) track.refLap[k] = t;
  }
  return true;
}
