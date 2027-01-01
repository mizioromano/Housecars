// Prove del generatore: ogni pista deve stare nella stanza, lontana da muri e mobili, visibile dal posto pilota e percorribile.
import { generate, insidePoly, distPoly, W } from '../js/track.js'; import { doorAt, openWalls } from '../js/geom.js'; import { validate, SlotCar } from '../js/slotcar.js';
const rect = (w, d, x = 0, z = 0) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], ob = (w, d, x, z, top) => ({ poly: rect(w, d, x, z), top });
// scansione finta: i punti che la mesh del Quest darebbe per un mobile, più un po' di rumore
const scan = (...o) => { const h = []; for (const [w, d, x, z, top] of o) for (let a = -w / 2; a <= w / 2; a += .03) for (let b = -d / 2; b <= d / 2; b += .03) h.push(x + a, z + b, top); for (let i = 0; i < 25; i++) h.push(Math.sin(i * 9) * 2, Math.cos(i * 7) * 2, .2); return Float32Array.from(h); };
const door = (x, z, nx, nz, w = .8) => ({ x, z, nx, nz, w });
const rooms = {
  piccola: { polys: [rect(2.2, 2.2)] }, media: { polys: [rect(3.6, 3.2)], obstacles: [ob(.9, .55, .3, .2, .42)], player: [0, 1.2] },
  salotto: { polys: [rect(4.8, 4)], obstacles: [ob(1.1, .6, 0, 0, .42), ob(2, .9, 0, -1.5, .85), ob(.5, 1.2, 2.1, 0, 1.9)], player: [0, 1.4] },
  L: { polys: [[[0, 0], [5, 0], [5, 2.4], [2.6, 2.4], [2.6, 5], [0, 5]]], player: [1, 1] },
  divisorio: { polys: [rect(6, 3.6)], walls: [[.4, -1.8, .4, 1.8]], obstacles: [ob(.8, .8, -2.5, -1.3, .7)], player: [-1, 0] }, // muro senza porta: vietato passare di là
  arredata: { polys: [rect(4, 3.4)], hits: scan([1.6, .8, -1.1, -1.25, .8], [.5, .5, .2, .1, .45], [.4, 1.4, 1.75, .6, 1.8]), player: [0, 1] },
  camera: { polys: [rect(3.4, 3.2)], obstacles: [ob(1.6, 2, -.85, -.55, .55), ob(1.4, .55, .9, -1.3, 2)], player: [.8, .9] },
  // case: ogni stanza ha il suo pavimento, 12 cm di muro in mezzo, porte da 80 cm
  bilocale: { polys: [rect(4, 3.6), rect(3.4, 3.6, 3.82, 0)], walls: [[2, -1.8, 2, 1.8], [2.12, -1.8, 2.12, 1.8]], doors: [door(2.06, .5, 1, 0)], obstacles: [ob(1.8, .8, -.6, -1.3, .8), ob(1.4, 1.9, 4.6, -.7, .5)], player: [0, .5] },
  casa: { polys: [rect(4.4, 3.8), rect(1.3, 5, 2.97, 0), rect(3.4, 3.2, 5.44, -.9), rect(3.4, 1.8, 5.44, 1.6)], walls: [[2.2, -1.9, 2.2, 1.9], [3.74, .7, 7.14, .7]], doors: [door(2.26, 0, 1, 0, .9), door(3.68, -.9, 1, 0), door(3.68, 1.6, 1, 0)], obstacles: [ob(1.9, .85, -.3, -1.45, .8), ob(1, .6, -.3, .1, .42), ob(1.5, 1.9, 6.35, -1.5, .5), ob(.5, 1.2, 6.9, 1.6, .9)], player: [-1, 1] },
  // corridoio largo 1 m che porta al salone con un passaggio senza porta: si vede solo nella scansione
  corridoio: { polys: [rect(3.4, 3.2), rect(5, 1, 4.32, 1), rect(3.6, 4, 8.74, 0)], walls: [[1.7, -1.6, 1.7, 1.6], [1.82, .5, 1.82, 1.5], [6.82, .5, 6.82, 1.5], [6.94, -2, 6.94, 2]], doors: [door(1.76, 1, 1, 0)], hits: Float32Array.from([...Array(134)].flatMap((_, i) => { const z = -2 + i * .03; return z > .55 && z < 1.45 ? [] : [6.88, z, 1]; })), player: [0, .3], corridor: [2.4, 6.3] },
  // tre vani come in una casa vera: salone, camera e un disimpegno piccolo, in fondo o in mezzo
  disimpegno: { polys: [rect(4.2, 3.8), rect(3.2, 3.8, 3.82, 0), rect(1.35, 1.35, 6.215, .9)], walls: [[2.1, -1.9, 2.1, 1.9], [5.42, -1.9, 5.42, 1.9]], doors: [door(2.16, -.6, 1, 0), door(5.48, .9, 1, 0)], obstacles: [ob(1.9, .9, -.4, -1.4, .8), ob(1.4, 1.9, 3.4, .9, .5)], player: [0, .5] },
  disimpegno2: { polys: [rect(4.2, 3.8), rect(1.3, 1.5, 2.87, .4), rect(3.4, 3.4, 5.34, .4)], walls: [[2.1, -1.9, 2.1, 1.9], [3.52, -.35, 3.52, 1.15]], doors: [door(2.16, .4, 1, 0), door(3.58, .4, 1, 0)], obstacles: [ob(1.9, .9, -.4, -1.4, .8), ob(1.6, 1.9, 6.2, -.3, .5)], player: [3, .4] },
  ignota: { polys: [rect(3.8, 3.4)], doors: [door(1.9, 0, 1, 0)], player: [0, .8] }, // porta verso una stanza mai vista: la pista resta di qua
};
let bad = 0; const only = process.argv[2], T = +process.argv[3] || 12;
for (const [k, r] of Object.entries(rooms)) {
  if (only && !only.split(',').includes(k)) continue; r.obstacles ||= []; const st = { n: 0, vis: [], rm: [],  len: [], ms: [], sc: [], sp: [], cl: [], f: {} };
  for (let s = 1; s <= T; s++) {
    const t = performance.now(), tr = generate({ ceil: 2.5, base: 1.15, ...r }, s * 7919, validate); st.ms.push(performance.now() - t); if (!tr) { console.log('NESSUNA PISTA', k, s); bad++; continue; }
    const dr = [...(r.doors || []), ...tr.passages], wl = openWalls([...(r.walls || []), ...r.polys.flatMap(p => p.map((a, i) => [...a, ...p[(i + 1) % p.length]]))], r.polys.length > 1 ? dr : []); { let lo = 9, hi = 0; for (let i = 0; i < tr.n; i++) { const y = tr.pos[i * 3 + 1] * tr.scale; lo = Math.min(lo, y); hi = Math.max(hi, y); } if (lo < 1.1 || hi > 2.4) { console.log('ALTEZZA', k, s, lo.toFixed(2), hi.toFixed(2)); bad++; } (st.hi ??= []).push(hi); } st.n++; const c = tr.scale; st.len.push(tr.len * c); st.sc.push(c); if (r.corridor) { const [a, b] = r.corridor; let u = 0; for (let x = a; x < b; x += .2) for (let i = 0; i < tr.n; i += 3) if (Math.hypot(tr.pos[i * 3] * tr.scale - x, tr.pos[i * 3 + 2] * tr.scale - 1) < .5) { u++; break; } (st.cor ??= []).push(u / Math.ceil((b - a) / .2)); } (st.cov ??= []).push(tr.cover); st.vis.push(tr.view.vis); st.rm.push(tr.rooms); st.sp.push(tr.view.spread * 57.3); tr.feats.forEach(f => { f = f.replace(/^\d /, ''); st.f[f] = (st.f[f] || 0) + 1; }); let m = 9;
    for (let i = 0; i < tr.n; i++) for (const e of [-1, 0, 1]) { // bordi veri del piano, in metri nella stanza
      const x = (tr.pos[i * 3] + tr.R[i * 3] * e * W / 2) * c, z = (tr.pos[i * 3 + 2] + tr.R[i * 3 + 2] * e * W / 2) * c; let d = r.polys.some(p => insidePoly(x, z, p)) || r.polys.length > 1 && dr.some(q => doorAt(q, x, z)) ? 9 : -1; for (const w of wl) d = Math.min(d, distPoly(x, z, [[w[0], w[1]], [w[2], w[3]]]));
      for (const o of r.obstacles) d = Math.min(d, insidePoly(x, z, o.poly) ? -1 : distPoly(x, z, o.poly)); if (k === 'divisorio' && x > .4) d = -1;
      for (let h = 0; h < (r.hits?.length || 0) - 75; h += 9) d = Math.min(d, Math.hypot(r.hits[h] - x, r.hits[h + 1] - z)); m = Math.min(m, d);
    }
    st.cl.push(m); if (m < .015) { console.log('TOCCA', k, s, m.toFixed(3)); bad++; }
    let pd = 9; for (let i = 0; i < tr.n; i++) pd = Math.min(pd, Math.hypot(tr.pos[i * 3] * c - tr.pilot[0], tr.pos[i * 3 + 2] * c - tr.pilot[1])); if (pd < .4 || !r.polys.some(p => insidePoly(...tr.pilot, p)) || r.obstacles.some(o => insidePoly(...tr.pilot, o.poly))) { console.log('POSTO PILOTA', k, s, pd); bad++; }
    o: for (let i = 0; i < tr.n; i += 2) for (let j = i + 30; j < tr.n; j += 2) { if (tr.n - j + i < 30 || tr.loop[i] || tr.loop[j]) continue; const d = Math.hypot(tr.pos[i * 3] - tr.pos[j * 3], tr.pos[i * 3 + 2] - tr.pos[j * 3 + 2]); if (d < W * .98 && Math.abs(tr.pos[i * 3 + 1] - tr.pos[j * 3 + 1]) < .11) { console.log('SOVRAPPOSTA', k, s); bad++; break o; } }
    const car = new SlotCar(tr, 0); let e; for (let q = 0; q < 7200 && e !== 'crash'; q++) e = car.step(1 / 240, 1); if (e !== 'crash') console.log('nota: a fondo non esce', k, s);
  }
  const av = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
  console.log(k.padEnd(10), `${st.n}/${T}`, 'm', av(st.len), 'scala', av(st.sc), 'distanza min', Math.min(...st.cl).toFixed(2), 'stanze', av(st.rm), 'copre', av(st.cov), 'cima', av(st.hi), st.cor ? 'corridoio ' + av(st.cor) : '', 'visibile', av(st.vis), 'apertura', av(st.sp) + '°', 'ms', av(st.ms), 'max', Math.max(...st.ms).toFixed(0), JSON.stringify(st.f));
}
console.log('errori', bad); process.exit(bad ? 1 : 0);
