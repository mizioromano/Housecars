// Dalla pista matematica a quella vera: piano con slot incavati e rotaie, cordoli, guard-rail, struttura in tubolari di ferro, portale.
// Materiali e pezzi vengono da Blender (arte.js). Tutta la pista sta in tre mesh più una per le ombre; il montaggio dei pezzi avviene nel vertex shader (nessun costo per la CPU).
import * as THREE from 'three';
import { W, LANE, DECK } from './track.js?v=18';
import { A, skin } from './arte.js?v=18';

export const SPREAD = 4.4, FLY = .95;

// Atlante della pista: 48 × 48 cm, cioè due pezzi da 24 cm in lunghezza. Centro di ogni colonna in cm.
const SOPRA = 10.5, FIANCO = 21.8, SOTTO = 33, CORD = 44.7, GUARD = 47, CM = 1 / 48, SLOT = .0015, FONDO = -.0055;
// Atlante del ferro: striscia del tubo (larga quanto la sua circonferenza) e striscia del tondino zincato.
const TUBO = [.35 * CM, 5.05 * CM], TONDO = [5.85 * CM, 6.85 * CM];

const FN = `
attribute vec3 aPiv; attribute vec2 aDat; uniform float uT;
float hsh(float n){return fract(sin(n*127.1)*43758.5453);}
float prog(){return clamp((uT-aDat.x)/${FLY.toFixed(2)},0.,1.);}
vec3 rotA(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}
vec3 flyN(vec3 n){float e=pow(1.-prog(),3.);vec3 k=normalize(vec3(hsh(aDat.y)-.5,hsh(aDat.y+3.)-.5,hsh(aDat.y+7.)-.5));return rotA(n,k,e*9.);}
vec3 flyP(vec3 p){float t=prog(),e=pow(1.-t,3.);if(t<=0.)return aPiv;
 float a=hsh(aDat.y+1.)*6.283+e*2.2;vec3 off=vec3(cos(a)*1.9,.5+hsh(aDat.y+5.)*1.5,sin(a)*1.9)*e;
 float dip=sin(t*3.1416*3.)*(1.-t)*.05*step(.6,t);
 return aPiv+flyN(p-aPiv)*smoothstep(0.,.25,t)+off+vec3(0.,dip,0.);}`;
function patch(mat, U, frag) {
  mat.onBeforeCompile = s => {
    s.uniforms.uT = U.uT; s.uniforms.uTime = U.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + FN)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=flyN(objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed=flyP(position);');
    if (frag) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vS;').replace('vec3 transformed', 'vS=uv.x;vec3 transformed');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS;uniform float uTime;').replace('#include <color_fragment>', '#include <color_fragment>\n' + frag);
    }
  };
  mat.customProgramCacheKey = () => 'fly' + (frag || '') + mat.type; return mat;
}

class Buf {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.v = []; this.d = []; this.i = []; }
  vert(p, n, u, v, c, pc) { this.p.push(...p); this.n.push(...n); this.uv.push(u, v); this.c.push(c.r, c.g, c.b); this.v.push(...pc.piv); this.d.push(pc.t, pc.seed); return this.p.length / 3 - 1; }
  geo(g, m, col, pc) { // aggiunge una BufferGeometry trasformata
    g = g.clone().applyMatrix4(m); const P = g.attributes.position, N = g.attributes.normal, V = g.attributes.uv, b = this.p.length / 3;
    for (let i = 0; i < P.count; i++) this.vert([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], V ? V.getX(i) : 0, V ? V.getY(i) : 0, col, pc);
    if (g.index) for (const i of g.index.array) this.i.push(b + i); else for (let i = 0; i < P.count; i++) this.i.push(b + i);
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.uv, 2); f('color', this.c, 3); f('aPiv', this.v, 3); f('aDat', this.d, 2); g.setIndex(this.i); return g;
  }
}
const C = h => new THREE.Color(h);
/** Tubo dritto lungo y, alto l, con la striscia di texture avvolta attorno. */
function pipe(r, l, seg, [u0, u1]) {
  const g = new THREE.CylinderGeometry(r, r, l, seg, 1, true), v = g.attributes.uv; for (let i = 0; i < v.count; i++) v.setXY(i, u0 + v.getX(i) * (u1 - u0), v.getY(i) * l / .48); return g;
}

