// Generatore casuale della pista. Nessuna dipendenza: gira anche in Node per le prove.
// Unità: metri. Asse Y verso l'alto. Direzione di marcia h → (cos h, 0, sin h).
export const W = 0.2, LANE = 0.05, DECK = 0.012, CLEAR = 0.17;
const DS = 0.03, G_MAX = 0.42, TAU = Math.PI * 2;

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const sstep = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

export function insidePoly(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export function distPoly(x, z, poly) {
  let d = 1e9;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return d;
}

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
function layout(R, room, box, tries) {
  const { ca, sa, x0, x1, z0, z1 } = box, area = (x1 - x0) * (z1 - z0), rMin = tries > 500 ? .24 : .28;
  const nMax = Math.max(4, Math.min(10, Math.round(3 + area * .45)));
  const n = tries > 700 ? 4 : 4 + Math.floor(R() * (nMax - 3)), V = [];
  const ok = (x, z, m) => insidePoly(x, z, room.poly) && distPoly(x, z, room.poly) > m &&
    !room.obstacles.some(o => o.tall && (insidePoly(x, z, o.poly) || distPoly(x, z, o.poly) < m)) &&
    !(room.player && tries < 400 && Math.hypot(x - room.player[0], z - room.player[1]) < .42);
  const spacing = Math.min(.8, .55 * Math.sqrt(area / n) + .12);
  for (let k = 0; k < 200 && V.length < n; k++) {
    // I punti preferiscono i bordi: la pista abbraccia la stanza.
    let u = R(), v = R(); if (R() < .6) { if (R() < .5) u = R() < .5 ? u * .15 : 1 - u * .15; else v = R() < .5 ? v * .15 : 1 - v * .15; }
    const a = x0 + u * (x1 - x0), b = z0 + v * (z1 - z0), x = a * ca - b * sa, z = a * sa + b * ca;
    if (ok(x, z, W / 2 + .06) && V.every(p => Math.hypot(p[0] - x, p[1] - z) > spacing)) V.push([x, z]);
  }
  if (V.length < 4) return null;
  const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (let imp = true, g = 0; imp && g < 50; g++) {
    imp = false;
    for (let i = 0; i < V.length - 1; i++) for (let j = i + 2; j < V.length; j++) {
      if (i === 0 && j === V.length - 1) continue;
      if (D(V[i], V[j]) + D(V[i + 1], V[(j + 1) % V.length]) < D(V[i], V[i + 1]) + D(V[j], V[(j + 1) % V.length]) - 1e-6) { V.splice(i + 1, j - i, ...V.slice(i + 1, j + 1).reverse()); imp = true; }
    }
  }
  if (V.length >= 5 && R() < .6) { const i = 1 + Math.floor(R() * (V.length - 3)), j = i + 1 + Math.floor(R() * (V.length - i - 1)); V.splice(i, j - i + 1, ...V.slice(i, j + 1).reverse()); }
  if (R() < .5) V.reverse();
  const N = V.length, E = [];
  for (let i = 0; i < N; i++) { const a = V[i], b = V[(i + 1) % N]; E.push({ D: D(a, b), phi: Math.atan2(b[1] - a[1], b[0] - a[0]), w: 0 }); }
  const byLen = E.map((e, i) => i).sort((a, b) => E[b].D - E[a].D);
  const maxLoops = tries > 600 ? 0 : area > 9 && R() < .4 ? 2 : 1; let loops = 0;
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
    if (Math.abs(turn) < .06) return null;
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
      for (const [u] of q.loop.pts) for (const v of [0, q.w]) if (!ok(lx + Math.cos(q.h) * u - Math.sin(q.h) * v, lz + Math.sin(q.h) * u + Math.cos(q.h) * v, W / 2 + .03)) return null;
      line(lx + Math.cos(q.h) * q.loop.X - Math.sin(q.h) * q.w, lz + Math.sin(q.h) * q.loop.X + Math.cos(q.h) * q.w, L - cut);
    } else line(ax, az, L);
  }
  for (const s of S) if (!ok(s.x, s.z, W / 2 + .03)) return null;
  let sig = 0; for (const s of S) { s.s = sig + s.ds / 2; sig += s.ds; }
  if (sig > 30) return null;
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
  if (cross) feats.push(cross > 1 ? cross + ' cavalcavia' : 'cavalcavia');
  return { S, cl, sig, feats, loops, cross, helix: helix >= 0 };
}

