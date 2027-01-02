// Generatore casuale della pista. Nessuna dipendenza: gira anche in Node per le prove.
// Unità: metri. Asse Y verso l'alto. Direzione di marcia h → (cos h, 0, sin h).
import { insidePoly, distPoly } from './geom.js?v=22';
import { buildSpace, pilotSpots, view } from './space.js?v=22';
import { atlas, cover, reach, vein, relax } from './vein.js?v=22';
export { insidePoly, distPoly };
export const W = 0.2, LANE = 0.05, DECK = 0.012, CLEAR = 0.17;
const DS = 0.03, G_MAX = 0.42, TAU = Math.PI * 2;

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const sstep = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

// --- Giro della morte: curvatura che cresce verso l'alto (goccia), come negli ottovolanti veri.
function loopShape(L) {
  const n = 96, pts = [[0, 0]]; let x = 0, y = 0, h = 0;
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, th = TAU * u - .6 * Math.sin(TAU * u);
    x += Math.cos(th) * L / n; y += Math.sin(th) * L / n; h = Math.max(h, y); pts.push([x, Math.max(y, 0)]);
  }
  for (let i = 0; i <= n; i++) pts[i][1] -= y * i / n;
  return { pts, X: x, H: h };
}

// --- Disegno in pianta: vertici casuali → poligono → raccordi ad arco.
const AIR = W / 2 + .1; // dal centro pista a muri e mobili: mezza pista, guard-rail e un po' d'aria
const GATE = W / 2 + .045, LEG = .137; // nelle porte: aria dagli stipiti e distanza di andata e ritorno dall'asse
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Toglie gli incroci da un giro di punti (2-opt). */
function untie(V) {
  for (let imp = true, g = 0; imp && g < 50; g++) {
    imp = false;
    for (let i = 0; i < V.length - 1; i++) for (let j = i + 2; j < V.length; j++) {
      if (i === 0 && j === V.length - 1) continue;
      if (D(V[i], V[j]) + D(V[i + 1], V[(j + 1) % V.length]) < D(V[i], V[i + 1]) + D(V[j], V[(j + 1) % V.length]) - 1e-6) { V.splice(i + 1, j - i, ...V.slice(i + 1, j + 1).reverse()); imp = true; }
    }
  }
  return V;
}
/** I punti preferiscono i bordi: la pista abbraccia la stanza e gira attorno ai mobili. */
function scatter(R, sp, cells, n, area, V = []) {
  const pick = () => cells[Math.floor(R() * cells.length)], gap = Math.min(.8, .55 * Math.sqrt(area / n) + .12), m = n + V.length;
  for (let k = 0; k < 200 && V.length < m; k++) {
    let p = pick(); if (R() < .65) for (let j = 0; j < 4; j++) { const q = pick(); if (sp.clear(q[0], q[1]) < sp.clear(p[0], p[1])) p = q; }
    if (V.every(q => D(q, p) > gap) && sp.ok(p[0], p[1], AIR)) V.push([...p]);
  }
  return V;
}
function oneRoom(R, sp, tries, r) {
  const cells = sp.by[r], area = cells.length * .0025 / sp.k ** 2 + 1, nMax = Math.max(4, Math.min(10, Math.round(3 + area * .5)));
  if (R() < sp.box) { // rettangolo ruotato a piacere: trova posto anche negli spazi più stretti
    const c = cells[Math.floor(R() * cells.length)], h = R() * Math.PI, a = .31 + R() * R() * 1.3, b = .31 + R() * .4, x = Math.cos(h), z = Math.sin(h); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [c[0] + x * a * i - z * b * j, c[1] + z * a * i + x * b * j, r]);
  }
  const V = scatter(R, sp, cells, tries > 700 ? 4 : 4 + Math.floor(R() * (nMax - 3)), area); if (V.length < 4) return null; untie(V);
  if (V.length >= 5 && R() < .6) { const i = 1 + Math.floor(R() * (V.length - 3)), j = i + 1 + Math.floor(R() * (V.length - i - 1)); V.splice(i, j - i + 1, ...V.slice(i, j + 1).reverse()); }
  return V;
}
/** Più stanze: un giro in ogni stanza, uniti dalle porte, che si passano all'andata e al ritorno. */
function house(R, sp, tries) {
  const used = new Set([R() < .7 ? sp.at : sp.rooms[Math.floor(R() * sp.rooms.length)]]), kids = {}, root = [...used][0], max = Math.max(2, Math.ceil(sp.rooms.length * (1 - R() * .4 - tries / 2500)));
  for (let g = 0; g < 30 && used.size < Math.min(max, 6); g++) { const o = sp.doors.filter(d => used.has(d.a) !== used.has(d.b)); if (!o.length) break; const d = o[Math.floor(R() * o.length)], s = used.has(d.a) ? 1 : -1, from = s > 0 ? d.a : d.b, to = s > 0 ? d.b : d.a; used.add(to); (kids[from] ??= []).push({ d, s, to }); }
  if (used.size < 2) return null;
  const leg = (d, n, side) => [d.x + d.nx * n - d.nz * LEG * side, d.z + d.nz * n + d.nx * LEG * side], post = (d, n, s, side, r) => { let p; for (let k = 0; k < 8; k++) { p = leg(d, n + s * (.27 + R() * R() * .6), side); if (sp.ok(p[0], p[1], AIR)) return [...p, r, 1]; } bad = true; return [...p, r, 1]; }; let bad = false;
  const tour = (r, via) => { // via: porta d'ingresso; ritorna i vertici nella stanza, dall'entrata all'uscita
    const cells = sp.by[r]; if (!cells?.length) { bad = true; return []; } const area = cells.length * .0025 + .5, ks = kids[r] || [], nodes = [];
    if (via) nodes.push(Object.assign([via.d.x, via.d.z], { via: 1 })); for (const k of ks) nodes.push(Object.assign([k.d.x, k.d.z], { kid: k }));
    const min = Math.max(0, (via ? 3 : 4) - nodes.length), n = min + Math.floor(R() * Math.min(6, 1 + area * .45)); if (n) scatter(R, sp, cells, n, area, nodes); if (nodes.length < 2) { bad = true; return []; }
    untie(nodes); if (via) { const i = nodes.findIndex(q => q.via); nodes.push(...nodes.splice(0, i)); } const out = [], m = nodes.length;
    const side = (d, n, a, b) => D(leg(d, n, 1), a) + D(leg(d, n, -1), b) < D(leg(d, n, -1), a) + D(leg(d, n, 1), b) ? 1 : -1;
    if (via) { const n = via.s > 0 ? via.d.n1 + .3 : via.d.n0 - .3; if (side(via.d, n, nodes[1], nodes[m - 1]) !== via.side) { const t = nodes.splice(1).reverse(); nodes.push(...t); } }
    nodes.forEach((q, i) => {
      if (q.via) return; if (!q.kid) return out.push([q[0], q[1], r]);
      const { d, s, to } = q.kid, n = s > 0 ? d.n0 : d.n1, f = s > 0 ? d.n1 : d.n0, sd = side(d, n - .3 * s, nodes[(i + m - 1) % m], nodes[(i + 1) % m]);
      out.push(post(d, n, -s, sd, r), post(d, f, s, sd, to), ...tour(to, { d, s, side: sd }), post(d, f, s, -sd, to), post(d, n, -s, -sd, r));
    });
    return out;
  };
  const V = tour(root); if (bad) return null; V.rooms = used.size; return V;
}
function contour(R, sp, rMin) {
  const k = sp.k, E = vein(R, sp.space, sp.atlas, k, sp.pilot, sp.off); if (!E) return null;
  const V = relax(E.map(p => [p[0] / k, p[1] / k, p[2]]), rMin, (a, b) => { const m = Math.ceil(D(a, b) / .06); for (let i = 1; i < m; i++) if (!sp.ok(a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m, AIR)) return false; return true; }, .04 + R() * R() * .3); if (!V) return null; for (const v of V) v.length = 3;
  V.rooms = new Set(E.map(p => p[2]).filter(r => r >= 0)).size || 1; return V;
}
function layout(R, sp, tries) {
  const { area } = sp, rMin = tries > 500 ? .24 : .28, ok = sp.ok, big = sp.rooms.length > 1 && (sp.only || R() < .97 - tries / 1500), veins = sp.tight = R() < sp.veins, V = veins ? contour(R, sp, rMin) : big ? house(R, sp, tries) : oneRoom(R, sp, tries, sp.at); if (!V) return null; const rooms = V.rooms || 1;
  const line = (a, b) => { const m = Math.ceil(D(a, b) / .06); for (let k = 1; k < m; k++) if (!ok(a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m, AIR)) return false; return true; };
  // toglie i punti che darebbero curve troppo strette (mai quelli che infilano una porta)
  const prune = free => { for (let g = 0; g < 14; g++) { const n = V.length, i = V.findIndex((v, i) => { if (v[3]) return false; const a = V[(i + n - 1) % n], b = V[(i + 1) % n], u = Math.abs(wrap(Math.atan2(b[1] - v[1], b[0] - v[0]) - Math.atan2(v[1] - a[1], v[0] - a[0]))); return (u < .08 || u > 2.6 || .44 * Math.min(D(a, v), D(v, b)) < rMin * Math.tan(u / 2)) && (!free || line(a, b)); }); if (i < 0 || n < 5) return; V.splice(i, 1); } };
  if (rooms > 1 && !veins) prune();
  for (let i = 0; i < V.length; i++) { // un tratto che taglia un mobile viene deviato, se si può
    const a = V[i], b = V[(i + 1) % V.length]; if (line(a, b)) continue; if (V.length > 24 + rooms * 9) return null; const c = sp.by[a[2]] || sp.by[sp.at];
    let q = null, qd = 1e9; for (let k = 0; k < 30; k++) { const p = c[Math.floor(R() * c.length)], d = D(a, p) + D(p, b); if (d < qd && D(a, p) > .5 && D(p, b) > .5 && line(a, p) && line(p, b)) { q = p; qd = d; } } if (!q) return null; V.splice(i + 1, 0, [...q]);
  }
  if (rooms > 1) prune(true);
  if (R() < .5) V.reverse();
  const N = V.length, E = [];
  for (let i = 0; i < N; i++) { const a = V[i], b = V[(i + 1) % N]; E.push({ D: D(a, b), phi: Math.atan2(b[1] - a[1], b[0] - a[0]), w: 0 }); }
  const byLen = E.map((e, i) => i).sort((a, b) => E[b].D - E[a].D);
  const maxLoops = tries > 600 ? 0 : rooms > 2 ? 3 : area > 9 && R() < .4 ? 2 : 1; let loops = 0;
  for (const i of byLen) {
    if (loops >= maxLoops || E[i].D < 1.55) break;
    if (loops && (E[(i + 1) % N].w || E[(i + N - 1) % N].w)) continue;
    E[i].w = (W + .035) * (R() < .5 ? 1 : -1); E[i].loop = loopShape(1.7 + R() * .5); loops++;
  }
  for (const e of E) { e.L = Math.sqrt(e.D * e.D - e.w * e.w); e.h = e.phi - Math.atan2(e.w, e.L); e.free = e.L - (e.loop ? e.loop.X + .7 : 0); }
  const T = []; let helix = -1;
  for (let i = 0; i < N; i++) {
    const p = E[(i + N - 1) % N], q = E[i], turn = wrap(q.h - p.h), tan = Math.tan(Math.abs(turn) / 2);
    if (Math.abs(turn) > 2.75) return null;
    if (Math.abs(turn) < (rooms > 1 || veins ? .004 : .06)) return null;
    const r = Math.min(rMin + .04 + R() * R() * .9, .47 * Math.min(p.free, q.free) / tan);
    if (r < rMin) return null;
    T.push({ turn, r, t: r * tan, bank: 0 });
  }
  if (tries < 600 && R() < .55) {
    const c = T.map((t, i) => i).filter(i => T[i].r < .5 && T[i].r > rMin);
    if (c.length) { helix = c[Math.floor(R() * c.length)]; T[helix].r = Math.min(T[helix].r, .36); T[helix].t = T[helix].r * Math.tan(Math.abs(T[helix].turn) / 2); T[helix].turn += Math.sign(T[helix].turn) * TAU; T[helix].helix = R() < .5 ? 1 : -1; }
  }
  T.forEach((t, i) => { const s = R(); t.bank = i === helix ? .22 : t.r > .4 && s < .55 ? .6 + R() * .35 : s < .75 ? .12 + R() * .3 : 0; });
  // Campioni in pianta
  const S = []; let feats = [];
  const push = (x, z, h, k, o) => S.push({ x, z, h, k, b: 0, ...o });
  for (let i = 0; i < N; i++) {
    const v = V[i], p = E[(i + N - 1) % N], q = E[i], t = T[i], sg = Math.sign(t.turn), len = t.r * Math.abs(t.turn), m = Math.max(4, Math.round(len / DS));
    const sx = v[0] - Math.cos(p.h) * t.t, sz = v[1] - Math.sin(p.h) * t.t, cx = sx - Math.sin(p.h) * t.r * sg, cz = sz + Math.cos(p.h) * t.r * sg;
    for (let j = 0; j < m; j++) { const h = p.h + t.turn * (j + .5) / m; push(cx + Math.sin(h) * t.r * sg, cz - Math.cos(h) * t.r * sg, h, sg / t.r, { b: t.bank * sg, ds: len / m, helix: t.helix || 0, c: i }); }
    if (t.bank > .55) feats.push('parabolica'); if (t.helix) feats.push('elicoidale');
    const tn = T[(i + 1) % N], ax = v[0] + Math.cos(q.h) * t.t, az = v[1] + Math.sin(q.h) * t.t, L = q.L - t.t - tn.t - (q.loop ? q.loop.X : 0);
    if (L < .04) return null;
    const cut = q.loop ? L * (.42 + R() * .16) : -1, line = (x, z, len) => { const m = Math.max(1, Math.round(len / DS)); for (let j = 0; j < m; j++) { const d = len * (j + .5) / m; push(x + Math.cos(q.h) * d, z + Math.sin(q.h) * d, q.h, 0, { ds: len / m, c: -1 }); } };
    if (q.loop) {
      line(ax, az, cut); const lx = ax + Math.cos(q.h) * cut, lz = az + Math.sin(q.h) * cut;
      S.push({ x: lx, z: lz, h: q.h, k: 0, b: 0, ds: 0, c: -1, loop: q.loop, w: q.w }); feats.push('giro della morte');
      for (const [u] of q.loop.pts) for (const v of [q.w * .1, q.w * .5, q.w * .9]) if (!ok(lx + Math.cos(q.h) * u - Math.sin(q.h) * v, lz + Math.sin(q.h) * u + Math.cos(q.h) * v, AIR + .08)) return null;
      line(lx + Math.cos(q.h) * q.loop.X - Math.sin(q.h) * q.w, lz + Math.sin(q.h) * q.loop.X + Math.cos(q.h) * q.w, L - cut);
    } else line(ax, az, L);
  }
  for (const s of S) if (!ok(s.x, s.z, AIR)) return null;
  let sig = 0; for (const s of S) { s.s = sig + s.ds / 2; sig += s.ds; }
  if (sig > (rooms > 1 || veins ? 50 : 30)) return null;
  // Sovrapposizioni in pianta → coppie sopra/sotto
  const M = S.length, seen = new Map(), cl = [];
  const arc = (a, b) => { const d = Math.abs(a.s - b.s); return Math.min(d, sig - d); };
  for (let i = 0; i < M; i++) for (let j = i + 1; j < M; j++) {
    const a = S[i], b = S[j], d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < W + .05 && arc(a, b) > .6) seen.set(i * M + j, [i, j]);
  }
  for (const L of S) if (L.loop) for (const s of S) { // ingombro del giro della morte: niente altro lì sotto
    if (arc(L, s) < .9) continue;
    const dx = s.x - L.x, dz = s.z - L.z, u = dx * Math.cos(L.h) + dz * Math.sin(L.h), v = -dx * Math.sin(L.h) + dz * Math.cos(L.h);
    if (u > -.42 && u < L.loop.X + .42 && Math.abs(v - L.w / 2) < .37) return null;
  }
  for (const [key, p] of seen) {
    if (!seen.has(key) || p.done) continue;
    const st = [p], c = []; p.done = 1;
    while (st.length) { const [i, j] = st.pop(); c.push([i, j]); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const q = seen.get(((i + a + M) % M) * M + (j + b + M) % M) || seen.get(((j + b + M) % M) * M + (i + a + M) % M); if (q && !q.done) { q.done = 1; st.push(q); } } }
    cl.push(c);
  }
  let cross = 0;
  for (const c of cl) {
    const hx = c.some(([i, j]) => S[i].helix && S[j].helix && S[i].c === S[j].c);
    if (hx) { const o = S[c.find(([i, j]) => S[i].helix && S[j].helix && S[i].c === S[j].c)[0]].helix; c.up = o > 0; }
    else {
      let m = 9; for (const [i, j] of c) { const a = Math.abs(Math.sin(S[i].h - S[j].h)); if (Math.hypot(S[i].x - S[j].x, S[i].z - S[j].z) < .05) m = Math.min(m, a); }
      if (m === 9 || m < .5) return null; c.up = R() < .5; cross++;
    }
  }
  if (cross > 4) return null;
  if (rooms > 1) feats.unshift(rooms + ' stanze');
  if (cross) feats.push(cross > 1 ? cross + ' cavalcavia' : 'cavalcavia');
  return { S, cl, sig, feats, loops, cross, rooms, helix: helix >= 0 };
}