export class TrackMesh {
  constructor(tr, room) {
    this.tr = tr; this.group = new THREE.Group(); this.u = { uT: { value: 0 }, uTime: { value: 0 } };
    const n = tr.n, K = this.K = Math.max(12, Math.round(tr.len / .24)), deck = new Buf(), iron = new Buf(), glow = new Buf(), shade = new Buf(), { pos, T, U, R } = tr;
    const at = i => ((i % n) + n) % n, pcs = this.pieces = [];
    for (let k = 0; k < K; k++) { const a = Math.round(k * n / K), b = Math.round((k + 1) * n / K), m = at((a + b) >> 1) * 3; pcs.push({ a, b, k, piv: [pos[m], pos[m + 1], pos[m + 2]], t: k / K * SPREAD, seed: k * 1.37 }); }
    const pt = (i, r, u) => { const a = at(i) * 3; return [0, 1, 2].map(c => pos[a + c] + R[a + c] * r + U[a + c] * u); };
    // Nastro lungo la pista tra (r0,u0) e (r1,u1). uv: [colonna dell'atlante in cm ai due bordi]; senza uv, u è la distanza percorsa (neon).
    const strip = (B, pc, a, b, r0, u0, r1, u1, col, uv, v = null) => {
      const at2 = (r, i) => r.call ? r(i) : r; // un bordo può variare lungo la pista
      let dr = at2(r1, a) - at2(r0, a), du = u1 - u0; const l = Math.hypot(dr, du) || 1; dr /= l; du /= l; let q = -1;
      for (let i = a; i <= b; i++) {
        const k = at(i) * 3, nn = [0, 1, 2].map(c => U[k + c] * dr - R[k + c] * du), s = uv ? v ?? (pc.k % 2 + (i - pc.a) / (pc.b - pc.a)) / 2 : i * tr.ds;
        const x = B.vert(pt(i, at2(r0, i), u0), nn, uv ? uv[0] * CM : s, s, col, pc), y = B.vert(pt(i, at2(r1, i), u1), nn, uv ? uv[1] * CM : s, s, col, pc);
        if (q >= 0) B.i.push(q, q + 1, x, q + 1, y, x); q = x;
      }
    };
    const both = (B, pc, a, b, r0, u0, r1, u1, col, uv) => { strip(B, pc, a, b, r0, u0, r1, u1, col, uv); strip(B, pc, a, b, r1, u1, r0, u0, col, uv && [uv[1], uv[0]]); };
    // sezione del piano, in senso orario: [r, u, colonna]; ogni lato è un nastro
    const sect = [], top = (a, b) => sect.push([a, 0, b, 0, SOPRA + a * 100, SOPRA + b * 100]);
    { let r = -W / 2; for (const o of [-LANE, LANE]) { const a = o - SLOT, b = o + SLOT, c = SOPRA + o * 100; top(r, a); sect.push([a, 0, a, FONDO, c - .1, c - .04], [a, FONDO, b, FONDO, c - .04, c + .04], [b, FONDO, b, 0, c + .04, c + .1]); r = b; } top(r, W / 2); }
    sect.push([W / 2, 0, W / 2, -DECK, FIANCO + .6, FIANCO - .6], [W / 2, -DECK, -W / 2, -DECK, SOTTO - W * 50, SOTTO + W * 50], [-W / 2, -DECK, -W / 2, 0, FIANCO - .6, FIANCO + .6]);
    const onda = [[0, 0], [.0022, -.0022], [.006, -.0022], [.008, 0], [.010, -.0022], [.0138, -.0022], [.016, 0]]; // lamiera a W del guard-rail: [altezza, sporgenza verso la pista]
    const w = W / 2, white = C('#ffffff'), dark = C('#0c0c0d'), F = A.ferro.g;
    for (const p of pcs) {
      for (const [r0, u0, r1, u1, a, b] of sect) strip(deck, p, p.a, p.b, r0, u0, r1, u1, white, [a, b]);
      strip(shade, p, p.a, p.b, -w, -.001, w, -.001, white); strip(shade, p, p.a, p.b, w, -DECK, -w, -DECK, white);
      for (let i = p.a; i < p.b; i++) {
        const j = at(i), k = Math.abs(tr.kh[j]), L = tr.loop[j];
        if (!L && !tr.loop[at(i + 1)] && (k > 1 || Math.abs(tr.kh[at(i + 1)]) > 1)) { // cordolo: piano inclinato, bordo e fondo; nasce e finisce a punta
          const x = i => w + .0006 + Math.max(0, Math.min(1, (Math.abs(tr.kh[at(i)]) - 1) * 2)) * .0214, X = i => -x(i), c = CORD - 1.1, d = CORD + 1.1;
          strip(deck, p, i, i + 1, w, .0006, x, -.002, white, [c, d]); strip(deck, p, i, i + 1, x, -.002, x, -.007, white, [d, d - .5]); strip(deck, p, i, i + 1, x, -.007, w, -.009, white, [FIANCO - .5, FIANCO + .5]);
          strip(deck, p, i, i + 1, X, -.002, -w, .0006, white, [d, c]); strip(deck, p, i, i + 1, X, -.007, X, -.002, white, [d - .5, d]); strip(deck, p, i, i + 1, -w, -.009, X, -.007, white, [FIANCO + .5, FIANCO - .5]);
        }
        const o = -Math.sign(tr.kh[j]); // guard-rail all'esterno delle curve strette o alte
        if (!L && k > 1.3) {
          const r = w + .0235; for (let q = 0; q < 6; q++) { const [h0, d0] = onda[q], [h1, d1] = onda[q + 1]; both(deck, p, i, i + 1, o * (r + d0), .007 + h0, o * (r + d1), .007 + h1, white, [GUARD - .8 + h0 * 100, GUARD - .8 + h1 * 100]); }
          both(shade, p, i, i + 1, o * r, .007, o * r, .023, white);
          if (i % 5 === 0) { const a = j * 3, x = new THREE.Vector3(R[a], R[a + 1], R[a + 2]).multiplyScalar(o), y = new THREE.Vector3(U[a], U[a + 1], U[a + 2]); iron.geo(F.paletto, new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)).setPosition(...pt(i, o * (r + .0005), 0)), white, p); }
        }
        if (L || Math.abs(tr.bank[j]) > .5) for (const s of [-1, 1]) both(glow, p, i, i + 1, s * w, -.0095, s * w + .0001 + s * .006, -.003, L ? C('#ff2a6d') : C('#19d3ff'));
      }
      // due correnti in tubo sotto le traverse, lungo tutta la pista
      const N = 5, ru = .005, cu = -DECK - .0107 - ru; for (const c of [-.036, .036]) { let q = -1; for (let i = p.a; ; i = Math.min(p.b, i + 2)) { const k = at(i) * 3, b = iron.p.length / 3; for (let m = 0; m <= N; m++) { const a = m / N * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); iron.vert(pt(i, c + x * ru, cu + y * ru), [0, 1, 2].map(z => R[k + z] * x + U[k + z] * y), TUBO[0] + m / N * (TUBO[1] - TUBO[0]), i * tr.ds / .48, white, p); } if (q >= 0) for (let m = 0; m < N; m++) iron.i.push(q + m, b + m, q + m + 1, q + m + 1, b + m, b + m + 1); q = b; if (i === p.b) break; } }
    }
    // piloni
    const up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    const floorAt = (x, z) => { let y = 0; for (const o of room.obstacles || []) if (inside(x, z, o.poly)) y = Math.max(y, o.top); return y; };
    const pieceOf = i => pcs[Math.min(K - 1, Math.floor(at(i) / n * K))];
    const tube = (a, b, r, pc, seg = 10, st = TUBO) => { const d = b.clone().sub(a), l = d.length(); if (l < .004) return; M.compose(a.clone().add(b).multiplyScalar(.5), q.setFromUnitVectors(up, d.normalize()), one); iron.geo(pipe(r, l, seg, st), M, white, pc); shade.geo(pipe(r, l, 4, st), M, white, pc); };
    const put = (g, x, y, z, a, pc) => iron.geo(g, M.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, a), one), white, pc);
    const free = (x, z, y, i) => { for (let j = 0; j < n; j += 2) if (pos[j * 3 + 1] < y - .06 && Math.hypot(pos[j * 3] - x, pos[j * 3 + 2] - z) < w + .025) return false; return true; };
    const tall = (room.base || 0) > .3; // pista alta: pochi piloni, per non fare una foresta
    let legs = 0; for (let i = 0, last = -99; i < n; i++) {
      const a = i * 3; if ((i - last) * tr.ds < (tall ? .6 : .36) || tr.loop[i] || U[a + 1] < .5) continue;
      const pc = { ...pieceOf(i) }; pc.t = Math.max(0, pc.t - .3); const e = [-1, 1].map(s => new THREE.Vector3(...pt(i, s * .062, -DECK - .006)));
      const g = e.map(v => floorAt(v.x, v.z)); if (Math.max(e[0].y - g[0], e[1].y - g[1]) < .03) continue;
      if (!e.every(v => free(v.x, v.z, v.y))) continue; last = i;
      const dx = e[1].x - e[0].x, dz = e[1].z - e[0].z, h = Math.atan2(-dz, dx), L = e.map((v, k) => v.y - g[k]), P = (k, y) => new THREE.Vector3(e[k].x, y, e[k].z), y0 = Math.max(...g), y1 = Math.min(e[0].y, e[1].y);
      iron.geo(F.sella, M.makeBasis(new THREE.Vector3(R[a], R[a + 1], R[a + 2]), new THREE.Vector3(U[a], U[a + 1], U[a + 2]), new THREE.Vector3(R[a], R[a + 1], R[a + 2]).cross(new THREE.Vector3(U[a], U[a + 1], U[a + 2]))).setPosition(...pt(i, 0, -DECK)), white, pc);
      e.forEach((v, k) => { if (L[k] < .03) return; put(F.piede, v.x, g[k], v.z, h, pc); tube(P(k, g[k] + .004), v, .0075, pc); });
      if (y1 - y0 > .25) { // traversa bassa con i collari e controvento in tondino
        const y = y0 + Math.min(.16, (y1 - y0) * .3); tube(P(0, y), P(1, y), .0055, pc, 8); for (const k of [0, 1]) put(F.collare, e[k].x, y, e[k].z, h, pc); const z = ++legs & 1, t = Math.min(y1 - .03, y + .42); tube(P(z, y + .012), P(1 - z, t), .0022, pc, 5, TONDO); if (y1 - t > .2) tube(P(1 - z, t), P(z, y1 - .03), .0022, pc, 5, TONDO);
      }
    }
    // portali a sostegno dei giri della morte
    for (let i = 0; i < n; i++) if (tr.loop[i] && !tr.loop[at(i - 1)]) {
      let j = i, t = i; while (tr.loop[at(j)]) { if (pos[at(j) * 3 + 1] > pos[at(t) * 3 + 1]) t = j; j++; }
      const m = at(t) * 3, pc = pieceOf(t), r = new THREE.Vector3(R[m], 0, R[m + 2]).normalize(), top = new THREE.Vector3(pos[m], pos[m + 1] + .03, pos[m + 2]);
      const e = [-1, 1].map(s => top.clone().addScaledVector(r, s * .27)); tube(e[0].clone().addScaledVector(r, -.02), e[1].clone().addScaledVector(r, .02), .0075, pc);
      const h = Math.atan2(-r.z, r.x); e.forEach((v, k) => { const y = floorAt(v.x, v.z), s = k ? -1 : 1; put(F.piede, v.x, y, v.z, h, pc); tube(new THREE.Vector3(v.x, y + .004, v.z), v.clone().setY(v.y + .015), .0075, pc); put(F.collare, v.x, v.y, v.z, h, pc); tube(v.clone().setY(v.y - .09), v.clone().addScaledVector(r, s * .09), .0022, pc, 5, TONDO); });
      tube(top, top.clone().setY(pos[m + 1] + DECK), .004, pc, 8); // tirante che regge la sommità del giro
    }
    // traguardo a scacchi e portale di partenza
    const p0 = pcs[0], cuts = (a, b) => { let o = [[a, b]]; for (const c of [-LANE, LANE]) o = o.flatMap(([x, y]) => x < c + SLOT && y > c - SLOT ? [[x, c - SLOT], [c + SLOT, y]].filter(q => q[1] - q[0] > 1e-5) : [[x, y]]); return o; }; // gli scacchi non coprono gli slot
    for (let y = 0; y < 2; y++) for (let x = 0; x < 14; x++) { const a = -w + .008 + x * (W - .016) / 14, b = a + (W - .016) / 14; for (const [c, d] of cuts(a, b)) strip(deck, p0, y, y + 1, c, .0004, d, .0004, (x + y) & 1 ? white : dark, [CORD - .5, CORD + .5], .09); }
    const f = pt(0, 0, 0), T0 = new THREE.Vector3(T[0], 0, T[2]).normalize(), R0 = new THREE.Vector3(-T0.z, 0, T0.x);
    this.start = { pos: new THREE.Vector3(...f), T: T0, R: R0 };
    const ga = [-1, 1].map(s => new THREE.Vector3(...f).addScaledVector(R0, s * (w + .04))), gt = f[1] + .2;
    ga.forEach(v => { for (const d of [0, .024]) { const b = v.clone().addScaledVector(T0, d), y = floorAt(b.x, b.z); tube(b.clone().setY(y), b.clone().setY(gt - .2), .005, p0, 8); } const b = v.clone().addScaledVector(T0, .012); put(F.piede, b.x, floorAt(b.x, b.z), b.z, Math.atan2(-R0.z, R0.x), p0); });

    const mk = (B, mat, cast) => { const m = new THREE.Mesh(B.build(), mat); m.frustumCulled = false; m.receiveShadow = true; this.group.add(m); return m; };
    mk(deck, patch(new THREE.MeshStandardMaterial({ ...skin(A.pista.t), vertexColors: true }), this.u));
    mk(iron, patch(new THREE.MeshStandardMaterial(skin(A.ferro.t)), this.u));
    { const m = mk(shade, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.receiveShadow = false; m.castShadow = true; m.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), this.u); m.onBeforeRender = () => {}; this.shade = m; } // sagoma semplice: serve solo a fare ombra
    if (glow.i.length) mk(glow, patch(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), this.u, 'diffuseColor.rgb*=.55+.9*pow(.5+.5*sin(vS*9.-uTime*7.),3.);'));
    // portale con insegna e semaforo
    this.gantry = new THREE.Group(); { const m = new THREE.Mesh(F.portale, new THREE.MeshStandardMaterial(skin(A.ferro.t))); m.castShadow = true; this.gantry.add(m); }
    this.lights = []; const lg = new THREE.SphereGeometry(.0092, 16, 10).scale(1, 1, .55);
    for (let i = 0; i < 5; i++) { const g = new THREE.Group(), m = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: '#2a0505', roughness: .18, emissive: '#ff1200', emissiveIntensity: 0 })); const d = m.clone(); m.position.z = .0095; d.position.z = -.0055; g.add(m, d); g.position.set((i - 2) * .034, -.0305, 0); this.gantry.add(g); this.lights.push(m.material); }
    this.gantry.position.set(f[0], gt, f[2]); this.gantry.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), T0.clone().negate()); this.group.add(this.gantry); this.gantry.visible = false;
  }
  setLights(k, color = '#ff1200') { this.lights.forEach((m, i) => { m.emissive.set(color); m.emissiveIntensity = i < k ? 4 : 0; }); }
  set time(t) { this.u.uT.value = t; this.gantry.visible = t > .9; }
  tick(t) { this.u.uTime.value = t; }
  dispose() { this.group.traverse(o => { if (o.geometry !== A.ferro.g.portale) o.geometry?.dispose(); o.material?.dispose(); o.customDepthMaterial?.dispose(); }); this.group.removeFromParent(); }
}
function inside(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
