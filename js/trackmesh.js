// Dalla pista matematica alla plastica: piano con slot e rotaie, cordoli, guard-rail, piloni, neon, portale.
// Tutta la pista sta in tre mesh; il montaggio dei pezzi avviene nel vertex shader (nessun costo per la CPU).
import * as THREE from 'three';
import { W, LANE, DECK, makeRng } from './track.js?v=13';

export const SPREAD = 4.4, FLY = .95;

function deckTextures() {
  const w = 1024, h = 512, mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const [c1, a] = mk(), [c2, b] = mk(), X = r => (r / W + .5) * w, mm = w / (W * 1000);
  a.fillStyle = '#121317'; a.fillRect(0, 0, w, h); b.fillStyle = 'rgb(0,150,0)'; b.fillRect(0, 0, w, h);
  const R = makeRng(7); // grana della plastica e scie di gomma
  for (let i = 0; i < 5200; i++) { const v = R() * 22 | 0; a.fillStyle = `rgba(${v + 20},${v + 20},${v + 25},.45)`; a.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 6); }
  for (const o of [-LANE, LANE]) {
    for (const t of [-.022, .022]) { const g = a.createLinearGradient(X(o + t) - 34, 0, X(o + t) + 34, 0); g.addColorStop(0, 'rgba(5,5,6,0)'); g.addColorStop(.5, 'rgba(5,5,6,.6)'); g.addColorStop(1, 'rgba(5,5,6,0)'); a.fillStyle = g; a.fillRect(X(o + t) - 34, 0, 68, h); }
    for (const s of [-1, 1]) { // trecce di rame stagnato
      const x = X(o) + s * 3.6 * mm - 1.9 * mm, k = 3.8 * mm;
      a.fillStyle = '#b9b2a4'; a.fillRect(x, 0, k, h); b.fillStyle = 'rgb(0,88,255)'; b.fillRect(x, 0, k, h);
      a.strokeStyle = 'rgba(70,62,50,.55)'; a.lineWidth = 1.6; for (let y = -20; y < h; y += 9) { a.beginPath(); a.moveTo(x, y); a.lineTo(x + k, y + 9); a.moveTo(x + k, y); a.lineTo(x, y + 9); a.stroke(); }
    }
    a.fillStyle = '#000'; a.fillRect(X(o) - 1.5 * mm, 0, 3 * mm, h); b.fillStyle = 'rgb(0,255,0)'; b.fillRect(X(o) - 1.5 * mm, 0, 3 * mm, h);
  }
  a.fillStyle = '#f4f1e6'; for (const s of [-1, 1]) a.fillRect(X(s * (W / 2 - .006)) - 1.5 * mm, 0, 3 * mm, h);
  a.fillStyle = 'rgba(244,241,230,.75)'; a.fillRect(w / 2 - 1.1 * mm, h * .2, 2.2 * mm, h * .6);
  a.fillStyle = '#060607'; a.fillRect(0, 0, w, 4); a.fillRect(0, h - 3, w, 3); a.fillStyle = 'rgba(120,122,130,.5)'; a.fillRect(0, 4, w, 2); // giunto
  const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  return { map: T(c1, true), orm: T(c2) };
}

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
    g = g.clone().applyMatrix4(m); const P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3;
    for (let i = 0; i < P.count; i++) this.vert([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], 0, 0, col, pc);
    if (g.index) for (const i of g.index.array) this.i.push(b + i); else for (let i = 0; i < P.count; i++) this.i.push(b + i);
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.uv, 2); f('color', this.c, 3); f('aPiv', this.v, 3); f('aDat', this.d, 2); g.setIndex(this.i); return g;
  }
}
const C = h => new THREE.Color(h);
let TEX;