// --- Profilo altimetrico: vincoli minimi (mobili, incroci, dossi) → inviluppo a pendenza limitata → lisciatura.
function heights(R, lay, maxH) {
  const { S, cl, sig } = lay, M = S.length, base = new Float64Array(M), hw = .42;
  const near = (i, d, f) => { for (let a = 0, k = i; a <= d && a < sig / 2; k = (k + 1) % M) { f(k); a += S[k].ds || 1e-4; } for (let a = 0, k = i; a <= d && a < sig / 2; k = (k - 1 + M) % M) { f(k); a += S[k].ds || 1e-4; } };
  S.forEach((s, i) => {
    base[i] = DECK + .004;
  });
  const hills = Math.floor(R() * 3) + (lay.cross ? 0 : 1);
  for (let k = 0; k < hills; k++) { const i = Math.floor(R() * M), h = .12 + R() * Math.min(.6, maxH * .4); if (!S[i].loop) near(i, .1 + R() * .3, q => base[q] = Math.max(base[q], h)); }
  // Sopraelevazione lisciata
  let bk = Float64Array.from(S, s => s.b);
  for (let it = 0; it < 3; it++) { const o = bk.slice(); for (let i = 0; i < M; i++) { let a = 0, n = 0; for (let j = -4; j <= 4; j++) { a += o[(i + j + M) % M]; n++; } bk[i] = a / n; } }
  const mn = base.map((b, i) => b + W / 2 * Math.abs(Math.sin(bk[i])));
  const loops = S.map((s, i) => i).filter(i => S[i].loop);
  let H;
  for (let it = 0; it < 16; it++) {
    const h = new Float64Array(M);
    for (let i = 0; i < M; i++) near(i, hw + .03, q => { if (mn[q] > h[i]) h[i] = mn[q]; });
    for (let g = 0; g < 3; g++) {
      for (let k = 0; k < 2 * M; k++) { const i = k % M, p = (i - 1 + M) % M; h[i] = Math.max(h[i], h[p] - G_MAX * (S[i].ds + S[p].ds) / 2); }
      for (let k = 2 * M - 1; k >= 0; k--) { const i = k % M, p = (i + 1) % M; h[i] = Math.max(h[i], h[p] - G_MAX * (S[i].ds + S[p].ds) / 2); }
      for (const l of loops) { let m = 0; near(l, hw + .12, q => m = Math.max(m, h[q])); near(l, hw + .12, q => h[q] = m); }
    }
    H = h;
    for (let b = 0; b < 3; b++) { const o = H, n = new Float64Array(M); for (let i = 0; i < M; i++) { let a = 0, w = 0; near(i, hw / 3 - DS * .6, q => { const d = S[q].ds || 1e-3; a += o[q] * d; w += d; }); n[i] = a / w; } H = n; }
    let bad = 0;
    for (const c of cl) for (const [i, j] of c) {
      const [lo, hi] = c.up ? [i, j] : [j, i], need = H[lo] + CLEAR + W / 2 * (Math.abs(Math.sin(bk[lo])) + Math.abs(Math.sin(bk[hi])));
      if (H[hi] < need - .004) { bad++; mn[hi] = Math.max(mn[hi], need + .004); }
    }
    let top = 0; for (const x of H) top = Math.max(top, x); if (top > maxH) return null;
    if (!bad) { H.top = top; return { H, bk }; }
  }
  return null;
}

