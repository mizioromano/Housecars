// Le automobili: sei modelli di fantasia fatti e cotti in Blender (tools/blender), ognuno con più livree.
import * as THREE from 'three';
import { CAR } from './slotcar.js?v=18';
import { A, loadArt, skin } from './arte.js?v=18';

export const TIPO = { gt: "Endurance anni '60", f1: "Gran premio anni '60", barchetta: "Sport anni '50", rally: "Rally anni '80", prototipo: "Endurance anni '80", muscolo: "Americana anni '70" };
// sei modelli, due livree ciascuno: scorrendo cambia sempre anche la forma
export const GARAGE = [
  { model: 'gt', name: 'GT rosso corsa', a: '#c40a08', b: '#0c0c0e', n: 7 },
  { model: 'rally', name: 'Rally bianca', a: '#e9e7e0', b: '#d3140d', n: 11 },
  { model: 'f1', name: 'Monoposto verde', a: '#0b4a2b', b: '#ffcf1a', n: 25 },
  { model: 'muscolo', name: 'Coupé arancio', a: '#e8560a', b: '#0d0d0f', n: 70 },
  { model: 'barchetta', name: 'Barchetta argento', a: '#aeb4ba', b: '#b3100b', n: 22 },
  { model: 'prototipo', name: 'Prototipo blu', a: '#0a2f9c', b: '#f3f1ea', n: 1 },
  { model: 'gt', name: 'GT avorio', a: '#ddd6c0', b: '#0c5a3c', n: 6 },
  { model: 'rally', name: 'Rally blu', a: '#0d2f86', b: '#ffc400', n: 5 },
  { model: 'f1', name: 'Monoposto rossa', a: '#c4120c', b: '#f5f2ea', n: 27 },
  { model: 'muscolo', name: 'Coupé blu notte', a: '#0b2352', b: '#eeeae0', n: 43 },
  { model: 'barchetta', name: 'Barchetta rossa', a: '#b00a08', b: '#f1ede2', n: 46 },
  { model: 'prototipo', name: 'Prototipo giallo', a: '#f2b200', b: '#0f0f12', n: 18 },
];
export const loadCars = loadArt;
// perno della guida, ingombri per la fisica, ruote: [x, z, raggio]
const SPEC = {
  gt: { pin: .052, half: [.034, .0175, .069], front: [.0272, .0415, .0122], rear: [.0262, -.039, .0134] },
  f1: { pin: .056, half: [.034, .017, .068], front: [.0305, .046, .0125], rear: [.0305, -.041, .0142] },
  barchetta: { pin: .052, half: [.0335, .018, .0695], front: [.0272, .042, .0128], rear: [.0272, -.038, .0134] },
  rally: { pin: .050, half: [.034, .021, .064], front: [.0274, .0395, .0122], rear: [.0274, -.0375, .01225] },
  prototipo: { pin: .051, half: [.034, .0185, .071], front: [.0274, .0405, .0114], rear: [.0258, -.037, .0124] },
  muscolo: { pin: .053, half: [.034, .020, .069], front: [.0274, .0415, .0126], rear: [.0262, -.0385, .0136] },
};
const std = o => new THREE.MeshStandardMaterial(o);

/** Vernice: le maschere dell'atlante dicono dove va il colore della livrea e dove c'è il trasparente lucido. */
function paint(t, a, b) {
  const m = new THREE.MeshPhysicalMaterial({ ...skin(t), clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.35 }), u = { uK: { value: t.k }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uK;uniform vec3 uA,uB;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 kk=texture2D(uK,vMapUv).rgb;diffuseColor.rgb*=mix(vec3(1.),uA,kk.r)*mix(vec3(1.),uB,kk.g);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=kk.b;');
  };
  m.customProgramCacheKey = () => 'livrea'; return m;
}
function numberTex(n) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#e9e6da'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = '900 76px "Arial Black",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 64, 70, 104);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class CarModel {
  constructor(spec) {
    this.spec = spec; this.group = new THREE.Group(); this.yawG = new THREE.Group(); this.tiltG = new THREE.Group(); this.body = new THREE.Group();
    this.group.add(this.yawG); this.yawG.add(this.tiltG); this.tiltG.add(this.body); this.wheels = [];
    const S = SPEC[spec.model], { g, t } = A[spec.model], m = paint(t, spec.a, spec.b); this.pin = S.pin; this.half = S.half;
    this.add(g.corpo, m, false); this.add(A.ombre[spec.model], new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); // la seconda è una sagoma leggera: serve solo a fare ombra
    this.add(g.num, std({ map: numberTex(spec.n), transparent: true, roughness: .32, polygonOffset: true, polygonOffsetFactor: -2 }), false);
    this.add(g.vetro, std({ color: '#0d1216', metalness: .1, roughness: .04, transparent: true, opacity: .38, envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false }), false);
    if (g.fari) this.add(g.fari, std({ color: '#f4f1e4', roughness: .2, emissive: '#fff0d0', emissiveIntensity: 1.6 }), false);
    this.brake = g.stop ? this.add(g.stop, std({ color: '#5a0505', roughness: .25, emissive: '#ff0800', emissiveIntensity: .6 }), false).material : null;
    for (const [k, [x, z, r]] of [['ruota_a', S.front], ['ruota_p', S.rear]]) for (const s of [1, -1]) this.wheel(g[k], m, s * x, r, z, k === 'ruota_a', r);
    // perno guida nello slot
    const pin = new THREE.Mesh(new THREE.BoxGeometry(.002, .008, .012), std({ color: '#222' })); pin.position.set(0, -.002, this.pin); this.yawG.add(pin);
  }
  add(g, m, cast = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; this.body.add(o); return o; }
  /** s: posizione e sterzo; o: gira. Sul lato destro la ruota è voltata di mezzo giro, così le scritte restano dritte. */
  wheel(g, m, x, y, z, front, r) { const s = new THREE.Group(), o = new THREE.Group(), q = new THREE.Mesh(g, m); if (x < 0) q.rotation.y = Math.PI; s.position.set(x, y, z); o.add(q); s.add(o); this.body.add(s); this.wheels.push({ s, o, front, r }); }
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
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { if (o.isMesh) { if (o.material.map && !o.material.map.shared) o.material.map.dispose(); o.material.dispose(); } }); }
}
const P = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), MM = new THREE.Matrix4();
