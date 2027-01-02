// Lo spazio libero della casa, su una griglia da 5 cm: da qui passano sia la pista sia il posto pilota.
// Muri, mobili e tutto ciò che il visore ha rilevato sono celle vietate. Le stanze comunicano solo attraverso le porte. Nessuna dipendenza.
import { insidePoly, doorAt } from './geom.js?v=14';
const C = .05, WALL = 9, MINROOM = .7;
export const EYE = 1.6;

/** room: { polys:[pavimento di ogni stanza], walls:[[x,z,x,z]…], doors:[{x,z,nx,nz,w}], obstacles:[{poly, top}], hits: Float32Array [x,z,y…] dalla scansione, player } */
export function buildSpace(room, alt = 0) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of room.polys) for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  x0 -= 2 * C; z0 -= 2 * C; const nx = Math.ceil((x1 - x0) / C) + 3, nz = Math.ceil((z1 - z0) / C) + 3, N = nx * nz, H = new Float32Array(N), O = new Float32Array(N), cx = i => x0 + (i % nx + .5) * C, cz = i => z0 + (Math.floor(i / nx) + .5) * C;
  const at = (x, z) => { const a = Math.floor((x - x0) / C), b = Math.floor((z - z0) / C); return a < 0 || b < 0 || a >= nx || b >= nz ? -1 : b * nx + a; }, near = i => [i - 1, i + 1, i - nx, i + nx].filter(j => j >= 0 && j < N);
  const flood = (seed, ok, seen) => { const st = [seed], out = []; seen[seed] = 1; while (st.length) { const i = st.pop(); out.push(i); for (const j of near(i)) if (!seen[j] && ok(j)) { seen[j] = 1; st.push(j); } } return out; };
  const box = (p, f) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } for (let x = a; x <= b + C / 2; x += C / 2) for (let z = c; z <= d + C / 2; z += C / 2) if (insidePoly(x, z, p)) { const i = at(x, z); if (i >= 0) f(i); } };
  // superfici rilevate dal visore, senza le macchioline isolate dovute al rumore
  if (room.hits) { const M = new Float32Array(N); for (let k = 0; k < room.hits.length; k += 3) { const i = at(room.hits[k], room.hits[k + 1]); if (i >= 0) M[i] = Math.max(M[i], room.hits[k + 2]); } const seen = new Uint8Array(N); for (let i = 0; i < N; i++) if (M[i] && !seen[i]) { const g = flood(i, j => M[j] > 0, seen); if (g.length > 3) for (const j of g) H[j] = M[j]; } }
  const HM = H.slice(); for (const o of room.obstacles || []) box(o.poly, i => { O[i] = Math.max(O[i], o.top); H[i] = Math.max(H[i], o.top); });
  for (const [ax, az, bx, bz] of room.walls || []) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / C * 2) + 1; for (let k = 0; k <= n; k++) { const i = at(ax + (bx - ax) * k / n, az + (bz - az) * k / n); if (i >= 0) { H[i] = WALL; if (i + 1 < N) H[i + 1] = WALL; if (i + nx < N) H[i + nx] = WALL; } } }
  const IN = new Uint8Array(N); for (const p of room.polys) box(p, i => IN[i] = 1); for (let i = 0; i < N; i++) if (!IN[i]) H[i] = WALL;
  // stanze: zone libere separate dai muri
  const lab = new Int16Array(N).fill(-1), seen = new Uint8Array(N), parts = []; for (let i = 0; i < N; i++) if (!H[i] && !seen[i]) { const g = flood(i, j => !H[j], seen); if (g.length * C * C > MINROOM) { for (const j of g) lab[j] = parts.length; parts.push(g); } }
  const side = (d, s) => { for (let n = .02; n < .75; n += .025) for (const l of [0, -d.w / 4, d.w / 4]) { const i = at(d.x + d.nx * n * s - d.nz * l, d.z + d.nz * n * s + d.nx * l); if (i >= 0 && lab[i] >= 0) return { n, r: lab[i] }; } return null; };
  // passaggi senza porta: tra due pavimenti noti, dove la scansione mostra il muro ai lati ma il vuoto in mezzo
  const doors0 = [...room.doors || []], passages = []; if (room.hits?.length) for (const [ax, az, bx, bz] of [...room.walls || [], ...room.polys.flatMap(p => p.map((a, i) => [...a, ...p[(i + 1) % p.length]]))]) {
    const l = Math.hypot(bx - ax, bz - az), m = Math.floor(l / C); if (m < 14) continue; const ux = (bx - ax) / l, uz = (bz - az) / l, col = []; let shut = 0;
    for (let k = 0; k <= m; k++) { let h = 0; for (let n = -.3; n <= .3 && !h; n += C / 2) { const i = at(ax + ux * k * C - uz * n, az + uz * k * C + ux * n); if (i >= 0 && (HM[i] || O[i])) h = 1; } col.push(h); shut += h; }
    if (shut < m * .15) continue; for (let k = 0; k <= m; k++) if (!col[k]) { let e = k; while (e < m && !col[e + 1]) e++; const w = (e - k) * C, c = (k + e) / 2 * C; if (w > .6 && w < 3.5 && (k > 0 || e < m)) { const d = { x: ax + ux * c, z: az + uz * c, nx: -uz, nz: ux, w: w - .04 }, a = side(d, -1), b = side(d, 1); if (a && b && a.r !== b.r && !doors0.some(q => Math.hypot(q.x - d.x, q.z - d.z) < .6)) { doors0.push(d); passages.push(d); } } k = e; }
  }
  // porte: valgono solo se dall'altra parte c'è un pavimento conosciuto
  const links = []; for (const d of doors0) {
    const a = side(d, -1), b = side(d, 1); if (a && b && a.r !== b.r) links.push({ ...d, a: a.r, b: b.r, n0: -Math.max(.2, a.n + .05), n1: Math.max(.2, b.n + .05) });
  }
  let home = 0; parts.forEach((g, i) => { if (g.length > parts[home].length) home = i; });
  if (room.player) { let bd = .8; parts.forEach((g, r) => { for (const i of g) { const d = Math.hypot(cx(i) - room.player[0], cz(i) - room.player[1]); if (d < bd) { bd = d; home = r; } } }); }
  // zone collegate tra loro: prima quella del giocatore, poi le altre dalla più grande
  const zone = h => { const s = new Set([h]); for (let g = 1; g;) { g = 0; for (const l of links) if (s.has(l.a) !== s.has(l.b)) { s.add(l.a); s.add(l.b); g = 1; } } return s; }, size = z => [...z].reduce((a, r) => a + parts[r].length, 0), zones = [], done = new Set();
  if (parts.length) for (const h of [home, ...parts.map((_, i) => i)]) if (!done.has(h)) { const z = zone(h); z.forEach(r => done.add(r)); zones.push(z); }
  zones.push(...zones.splice(1).sort((a, b) => size(b) - size(a))); if (zones[1] && size(zones[0]) * C * C < 2.5 && size(zones[1]) > size(zones[0])) zones.splice(0, 2, zones[1], zones[0]);
  const reach = zones[alt] || new Set(); home = reach.has(home) ? home : [...reach][0] ?? 0;
  const doors = links.filter(l => reach.has(l.a)), free = new Uint8Array(N); for (const r of reach) for (const i of parts[r]) free[i] = 1;
  if (doors.length) for (let i = 0; i < N; i++) if (!free[i] && !O[i] && doors.some(d => doorAt(d, cx(i), cz(i), d.n0, d.n1))) { free[i] = 1; H[i] = 0; }
  const D = new Float32Array(N); for (let i = 0; i < N; i++) D[i] = free[i] ? 1e6 : 0; // distanza dall'ostacolo più vicino
  const q = Math.SQRT2; for (let z = 1; z < nz - 1; z++) for (let x = 1; x < nx - 1; x++) { const i = z * nx + x; if (D[i]) D[i] = Math.min(D[i], D[i - 1] + 1, D[i - nx] + 1, D[i - nx - 1] + q, D[i - nx + 1] + q); }
  for (let z = nz - 2; z > 0; z--) for (let x = nx - 2; x > 0; x--) { const i = z * nx + x; if (D[i]) D[i] = Math.min(D[i], D[i + 1] + 1, D[i + nx] + 1, D[i + nx + 1] + q, D[i + nx - 1] + q); }
  for (let i = 0; i < N; i++) if (D[i] > 1e5) D[i] = 0;
  return {
    home, doors, passages, zones: zones.length, grid: { nx, nz, at, cx, cz, lab, clear: i => Math.max(0, D[i] * C * .95 - C * .7) }, rooms: [...reach], area: [...reach].reduce((a, r) => a + parts[r].length, 0) * C * C,
    clear(x, z) { const i = at(x, z); return i < 0 ? 0 : Math.max(0, D[i] * C * .95 - C * .7); },
    /** Celle con almeno m metri d'aria attorno: [x, z, stanza]. */
    cells(m) { const r = []; for (const k of reach) for (const i of parts[k]) if (D[i] * C * .95 - C * .7 > m) r.push([cx(i), cz(i), k]); return r; },
    /** Vero nel varco di una porta e subito davanti: lì la pista può passare più vicina agli stipiti. */
    gate(x, z) { return doors.some(d => doorAt(d, x, z, d.n0 - .4, d.n1 + .4)); },
    /** Linea di vista dagli occhi (EYE) al punto: libera se nessun muro o mobile la interrompe. */
    sees(px, pz, x, z, y) { const d = Math.hypot(x - px, z - pz), n = Math.ceil(d / C); for (let k = 1; k < n; k++) { const t = k / n, i = at(px + (x - px) * t, pz + (z - pz) * t); if (i < 0 || H[i] > EYE + (y - EYE) * t) return false; } return true; },
  };
}
/** Quanto si vede e quanto bisogna girare la testa: { vis 0…1, spread in radianti }. */
export function view(space, p, pts) {
  let v = 0; const a = []; for (const [x, z, y] of pts) if (space.sees(p[0], p[1], x, z, y)) { v++; a.push(Math.atan2(z - p[1], x - p[0])); }
  a.sort((m, n) => m - n); let gap = a.length ? a[0] + Math.PI * 2 - a[a.length - 1] : 0; for (let i = 1; i < a.length; i++) gap = Math.max(gap, a[i] - a[i - 1]); return { vis: v / pts.length, spread: Math.PI * 2 - gap };
}
/** Alcuni posti da cui guidare: sgombri, con la vista più ampia e senza doversi girare. Ogni volta diversi. */
export function pilotSpots(space, R, k = 4) {
  let c = space.cells(.27); const all = space.cells(.1); if (!c.length) return []; // mai nei corridoi e nelle stanze strette: lì deve passare la pista
  const roomy = new Set(space.cells(.75).map(p => p[2])), open = c.filter(p => roomy.has(p[2]) && !space.doors.some(d => Math.hypot(d.x - p[0], d.z - p[1]) < .9)); if (open.length > 20) c = open;
  const pick = a => a[Math.floor(R() * a.length)], pts = Array.from({ length: 90 }, () => { const p = pick(all); return [p[0], p[1], .2]; });
  const s = Array.from({ length: 130 }, () => { const p = pick(c), w = view(space, p, pts); return { p, q: w.vis * 3 - Math.max(0, w.spread - 1.3) * .8 + R() * .45 }; }).sort((a, b) => b.q - a.q), out = [];
  for (const o of s) if (out.length < k && out.every(e => Math.hypot(e[0] - o.p[0], e[1] - o.p[1]) > .5)) out.push(o.p); return out;
}
