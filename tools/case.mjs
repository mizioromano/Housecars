// Case difficili: piccole, piene di mobili, con la scansione imprecisa. Il gioco deve trovare sempre una pista. node tools/case.mjs [prove] [lentezza]
import { houseFromScan } from '../js/scan.js'; import { make } from '../js/worker.js'; import { insidePoly } from '../js/geom.js'; import { makeRng } from '../js/track.js';
import { atlas, reach } from "../js/vein.js"; import { buildSpace } from "../js/space.js";
const N = +process.argv[2] || 6, slow = +process.argv[3] || 1, only = process.argv[4], t0 = Date.now(), real = Date.now; Date.now = () => t0 + (real() - t0) * slow; // finge un processore più lento
const hor = (w, d, x, z, y, label) => ({ label, orientation: 'horizontal', points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2, y, z + b * d / 2]) }), ver = (a, b, label, y1 = 2.6) => ({ label, orientation: 'vertical', points: [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]] });
function home(R, dens, noise) { // cucina, corridoio, soggiorno, camera: pavimento 32 m²
  const rooms = [[3.6, 3.4, 0, 0], [1.1, 5, 2.47, .4], [3, 2.8, 4.64, -.6], [3, 2, 4.64, 1.95]], P = [], G = { v: [], i: [] }, U = a => (R() - .5) * 2 * a;
  const quad = (a, b, c, d) => { const n = 5, o = G.v.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) for (let k = 0; k < 3; k++) { const s = i / n, t = j / n; G.v.push((a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t + U(noise)); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = o + i * (n + 1) + j; G.i.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } };
  const box = (w, d, h, x, z) => { const a = [x - w / 2, z - d / 2], b = [x + w / 2, z - d / 2], c = [x + w / 2, z + d / 2], e = [x - w / 2, z + d / 2], f = (p, y) => [p[0], y, p[1]]; [[a, b], [b, c], [c, e], [e, a]].forEach(([p, q]) => quad(f(p, 0), f(q, 0), f(q, h), f(p, h))); quad(f(a, h), f(b, h), f(c, h), f(e, h)); };
  for (const [w, d, x, z] of rooms) {
    P.push(hor(w, d, x, z, U(.01), 'floor'), hor(w, d, x, z, 2.6, 'ceiling')); const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2, z + b * d / 2]); c.forEach((a, i) => { const b = c[(i + 1) % 4]; P.push(ver(a, b, 'wall')); quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 2.6, b[1]], [a[0], 2.6, a[1]]); }); quad(...c.map(p => [p[0], 0, p[1]]));
    let left = w * d * dens; for (let g = 0; g < 60 && left > .1; g++) { const big = R() < .4, a = big ? 1 + R() : .35 + R() * .4, b = big ? .55 + R() * .5 : .35 + R() * .3, h = .3 + R() * 1.2; if (a > w - .3 || b > d - .3) continue; const s = R() < .8, X = x + (s ? Math.sign(U(1)) * (w - a) / 2 : U((w - a) / 2)), Z = z + (s && R() < .5 ? Math.sign(U(1)) * (d - b) / 2 : U((d - b) / 2)); box(a, b, h, X, Z); if (big) P.push(hor(a, b, X, Z, h, 'other')); left -= a * b; }
  }
  P.push(ver([1.86, -.4], [1.86, .4], 'door', 2.05), ver([3.08, -1], [3.08, -.2], 'door', 2.05), ver([3.08, 1.4], [3.08, 2.2], 'door', 2.05)); return { P, G };
}
let bad = 0; for (const [dens, noise] of [[.25, .01], [.4, .02], [.5, .035], [.6, .05]]) {
  if (only && +only !== dens) continue; const out = []; for (let s = 1; s <= N; s++) { const R = makeRng(s * 31 + dens * 100), { P, G } = home(R, dens, noise), p = { x: .2, z: .2 }, h = houseFromScan(P, [{ label: 'global mesh', v: Float32Array.from(G.v), i: Uint32Array.from(G.i) }], p), t = Date.now(), tr = make({ ...h, base: 1.15, meshes: undefined }, s); if (!tr) { bad++; out.push('NO'); continue; }
    for (let i = 0; i < tr.n; i++) if (h.obstacles.some(o => insidePoly(tr.pos[i * 3] * tr.scale, tr.pos[i * 3 + 2] * tr.scale, o.poly))) { bad++; out.push('TOCCA'); break; } out.push(`${tr.rooms} di ${reach(atlas(buildSpace({ ...h })), .6)}st ${(tr.len * tr.scale).toFixed(1)}m x${tr.scale}${tr.rough ? ' senza mesh' : ''} ${((Date.now() - t) / 1000).toFixed(1)}s`); }
  console.log('ingombro', dens, 'rumore', noise, '|', out.join(' | '));
}
console.log('errori', bad); process.exit(bad ? 1 : 0);