// --- Profilo altimetrico: vincoli minimi (mobili, incroci, dossi) → inviluppo a pendenza limitata → lisciatura.
function heights(R, lay, room, maxH) {
  const { S, cl, sig } = lay, M = S.length, base = new Float64Array(M), hw = .42;
  const near = (i, d, f) => { for (let a = 0, k = i; a <= d && a < sig / 2; k = (k + 1) % M) { f(k); a += S[k].ds || 1e-4; } for (let a = 0, k = i; a <= d && a < sig / 2; k = (k - 1 + M) % M) { f(k); a += S[k].ds || 1e-4; } };
  let over = false;
  S.forEach((s, i) => {
    base[i] = DECK + .004;
    for (const o of room.obstacles) if (!o.tall && (insidePoly(s.x, s.z, o.poly) || distPoly(s.x, s.z, o.poly) < W / 2 + .05)) { base[i] = Math.max(base[i], o.top + .035); over = true; }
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
    if (!bad) { H.top = top; return { H, bk, over }; }
  }
  return null;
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
  const tr = { seed, n, ds, len, pos, T, U, R: Rr, bank: Float32Array.from(be), loop: Uint8Array.from(lp), feats: [...new Set(lay.feats)], maxH: H.top, over: prof.over };
  tr.kh = Float32Array.from(X, (_, i) => wrap(hd[(i + 2) % n] - hd[(i - 2 + n) % n]) / (4 * ds)); // curvatura in pianta
  tr.lanes = [-LANE, LANE].map(off => {
    const p = f(), t = f(), K = f(), s = new Float32Array(n + 1); let l = 0;
    for (let i = 0; i < n * 3; i++) p[i] = pos[i] + Rr[i] * off;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; l += Math.hypot(p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1], p[j * 3 + 2] - p[i * 3 + 2]); s[i + 1] = l; }
    for (let i = 0; i < n; i++) { const a = (i - 1 + n) % n, b = (i + 1) % n; const v = nm([0, 1, 2].map(k => p[b * 3 + k] - p[a * 3 + k])); for (let k = 0; k < 3; k++) t[i * 3 + k] = v[k]; }
    for (let i = 0; i < n; i++) { const a = (i - 2 + n) % n, b = (i + 2) % n, d = (s[(i + 1)] - s[i]) * 4; for (let k = 0; k < 3; k++) K[i * 3 + k] = (t[b * 3 + k] - t[a * 3 + k]) / d; }
    return { off, len: l, s, pos: p, T: t, K };
  });
  return tr;
}

/** room: { poly:[[x,z]…], obstacles:[{poly, top, tall}], angle, player:[x,z]|null, ceil } — valid(track) può scartare una pista. */
export function generate(room, seed, valid = () => true) {
  const R = makeRng(seed), ca = Math.cos(room.angle || 0), sa = Math.sin(room.angle || 0), m = W / 2 + .06;
  const box = { ca, sa, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
  for (const [x, z] of room.poly) { const a = x * ca + z * sa, b = -x * sa + z * ca; box.x0 = Math.min(box.x0, a); box.x1 = Math.max(box.x1, a); box.z0 = Math.min(box.z0, b); box.z1 = Math.max(box.z1, b); }
  box.x0 += m; box.x1 -= m; box.z0 += m; box.z1 -= m;
  const maxH = Math.min(1.5, (room.ceil || 2.4) - .95), cand = [], t0 = Date.now(); let found = 0;
  for (let t = 0; t < 4000 && found < 26; t++) {
    if (Date.now() - t0 > 2500 && cand.length) break;
    const lay = layout(R, room, box, t / 4); if (!lay) continue;
    const prof = heights(R, lay, room, maxH); if (!prof) continue;
    found++;
    const want = Math.min(22, 5 + (box.x1 - box.x0) * (box.z1 - box.z0) * 1.6);
    cand.push({ lay, prof, score: -Math.abs(lay.sig - want) * .35 + lay.loops * 2.4 + Math.min(3, lay.cross) * 2.6 + (lay.helix ? 1.8 : 0) + lay.feats.filter(f => f === 'parabolica').length * .5 + (prof.over ? 1.2 : 0) + R() * 2.5 });
  }
  cand.sort((a, b) => b.score - a.score);
  for (const c of cand) { const tr = build(c.lay, c.prof, seed); if (valid(tr)) return tr; }
  return null;
}
