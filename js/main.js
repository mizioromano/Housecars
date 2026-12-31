import * as THREE from 'three';
import { OrbitControls } from '../vendor/addons/controls/OrbitControls.js';
import { RoomEnvironment } from './../vendor/addons/environments/RoomEnvironment.js';
import { insidePoly, distPoly, W } from './track.js';
import { SlotCar, autopilot } from './slotcar.js';
import { TrackMesh, SPREAD, FLY } from './trackmesh.js';
import { CarModel, GARAGE, loadCars } from './cars.js';
import { Crash, conePlaces, initPhysics } from './crash.js';
import { defaultRoom, roomFromPlanes, roomProxies, demoRoom } from './room.js';
import { FX } from './fx.js';
import { Sound } from './audio.js?v=5';
import { Board, Grip, fmt } from './hud.js';

const $ = id => document.getElementById(id), LAPS = 10, H = 1 / 240, V3 = THREE.Vector3;
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFramebufferScaleFactor(1.15);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, 1, .02, 40), world = new THREE.Group(), sound = new Sound(), fx = new FX(), board = new Board();
scene.add(world, board.mesh); world.add(fx.group); camera.position.set(3.1, 2.5, 3.3);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .55;
const sun = new THREE.DirectionalLight('#fff1dc', 3.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .004; sun.shadow.radius = 2.5; scene.add(sun, sun.target);
const orbit = new OrbitControls(camera, renderer.domElement); orbit.target.set(0, .3, 0); orbit.enableDamping = true; orbit.maxPolarAngle = 1.5; orbit.minDistance = .4; orbit.maxDistance = 7; orbit.autoRotateSpeed = .5;

const G = window.__gioco = { state: 'load', mode: 'cpu', play: false, room: null, tr: null, tm: null, phys: null, slots: [], T: 0, swap: false, car: 0, cam: 'orbit', seed: (Math.random() * 1e9) | 0, THREE, scene, world, camera, renderer, board, fx };
const demo = demoRoom(); let proxies = null, worker, jobId = 0;

// ---------- pista ----------
function askTrack(room, seed) {
  const r = { ...room, meshes: undefined }, here = async () => (await import('./worker.js')).make(r, seed);
  if (worker === false) return here();
  return new Promise(res => {
    const id = ++jobId, fail = () => { worker = false; here().then(res); }; // senza worker si calcola qui
    try { worker ??= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { return fail(); }
    const h = e => { if (e.data.id !== id) return; worker.removeEventListener('message', h); res(e.data.tr); }; worker.addEventListener('message', h); worker.onerror = fail; worker.postMessage({ id, seed, room: r });
  });
}
async function newTrack(seed = (Math.random() * 1e9) | 0) {
  if (G.busy) return; G.busy = true; sound.hush(); G.seed = seed; const room = G.room; clearCars();
  if (G.tm) { G.state = 'undo'; G.T = Math.min(G.T, SPREAD + FLY); } else G.state = 'think';
  const t0 = performance.now(), tr = await askTrack(room, seed); if (G.tm) await new Promise(r => setTimeout(r, Math.max(0, 900 - performance.now() + t0)));
  G.busy = false; if (room !== G.room) return newTrack(seed);
  G.tm?.dispose(); G.phys?.dispose(); G.tm = G.phys = null; G.cones?.removeFromParent(); G.cones?.dispose();
  if (!tr) { G.state = 'fail'; board.message('SPAZIO TROPPO STRETTO', ['Libera un po’ di pavimento o cambia stanza', 'poi premi B per riprovare']); return; }
  G.tr = tr; G.tm = new TrackMesh(tr, room); world.add(G.tm.group); G.phys = new Crash(tr, room);
  const inRoom = (x, z) => insidePoly(x, z, room.poly) && distPoly(x, z, room.poly) > .05 && !room.obstacles.some(o => insidePoly(x, z, o.poly) || distPoly(x, z, o.poly) < .04);
  const pl = conePlaces(tr, room, inRoom), cone = coneGeo(); G.cones = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), Math.max(1, pl.length)); G.cones.count = pl.length; G.cones.castShadow = true; G.cones.frustumCulled = false; G.cones.visible = false; world.add(G.cones); pl.forEach(p => G.phys.addCone(G.cones, p));
  const c = new THREE.Box3().setFromArray(tr.pos), m = c.getCenter(new V3()), r = c.getSize(new V3()).length() / 2 + .3; G.center = m; G.radius = r; aimSun();
  G.T = 0; G.next = 0; G.state = 'build'; const f = $('feats'); if (f) f.textContent = `${tr.len.toFixed(1).replace('.', ',')} m: ${tr.feats.join(', ')}`;
}
function aimSun() { if (!G.center) return; const c = world.localToWorld(G.center.clone()), r = G.radius * world.scale.x, s = sun.shadow.camera; sun.target.position.copy(c); sun.position.copy(c).add(new V3(1.3, 3.6, 1.7)); s.left = s.bottom = -r; s.right = s.top = r; s.near = .5; s.far = 8; s.updateProjectionMatrix(); }
let _cone; function coneGeo() {
  if (_cone) return _cone; const P = [[0, .039], [.0016, .039], [.0036, .031], [.0036, .031], [.0063, .021], [.0063, .021], [.0098, .0052], [.0098, .0052], [.014, .0045], [.014, 0]].map(p => new THREE.Vector2(...p)).reverse(); const g = new THREE.LatheGeometry(P, 20), c = [], y = g.attributes.position; const o = new THREE.Color('#ff4a00'), w = new THREE.Color('#ffffff'), k = new THREE.Color('#17181c');
  for (let i = 0; i < y.count; i++) { const row = i % P.length, q = row <= 2 ? k : row === 5 || row === 6 ? w : o; c.push(q.r, q.g, q.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return _cone = g;
}

// ---------- auto e gara ----------
function clearCars() { for (const s of G.slots) s.model.dispose(); G.slots = []; }
function rivalSpec(i) { return GARAGE[(i + 1 + (G.rnd ??= Math.floor(Math.random() * 3)) * 2) % GARAGE.length]; }
function putCars() {
  clearCars(); G.phys.cars.forEach(c => G.phys.w.removeRigidBody(c.b)); G.phys.cars = [];
  [GARAGE[G.car], rivalSpec(G.car)].forEach((spec, k) => {
    const model = new CarModel(spec), car = new SlotCar(G.tr, G.swap ? 1 - k : k); world.add(model.group); model.pose(car);
    G.slots.push({ k, spec, model, car, body: G.phys.addCar(model), st: 'run', laps: [], t0: 0, skill: .86, last: null, best: null, done: null, crashes: 0 });
  });
}
function grid() { putCars(); G.phys.resetCones(); G.state = 'grid'; G.T = 0; G.lit = 0; G.go = 4.2 + Math.random() * 1.2; G.time = 0; G.winner = null; G.tm.setLights(0); }
const human = k => G.play && (k === 0 || G.mode === 'duo');
const nameOf = k => human(k) ? (G.mode === 'duo' ? 'GIOC. ' + (k + 1) : 'TU') : G.play ? 'RIVALE' : 'CPU ' + (k + 1);
const wpos = o => world.localToWorld(o.clone());
const tv = new V3(), carPos = s => tv.copy(s.model.group.position), velOf = s => { const l = G.tr.lanes[s.car.lane], i = s.car.i * 3; return new V3(l.T[i], l.T[i + 1], l.T[i + 2]).multiplyScalar(s.car.v); };

function crash(s) {
  const p = carPos(s).clone(); s.crashes++; s.st = 'crash'; G.phys.release(s.body, s.car); fx.sparks(p, 26, velOf(s)); fx.smoke(p, 6, 1.6); s.tum = 0; sound.hit(.45, wpos(p)); if (human(s.k)) buzz(s.k, 1, 180);
}
function backOnTrack(s) { s.st = 'back'; s.tb = 0; s.from = s.model.group.position.clone(); s.fq = s.model.group.quaternion.clone(); s.car.recover(); s.model.pose(s.car); s.to = s.model.group.position.clone(); s.tq = s.model.group.quaternion.clone(); }

function runCar(s, dt, live) {
  const { car, model } = s; model.dt = dt;
  if (s.st === 'crash') { model.spin(car.v *= Math.exp(-dt * 1.5)); if ((s.body.still > .45 && s.body.t > .8) || s.body.t > 3) backOnTrack(s); sound.car(s.k, Math.max(0, car.v - s.body.t * 5), 0, 0, wpos(carPos(s))); return; }
  if (s.st === 'back') { s.tb += dt / .75; const t = Math.min(1, s.tb), e = t * t * (3 - 2 * t); model.group.position.lerpVectors(s.from, s.to, e).y += Math.sin(Math.PI * t) * .16; model.group.quaternion.slerpQuaternions(s.fq, s.tq, e); if (t >= 1) { s.st = 'run'; G.phys.capture(s.body); sound.snap(wpos(s.to)); if (human(s.k)) buzz(s.k, .4, 40); } return; }
  let gas = 0;
  if (live && !s.done) { if (human(s.k)) gas = input.gas(s.k); else { const seg = Math.floor(car.s / .9); if (seg !== s.seg) { s.seg = seg; const o = G.slots[1 - s.k], gap = human(1 - s.k) ? (car.s / car.track.lanes[car.lane].len - o.car.s / o.car.track.lanes[o.car.lane].len) : 0; s.skill = .85 + Math.random() * .09 - Math.max(-.05, Math.min(.12, gap * .16)) + (Math.random() < .012 ? .2 : 0); } gas = autopilot(car, s.skill); } }
  s.gas = gas; const i0 = car.i;
  for (let t = dt + (s.rest || 0); ; t -= H) {
    if (t < H) { s.rest = t; break; }
    const e = car.step(H, gas);
    if (e === 'crash') { model.pose(car); s.rest = 0; crash(s); return; }
    if (e === 'lap' && live) lap(s);
  }
  model.pose(car); const K = G.tm.K, n = G.tr.n;
  if (car.v > .3 && Math.floor(i0 / n * K) !== Math.floor(car.i / n * K)) { if (human(s.k)) buzz(s.k, Math.min(.25, car.v * .06), 8); } // giunti tra i pezzi
  if (human(s.k) && (car.load > .85 || car.tilt > .02)) buzz(s.k, Math.min(1, .3 + car.tilt), 20);
  if (car.v > 1.5 && Math.random() < dt * (gas > .8 ? 16 : 5)) { fx.sparks(carPos(s), 2, velOf(s), .35); }
  if (car.slip > .09 && Math.random() < dt * 40) fx.smoke(carPos(s));
  sound.car(s.k, Math.abs(car.v), gas, car.slip, wpos(carPos(s)));
}
function lap(s) {
  if (s.car.lap < 1) { s.t0 = G.time; return; } const t = G.time - s.t0; s.t0 = G.time; s.last = t; if (!s.best || t < s.best) { s.best = t; if (human(s.k) && s.car.lap > 1) sound.best(); } s.laps.push(t);
  if (s.car.lap >= LAPS && !s.done) { s.done = G.time; if (!G.winner) { G.winner = s; if (G.play) { const p = new V3(...G.tr.pos.slice(0, 3)).add(new V3(0, .3, 0)); sound.finish(human(s.k), wpos(p)); fx.confetti(p); } G.state = 'finish'; G.T = 0; } }
}

// ---------- comandi ----------
const input = {
  key: 0, touch: 0, xr: { left: 0, right: 0 }, src: {}, prev: {},
  gas(k) { if (renderer.xr.isPresenting) return G.mode === 'duo' ? (k ? this.xr.left : this.xr.right) : Math.max(this.xr.left, this.xr.right); return k ? this.key2 || 0 : Math.max(this.key, this.touch, this.pad || 0); },
};
const down = {}; addEventListener('keydown', e => { if (e.target.tagName === 'BUTTON' && e.code === 'Space') e.preventDefault(); if (e.repeat) return; down[e.code] = 1; if (!G.play) return; if (e.code === 'KeyN') newTrack(); if (e.code === 'KeyR') restart(); if (e.code === 'KeyC') camMode(); }); addEventListener('keyup', e => down[e.code] = 0); addEventListener('blur', () => { for (const k in down) down[k] = 0; });
function pollFlat(dt) {
  const k = (cur, on) => Math.max(0, Math.min(1, cur + (on ? 3.2 : -6) * dt)); input.key = k(input.key, down.Space || down.ArrowUp); input.key2 = k(input.key2 || 0, down.KeyW);
  const p = navigator.getGamepads?.()[0]; input.pad = p?.buttons[7]?.value || 0;
}
function buzz(k, a, ms) { if (renderer.xr.isPresenting) { const h = G.mode === 'duo' ? (k ? ['left'] : ['right']) : (input.xr.left > input.xr.right ? ['left'] : ['right']); for (const s of h) input.src[s]?.gamepad?.hapticActuators?.[0]?.pulse?.(a, ms); } else if (ms > 60 && input.touch) navigator.vibrate?.(ms); }
function restart() { if (['race', 'finish', 'grid'].includes(G.state)) { G.swap = !G.swap; grid(); } }
function swapCar(d) { G.car = (G.car + d + GARAGE.length) % GARAGE.length; const s = G.slots[0]; $('carname') && ($('carname').textContent = GARAGE[G.car].name); if (!s || s.st !== 'run') return; const spec = GARAGE[G.car], m = new CarModel(spec); s.model.dispose(); s.model = m; s.spec = spec; s.body.model = m; world.add(m.group); m.pose(s.car); sound.snap(wpos(m.group.position)); }

// ---------- realtà aumentata ----------
const grips = {}; for (let i = 0; i < 2; i++) { const g = renderer.xr.getControllerGrip(i); scene.add(g); g.addEventListener('connected', e => { const h = e.data.handedness; if (!e.data.gamepad || e.data.hand) return; g.clear(); const q = grips[h] = new Grip(h === 'left' ? '#1c74d6' : '#d8160f'); g.add(q.group); grips[h].node = g; }); g.addEventListener('disconnected', () => g.clear()); }
const planePts = (frame, rs, p) => { const o = frame.getPose(p.planeSpace, rs); if (!o) return null; const m = new THREE.Matrix4().fromArray(o.transform.matrix); return { label: p.semanticLabel, orientation: p.orientation, points: Array.from(p.polygon, v => new V3(v.x, v.y, v.z).applyMatrix4(m).toArray()) }; };
function readPlanes(frame, rs) { const out = []; if (frame.detectedPlanes) for (const p of frame.detectedPlanes) { const q = planePts(frame, rs, p); if (q) out.push(q); } return out; }
function readMeshes(frame, rs, y) { const out = []; try { for (const m of frame.detectedMeshes || []) { if (!/global/.test(m.semanticLabel || '') || m.vertices.length > 150000) continue; const o = frame.getPose(m.meshSpace, rs); if (!o) continue; const M = new THREE.Matrix4().fromArray(o.transform.matrix), v = new Float32Array(m.vertices), a = new V3(); for (let i = 0; i < v.length; i += 3) { a.fromArray(v, i).applyMatrix4(M); v[i] = a.x; v[i + 1] = a.y - y; v[i + 2] = a.z; } out.push({ v, i: new Uint32Array(m.indices) }); } } catch { /* funzione facoltativa */ } return out; }
function xrRoom(frame) {
  const rs = renderer.xr.getReferenceSpace(), cam = renderer.xr.getCamera(), p = new V3().setFromMatrixPosition(cam.matrixWorld), d = new V3(0, 0, -1).transformDirection(cam.matrixWorld); d.y = 0; d.normalize();
  const pl = readPlanes(frame, rs), n = pl.length; if (n && n !== G.nPl) { G.nPl = n; G.tPl = G.T; }
  if ((!n || G.T - G.tPl < .7) && G.T < 3.5) return;
  const room = (n && roomFromPlanes(pl, p, d)) || defaultRoom(p, d); room.meshes = readMeshes(frame, rs, room.floorY); setRoom(room); world.position.set(0, room.floorY, 0); proxies.position.y = room.floorY; newTrack();
}
function setRoom(room) { G.room = room; world.position.set(0, 0, 0); world.rotation.set(0, 0, 0); world.scale.setScalar(1); proxies?.removeFromParent(); proxies = null; demo.group.removeFromParent(); if (renderer.xr.isPresenting) scene.add(proxies = roomProxies(room)); else scene.add(demo.group); }
function pollXR(frame, dt) {
  const ses = renderer.xr.getSession(); input.xr.left = input.xr.right = 0;
  for (const s of ses.inputSources) {
    const g = s.gamepad, h = s.handedness; if (!g || s.hand || h === 'none') continue; input.src[h] = s; const p = input.prev[h] ??= {}, hit = i => { const v = !!g.buttons[i]?.pressed, r = v && !p[i]; p[i] = v; return r; };
    const t = g.buttons[0]?.value || 0; input.xr[h] = t < .04 ? 0 : (t - .04) / .96; const A = hit(4), B = hit(5), x = g.axes[2] || 0, y = g.axes[3] || 0;
    if (h === 'right') { if (A) restart(); if (B) newTrack(); }
    else { if (A && G.room?.guessed && ses.initiateRoomCapture && !G.asked) { G.asked = true; ses.initiateRoomCapture().then(() => G.rescan = 1).catch(() => {}); } if (B) { G.mode = G.mode === 'cpu' ? 'duo' : 'cpu'; restart(); } }
    if (Math.abs(x) > .7 && !p.x && !g.buttons[1]?.pressed) { p.x = 1; swapCar(Math.sign(x)); } if (Math.abs(x) < .4) p.x = 0;
    const n = grips[h]?.node; if (n && g.buttons[1]?.pressed && ['race', 'grid', 'finish', 'build'].includes(G.state)) { // sposta tutta la pista
      const c = new V3().setFromMatrixPosition(n.matrixWorld), f = new V3(0, 0, -1).transformDirection(n.matrixWorld), a = Math.atan2(-f.x, -f.z);
      if (!p.d) p.d = { c, a, w: world.position.clone(), r: world.rotation.y }; const da = a - p.d.a; if (Math.abs(y) > .3) { const k = world.scale.x, q = Math.max(.35, Math.min(1.4, k * (1 - y * dt * .7))); world.scale.setScalar(q); p.d.w.sub(p.d.c).multiplyScalar(q / k).add(p.d.c); }
      world.rotation.y = p.d.r + da; world.position.copy(p.d.w).sub(p.d.c).applyAxisAngle(new V3(0, 1, 0), da).add(c); aimSun();
    } else p.d = null;
  }
  if (G.rescan && !G.busy) { const n = readPlanes(frame, renderer.xr.getReferenceSpace()).length; if (n) { G.rescan = 0; G.T = 0; G.nPl = 0; clearCars(); G.tm?.dispose(); G.tm = null; G.cones?.removeFromParent(); G.state = 'scan'; } }
}
async function enterAR() {
  try {
    sound.start(); const s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['plane-detection', 'mesh-detection'] });
    s.addEventListener('end', () => { document.body.classList.remove('xr'); sound.hush(); G.play = false; clearCars(); G.tm?.dispose(); G.tm = null; G.cones?.removeFromParent(); G.busy = false; setRoom(demo.room); newTrack(); });
    await renderer.xr.setSession(s); renderer.xr.setFoveation(.4); document.body.classList.add('xr');
    renderer.xr.getReferenceSpace().addEventListener?.('reset', e => { if (!e.transform) return; const m = new THREE.Matrix4().fromArray(e.transform.inverse.matrix); for (const o of [world, proxies]) if (o) { o.updateMatrix(); o.applyMatrix4(m); o.rotation.set(0, new THREE.Euler().setFromQuaternion(o.quaternion, 'YXZ').y, 0); } aimSun(); });
    if (s.supportedFrameRates && s.updateTargetFrameRate) { const r = [...s.supportedFrameRates]; s.updateTargetFrameRate(r.includes(90) ? 90 : Math.max(...r)).catch(() => {}); } G.slow = 0;
    clearCars(); G.tm?.dispose(); G.tm = null; G.cones?.removeFromParent(); demo.group.removeFromParent(); G.play = true; G.nPl = 0; G.asked = false; G.state = 'scan'; G.T = 0; G.placed = false;
  } catch (e) { $('hint').textContent = 'Non riesco ad aprire la realtà aumentata: ' + e.message; }
}
G.enterAR = enterAR;

