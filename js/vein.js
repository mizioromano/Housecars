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
  const g = space.grid, eff = N.map(n => Math.min(n.c, Math.hypot(n.x - pilot[0], n.z - pilot[1]) - off)), pass = .305 * k, leaf = .465 * k, tips = []; eff.forEach((e, i) => { if (e > leaf) tips.push(i); }); if (!tips.length) return null;
  const pick = f => { let b = -1, s = 0; for (let t = 0; t < 90; t++) { const i = tips[Math.floor(R() * tips.length)], v = f(i) * (.35 + R()); if (v > s) { s = v; b = i; } } return b; };
  const rad = new Float32Array(N.length), first = pick(i => N[i].w), cap = () => (.3 + R() * R() * .6) * k, big = i => { rad[i] = Math.max(rad[i], Math.min(Math.max(.31 * k, eff[i] - .225 * k), eff[i] - .15 * k, cap() + .03 * k)); }; big(first);
  const tree = [first], left = new Set(R() < .85 ? tips.map(i => N[i].r).filter(r => r >= 0 && r !== N[first].r) : []); // stanze da raggiungere, prima di tutto il resto
  for (let n = Math.floor(1 + R() * 5); n > 0 || left.size; n--) {
    const D = new Float32Array(N.length).fill(1e9), P = new Int32Array(N.length).fill(-1), B = [[]], put = (i, d) => { (B[Math.floor(d / .1)] ??= []).push(i); }; for (const i of tree) { D[i] = 0; put(i, 0); }
    for (let b = 0; b < B.length; b++) { const Q = B[b]; if (Q) for (let q = 0; q < Q.length; q++) { const i = Q[q]; if (D[i] < b * .1 - 1e-6) continue; for (const [j, l] of N[i].e) if (eff[j] > pass) { const d = D[i] + l * (1 + .12 * k / eff[j]); if (d < D[j] - 1e-6) { D[j] = d; P[j] = i; put(j, d); } } } }
    const want = left.size && [...left][Math.floor(R() * left.size)], t = pick(i => D[i] < 1e8 && D[i] > .7 * k && (!left.size || N[i].r === want) ? Math.min(D[i], 6) * N[i].w : 0); if (left.size) left.delete(want); if (t < 0) { if (left.size) continue; break; } big(t); const c = (.155 + R() * R() * .4) * k; for (let i = t; i >= 0 && D[i] > 0; i = P[i]) { left.delete(N[i].r); tree.push(i); rad[i] = Math.max(rad[i], Math.min(Math.max(.155 * k, eff[i] - .225 * k), c)); }
  }
  // macchia: unione di dischi lungo l'albero; se ne segue il bordo esterno
  const M = new Uint8Array(g.nx * g.nz); let s0 = -1; for (const i of tree) { const m = Math.ceil(rad[i] / .05), c = N[i].i; for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) if (Math.hypot(a, b) * .05 <= rad[i] + .01) M[c + b * g.nx + a] = 1; }
  for (let i = 0; i < M.length && s0 < 0; i++) if (M[i]) s0 = i; const dir = [1, g.nx + 1, g.nx, g.nx - 1, -1, -g.nx - 1, -g.nx, -g.nx + 1], E = []; let i = s0, d = 0;
  for (let q = 0; q < 6000; q++) { let f = -1; for (let a = 0; a < 8; a++) { const e = (d + 6 + a) % 8; if (M[i + dir[e]]) { f = e; break; } } if (f < 0) return null; E.push(i); i += dir[f]; d = f; if (i === s0 && q > 4) break; }
  if (E.length < 30 || i !== s0) return null; let V = E.map(j => [g.cx(j), g.cz(j)]); const n = V.length; for (let t = 0; t < 3; t++) V = V.map((p, j) => { let x = 0, z = 0; for (let a = -2; a <= 2; a++) { const o = V[(j + a + n) % n]; x += o[0]; z += o[1]; } return [x / 5, z / 5]; });
  const o = Math.floor(R() * 4); return V.filter((_, j) => j % 4 === o).map(p => [...p, g.lab[g.at(...p)] ?? -1]);
}
/** Semplifica il contorno finché ogni curva ha il raggio minimo: toglie un punto, o ne fonde due nel loro spigolo. line(a,b): il tratto è libero? */
export function relax(V, rMin, line, fine = .05) {
  const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), X = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), stuck = new Set(), at = i => V[(i + V.length) % V.length];
  for (let g = 0; g < 900; g++) {
    const n = V.length; let bs = 1e9, op = null, bad = 0; if (n < 4) return null;
    for (let i = 0; i < n; i++) {
      const a = at(i - 1), v = V[i], b = at(i + 1), cr = X(a, v, b), u = Math.abs(Math.atan2(cr, (v[0] - a[0]) * (b[0] - v[0]) + (v[1] - a[1]) * (b[1] - v[1])));
      if (u < .03 || u > 2.6 || .45 * Math.min(D(a, v), D(v, b)) < rMin * Math.tan(u / 2)) bad++;
      const s = Math.abs(cr); if (n > 4 && s < bs && !stuck.has(v)) { bs = s; op = [i]; }
      const c = at(i + 2), cs = X(v, b, c); if (n > 5 && cr * cs > 0) { // due curve dallo stesso lato: lo spigolo comune
        const dx = v[0] - a[0], dz = v[1] - a[1], ex = b[0] - c[0], ez = b[1] - c[1], q = dx * ez - dz * ex; if (q * cr < 0 && Math.abs(q) > .2 * Math.hypot(dx, dz) * Math.hypot(ex, ez)) { const t = ((b[0] - v[0]) * ez - (b[1] - v[1]) * ex) / q, p = [v[0] + dx * t, v[1] + dz * t, v[2]]; if (t > 0) { const s = Math.abs(X(v, p, b)) * .8; if (s < bs && !stuck.has(v[3] ??= {})) { bs = s; op = [i, p]; } } }
      }
    }
    if (!bad && (bs > fine || !op)) return V; if (!op) return null; const [i, p] = op, a = at(i - 1), b = at(i + 1);
    if (p ? line(a, p) && line(p, at(i + 2)) : line(a, b)) { if (p) { V[i] = p; V.splice((i + 1) % n, 1); } else V.splice(i, 1); stuck.clear(); } else stuck.add(p ? V[i][3] : V[i]);
  }
  return null;
}
/** Quante stanze sono davvero collegate da varchi abbastanza larghi per andata e ritorno, alla scala k. */
export function reach(N, k) {
  const seen = new Uint8Array(N.length); let best = 1;
  for (let s = 0; s < N.length; s++) if (!seen[s] && N[s].c > .305 * k) { const st = [s], rooms = new Set(); seen[s] = 1; while (st.length) { const n = N[st.pop()]; if (n.r >= 0 && n.c > .475 * k) rooms.add(n.r); for (const [j] of n.e) if (!seen[j] && N[j].c > .305 * k) { seen[j] = 1; st.push(j); } } best = Math.max(best, rooms.size); }
  return best;
}
