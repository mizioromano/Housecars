// Prove della pioggia: le zone esistono, la pista resta percorribile, chi non rallenta esce e chi rallenta passa.
import { registerHooks } from 'node:module'; registerHooks({ resolve: (s, c, n) => s === 'three' ? n(new URL('../vendor/three.module.js', import.meta.url).href, c) : n(s, c) });
const { generate } = await import('../js/track.js'), { validate, limits, SlotCar, Rival, LEVELS, autopilot } = await import('../js/slotcar.js'), { soak, RAIN } = await import('../js/rain.js');
const rect = (w, d, x = 0, z = 0) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], ob = (w, d, x, z, top) => ({ poly: rect(w, d, x, z), top });
const rooms = { media: { polys: [rect(3.6, 3.2)], obstacles: [ob(.9, .55, .3, .2, .42)], player: [0, 1.2] }, salotto: { polys: [rect(4.8, 4)], obstacles: [ob(1.1, .6, 0, 0, .42), ob(2, .9, 0, -1.5, .85)], player: [0, 1.4] }, bilocale: { polys: [rect(4, 3.6), rect(3.4, 3.6, 3.82, 0)], walls: [[2, -1.8, 2, 1.8], [2.12, -1.8, 2.12, 1.8]], doors: [{ x: 2.06, z: .5, nx: 1, nz: 0, w: .8 }], obstacles: [ob(1.8, .8, -.6, -1.3, .8)], player: [0, .5] } };
let bad = 0; const N = +process.argv[2] || 3, S = RAIN.map(() => ({ piste: 0, zone: 0, distratto: 0, attento: 0, prove: 0, giri: 0, uscite: 0, bagnate: 0, freno: 0 }));
for (const [name, room] of Object.entries(rooms)) for (let seed = 1; seed <= N; seed++) {
  const tr = generate({ walls: [], doors: [], obstacles: [], base: .85, ...room }, seed * 97, validate); if (!tr) { console.log('senza pista', name, seed); continue; }
  RAIN.forEach((_, lv) => {
    const Z = soak(tr, lv, limits, validate), s = S[lv]; s.piste++; s.zone += Z.length; if (!validate(tr)) { bad++; console.log('non percorribile', name, seed, lv); }
    const drive = (k, gas) => { const c = new SlotCar(tr, k); for (let t = 0; t < 60; t += 1 / 240) { const e = c.step(1 / 240, gas(c)); if (e === 'crash') return c.crashed; if (e === 'lap' && c.lap >= 1) return ''; } return 'lento'; };
    if (Z.length) for (const k of [0, 1]) { s.prove++; if (drive(k, c => autopilot(c, .92, true)) === 'slide') s.distratto++; if (drive(k, c => autopilot(c, .92))) s.attento++; for (const l of [tr.lanes[k]]) { let m = 0, n = 0; for (const z of Z) for (let i = z.a; i <= z.b; i++) { m += l.vRef[i] / l.vDry[i]; n++; } s.freno += m / n; } }
    const c = new SlotCar(tr, 0), r = new Rival(LEVELS[lv]); for (let t = 0; t < 90; t += 1 / 240) { const e = c.step(1 / 240, r.gas(c, 1 / 240)); if (e === 'lap') s.giri++; if (e === 'crash') { s.uscite++; if (c.crashed === 'slide') s.bagnate++; r.oops = r.lift = 0; c.recover(); } }
  });
}
S.forEach((s, i) => console.log(LEVELS[i].name, JSON.stringify({ ...s, freno: +(s.freno / s.prove).toFixed(2) }))); console.log('errori', bad); process.exit(bad ? 1 : 0);