// ---------- ciclo ----------
function placeBoard(dt) {
  const xr = renderer.xr.isPresenting, m = board.mesh, cam = xr ? renderer.xr.getCamera() : camera, c = new V3().setFromMatrixPosition(cam.matrixWorld); m.visible = xr || (G.play && G.cam === 'orbit');
  if (G.state === 'scan' || !G.tr || !G.tm) { if (!G.placed && xr && G.T > .1) { const d = new V3(0, 0, -1).transformDirection(cam.matrixWorld); d.y = 0; m.position.copy(c).addScaledVector(d.normalize(), 1.3); m.position.y = Math.max(.9, c.y - .12); G.placed = true; } }
  else { const t = world.localToWorld(G.tm.start.pos.clone().add(new V3(0, .56, 0))); m.position.lerp(t, 1 - Math.exp(-dt * 3)); }
  m.rotation.set(0, Math.atan2(c.x - m.position.x, c.z - m.position.z), 0);
}
function refresh() {
  const xr = renderer.xr.isPresenting, S = G.state;
  if (S === 'scan') board.message('GUARDATI INTORNO', ['Sto leggendo la tua stanza…']);
  else if (S === 'build' || S === 'undo' || S === 'think') board.message('PISTA IN ARRIVO', xr ? (G.room.guessed ? ['Stanza non rilevata: uso lo spazio davanti a te', 'X: scansiona la stanza'] : ['Grilletto: gas   ·   stick: cambia auto', 'Tieni l’impugnatura per spostare la pista']) : ['Alza il gas prima delle curve!']);
  else if (S === 'finish' && G.play) { const w = G.winner; board.message(human(w.k) && G.mode === 'cpu' ? 'HAI VINTO!' : nameOf(w.k) + ' VINCE', [`Miglior giro ${fmt(G.slots[0].best)} s   ·   uscite di pista: ${G.slots[0].crashes}`, xr ? 'A: rivincita a corsie invertite' : 'Rivincita a corsie invertite', xr ? 'B: nuova pista   ·   Y: 1 o 2 giocatori' : 'oppure nuova pista']); }
  else if (G.slots.length) { const P = G.slots.map(s => s.car.s / G.tr.lanes[s.car.lane].len); board.race(G.slots.map((s, i) => ({ name: nameOf(i), color: s.spec.a, lap: s.car.lap + 1, last: s.last, best: s.best, lead: P[i] >= P[1 - i] })), LAPS, xr ? 'A riparti  ·  B nuova pista  ·  Y 1/2 giocatori' : 'Rilascia prima delle curve'); }
  const s = G.slots[0]; if (!xr) { const h = G.play && S === 'finish' ? (human(G.winner.k) ? 'Hai vinto!' : 'Vince il rivale') : ''; if ($('msg').dataset.k !== h) { $('msg').dataset.k = h; $('msg').innerHTML = h && `<b>${h}</b>Miglior giro ${fmt(G.slots[0].best)} s, uscite di pista: ${G.slots[0].crashes}`; } } if (!xr && s) { $('lap').textContent = `${Math.max(0, Math.min(LAPS, s.car.lap + 1))}/${LAPS}`; $('speed').textContent = (Math.abs(s.st === 'run' ? s.car.v : 0) * 3.6 * 32).toFixed(0); $('best').textContent = fmt(s.best); $('hold').style.width = Math.min(100, (s.st === 'run' ? s.car.load : 0) * 100) + '%'; $('hold').style.background = s.car.load > .9 ? '#ff2418' : s.car.load > .7 ? '#ffc400' : '#36d36b'; $('gasfill').style.height = (s.gas || 0) * 100 + '%'; }
}
let last = 0, tick = 0;
function loop(now, frame) {
  const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, Math.max(0, raw)), xr = renderer.xr.isPresenting; G.T += dt; G.time = (G.time || 0) + (G.state === 'race' || G.state === 'finish' ? dt : 0);
  if (xr && frame) { if (raw > .0127 && G.state === 'race') G.slow++; else G.slow = Math.max(0, G.slow - .5); if (G.slow > 90) { G.slow = -1e9; const s = renderer.xr.getSession(); s.supportedFrameRates?.includes?.(72) && s.updateTargetFrameRate(72).catch(() => {}); } pollXR(frame, dt); if (G.state === 'scan' && !G.busy) xrRoom(frame); } else pollFlat(dt);
  step(dt); placeBoard(dt); if (now - tick > 120) { tick = now; refresh(); }
  for (const [h, g] of Object.entries(grips)) { const s = G.slots[h === 'left' && G.mode === 'duo' ? 1 : 0]; g.set(input.xr[h], s && s.st === 'run' ? s.car.load : 0); }
  if (!xr) flatCam(dt);
  if (sound.c) { const c = xr ? renderer.xr.getCamera() : camera, l = sound.c.listener, p = new V3().setFromMatrixPosition(c.matrixWorld), f = new V3(0, 0, -1).transformDirection(c.matrixWorld), u = new V3(0, 1, 0).transformDirection(c.matrixWorld); sound.ear = p; sound.right = new V3().crossVectors(f, u); if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } }
  fx.tick(dt, xr ? 900 : renderer.domElement.height / 2); renderer.render(scene, camera);
}
function step(dt) {
  const { tm } = G; if (!tm) return; tm.tick(G.time2 = (G.time2 || 0) + dt);
  if (G.state === 'undo') { G.T -= dt; G.U = (G.U ?? G.T) - dt * 7; tm.time = G.U; return; } G.U = undefined;
  if (G.state === 'build') {
    tm.time = G.T; while (G.next < tm.K && G.T > tm.pieces[G.next].t + FLY * .72) { const p = new V3(...tm.pieces[G.next].piv); sound.snap(wpos(p)); fx.sparks(p, 5, tv.set(0, 0, 0), .5); if (renderer.xr.isPresenting && G.next % 3 === 0) buzz(0, .2, 10); G.next++; }
    if (G.T > SPREAD + FLY + .1) { G.cones.visible = true; grid(); }
  } else if (G.state === 'grid') {
    const k = Math.min(5, Math.floor((G.T - .6) / .7) + 1); if (k > G.lit) { G.lit = k; tm.setLights(k); if (G.play) sound.light(); }
    if (G.T > G.go) { tm.setLights(5, '#1dff5a'); if (G.play) { sound.go(); buzz(0, .7, 120); if (G.mode === 'duo') buzz(1, .7, 120); } G.state = 'race'; G.time = 0; G.T = 0; }
  } else if (G.state === 'race' && G.T > 1.5) tm.setLights(0); else if (G.state === 'finish' && !G.play && G.T > 4) return newTrack();
  if (G.slots.length) { const live = G.state === 'race' || G.state === 'finish'; for (const s of G.slots) runCar(s, dt, live); G.phys.step(dt, (c, i, p) => { const v = new V3(p.x, p.y, p.z); fx.sparks(v, 4 + i * 18, c.lv, .8); sound.hit(i, wpos(v)); const s = G.slots.find(s => s.body === c); if (s && !s.tum && i > .25) { s.tum = 1; sound.tumble(wpos(v)); } if (s && human(s.k)) buzz(s.k, .3 + i * .6, 50); }); }
}
const cp = new V3(), ct = new V3();
function flatCam(dt) {
  const s = G.slots[0]; orbit.autoRotate = !G.play; if (G.cam === 'chase' && G.play && s) { orbit.enabled = false; const g = s.model.group, up = new V3(0, 1, 0).applyQuaternion(g.quaternion), z = new V3(0, 0, 1).applyQuaternion(g.quaternion); if (s.st !== 'run') { ct.lerp(g.position, 1 - Math.exp(-dt * 6)); } else { cp.copy(g.position).addScaledVector(z, -.36).addScaledVector(up, .15).y += .04; camera.position.lerp(cp, 1 - Math.exp(-dt * 11)); ct.lerp(g.position.clone().addScaledVector(z, .14).addScaledVector(up, .03), 1 - Math.exp(-dt * 16)); } camera.lookAt(ct); } else { orbit.enabled = true; orbit.update(dt); }
}
function camMode() { G.cam = G.cam === 'orbit' ? 'chase' : 'orbit'; if (G.cam === 'orbit') { camera.position.set(2.7, 2.3, 2.9); orbit.target.set(0, .3, 0); } }
function resize() { const w = innerWidth, h = innerHeight; if (renderer.xr.isPresenting) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 68 : 46; camera.updateProjectionMatrix(); if (!G.play && w > 900) camera.setViewOffset(w, h, -w * .16, 0, w, h); else if (!G.play && w < h) camera.setViewOffset(w, h, 0, h * .14, w, h); else camera.clearViewOffset(); }
addEventListener('resize', resize);

