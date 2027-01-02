// Le automobili: una GT moderna (modello CarConcept ridotto) e una monoposto anni '60 modellata qui.
import * as THREE from 'three';
import { GLTFLoader } from './../vendor/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from './../vendor/addons/utils/BufferGeometryUtils.js';
import { CAR } from './slotcar.js?v=14';

export const GARAGE = [
  { model: 'gt', name: 'GT rosso corsa', a: '#c40a08', b: '#0c0c0e', n: 7 },
  { model: 'f1', name: 'Monoposto verde', a: '#0b4a2b', b: '#ffcf1a', n: 25 },
  { model: 'gt', name: 'GT blu notte', a: '#0a37b8', b: '#e9e9ea', n: 3 },
  { model: 'f1', name: 'Monoposto rossa', a: '#c4120c', b: '#f5f2ea', n: 27 },
  { model: 'gt', name: 'GT giallo sole', a: '#f2a900', b: '#101012', n: 46 },
  { model: 'f1', name: 'Monoposto azzurra', a: '#1c74d6', b: '#f5f2ea', n: 2 },
  { model: 'gt', name: 'GT bianco perla', a: '#e8e6df', b: '#b00d0d', n: 12 },
];
const GTS = .14 / 4.36;
let gt;
export async function loadCars() {
  const g = await new GLTFLoader().loadAsync(new URL('../assets/gt.glb', import.meta.url).href), o = {}; g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (!m.isMesh) return; const q = new THREE.BufferGeometry(); // de-quantizza e scala
    for (const k of ['position', 'normal']) { const s = m.geometry.attributes[k], a = new Float32Array(s.count * 3); for (let i = 0; i < s.count; i++) { a[i * 3] = s.getX(i); a[i * 3 + 1] = s.getY(i); a[i * 3 + 2] = s.getZ(i); } q.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
    q.setIndex(m.geometry.index); q.applyMatrix4(m.matrixWorld).scale(GTS, GTS, GTS); o[m.name || m.parent.name] = q; });
  gt = o;
}
const tint = (g, c) => { const k = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = k.r; a[i + 1] = k.g; a[i + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g.index ? g : g; };
const paint = c => new THREE.MeshPhysicalMaterial({ color: c, metalness: .72, roughness: .36, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.6 });
const std = o => new THREE.MeshStandardMaterial(o);
const chrome = () => std({ color: '#d9dce2', metalness: 1, roughness: .13, envMapIntensity: 1.4 });
const glass = () => std({ color: '#0a0f14', metalness: .2, roughness: .03, transparent: true, opacity: .62, envMapIntensity: 1.8 });

function numberTex(n) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fbfaf4'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = '900 76px "Arial Black",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class CarModel {
  constructor(spec) {
    this.spec = spec; this.group = new THREE.Group(); this.yawG = new THREE.Group(); this.tiltG = new THREE.Group(); this.body = new THREE.Group();
    this.group.add(this.yawG); this.yawG.add(this.tiltG); this.tiltG.add(this.body); this.wheels = [];
    spec.model === 'gt' ? this.gt(spec) : this.f1(spec);
    // perno guida nello slot
    const pin = new THREE.Mesh(new THREE.BoxGeometry(.002, .008, .012), std({ color: '#222' })); pin.position.set(0, -.002, this.pin); this.yawG.add(pin);
  }
  add(g, m, cast = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; this.body.add(o); return o; }
  wheel(g, m, x, y, z, front, r) { const s = new THREE.Group(), o = new THREE.Mesh(g, m); o.castShadow = true; s.position.set(x, y, z); s.add(o); if (x < 0) o.scale.x = -1; this.body.add(s); this.wheels.push({ s, o, front, r }); }
  gt(sp) {
    const w = gt.w ??= mergeGeometries([tint(gt.wtyre.clone(), '#0b0b0c'), tint(gt.wrim.clone(), '#dfe2e8'), tint(gt.wrimdark.clone(), '#3a3d44')]);
    this.add(gt.paint1, paint(sp.a)); this.add(gt.paint2, paint(sp.b)); this.add(gt.glass, glass(), false);
    this.add(gt.t ??= mergeGeometries([tint(gt.trim.clone(), '#0d0e10'), tint(gt.accent.clone(), '#7a0d0a'), tint(gt.signal.clone(), '#ff7a00')]), std({ vertexColors: true, roughness: .55 }), false);
    this.add(gt.metal, chrome(), false);
    this.brake = this.add(gt.brake, std({ color: '#3a0202', emissive: '#ff0800', emissiveIntensity: .6 }), false).material;
    this.add(gt.head, std({ color: '#fff', emissive: '#dff1ff', emissiveIntensity: 3 }), false);
    const m = std({ vertexColors: true, metalness: .35, roughness: .38 });
    for (const [x, z, f] of [[.976, 1.485, 1], [-.976, 1.485, 1], [.983, -1.314, 0], [-.983, -1.314, 0]]) this.wheel(w, m, x * GTS, .384 * GTS, z * GTS, f, .384 * GTS);
    this.pin = .052; this.half = [.034, .0175, .069];
  }
  f1(sp) {
    // Siluro a sigaro: profilo (z, raggio) ruotato attorno all'asse longitudinale
    const prof = [[.071, .0062], [.0695, .0083], [.062, .0112], [.048, .0139], [.028, .0158], [.006, .0166], [-.016, .0163], [-.034, .0142], [-.047, .0115], [-.052, .0085]], sm = new THREE.SplineCurve(prof.map(p => new THREE.Vector2(p[1], p[0]))).getPoints(44);
    const lathe = (pts, o = 0, a = 0, l = Math.PI * 2, seg = 40) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p.x + o, p.y)), seg, a, l).rotateX(Math.PI / 2).scale(1, .86, 1).translate(0, .0195, 0), side = THREE.DoubleSide;
    const body = paint(sp.a), sec = paint(sp.b); body.side = sec.side = side;
    this.add(lathe(sm), body); this.add(lathe(sm.filter(p => p.y > .045 && p.y < .0585), .00025), sec); // fascia sul muso
    const ch = [], dk = [], cyl = (r1, r2, a, b, arr, seg = 12) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const g = new THREE.CylinderGeometry(r2, r1, d.length(), seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); arr.push(g); };
    dk.push(tint(new THREE.CircleGeometry(.0062, 24).scale(1, .86, 1).translate(0, .0195, .0712), '#050505'));
    ch.push(new THREE.TorusGeometry(.0064, .0008, 8, 28).scale(1, .86, 1).translate(0, .0195, .0713));
    // abitacolo, pilota, parabrezza
    dk.push(tint(new THREE.SphereGeometry(1, 24, 12).scale(.0098, .0035, .0165).translate(0, .0328, -.004), '#0b0a0a'), tint(new THREE.CapsuleGeometry(.0065, .008, 6, 14).rotateZ(Math.PI / 2).translate(0, .0328, -.0085), '#e8e4d8'));
    const hel = new THREE.SphereGeometry(.0068, 24, 18).scale(1, 1.04, 1.1).translate(0, .0425, -.007); this.add(hel, sec);
    dk.push(tint(new THREE.SphereGeometry(.0069, 20, 8, .5, 2.14, 1.25, .5).scale(1, 1.04, 1.1).rotateY(0).translate(0, .0425, -.0067), '#111318'), tint(new THREE.TorusGeometry(.0045, .0007, 6, 20).rotateX(-.5).translate(0, .0368, .0065), '#5a2e12'));
    this.add(new THREE.CylinderGeometry(.0085, .0115, .008, 24, 1, true, -1.25, 2.5).translate(0, .0365, .0035), glass(), false).material.side = side;
    // motore a vista: testate, tromboncini, scarichi
    for (const s of [-1, 1]) {
      dk.push(tint(new THREE.BoxGeometry(.006, .006, .021).rotateZ(-s * .5).translate(s * .0088, .0335, -.031), '#5b5e66'));
      for (let k = 0; k < 4; k++) cyl(.0011, .002, [s * .0035, .034, -.023 - k * .0052], [s * .0046, .0425, -.023 - k * .0052], ch, 10);
      for (let k = 0; k < 4; k++) cyl(.0009, .0009, [s * .0115, .031, -.023 - k * .0052], [s * .0125, .0255, -.028 - k * .0052], ch, 8);
      cyl(.0016, .0016, [s * .0125, .0255, -.024], [s * .0118, .0262, -.055], ch, 12); cyl(.0016, .0032, [s * .0118, .0262, -.055], [s * .0112, .027, -.078], ch, 14);
      for (const [z, w] of [[.046, .031], [-.041, .03]]) { for (const [y, d] of [[.0125, .008], [.0225, .005]]) { cyl(.0007, .0007, [s * .009, y + .003, z + d], [s * w, y, z], ch, 6); cyl(.0007, .0007, [s * .009, y + .003, z - d], [s * w, y, z], ch, 6); } cyl(.0016, .0016, [s * .013, .013, z + .002], [s * .022, .026, z + .001], dk.tmp ??= [], 10); }
      cyl(.0006, .0006, [s * .011, .034, .008], [s * .0185, .0385, .012], ch, 6); ch.push(new THREE.SphereGeometry(.0026, 12, 8).scale(1, 1, .5).translate(s * .0185, .0388, .012));
      const d = this.add(lathe(sm.filter(p => p.y > -.0085 && p.y < .0185), .0003, s > 0 ? .72 : Math.PI * 2 - .72 - 1.05 - .0, 1.05, 14), std({ map: this.num ??= numberTex(sp.n), transparent: true, roughness: .35, side, polygonOffset: true, polygonOffsetFactor: -2 }), false);
      const uv = d.geometry.attributes.uv, P = d.geometry.attributes.position; let z0 = 1, z1 = -1, y0 = 1, y1 = -1; for (let i = 0; i < P.count; i++) { z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); y0 = Math.min(y0, P.getY(i)); y1 = Math.max(y1, P.getY(i)); }
      for (let i = 0; i < P.count; i++) { const u = (P.getZ(i) - z0) / (z1 - z0); uv.setXY(i, s > 0 ? 1 - u : u, (P.getY(i) - y0) / (y1 - y0)); }
    }
    (dk.tmp || []).forEach(g => dk.push(tint(g, '#c9a227')));
    const non = a => mergeGeometries(a.map(g => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); return g; }));
    this.add(non(ch), chrome()); this.add(non(dk), std({ vertexColors: true, roughness: .5, metalness: .15, side }));
    this.brake = null;
    const mkW = (r, w) => {
      const t = [[r * .6, -w], [r * .9, -w], [r * .985, -w * .82], [r, -w * .5], [r, w * .5], [r * .985, w * .82], [r * .9, w], [r * .6, w]].map(p => new THREE.Vector2(...p));
      const parts = [tint(new THREE.LatheGeometry(t, 36).rotateZ(-Math.PI / 2), '#0c0c0d'), tint(new THREE.TorusGeometry(r * .79, r * .012, 6, 36).rotateY(Math.PI / 2).translate(w * 1.0, 0, 0), '#c9a227'), tint(new THREE.CylinderGeometry(r * .61, r * .61, w * 1.7, 28, 1, true).rotateZ(Math.PI / 2), '#8d9199'), tint(new THREE.TorusGeometry(r * .6, r * .045, 8, 32).rotateY(Math.PI / 2).translate(w * .92, 0, 0), '#e8eaee'), tint(new THREE.CylinderGeometry(r * .13, r * .16, w * .9, 12).rotateZ(-Math.PI / 2).translate(w * .5, 0, 0), '#e8eaee')];
      for (let k = 0; k < 18; k++) parts.push(tint(new THREE.CylinderGeometry(r * .013, r * .013, r * .55, 4).translate(0, r * .33, 0).rotateZ((k & 1 ? .22 : -.16)).translate(w * .5, 0, 0).rotateX(k / 18 * Math.PI * 2), '#d7dae0'));
      return mergeGeometries(parts);
    };
    const m = std({ vertexColors: true, roughness: .42, metalness: .3, side }), fw = mkW(.0125, .0052), rw = mkW(.0142, .0072);
    for (const s of [1, -1]) { this.wheel(fw, m, s * .0305, .0125, .046, 1, .0125); this.wheel(rw, m, s * .0305, .0142, -.041, 0, .0142); }
    this.pin = .056; this.half = [.034, .017, .068];
  }
  /** Posa sulla pista: telaio interpolato + imbardata attorno al perno + rollio sulla ruota esterna. */
  pose(car) {
    const tr = car.track, l = tr.lanes[car.lane], i = car.i * 3, j = ((car.i + 1) % tr.n) * 3, f = car.f, L = (A, k) => A[i + k] + (A[j + k] - A[i + k]) * f;
    P.set(L(l.pos, 0), L(l.pos, 1), L(l.pos, 2)); Z.set(L(l.T, 0), L(l.T, 1), L(l.T, 2)).normalize(); Y.set(L(tr.U, 0), L(tr.U, 1), L(tr.U, 2)); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
    this.group.position.copy(P); this.group.quaternion.setFromRotationMatrix(MM.makeBasis(X, Y, Z));
    const c = Math.cos(car.yaw), s = Math.sin(car.yaw); this.yawG.rotation.y = car.yaw; this.yawG.position.set(-s * this.pin, 0, this.pin - c * this.pin);
    const th = car.side * car.tilt, ox = -car.side * CAR.b; this.tiltG.rotation.z = th; this.tiltG.position.set(ox - Math.cos(th) * ox, -Math.sin(th) * ox, 0);
    this.body.rotation.x = -Math.max(-.03, Math.min(.03, car.acc * .0035)); // beccheggio
    const k = L(l.K, 0) * X.x + L(l.K, 1) * X.y + L(l.K, 2) * X.z; this.steer = Math.max(-.5, Math.min(.5, k * .09 - car.yaw * .6)); this.spin(car.v);
    if (this.brake) this.brake.emissiveIntensity = car.acc < -1 ? 6 : .6;
  }
  spin(v, dt = this.dt || 0) { for (const w of this.wheels) { w.o.rotation.x += v * dt / w.r; if (w.front) w.s.rotation.y = this.steer || 0; } }
  level() { this.yawG.position.set(0, 0, 0); this.yawG.rotation.y = 0; this.tiltG.position.set(0, 0, 0); this.tiltG.rotation.z = 0; this.body.rotation.x = 0; }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { if (o.isMesh) { o.material.map?.dispose(); o.material.dispose(); } }); }
}
const P = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), MM = new THREE.Matrix4();
