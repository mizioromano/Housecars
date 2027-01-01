// Dove mi trovo in casa: confronta ciò che il visore vede ora con la mappa salvata e trova lo spostamento che le fa combaciare. Nessuna dipendenza.
const cen = P => P.reduce((a, v) => [a[0] + v[0] / P.length, a[1] + v[1] / P.length, a[2] + v[2] / P.length], [0, 0, 0]);
const area = P => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][2] - P[i][0] * P[j][2]; return a / 2; };
const size = P => { let m = 0; for (const a of P) for (const b of P) m = Math.max(m, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); return m; };
export const apply = (T, v) => [T.c * v[0] + T.s * v[2] + T.x, v[1] + T.y, -T.s * v[0] + T.c * v[2] + T.z];
/** Rotazione attorno alla verticale e spostamento che portano i punti A sui punti B. */
function fit(A, B) {
  const a = cen(A), b = cen(B); let p = 0, q = 0; A.forEach((v, i) => { const x = v[0] - a[0], z = v[2] - a[2], X = B[i][0] - b[0], Z = B[i][2] - b[2]; p += x * X + z * Z; q += z * X - x * Z; });
  const l = Math.hypot(p, q) || 1, T = { c: p / l, s: q / l, x: 0, y: b[1] - a[1], z: 0 }, r = apply(T, a); T.x = b[0] - r[0]; T.z = b[2] - r[2]; let e = 0; A.forEach((v, i) => { const w = apply(T, v); e = Math.max(e, Math.hypot(w[0] - B[i][0], w[2] - B[i][2])); }); return { T, e };
}
/** saved e live: [{label, points:[[x,y,z]…]}]. Ritorna { T, hits, of } oppure null se non c'è una risposta sicura. */
export function locate(saved, live) {
  const S = saved.map(q => ({ l: q.label, p: q.points, c: cen(q.points), d: size(q.points) })), L = live.map(q => ({ l: q.label, p: q.points, c: cen(q.points), d: size(q.points) })), C = [], near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const rest = L.filter(q => q.l !== 'floor' && q.l !== 'ceiling');
  for (const f of L) if (f.l === 'floor') for (const g of S) if (g.l === 'floor' && g.p.length === f.p.length && Math.abs(Math.abs(area(g.p)) / Math.abs(area(f.p)) - 1) < .08) {
    const P = area(g.p) * area(f.p) < 0 ? [...g.p].reverse() : g.p, n = P.length;
    for (let k = 0; k < n; k++) { const { T, e } = fit(P.map((_, i) => P[(i + k) % n]), f.p); if (e > .2) continue; let hits = 0, err = e; for (const q of rest) { let m = .3; for (const s of S) if (s.l === q.l && Math.abs(s.d - q.d) < .25) m = Math.min(m, near(apply(T, s.c), q.c)); if (m < .3) { hits++; err += m / rest.length; } } C.push({ T, hits, err, of: rest.length }); }
  }
  C.sort((a, b) => b.hits - a.hits || a.err - b.err); const b = C[0]; if (!b || b.hits < Math.max(1, rest.length * .5)) return null;
  const same = c => { const u = apply(b.T, [0, 0, 0]), v = apply(c.T, [0, 0, 0]); return near(u, v) < .4 && b.T.c * c.T.c + b.T.s * c.T.s > .97; }, o = C.find(c => !same(c)); return o && o.hits > b.hits - 1 ? null : b; // stanze uguali: meglio non indovinare
}