export class TrackMesh {
  constructor(tr, room) {
    TEX ??= deckTextures();
    this.tr = tr; this.group = new THREE.Group(); this.u = { uT: { value: 0 }, uTime: { value: 0 } };
    const n = tr.n, K = this.K = Math.max(12, Math.round(tr.len / .24)), deck = new Buf(), trim = new Buf(), glow = new Buf(), { pos, T, U, R } = tr;
    const at = i => ((i % n) + n) % n, pcs = this.pieces = [];
    for (let k = 0; k < K; k++) { const a = Math.round(k * n / K), b = Math.round((k + 1) * n / K), m = at((a + b) >> 1) * 3; pcs.push({ a, b, k, piv: [pos[m], pos[m + 1], pos[m + 2]], t: k / K * SPREAD, seed: k * 1.37 }); }
    const pt = (i, r, u) => { const a = at(i) * 3; return [0, 1, 2].map(c => pos[a + c] + R[a + c] * r + U[a + c] * u); };
    const strip = (B, pc, a, b, r0, u0, r1, u1, col, uv, both) => {
      let dr = r1 - r0, du = u1 - u0; const l = Math.hypot(dr, du); dr /= l; du /= l; let q = -1;
      for (let i = a; i <= b; i++) {
        const k = at(i) * 3, nn = [0, 1, 2].map(c => U[k + c] * dr - R[k + c] * du), s = uv ? (i - pc.a) / (pc.b - pc.a) : i * tr.ds;
        const x = B.vert(pt(i, r0, u0), nn, uv ? uv[0] : s, s, col, pc), y = B.vert(pt(i, r1, u1), nn, uv ? uv[1] : s, s, col, pc);
        if (q >= 0) { B.i.push(q, q + 1, x, q + 1, y, x); if (both) B.i.push(q, x, q + 1, q + 1, x, y); } q = x;
      }
    };
    const w = W / 2, dark = C('#101115'), red = C('#d8160f'), white = C('#f3efe4'), steel = C('#b8bcc4'), pyl = C('#f0540a'), pylD = C('#2a2c33'), yellow = C('#ffc400');
    for (const p of pcs) {
      strip(deck, p, p.a, p.b, -w, 0, w, 0, white, [0, 1]);
      strip(trim, p, p.a, p.b, w, 0, w, -DECK, dark); strip(trim, p, p.a, p.b, w, -DECK, -w, -DECK, dark); strip(trim, p, p.a, p.b, -w, -DECK, -w, 0, dark);
      for (let i = p.a; i < p.b; i++) {
        const j = at(i), k = Math.abs(tr.kh[j]), L = tr.loop[j];
        if (k > 1 && !L) { const col = (i >> 1) & 1 ? red : white, e = Math.min(1, (k - 1) * 2) * .02 + .002; strip(trim, p, i, i + 1, w, .0006, w + e, -.003, col); strip(trim, p, i, i + 1, -w - e, -.003, -w, .0006, col); }
        const o = -Math.sign(tr.kh[j]); // guard-rail all'esterno delle curve strette o alte
        if (!L && k > 1.3) { const r = o * (w + .023); strip(trim, p, i, i + 1, r, .008, r, .021, (i % 14) < 2 ? red : steel, null, true); if (i % 7 === 0) strip(trim, p, i, i + 1, r + o * .001, -.01, r + o * .001, .012, pylD, null, true); }
        if (L || Math.abs(tr.bank[j]) > .5) for (const s of [-1, 1]) { strip(glow, p, i, i + 1, s * w, -.0095, s * w + .0001 + s * .006, -.003, L ? C('#ff2a6d') : C('#19d3ff'), null, true); }
      }
    }
    // piloni
    const up = new THREE.Vector3(0, 1, 0), cyl = new THREE.CylinderGeometry(.0075, .0105, 1, 10), base = new THREE.CylinderGeometry(.03, .036, .008, 16), bar = new THREE.BoxGeometry(1, 1, 1), M = new THREE.Matrix4(), q = new THREE.Quaternion();
    const floorAt = (x, z) => { let y = 0; for (const o of room.obstacles || []) if (inside(x, z, o.poly)) y = Math.max(y, o.top); return y; };
    const pieceOf = i => pcs[Math.min(K - 1, Math.floor(at(i) / n * K))];
    const column = (x, y0, y1, z, col, pc) => { if (y1 - y0 < .012) return; trim.geo(cyl, M.compose(new THREE.Vector3(x, (y0 + y1) / 2, z), q.identity(), new THREE.Vector3(1, y1 - y0, 1)), col, pc); trim.geo(base, M.makeTranslation(x, y0 + .004, z), pylD, pc); };
    const beam = (a, b, t, col, pc) => { const d = b.clone().sub(a), l = d.length(); trim.geo(bar, M.compose(a.clone().add(b).multiplyScalar(.5), q.setFromUnitVectors(up, d.normalize()), new THREE.Vector3(t, l, t)), col, pc); };
    const free = (x, z, y, i) => { for (let j = 0; j < n; j += 2) if (pos[j * 3 + 1] < y - .06 && Math.hypot(pos[j * 3] - x, pos[j * 3 + 2] - z) < w + .025) return false; return true; };
    const tall = (room.base || 0) > .3; // pista alta: pochi piloni, per non fare una foresta
    for (let i = 0, last = -99; i < n; i++) {
      const a = i * 3; if ((i - last) * tr.ds < (tall ? .6 : .27) || tr.loop[i] || U[a + 1] < .5) continue;
      const pc = { ...pieceOf(i) }; pc.t = Math.max(0, pc.t - .3); const e = [-1, 1].map(s => new THREE.Vector3(...pt(i, s * .062, -DECK - .006)));
      const g = e.map(v => floorAt(v.x, v.z)); if (Math.max(e[0].y - g[0], e[1].y - g[1]) < .03) continue;
      if (!e.every(v => free(v.x, v.z, v.y))) continue; last = i;
      const c = pt(i, 0, 0), hi = !tall && c[1] > .35; e.forEach((v, k) => column(v.x, g[k], v.y, v.z, pyl, pc)); if (tall) for (const y of [.33, .66]) beam(new THREE.Vector3(e[0].x, g[0] + (e[0].y - g[0]) * y, e[0].z), new THREE.Vector3(e[1].x, g[1] + (e[1].y - g[1]) * y, e[1].z), .006, pylD, pc);
      beam(new THREE.Vector3(...pt(i, -.075, -DECK - .005)), new THREE.Vector3(...pt(i, .075, -DECK - .005)), .011, pyl, pc);
      if (hi) for (let y = Math.max(...g) + .1, z = 0; y + .12 < Math.min(e[0].y, e[1].y); y += .12, z++) beam(new THREE.Vector3(e[z & 1].x, y, e[z & 1].z), new THREE.Vector3(e[1 - (z & 1)].x, y + .12, e[1 - (z & 1)].z), .005, pylD, pc);
    }
    // portali a sostegno dei giri della morte
    for (let i = 0; i < n; i++) if (tr.loop[i] && !tr.loop[at(i - 1)]) {
      let j = i, t = i; while (tr.loop[at(j)]) { if (pos[at(j) * 3 + 1] > pos[at(t) * 3 + 1]) t = j; j++; }
      const m = at(t) * 3, pc = pieceOf(t), r = new THREE.Vector3(R[m], 0, R[m + 2]).normalize(), top = new THREE.Vector3(pos[m], pos[m + 1] + .03, pos[m + 2]);
      const e = [-1, 1].map(s => top.clone().addScaledVector(r, s * .27)); beam(e[0], e[1], .014, yellow, pc);
      e.forEach(v => { const y = floorAt(v.x, v.z); beam(new THREE.Vector3(v.x, y, v.z), v, .014, yellow, pc); trim.geo(base, M.makeTranslation(v.x, y + .004, v.z), pylD, pc); });
    }
    // traguardo a scacchi e portale di partenza
    const p0 = pcs[0];
    for (let y = 0; y < 2; y++) for (let x = 0; x < 14; x++) strip(trim, p0, y, y + 1, -w + .008 + x * (W - .016) / 14, .0008, -w + .008 + (x + 1) * (W - .016) / 14, .0008, (x + y) & 1 ? white : dark);
    const f = pt(0, 0, 0), T0 = new THREE.Vector3(T[0], 0, T[2]).normalize(), R0 = new THREE.Vector3(-T0.z, 0, T0.x);
    this.start = { pos: new THREE.Vector3(...f), T: T0, R: R0 };
    const ga = [-1, 1].map(s => new THREE.Vector3(...f).addScaledVector(R0, s * (w + .04))), gt = f[1] + .2;
    ga.forEach(v => { const y = floorAt(v.x, v.z); beam(new THREE.Vector3(v.x, y, v.z), new THREE.Vector3(v.x, gt, v.z), .012, red, p0); });
    beam(new THREE.Vector3(ga[0].x, gt, ga[0].z), new THREE.Vector3(ga[1].x, gt, ga[1].z), .014, red, p0);

    const mk = (B, mat, cast) => { const m = new THREE.Mesh(B.build(), mat); m.frustumCulled = false; if (cast) { m.castShadow = m.receiveShadow = true; m.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), this.u); } this.group.add(m); return m; };
    mk(deck, patch(new THREE.MeshStandardMaterial({ map: TEX.map, metalnessMap: TEX.orm, roughnessMap: TEX.orm, metalness: 1, roughness: 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), this.u), true);
    mk(trim, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .05 }), this.u), true);
    if (glow.i.length) mk(glow, patch(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), this.u, 'diffuseColor.rgb*=.55+.9*pow(.5+.5*sin(vS*9.-uTime*7.),3.);'));
    // insegna e semaforo
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const x = cv.getContext('2d'); x.fillStyle = '#d8160f'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#ffd400'; x.font = '900 italic 74px "Arial Black",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PISTA', 256, 52);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 6; j++) for (const o of [0, 512 - 96]) { if (i > 5) continue; x.fillStyle = (i + j) & 1 ? '#fff' : '#111'; x.fillRect(o + i * 16, j * 16, 16, 16); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    this.gantry = new THREE.Group(); const sm = new THREE.MeshStandardMaterial({ map: tx, roughness: .5 }), sg = new THREE.PlaneGeometry(W + .07, .044);
    for (const s of [0, Math.PI]) { const m = new THREE.Mesh(sg, sm); m.position.set(0, .03, s ? -.004 : .004); m.rotation.y = s; this.gantry.add(m); }
    this.lights = []; const lg = new THREE.SphereGeometry(.0085, 16, 12);
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: '#240303', roughness: .3, emissive: '#ff1200', emissiveIntensity: 0 })); m.position.set((i - 2) * .034, -.014, 0); this.gantry.add(m); this.lights.push(m.material); }
    this.gantry.position.set(f[0], gt, f[2]); this.gantry.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), T0.clone().negate()); this.group.add(this.gantry); this.gantry.visible = false;
  }
  setLights(k, color = '#ff1200') { this.lights.forEach((m, i) => { m.emissive.set(color); m.emissiveIntensity = i < k ? 4 : 0; }); }
  set time(t) { this.u.uT.value = t; this.gantry.visible = t > .9; }
  tick(t) { this.u.uTime.value = t; }
  dispose() { this.group.traverse(o => { o.geometry?.dispose(); if (o.material && o.material.map !== TEX.map) o.material.map?.dispose(); o.material?.dispose(); o.customDepthMaterial?.dispose(); }); this.group.removeFromParent(); }
}
function inside(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
