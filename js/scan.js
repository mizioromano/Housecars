// Lettura della casa: dai piani e dalle superfici del visore a pavimenti, muri, porte e mobili. Nessuna dipendenza.
import { insidePoly, distPoly } from './geom.js?v=21';

export const rect = (w, d, x = 0, z = 0) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
export const area = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); };

/** Senza dati sulla casa: rettangolo di pavimento davanti al giocatore. */
export function defaultRoom(p, dir) {
  const a = Math.atan2(dir.z, dir.x), c = Math.cos(a), s = Math.sin(a), W = 2.3, D = 2.4;
  return { polys: [rect(W + .6, D).map(([x, z]) => { x += W / 2 - .3; return [p.x + x * c - z * s, p.z + x * s + z * c]; })], walls: [], doors: [], obstacles: [], player: [p.x, p.z], ceil: 2.5, floorY: 0, guessed: true };
}
const hull = P => { // contorno convesso
  P = P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const t = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = q => { const r = []; for (const p of q) { while (r.length > 1 && t(r.at(-2), r.at(-1), p) <= 0) r.pop(); r.push(p); } r.pop(); return r; }; return [...h(P), ...h([...P].reverse())];
};
const PASS = /door|opening|passage|invisible/, SHELL = /floor|ceiling|wall|window|door|opening|invisible|global/;

/** Tutta la casa da ciò che il Quest conosce, in coordinate del pavimento.
 *  planes: [{ label, orientation, points:[[x,y,z]…] }]; meshes: [{ label, v: Float32Array, i }] */
