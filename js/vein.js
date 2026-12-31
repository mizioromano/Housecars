// Tracciato "a vene": un albero di percorsi che raggiunge gli angoli lontani della casa, corridoi compresi;
// la pista ne segue il contorno, quindi va da una parte e torna dall'altra. Nessuna dipendenza.
const STEP = 2; // un nodo ogni 2 celle (10 cm)
/** Nodi della casa, con quanto ognuno è già stato usato dalle piste precedenti. */
export function atlas(space, used = []) {
  const g = space.grid, N = [], id = new Map(); for (let z = 0; z < g.nz; z += STEP) for (let x = 0; x < g.nx; x += STEP) { const i = z * g.nx + x, c = g.clear(i); if (c > .06) { id.set(i, N.length); N.push({ i, x: g.cx(i), z: g.cz(i), c, r: g.lab[i], w: 1 }); } }
  for (const n of N) { n.e = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const j = id.get(n.i + (b * g.nx + a) * STEP); if (j !== undefined) n.e.push([j, Math.hypot(a, b) * STEP * .05]); } }
  for (const T of used) { const hit = near(N, T); N.forEach((n, i) => { if (hit[i]) n.w *= .3; }); } return N;
}
const near = (N, pts, r = .5) => { const S = new Set(), q = v => Math.round(v / .1), out = new Uint8Array(N.length), m = Math.round(r / .1); for (const [x, z] of pts) for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) if (a * a + b * b <= m * m) S.add((q(x) + a) * 1e5 + q(z) + b); N.forEach((n, i) => { if (S.has(q(n.x) * 1e5 + q(n.z))) out[i] = 1; }); return out; };
/** Parte della casa toccata dalla pista, 0…1; le zone mai usate valgono di più. */
export function cover(N, pts) { const h = near(N, pts); let a = 0, b = 0; N.forEach((n, i) => { b += n.w; if (h[i]) a += n.w; }); return b ? a / b : 0; }

/** Punti del contorno in metri [x, z, stanza], o null. k: scala; pilot: posto da lasciare libero per off metri. */
export function vein(R, space, N, k, pilot, off) {
  const g = space.grid, eff = N.map(n => Math.min(n.c, Math.hypot(n.x - pilot[0], n.z - pilot[1]) - off)), pass = .29 * k, leaf = .45 * k, tips = []; eff.forEach((e, i) => { if (e > leaf) tips.push(i); }); if (!tips.length) return null;
  const pick = f => { let b = -1, s = 0; for (let t = 0; t < 40; t++) { const i = tips[Math.floor(R() * tips.length)], v = f(i) * (.35 + R()); if (v > s) { s = v; b = i; } } return b; };
  const rad = new Float32Array(N.length), first = pick(i => N[i].w), cap = () => (.3 + R() * R() * .6) * k, big = i => { rad[i] = Math.max(rad[i], Math.min(eff[i] - .135 * k, cap() + .03 * k)); }; big(first);
  const tree = [first]; for (let n = Math.floor(1 + R() * 5); n > 0; n--) {
    const D = new Float32Array(N.length).fill(1e9), P = new Int32Array(N.length).fill(-1), B = [[]], put = (i, d) => { (B[Math.floor(d / .1)] ??= []).push(i); }; for (const i of tree) { D[i] = 0; put(i, 0); }
    for (let b = 0; b < B.length; b++) { const Q = B[b]; if (Q) for (let q = 0; q < Q.length; q++) { const i = Q[q]; if (D[i] < b * .1 - 1e-6) continue; for (const [j, l] of N[i].e) if (eff[j] > pass) { const d = D[i] + l * (1 + .12 * k / eff[j]); if (d < D[j] - 1e-6) { D[j] = d; P[j] = i; put(j, d); } } } }
    const t = pick(i => D[i] < 1e8 && D[i] > .7 * k ? Math.min(D[i], 6) * N[i].w : 0); if (t < 0) break; big(t); const c = (.155 + R() * R() * .4) * k; for (let i = t; i >= 0 && D[i] > 0; i = P[i]) { tree.push(i); rad[i] = Math.max(rad[i], Math.min(eff[i] - .135 * k, c)); }
  }
  // macchia: unione di dischi lungo l'albero; se ne segue il bordo esterno
  const M = new Uint8Array(g.nx * g.nz); let s0 = -1; for (const i of tree) { const m = Math.ceil(rad[i] / .05), c = N[i].i; for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) if (Math.hypot(a, b) * .05 <= rad[i] + .01) M[c + b * g.nx + a] = 1; }
  for (let i = 0; i < M.length && s0 < 0; i++) if (M[i]) s0 = i; const dir = [1, g.nx + 1, g.nx, g.nx - 1, -1, -g.nx - 1, -g.nx, -g.nx + 1], E = []; let i = s0, d = 0;
  for (let q = 0; q < 6000; q++) { let f = -1; for (let a = 0; a < 8; a++) { const e = (d + 6 + a) % 8; if (M[i + dir[e]]) { f = e; break; } } if (f < 0) return null; E.push(i); i += dir[f]; d = f; if (i === s0 && q > 4) break; }
  if (E.length < 30 || i !== s0) return null; let V = E.map(j => [g.cx(j), g.cz(j)]); const n = V.length; for (let t = 0; t < 3; t++) V = V.map((p, j) => { let x = 0, z = 0; for (let a = -2; a <= 2; a++) { const o = V[(j + a + n) % n]; x += o[0]; z += o[1]; } return [x / 5, z / 5]; });
  const o = Math.floor(R() * 3); return V.filter((_, j) => j % 3 === o).map(p => [...p, g.lab[g.at(...p)] ?? -1]);
}
/** Toglie i punti meno importanti finché ogni curva ha il raggio minimo. line(a,b): il tratto è libero? */
export function relax(V, rMin, line, fine = .05) {
  const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), stuck = new Set();
  for (let g = 0; g < 600; g++) {
    const n = V.length; let bi = -1, bs = 1e9, bad = 0; if (n < 4) return null;
    for (let i = 0; i < n; i++) {
      const a = V[(i + n - 1) % n], v = V[i], b = V[(i + 1) % n], la = D(a, v), lb = D(v, b), cr = (v[0] - a[0]) * (b[1] - v[1]) - (v[1] - a[1]) * (b[0] - v[0]), u = Math.abs(Math.atan2(cr, (v[0] - a[0]) * (b[0] - v[0]) + (v[1] - a[1]) * (b[1] - v[1])));
      const w = u < .08 || u > 2.6 || .45 * Math.min(la, lb) < rMin * Math.tan(u / 2); if (w) bad++; if (stuck.has(v)) continue; const s = Math.abs(cr); if (s < bs) { bs = s; bi = i; }
    }
    if (!bad && (bs > fine || bi < 0)) return V; if (bi < 0) return null; if (n > 4 && line(V[(bi + n - 1) % n], V[(bi + 1) % n])) { V.splice(bi, 1); stuck.clear(); } else stuck.add(V[bi]);
  }
  return null;
}
