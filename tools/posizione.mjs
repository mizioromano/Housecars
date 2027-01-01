// Il gioco deve capire in che stanza si trova, da qualunque stanza si entri e comunque sia girato il visore.
import { locate, apply } from '../js/align.js'; import { makeRng } from '../js/track.js';
const R = makeRng(7), U = a => (R() - .5) * 2 * a; let bad = 0, unsure = 0, n = 0;
for (let h = 0; h < 40; h++) {
  const rooms = [], twin = h % 8 === 0; let x0 = 0; for (let i = 0; i < 3; i++) {
    const w = twin && i ? rooms[0].w : 1.2 + R() * 3.5, d = twin && i ? rooms[0].d : 1.3 + R() * 3, P = [], c = [[x0, 0], [x0 + w, 0], [x0 + w, d], [x0, d]]; P.push({ label: 'floor', points: c.map(([x, z]) => [x, 0, z]) }, { label: 'ceiling', points: c.map(([x, z]) => [x, 2.6, z]) });
    c.forEach((a, k) => { const b = c[(k + 1) % 4]; P.push({ label: 'wall', points: [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 2.6, b[1]], [a[0], 2.6, a[1]]] }); }); const z = .5 + R() * (d - 1), e = x0 + (i < 2 ? w : 0); P.push({ label: 'door', points: [[e, 0, z - .4], [e, 0, z + .4], [e, 2, z + .4], [e, 2, z - .4]] });
    for (let k = 0; k < (i === 1 ? 0 : 2); k++) { const a = .3 + R() * .5, X = x0 + a + R() * (w - 2 * a), Z = a + R() * (d - 2 * a), y = .4 + R() * .5; P.push({ label: ['table', 'couch', 'storage'][Math.floor(R() * 3)], points: [[X - a, y, Z - a], [X + a, y, Z - a], [X + a, y, Z + a], [X - a, y, Z + a]] }); } rooms.push({ w, d, P }); x0 += w + .12;
  }
  const map = rooms.flatMap(r => r.P); for (const r of rooms) { // si vede solo questa stanza, con origine e direzione qualsiasi e 2 cm di errore
    const a = U(Math.PI), T = { c: Math.cos(a), s: Math.sin(a), x: U(6), y: U(1.6), z: U(6) }, sh = Math.floor(R() * 4), live = r.P.map(q => ({ label: q.label, points: q.points.map((_, i) => apply(T, q.points[(i + sh) % 4]).map(v => v + U(.02))) })), at = locate(map, live); n++;
    if (!at) { unsure++; continue; } const e = Math.max(...map.flatMap(q => q.points.map(v => { const u = apply(T, v), w = apply(at.T, v); return Math.hypot(u[0] - w[0], u[1] - w[1], u[2] - w[2]); }))); if (e > .25) { bad++; console.log('SBAGLIATA', h, e.toFixed(2)); }
  }
}
console.log(`posizioni ${n}, giuste ${n - bad - unsure}, non decise ${unsure}, sbagliate ${bad}`); process.exit(bad ? 1 : 0);