/** Le due corsie, ricavate dall'asse della pista e dalla direzione di destra. */
export function lanesOf(pos, R) {
  const n = pos.length / 3, f = () => new Float32Array(n * 3), nm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  return [-LANE, LANE].map(off => {
    const p = f(), t = f(), K = f(), s = new Float32Array(n + 1); let l = 0;
    for (let i = 0; i < n * 3; i++) p[i] = pos[i] + R[i] * off;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; l += Math.hypot(p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1], p[j * 3 + 2] - p[i * 3 + 2]); s[i + 1] = l; }
    for (let i = 0; i < n; i++) { const a = (i - 1 + n) % n, b = (i + 1) % n; const v = nm([0, 1, 2].map(k => p[b * 3 + k] - p[a * 3 + k])); for (let k = 0; k < 3; k++) t[i * 3 + k] = v[k]; }
    for (let i = 0; i < n; i++) { const a = (i - 2 + n) % n, b = (i + 2) % n, d = (s[(i + 1)] - s[i]) * 4; for (let k = 0; k < 3; k++) K[i * 3 + k] = (t[b * 3 + k] - t[a * 3 + k]) / d; }
    return { off, len: l, s, pos: p, T: t, K };
  });
}
function build(lay, prof, seed) {
  const { S } = lay, { H, bk } = prof, P = [];
  const add = (x, y, z, h, b, loop) => P.push({ p: [x, y, z], h, b, loop });
  S.forEach((s, i) => {
    if (!s.loop) return add(s.x, H[i], s.z, s.h, bk[i], 0);
    const { pts } = s.loop, n = pts.length - 1, c = Math.cos(s.h), q = Math.sin(s.h);
    for (let k = 0; k <= n; k++) { const [u, y] = pts[k], v = s.w * sstep(k / n); add(s.x + c * u - q * v, H[i] + y, s.z + q * u + c * v, s.h, 0, 1); }
  });
  // Ricampionamento uniforme
  let len = 0; const cum = [0]; for (let i = 0; i < P.length; i++) { const a = P[i].p, b = P[(i + 1) % P.length].p; len += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); cum.push(len); }
  const n = Math.round(len / .02), ds = len / n; let X = [], hd = [], be = [], lp = [];
  for (let i = 0, k = 0; i < n; i++) {
    const s = i * ds; while (cum[k + 1] < s) k++;
    const a = P[k], b = P[(k + 1) % P.length], t = (s - cum[k]) / (cum[k + 1] - cum[k] || 1);
    X.push([0, 1, 2].map(c => a.p[c] + (b.p[c] - a.p[c]) * t)); hd.push(a.h + wrap(b.h - a.h) * t); be.push(a.b + (b.b - a.b) * t); lp.push(a.loop && b.loop ? 1 : 0);
  }
  for (let it = 0; it < 26; it++) X = X.map((p, i) => { const a = X[(i - 1 + n) % n], b = X[(i + 1) % n]; return p.map((v, c) => (a[c] + 2 * v + b[c]) / 4); });
  for (let it = 0; it < 26; it++) hd = hd.map((v, i) => v + (wrap(hd[(i - 1 + n) % n] - v) + wrap(hd[(i + 1) % n] - v)) / 4);
  // Traguardo: il tratto più dritto, piano e basso, con rincorsa
  const nr = (i, r, f) => { for (let j = -r; j <= r; j++) f((i + j + n) % n); };
  let bi = 0, bs = 1e9;
  for (let i = 0; i < n; i += 3) { let c = X[i][1] * 1.2; nr(i, 24, j => { const j2 = (j + 1) % n; c += Math.abs(wrap(hd[j2] - hd[j])) * 2 + Math.abs(X[j2][1] - X[j][1]) * 6 + lp[j] * 2 + Math.abs(be[j]) * .05; }); if (c < bs) { bs = c; bi = i; } }
  const rot = a => a.map((_, i) => a[(i + bi) % n]); X = rot(X); hd = rot(hd); be = rot(be); lp = rot(lp);
  const f = () => new Float32Array(n * 3), pos = f(), T = f(), U = f(), Rr = f();
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  for (let i = 0; i < n; i++) {
    const a = X[(i - 1 + n) % n], b = X[(i + 1) % n], t = nm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    let u = nm(cr([-Math.sin(hd[i]), 0, Math.cos(hd[i])], t)), r = cr(t, u); const c = Math.cos(be[i]), s = Math.sin(be[i]);
    const u2 = u.map((v, k) => v * c + r[k] * s), r2 = r.map((v, k) => v * c - u[k] * s);
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = X[i][k]; T[i * 3 + k] = t[k]; U[i * 3 + k] = u2[k]; Rr[i * 3 + k] = r2[k]; }
  }
  const tr = { seed, n, ds, len, pos, T, U, R: Rr, bank: Float32Array.from(be), loop: Uint8Array.from(lp), feats: [...new Set(lay.feats)], maxH: H.top };
  tr.kh = Float32Array.from(X, (_, i) => wrap(hd[(i + 2) % n] - hd[(i - 2 + n) % n]) / (4 * ds)); // curvatura in pianta
  tr.lanes = lanesOf(pos, Rr);
  return tr;
}