export function houseFromScan(planes, meshes, p) {
  const xz = q => q.points.map(v => [v[0], v[2]]), my = q => q.points.reduce((a, v) => a + v[1], 0) / q.points.length;
  const floors = planes.filter(q => q.label === 'floor' || (!q.label && q.orientation === 'horizontal' && Math.abs(my(q)) < .15)).sort((a, b) => area(xz(b)) - area(xz(a)));
  const f = floors.find(q => insidePoly(p.x, p.z, xz(q))) || floors[0]; if (!f) return null;
  // Il visore aggancia ogni stanza per conto suo e può metterle a quote diverse anche di 40 cm: fino a 60 cm è lo stesso piano, e ogni cosa si misura dal pavimento della sua stanza
  const y = my(f), same = floors.filter(q => Math.abs(my(q) - y) < .6 && area(xz(q)) > .5), polys = same.map(xz), lev = same.map((q, i) => ({ y: my(q), o: polys[i] }));
  const yAt = (x, z) => { let b = y, d = 1e9; for (const l of lev) { const e = insidePoly(x, z, l.o) ? 0 : distPoly(x, z, l.o); if (e < d) { d = e; b = l.y; } } return b; }, mid = P => yAt(P.reduce((a, v) => a + v[0], 0) / P.length, P.reduce((a, v) => a + v[1], 0) / P.length);
  if (polys.reduce((a, q) => a + area(q), 0) < 2) return null; // solo questo piano della casa
  const tops = planes.filter(q => q.label === 'ceiling').map(q => my(q) - mid(xz(q))).filter(h => h > 1.8 && h < 5), walls = [], doors = [], obstacles = [], hits = [];
  for (const q of planes) {
    const l = q.label || '', o = xz(q), y = mid(o), ys = q.points.map(v => v[1] - y), lo = Math.min(...ys), hi = Math.max(...ys);
    if (q.orientation === 'vertical') {
      if (hi < .1 || lo > 1.9) continue; let a, b, m = 0; for (const u of o) for (const v of o) { const d = Math.hypot(u[0] - v[0], u[1] - v[1]); if (d > m) { m = d; a = u; b = v; } } if (m < .2) continue;
      if (PASS.test(l)) { const d = { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, nx: -(b[1] - a[1]) / m, nz: (b[0] - a[0]) / m, w: m }; if (lo < .4) { const e = doors.find(e => Math.hypot(e.x - d.x, e.z - d.z) < .6 && Math.abs(e.nx * d.nx + e.nz * d.nz) > .85); if (!e) doors.push(d); else if (d.w < e.w) Object.assign(e, d); } } // la stessa porta vista da due stanze conta una volta
      else if (!l || l === 'wall' || /inner/.test(l)) walls.push([...a, ...b]);
      continue;
    }
    const top = my(q) - y; if (floors.includes(q) || SHELL.test(l) || top < .04 || top > 2.1 || area(o) < .01) continue;
    obstacles.push({ poly: o, top, tall: top > .95, slab: /table|desk/.test(l), label: l });
  }
  const solid = [];
  for (const m of meshes) {
    const { v, i } = m; let y = 0; { const P = []; for (let k = 0; k < v.length; k += 3 * Math.ceil(v.length / 600)) P.push([v[k], v[k + 2]]); y = P.length ? mid(P) : 0; } if (/global/.test(m.label) || !SHELL.test(m.label) && v.length > 180) { // forma vera, non una scatola: conta dove c'è davvero qualcosa
      solid.push({ v: shift(v, y), i }); scanHits(v, i, y, hits); continue; }
    if (SHELL.test(m.label) || /art|screen/.test(m.label)) continue; let lo = 1e9, hi = -1e9; const P = []; for (let k = 0; k < v.length; k += 3) { lo = Math.min(lo, v[k + 1] - y); hi = Math.max(hi, v[k + 1] - y); P.push([v[k], v[k + 2]]); }
    if (lo > 1.8 || hi < .04 || hi > 3.5) continue; const o = hull(P); if (o.length > 2) obstacles.push({ poly: o, top: hi, tall: hi > .95, slab: /table|desk/.test(m.label), label: m.label });
  }
  return { polys, walls, doors, levels: lev.map(l => +(l.y - y).toFixed(2)), obstacles, hits: Float32Array.from(hits), meshes: solid, player: [p.x, p.z], ceil: tops.length ? Math.min(...tops) : 2.5, floorY: y };
}
const shift = (v, y) => { const r = new Float32Array(v); for (let k = 1; k < r.length; k += 3) r[k] -= y; return r; };
/** Punti ogni 4 cm sulle superfici della scansione, dalla caviglia alla testa: è lì che la pista non può passare. */
function scanHits(v, ix, y, out) {
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, ya = v[a + 1] - y, yb = v[b + 1] - y, yc = v[c + 1] - y; if (Math.max(ya, yb, yc) < .18 || Math.min(ya, yb, yc) > 1.9) continue;
    const n = Math.min(120, Math.max(1, Math.ceil(Math.max(Math.hypot(v[b] - v[a], yb - ya, v[b + 2] - v[a + 2]), Math.hypot(v[c] - v[a], yc - ya, v[c + 2] - v[a + 2]), Math.hypot(v[c] - v[b], yc - yb, v[c + 2] - v[b + 2])) / .04)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const p = i / n, q = j / n, r = 1 - p - q, h = ya * r + yb * p + yc * q; if (h > .18 && h < 1.9) out.push(v[a] * r + v[b] * p + v[c] * q, v[a + 2] * r + v[b + 2] * p + v[c + 2] * q, h); }
  }
}
/** La stessa casa vista da una pista rimpicciolita k volte. */
export function scaled(room, k) {
  if (k === 1) return room; const P = p => p.map(q => [q[0] / k, q[1] / k]);
  return { ...room, polys: room.polys.map(P), walls: room.walls.map(w => w.map(x => x / k)), doors: room.doors.map(d => ({ ...d, x: d.x / k, z: d.z / k, w: d.w / k })), obstacles: room.obstacles.map(o => ({ ...o, poly: P(o.poly), top: o.top / k })), meshes: room.meshes?.map(m => ({ v: m.v.map(x => x / k), i: m.i })), ceil: room.ceil / k, base: (room.base || 0) / k };
}
