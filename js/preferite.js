// Piste preferite, legate alla casa: ogni casa è riconosciuta dalla forma di stanze, muri, porte e mobili, e tiene le sue piste nelle proprie coordinate.
// Così una pista torna nello stesso punto della casa anche se il visore cambia origine, e in un'altra casa non compare. Nessuna dipendenza da three.
import { locate, apply } from './align.js?v=22';
import { lanesOf } from './track.js?v=22';
import { insidePoly } from './geom.js?v=22';
import { shelf, text, bytes } from './deposito.js?v=22';
export const MAX = 12;
const inv = T => ({ c: T.c, s: -T.s, x: -(T.c * T.x - T.s * T.z), y: -T.y, z: -(T.s * T.x + T.c * T.z) }), r3 = v => Math.round(v * 1000) / 1000;
/** Gira e sposta una pista (in metri nella casa) e, se serve, ne cambia scala e quota. T: { c, s, x, z }; k: scala nuova; up: metri in su. */
export function moved(tr, T, k = tr.scale, up = 0) {
  const n = tr.n, V = (a, pos) => { const o = new Float32Array(n * 3); for (let i = 0; i < n * 3; i += 3) { const x = a[i], z = a[i + 2]; o[i] = T.c * x + T.s * z + (pos ? T.x / k : 0); o[i + 1] = a[i + 1] + (pos ? up / k : 0); o[i + 2] = -T.s * x + T.c * z + (pos ? T.z / k : 0); } return o; };
  const P = (x, z) => [T.c * x + T.s * z + T.x, -T.s * x + T.c * z + T.z], pos = V(tr.pos, 1), R = V(tr.R), q = k / tr.scale;
  return { ...tr, scale: k, pos, R, U: V(tr.U), T: V(tr.T), lanes: lanesOf(pos, R), pilot: P(tr.pilot[0] * q, tr.pilot[1] * q), passages: (tr.passages || []).map(d => { const [x, z] = P(d.x * q, d.z * q); return { ...d, x, z, nx: T.c * d.nx + T.s * d.nz, nz: -T.s * d.nx + T.c * d.nz }; }), wet: undefined, refLap: undefined };
}
const I = a => text(Int16Array.from(a, v => Math.round(v * 32767))), J = s => Float32Array.from(new Int16Array(bytes(s)), v => v / 32767);
const pack = tr => ({ n: tr.n, ds: tr.ds, len: tr.len, scale: tr.scale, pilot: tr.pilot, feats: tr.feats, rooms: tr.rooms, rough: !!tr.rough, seed: tr.seed, maxH: tr.maxH, passages: tr.passages, pos: text(Float32Array.from(tr.pos)), R: I(tr.R), U: I(tr.U), T: I(tr.T), bank: text(Float32Array.from(tr.bank)), kh: text(Float32Array.from(tr.kh)), loop: text(Uint8Array.from(tr.loop)) });
const unpack = o => { const pos = new Float32Array(bytes(o.pos)), R = J(o.R); return { ...o, pos, R, U: J(o.U), T: J(o.T), bank: new Float32Array(bytes(o.bank)), kh: new Float32Array(bytes(o.kh)), loop: new Uint8Array(bytes(o.loop)), lanes: lanesOf(pos, R) }; };
/** Parte della pista che sta dove la mappa mette un mobile, 0…1. */
export function blocked(tr, room) { let b = 0, n = 0; for (let i = 0; i < tr.n; i += 4) { const x = tr.pos[i * 3] * tr.scale, z = tr.pos[i * 3 + 2] * tr.scale; n++; if ((room.obstacles || []).some(o => insidePoly(x, z, o.poly))) b++; } return b / n; }

export class Favorites {
  constructor() { this.homes = []; this.here = null; this.ready = shelf.get().then(s => { const d = s && JSON.parse(s); if (d?.v === 1) this.homes = d.homes; }).catch(() => {}); }
  /** In che casa siamo: planes è tutto ciò che si conosce della casa adesso. Da rifare quando la casa o l'origine cambiano. */
  at(planes) {
    this.here = null; let best = null; const live = planes.map(q => ({ label: q.label, points: q.points })); if (!live.some(q => q.label === 'floor')) return null;
    for (const h of this.homes) { let a = locate(h.planes, live); if (!a && (a = locate(live, h.planes))) a = { T: inv(a.T), hits: a.hits }; // la casa nota può essere più piccola di quella salvata, o più grande
      if (a && (!best || a.hits > best.hits)) best = { home: h, T: a.T, hits: a.hits }; } return this.here = best;
  }
  get list() { return this.here?.home.tracks || []; }
  /** Salva la pista com'è ora nella stanza. W: dove il giocatore l'ha messa, { c, s, x, y, z, k }; was: la preferita appena tolta, per rimetterla uguale. Ritorna la preferita, o un testo se non si può. */
  async add(tr, W, planes, room, was) {
    if (!planes.some(q => q.label === 'floor')) return 'Non conosco ancora la casa'; this.at(planes); const now = moved(tr, W, W.k, W.y), flat = () => planes.map(q => ({ label: q.label, points: q.points.map(p => p.map(r3)) })); let h = this.here;
    const fresh = !h; if (fresh) h = this.here = { home: { planes: flat(), tracks: [], n: 0 }, T: { c: 1, s: 0, x: 0, y: 0, z: 0 } };
    if (h.home.tracks.length >= MAX) return `Hai già ${MAX} preferite: togline una`;
    const nf = a => a.filter(q => q.label === 'floor').length, I = inv(h.T); if (nf(planes) > nf(h.home.planes)) h.home.planes = planes.map(q => ({ label: q.label, points: q.points.map(p => apply(I, p).map(r3)) })); // intanto si sono scoperte altre stanze
    const m = was ? +was.name.slice(6) : h.home.n + 1, n0 = h.home.n; h.home.n = Math.max(n0, m);
    const t = { id: Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: 'Pista ' + m, hit: blocked(now, room), best: was?.best || null, tr: pack(moved(now, I, now.scale, I.y)) }; h.home.tracks.push(t); if (fresh) this.homes.push(h.home);
    try { await this.keep(); return t; } catch { h.home.tracks.pop(); h.home.n = n0; if (fresh) { this.homes.pop(); this.here = null; } return 'Memoria del visore piena: togline una'; }
  }
  /** La pista, già al suo posto nella casa di adesso; le altezze si contano dal pavimento floorY. */
  get(t, floorY = 0) { const o = unpack(t.tr); return moved(o, this.here.T, o.scale, this.here.T.y - floorY); }
  async remove(t) { const h = this.here?.home, i = h ? h.tracks.indexOf(t) : -1; if (i < 0) return; h.tracks.splice(i, 1); if (!h.tracks.length) { this.homes.splice(this.homes.indexOf(h), 1); this.here = null; } await this.keep().catch(() => {}); }
  /** Il giro migliore fatto su una preferita. */
  async record(t, time) { if (t.best && t.best <= time) return false; t.best = time; await this.keep().catch(() => {}); return true; }
  keep() { return shelf.put(JSON.stringify({ v: 1, homes: this.homes })); }
}
