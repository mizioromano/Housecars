// Corpi rigidi (Rapier): quando l'auto esce dallo slot diventa un oggetto fisico libero che rimbalza su
// pista, pavimento, mobili e pareti veri della stanza, e travolge i birilli.
import * as THREE from 'three';
import RAPIER from '../vendor/rapier.js';
import { W, DECK, LANE } from './track.js?v=16';
import { openWalls } from './geom.js?v=16';
export const initPhysics = () => RAPIER.init();
const STEP = 1 / 100;

export class Crash {
  constructor(track, room) {
    const w = this.w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); w.timestep = STEP; w.lengthUnit = .1; this.acc = 0; this.cars = []; this.cones = [];
    const fix = (d, f = .6, r = .3) => w.createCollider(d.setFriction(f).setRestitution(r));
    fix(RAPIER.ColliderDesc.cuboid(40, .1, 40).setTranslation(0, -.1, 0));
    for (const [ax, az, bx, bz] of openWalls([...room.walls, ...room.polys.flatMap(p => p.map((a, i) => [...a, ...p[(i + 1) % p.length]]))], room.polys.length > 1 || room.walls.length ? room.doors : [])) { const l = Math.hypot(bx - ax, bz - az), h = Math.atan2(bz - az, bx - ax); if (l > .05) fix(RAPIER.ColliderDesc.cuboid(l / 2, 1.5, .02).setTranslation((ax + bx) / 2, 1.5, (az + bz) / 2).setRotation({ x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(h / 2) })); }
    for (const o of room.obstacles) { const y0 = o.slab ? o.top - .04 : 0, pts = []; for (const [x, z] of o.poly) pts.push(x, y0, z, x, o.top, z); const d = RAPIER.ColliderDesc.convexHull(new Float32Array(pts)); if (d) fix(d); }
    for (const m of room.meshes || []) try { fix(RAPIER.ColliderDesc.trimesh(m.v, m.i)); } catch { /* mesh non valida */ }
    const { n, pos, R, U } = track, v = [], ix = [];
    for (let i = 0; i < n; i += 2) { for (const [r, u] of [[-W / 2, 0], [W / 2, 0], [W / 2, -DECK], [-W / 2, -DECK]]) for (let k = 0; k < 3; k++) v.push(pos[i * 3 + k] + R[i * 3 + k] * r + U[i * 3 + k] * u); }
    const q = v.length / 12; for (let i = 0; i < q; i++) { const a = i * 4, b = (i + 1) % q * 4; for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; ix.push(a + k, a + k2, b + k, a + k2, b + k2, b + k); } }
    fix(RAPIER.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(ix)), .5, .25);
  }
  addCar(model) {
    const b = this.w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setCcdEnabled(true).setAngularDamping(.6).setLinearDamping(.12)), [x, y, z] = model.half, r = .005;
    this.w.createCollider(RAPIER.ColliderDesc.roundCuboid(x - r, y * .55 - r, z - r, r).setTranslation(0, y * .62, 0).setDensity(420).setFriction(.32).setRestitution(.42), b);
    this.w.createCollider(RAPIER.ColliderDesc.roundCuboid(x * .55 - r, y * .5 - r * .5, z * .42 - r, r).setTranslation(0, y * 1.45, -.006).setDensity(90).setFriction(.32).setRestitution(.42), b);
    const c = { b, model, free: false, still: 0, t: 0, hit: 0, lv: new THREE.Vector3() }; this.cars.push(c); return c;
  }
  follow(c) { if (c.free) return; const { position: p, quaternion: q } = c.model.group; c.b.setNextKinematicTranslation(p); c.b.setNextKinematicRotation(q); }
  release(c, car) {
    const m = c.model; m.group.updateMatrix(); m.yawG.updateMatrix(); m.tiltG.updateMatrix();
    const M = m.group.matrix.clone().multiply(m.yawG.matrix).multiply(m.tiltG.matrix), p = new THREE.Vector3(), q = new THREE.Quaternion(); M.decompose(p, q, new THREE.Vector3());
    const X = new THREE.Vector3().setFromMatrixColumn(m.group.matrix, 0), Y = new THREE.Vector3().setFromMatrixColumn(m.group.matrix, 1), Z = new THREE.Vector3().setFromMatrixColumn(m.group.matrix, 2);
    m.level(); m.group.position.copy(p).addScaledVector(Y, .004); m.group.quaternion.copy(q);
    const b = c.b, o = -car.side, v = Z.clone().multiplyScalar(car.v * .96), w = new THREE.Vector3();
    if (car.crashed === 'roll') { v.addScaledVector(X, o * (.15 + car.tiltV * .02)).addScaledVector(Y, .25 + Math.min(.5, car.v * .12)); w.copy(Z).multiplyScalar(car.side * (6 + Math.min(14, car.tiltV))).addScaledVector(Y, car.side * 2.5); }
    if (car.crashed === 'slide') { v.addScaledVector(X, o * .12).addScaledVector(Y, .14); w.copy(Y).multiplyScalar(-Math.sign(car.lat || 1) * (4 + car.v * 2)); } // sul bagnato parte in testacoda, senza ribaltarsi
    b.setBodyType(RAPIER.RigidBodyType.Dynamic, true); b.setTranslation(m.group.position, true); b.setRotation(m.group.quaternion, true); b.setLinvel(v, true); b.setAngvel(w, true);
    Object.assign(c, { free: true, still: 0, t: 0, hit: 0 }); c.lv.copy(v);
  }
  capture(c) { c.free = false; c.b.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); }
  addCone(mesh, p) {
    const b = this.w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y + .001, p.z).setCanSleep(true).setLinearDamping(.2).setAngularDamping(.4));
    this.w.createCollider(RAPIER.ColliderDesc.cylinder(.0025, .013).setTranslation(0, .0025, 0).setDensity(500).setRestitution(.3), b); this.w.createCollider(RAPIER.ColliderDesc.cone(.018, .009).setTranslation(0, .021, 0).setDensity(200).setRestitution(.4), b);
    b.sleep(); this.cones.push({ b, p: p.clone(), mesh, i: this.cones.length });
  }
  /** onHit(car, intensità, punto) a ogni urto forte. */
  step(dt, onHit) {
    this.acc = Math.min(this.acc + dt, .06);
    while (this.acc >= STEP) {
      this.acc -= STEP; for (const c of this.cars) this.follow(c); this.w.step();
      for (const c of this.cars) if (c.free) { const v = c.b.linvel(), d = Math.hypot(v.x - c.lv.x, v.y - c.lv.y + 9.81 * STEP, v.z - c.lv.z); c.lv.set(v.x, v.y, v.z); c.hit -= STEP; if (d > .35 && c.hit <= 0) { c.hit = .05; onHit(c, Math.min(1, d / 2.2), c.b.translation()); } }
    }
    for (const c of this.cars) if (c.free) { const p = c.b.translation(), g = c.model.group; g.position.set(p.x, p.y, p.z); const q = c.b.rotation(); g.quaternion.set(q.x, q.y, q.z, q.w); c.t += dt; const s = Math.hypot(c.lv.x, c.lv.y, c.lv.z); c.speed = s; c.still = s < .06 ? c.still + dt : 0; }
    const M = new THREE.Matrix4(), S = new THREE.Vector3(1, 1, 1), Q = new THREE.Quaternion(), P = new THREE.Vector3(); let up = null;
    for (const k of this.cones) if (!k.b.isSleeping() || !k.done) { k.done = true; const p = k.b.translation(), q = k.b.rotation(); k.mesh.setMatrixAt(k.i, M.compose(P.set(p.x, p.y, p.z), Q.set(q.x, q.y, q.z, q.w), S)); up = k.mesh; }
    if (up) up.instanceMatrix.needsUpdate = true;
  }
  resetCones() { for (const k of this.cones) { k.b.setTranslation(k.p, true); k.b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); k.b.setLinvel({ x: 0, y: 0, z: 0 }, true); k.b.setAngvel({ x: 0, y: 0, z: 0 }, true); } }
  dispose() { this.w.free(); }
}
export function conePlaces(track, room, isFree) { // birilli all'esterno delle curve a terra
  const out = [], { n, pos, R, kh } = track;
  for (let i = 0; i < n && out.length < 26; i += 5) {
    const a = i * 3; if (Math.abs(kh[i]) < 1.5 || pos[a + 1] > .05 || track.loop[i]) continue; const o = -Math.sign(kh[i]) * (W / 2 + .085), x = pos[a] + R[a] * o, z = pos[a + 2] + R[a + 2] * o;
    if (!isFree(x, z)) continue; let ok = out.every(p => Math.hypot(p.x - x, p.z - z) > .085); for (let j = 0; ok && j < n; j += 2) if (Math.hypot(pos[j * 3] - x, pos[j * 3 + 2] - z) < W / 2 + .045) ok = false;
    if (ok) out.push(new THREE.Vector3(x, 0, z));
  }
  return out;
}