/** Crea una pista che sta tutta nello spazio libero della casa. Se non ci entra la rimpicciolisce (tr.scale). tr.pilot è il posto da cui guidare, in metri nella casa.
 *  valid(track) può scartare una pista. */
export function generate(room, seed, valid = () => true) {
  const R = makeRng(seed), full = [1.15, 1.05, .96, .82, .7, .6], small = [.96, .8, .68, .56, .45, .35]; let best = null; room = { obstacles: [], ...room };
  // dal migliore al ripiego: tutta la pista in vista; altra zona della casa; pista più piccola e vista parziale; senza i dettagli della scansione, che può essere imprecisa
  const t0 = Date.now(); for (const [alt, scales, vis, off, rough] of [[0, full, .97, .36], [1, full, .97, .36], [0, small, .4, .24], [1, small, .4, .24], [2, small, .4, .24], [0, small, .4, .24, 1], [1, small, .4, .24, 1]]) {
    if (rough && !room.hits?.length || best && Date.now() - t0 > 9000) continue; const space = buildSpace(rough ? { ...room, hits: null } : room, alt); if (!space.rooms.length) continue;
    const tr = attempt(R, room, space, seed, valid, scales, vis, off); if (!tr) continue; tr.rough = !!rough; tr.passages = space.passages; if (tr.fun >= 26) return tr; if (!best || tr.fun > best.fun + 1) best = tr; if (vis < .9) break;
  }
  return best;
}
/** Quanto spazio c'è, per spiegare al giocatore che cosa ha capito il gioco. */
export function survey(room) { const a = buildSpace({ obstacles: [], ...room }), b = buildSpace({ obstacles: [], ...room, hits: null }); return { free: a.area, bare: b.area, zones: a.zones }; }
function attempt(R, room, space, seed, valid, scales, vis, off) {
  const map = atlas(space, room.used), spots = pilotSpots(space, R), can = scales.map(k => reach(map, k)), all = Math.max(...can), many = space.rooms.length > 1, base = room.base || 0; let best = null;
  if (vis < .9 || !spots.length) { const c = space.cells(.12); for (let i = 0; i < 4 && c.length; i++) spots.push(c[Math.floor(R() * c.length)]); if (room.player) spots.push([...room.player, -1]); } if (!spots.length) return null;
  const began = Date.now(); for (const k of scales) {
    if (best && Date.now() - began > 9000) break; if (k < .9 && vis > .9 && best?.rooms >= all) break; // più piccola solo se serve a raggiungere altre stanze
    if (best && best.rooms < all && can[scales.indexOf(k)] <= best.rooms) continue; // qui non si guadagnerebbe nessuna stanza
    const cells = space.cells(AIR * k); if (cells.length * .0025 < .1 * k * k) continue;
    const by = {}; for (const [x, z, r] of cells) (by[r] ??= []).push([x / k, z / k, r]); const rooms = space.rooms.filter(r => by[r]); if (!rooms.length) continue; const wide = rooms.reduce((a, r) => by[r].length > by[a].length ? r : a);
    const doors = space.doors.filter(d => by[d.a] && by[d.b] && d.w > 2 * (LEG + GATE) * k + .05).map(d => ({ ...d, x: d.x / k, z: d.z / k, n0: d.n0 / k, n1: d.n1 / k }));
    const area = cells.length * .0025 / k / k + 1, box = vis < .9 ? .5 : area < 4 ? .3 : .04; let pilot; const sp = { veins: many ? .7 : .4, space, atlas: map, off, only: many && best?.rooms < all, k, by, rooms, doors, box, area, clear: (x, z) => space.clear(x * k, z * k) / k };
    sp.ok = (x, z, m) => { x *= k; z *= k; if (Math.hypot(x - pilot[0], z - pilot[1]) < off + m * k) return false; const c = space.clear(x, z); return c > m * k || m <= AIR && c > GATE * k && (sp.tight || space.gate(x, z)); };
    const maxH = Math.max(.3, Math.min(1.1, base ? .5 / k : 9, ((room.ceil || 2.4) - base) / k - .95)), cand = [], t0 = Date.now(), want = Math.min(many ? 42 : 22, 4 + sp.area * 1.7), max = many ? 40000 : 12000;
    for (let t = 0; t < max && cand.length < 26; t++) {
      const ms = Date.now() - t0; if (ms > 2400 && cand.length || ms > (sp.only ? 2500 : best ? 1000 : many ? 3000 : 1300)) break;
      pilot = sp.pilot = spots[t % spots.length]; sp.at = R() < .7 && by[pilot[2]] ? pilot[2] : R() < .5 ? wide : rooms[Math.floor(R() * rooms.length)];
      const lay = layout(R, sp, Math.min(1000, Math.max(ms / 2.5, t / 4 * 4000 / max))); if (!lay) continue;
      if (many) { const g = space.grid, n = {}; for (const q of lay.S) { const r = g.lab[g.at(q.x * k, q.z * k)]; if (r >= 0) n[r] = (n[r] || 0) + q.ds * k; } lay.rooms = Object.values(n).filter(l => l > .45).length || 1; lay.feats = lay.feats.filter(f => !/stanze/.test(f)); if (lay.rooms > 1) lay.feats.unshift(lay.rooms + ' stanze'); } // stanze dove la pista passa davvero
      if (sp.only && lay.rooms <= best.rooms) continue;
      const prof = heights(R, lay, maxH); if (!prof) continue; prof.H.forEach((h, i) => prof.H[i] = h + base / k); // la pista sta all'altezza scelta (busto)
      // Dal posto pilota si deve vedere tutta la pista; se passa in più stanze, la parte più grande possibile.
      const w = view(space, pilot, lay.S.filter((_, i) => i % 4 === 0).map((q, i) => [q.x * k, q.z * k, prof.H[i * 4] * k + .03])); if (w.vis < (lay.rooms > 1 ? .18 : vis)) continue;
      const cov = cover(map, lay.S.filter((_, i) => i % 5 === 0).map(q => [q.x * k, q.z * k])); // più casa si usa, meglio è
      const long = Math.min(32, lay.S.reduce((a, q) => a + q.ds, 0) * k) * .5; cand.push({ lay, prof, pilot, w, cov, long, score: long + lay.rooms / all * 30 + cov * 16 - Math.abs(lay.sig - want) * (many ? .2 : .35) + w.vis * 5 + lay.loops * 3.5 + Math.min(3, lay.cross) * 2.6 + (lay.helix ? 1.8 : 0) + lay.feats.filter(f => f === 'parabolica').length * .5 - Math.max(0, w.spread - 1.9) * 3 + R() * 2.5 });
    }
    cand.sort((a, b) => b.score - a.score);
    for (const c of cand) {
      const fun = Math.min(9, c.lay.sig) + c.lay.loops * 2.5 + (c.lay.helix ? 1 : 0) + c.lay.cross + c.lay.rooms / all * 30 + c.cov * 14 - (1.15 - k) * 14 + c.long; if (best && fun <= best.fun) continue;
      const tr = build(c.lay, c.prof, seed); if (!valid(tr)) continue; best = Object.assign(tr, { fun, cover: c.cov, scale: k, pilot: c.pilot.slice(0, 2), view: c.w, rooms: c.lay.rooms }); break;
    }
    if (best && best.fun >= 26 && (best.rooms >= all || k <= .6) && (best.cover > .6 || !many && best.cover > .4 || k <= .84)) break; // una pistina minuscola non basta: si prova anche con pezzi più piccoli
  }
  return best;
}