// ---------- pagina ----------
$('ar').onclick = enterAR; $('flat').onclick = () => { sound.start(); G.play = true; if (innerWidth < innerHeight) G.cam = 'chase'; document.body.classList.add('play'); resize(); if (G.state === 'race' || G.state === 'finish' || G.state === 'grid') grid(); };
$('new').onclick = () => newTrack(); $('again').onclick = restart; $('cam').onclick = camMode; $('exit').onclick = () => { G.play = false; G.cam = 'orbit'; sound.hush(); document.body.classList.remove('play'); resize(); };
$('prev').onclick = () => swapCar(-1); $('nextc').onclick = () => swapCar(1); $('carname').textContent = GARAGE[0].name;
const pad = $('gas'), mv = e => { const r = pad.getBoundingClientRect(); input.touch = Math.max(0, Math.min(1, (r.bottom - 12 - e.clientY) / (r.height - 24))); }; pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); mv(e); }; pad.onpointermove = e => { if (pad.hasPointerCapture(e.pointerId)) mv(e); }; pad.onpointerup = pad.onpointercancel = () => input.touch = 0; pad.oncontextmenu = e => e.preventDefault();
navigator.xr?.isSessionSupported('immersive-ar').then(ok => { if (ok) { $('ar').hidden = false; $('hint').textContent = 'Stai in piedi al centro della stanza, controller in mano.'; $('flat').classList.add('second'); } }).catch(() => {});
G.step = step; G.stopLoop = () => renderer.setAnimationLoop(null); const saved = (() => { try { return JSON.parse(localStorage.suoni || '{}'); } catch { return {}; } })(); // interruttori dei suoni
for (const b of document.querySelectorAll('#suoni input')) { b.checked = saved[b.name] !== 0; sound.on[b.name] = +b.checked; b.onchange = () => { sound.on[b.name] = +b.checked; try { localStorage.suoni = JSON.stringify(sound.on); } catch { /* senza memoria */ } }; }
const VER = 5; $('ver').textContent = 'Versione ' + VER; // se il browser ha in memoria una versione vecchia, passa da solo alla nuova
fetch('version.json', { cache: 'no-store' }).then(r => r.json()).then(v => { if (v.v > VER && !location.search.includes('agg=' + v.v)) location.replace('?agg=' + v.v); }).catch(() => {});
G.newTrack = newTrack; G.swapCar = swapCar; G.restart = restart; G.camMode = camMode; G.input = input; G.sound = sound; G.resize = resize;
resize(); setRoom(demo.room); renderer.setAnimationLoop(loop);
Promise.all([loadCars(), initPhysics()]).then(() => { document.body.classList.add('ready'); newTrack(+new URLSearchParams(location.search).get('seed') || undefined); }).catch(e => { $('hint').textContent = 'Caricamento non riuscito: ' + e.message; });
