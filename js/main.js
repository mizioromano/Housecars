import * as THREE from 'three';
import { OrbitControls } from '../vendor/addons/controls/OrbitControls.js';
import { RoomEnvironment } from './../vendor/addons/environments/RoomEnvironment.js';
import { insidePoly, distPoly } from './geom.js?v=22';
import { SlotCar, Rival, LEVELS, limits, validate } from './slotcar.js?v=22';
import { TrackMesh, SPREAD, FLY } from './trackmesh.js?v=22';
import { CarModel, GARAGE, TIPO, loadCars } from './cars.js?v=22';
import { A, skin, needCar, freeCars } from './arte.js?v=22';
import { Crash, conePlaces, initPhysics } from './crash.js?v=22';
import { defaultRoom, houseFromScan, scaled } from './scan.js?v=22';
import { roomProxies, demoRoom } from './room.js?v=22';
import { PilotSpot, CarArrow } from './spot.js?v=22';
import { HouseMap, matrix } from './map.js?v=22';
import { locate } from './align.js?v=22';
import { Favorites, blocked, MAX } from './preferite.js?v=22';
import { Storm, STUN } from './storm.js?v=22';
import { FINE } from './nuvola.js?v=22';
import { srgbEyes } from './colori.js?v=22';
import { Rain, soak } from './rain.js?v=22';
import { FX } from './fx.js?v=22';
import { Sound } from './audio.js?v=22';
import { Board, Grip, fmt } from './hud.js?v=22';
import { Vetrina } from './vetrina.js?v=22';

const APP = !!globalThis.PISTA_APP; // vero nell'app per Quest (tools/apk.mjs): niente pagina, si entra subito in casa
const $ = id => document.getElementById(id), H = 1 / 240, V3 = THREE.Vector3;
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFramebufferScaleFactor(1.05);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, 1, .02, 40), world = new THREE.Group(), sound = new Sound(), fx = new FX(), board = new Board(), spot = new PilotSpot(), arrow = new CarArrow(), storm = new Storm(), rain = new Rain(), memo = (k, v) => { try { if (v !== undefined) localStorage[k] = v; return localStorage[k]; } catch { /* senza memoria */ } };
scene.add(world, board.mesh, arrow.mesh); world.add(fx.group, spot.group, storm.group, storm.light, rain.group); camera.position.set(3.1, 2.5, 3.3);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .55;
const sun = new THREE.DirectionalLight('#fff1dc', 3.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .004; sun.shadow.radius = 2.5; scene.add(sun, sun.target);
const orbit = new OrbitControls(camera, renderer.domElement); orbit.target.set(0, .3, 0); orbit.enableDamping = true; orbit.maxPolarAngle = 1.5; orbit.minDistance = .4; orbit.maxDistance = 7; orbit.autoRotateSpeed = .5;

const G = window.__gioco = { state: 'load', mode: 'cpu', play: false, room: null, tr: null, tm: null, phys: null, slots: [], T: 0, swap: false, car: 0, cam: 'orbit', seed: (Math.random() * 1e9) | 0, level: Math.max(0, Math.min(2, +(memo('livello') ?? 1))) || 0, laps: 10, job: 0, THREE, scene, world, camera, renderer, board, fx };
const demo = demoRoom(); let proxies = null, worker, jobId = 0;

// ---------- pista ----------
function askTrack(room, seed) {
  const r = { ...room, meshes: undefined, used: G.used }, here = async () => (await import('./worker.js?v=22')).make(r, seed);
  if (worker === false) return here();
  return new Promise(res => {
    const id = ++jobId, fail = () => { worker = false; here().then(res); }; // senza worker si calcola qui
    try { worker ??= new Worker(new URL('./worker.js?v=22', import.meta.url), { type: 'module' }); } catch { return fail(); }
    const h = e => { if (e.data.id !== id) return; worker.removeEventListener('message', h); G.why = e.data.why; res(e.data.tr); }; worker.addEventListener('message', h); worker.onerror = fail; worker.postMessage({ id, seed, room: r });
  });
}
async function newTrack(seed = (Math.random() * 1e9) | 0, ready = null) { // ready: una preferita già pronta, { tr, fav }
  if (G.busy) return; G.busy = true; const job = G.job; sound.hush(); G.seed = seed; const room = G.room; clearCars();
  if (G.tm) { G.state = 'undo'; G.T = Math.min(G.T, SPREAD + FLY); } else G.state = 'think';
  const t0 = performance.now(), tr = ready?.tr || await askTrack(room, seed); if (G.tm) await new Promise(r => setTimeout(r, Math.max(0, 900 - performance.now() + t0)));
  if (job !== G.job) return; // nel frattempo si è entrati o usciti dalla realtà aumentata
  G.busy = false; if (room !== G.room) return newTrack(seed);
  G.tm?.dispose(); G.phys?.dispose(); G.tm = G.phys = null; G.cones?.removeFromParent(); G.cones?.dispose(); spot.hide(); rain.show(false);
  G.fav = ready?.fav || null; G.off = null; favs.at(planesNow()); showFav();
  if (!tr) { G.state = 'fail'; const w = G.why, n = x => x.toFixed(1).replace('.', ','); board.message('RIPROVO CON B', ['Non trovo dove far passare la pista', w ? `Pavimento libero: ${n(w.free)} m² su ${n(w.bare)}, in ${w.zones} zone` : 'X: rileggi la casa', `Stanze ${room.polys.length} · porte ${room.doors.length} · mobili ${room.obstacles.length} · superfici ${room.meshes?.length || 0}`]); return; }
  if (G.play && !ready) G.used = [...(G.used || []), Array.from({ length: Math.ceil(tr.n / 8) }, (_, i) => [tr.pos[i * 24] * tr.scale, tr.pos[i * 24 + 2] * tr.scale])].slice(-4); // la prossima pista preferirà le zone non ancora usate
  room.doors.push(...(tr.passages || []).filter(a => !room.doors.some(b => Math.hypot(a.x - b.x, a.z - b.z) < .3))); if (APP) console.log('casa:', JSON.stringify({ stanze: room.polys.length, quote: room.levels, porte: room.doors.length, usate: tr.rooms, scala: tr.scale, metri: +(tr.len * tr.scale).toFixed(1) })); G.tr = tr; G.laps = tr.len > 28 ? 6 : 10; world.scale.setScalar(tr.scale); const rs = scaled(room, tr.scale); G.tm = new TrackMesh(tr, rs); world.add(G.tm.group); G.phys = new Crash(tr, rs);
  const inRoom = (x, z) => rs.polys.some(p => insidePoly(x, z, p) && distPoly(x, z, p) > .05) && !rs.obstacles.some(o => insidePoly(x, z, o.poly) || distPoly(x, z, o.poly) < .04);
  const pl = conePlaces(tr, rs, inRoom); G.cones = new THREE.InstancedMesh(A.ferro.g.birillo, new THREE.MeshStandardMaterial(skin(A.ferro.t)), Math.max(1, pl.length)); G.cones.count = pl.length; G.cones.castShadow = true; G.cones.frustumCulled = false; G.cones.visible = false; world.add(G.cones); pl.forEach(p => G.phys.addCone(G.cones, p));
  const c = new THREE.Box3().setFromArray(tr.pos), m = c.getCenter(new V3()), r = c.getSize(new V3()).length() / 2 + .3; G.center = m; G.radius = r; spot.place(tr, m); aimSun(); wetTrack();
  G.T = 0; G.next = 0; G.state = 'build'; const f = $('feats'); if (f) f.textContent = `${tr.len.toFixed(1).replace('.', ',')} m: ${tr.feats.join(', ')}`;
}
// ---------- piste preferite ----------
const favs = G.favs = new Favorites(), onPage = () => demo.room.polys.map(p => ({ label: 'floor', points: p.map(q => [q[0], 0, q[1]]) })).concat(demo.room.obstacles.map(o => ({ label: 'table', points: o.poly.map(q => [q[0], o.top, q[1]]) })));
const planesNow = () => renderer.xr.isPresenting ? [...scan.p.values()] : onPage(), toast = (t, l) => { G.toast = { t, l, end: performance.now() + 2600 }; };
const favName = () => `★ ${G.fav.name}${G.fav.best ? `, record ${fmt(G.fav.best)} s` : ''}`;
function favLine() { const n = favs.list.length; return G.fav ? `${favName()}   ·   tieni Y: togli${n > 1 ? '   ·   tieni B: altra ★' : ''}` : n ? `Tieni Y: salva ★   ·   tieni B: le tue preferite (${n})` : 'Ti piace? Tieni premuto Y: la salvi tra le preferite ★'; }
function showFav() { const b = $('star'), n = favs.list.length; if (!b) return; b.textContent = G.fav ? '★ Salvata' : '☆ Salva'; b.setAttribute('aria-pressed', !!G.fav); $('favs').textContent = `Preferite (${n})`; $('favs').hidden = !n || n === 1 && !!G.fav; }
/** Mette la pista tra le preferite di questa casa, o la toglie se c'è già. Fatto due volte, torna tutto com'era. */
async function star() {
  if (G.busy || G.starring || !G.tm || !G.tr) return; const xr = renderer.xr.isPresenting, P = planesNow(), tr = G.tr, w = world, a = w.rotation.y;
  if (xr && (G.room.guessed || !P.length || map.saved && !map.seeded)) return toast('UN ATTIMO', ['Non riconosco ancora la casa', 'Riprova tra qualche secondo']);
  G.starring = 1; try {
    if (G.fav) { const t = G.fav; favs.at(P); if (favs.list.includes(t)) await favs.remove(t); G.off = t; G.fav = null; toast('TOLTA', [t.name + ' non è più tra le preferite', xr ? 'Tieni ancora Y per rimetterla' : 'Premi ancora per rimetterla']); }
    else { const t = await favs.add(tr, { c: Math.cos(a), s: Math.sin(a), x: w.position.x, y: w.position.y, z: w.position.z, k: w.scale.x }, P, G.room, G.off); if (typeof t === 'string') toast('NON SALVATA', [t]); else { if (G.tr === tr) { G.fav = t; G.off = null; } sound.snap(wpos(new V3(...tr.pos.slice(0, 3)))); toast(t.name.toUpperCase() + ' ★', ['Salvata tra le preferite di questa casa', `Ne hai ${favs.list.length} su ${MAX}`]); } }
  } finally { G.starring = 0; showFav(); }
}
/** Rimette la prossima preferita di questa casa. Se ora un mobile sta sul percorso la salta e lo dice. */
function nextFav() {
  if (G.busy || G.starring || ['scan', 'load'].includes(G.state)) return; const xr = renderer.xr.isPresenting, p = xr && new V3().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld); let room = G.room;
  if (xr && scan.p.size) { map.clean(scan); room = houseNow(p) || room; } favs.at(planesNow()); const L = favs.list, n = L.length, i0 = L.indexOf(G.fav); if (!n) return toast('NESSUNA PREFERITA', xr ? ['In questa casa non ne hai ancora', 'Tieni premuto Y per salvare una pista'] : ['Premi Salva quando una pista ti piace']);
  for (let k = 1, i = i0; k <= n; k++) { i = (i + 1) % n; const t = L[i], tr = favs.get(t, room.floorY || 0); if (blocked(tr, room) > t.hit + .02 || !validate(tr)) continue;
    if (t === G.fav && n > 1) break; if (xr) { clearCars(); G.tm?.dispose(); G.tm = null; G.cones?.removeFromParent(); useRoom(room, p); }
    toast(t.name.toUpperCase() + ' ★', [`Preferita ${i + 1} di ${n}`, t.best ? `Il tuo record: ${fmt(t.best)} s` : 'Ancora nessun record']); return newTrack(t.tr.seed, { tr, fav: t }); }
  toast('PISTA OCCUPATA', ['Ora c\'è un mobile sul percorso', 'La tengo: spostalo, oppure premi B']);
}
/** Bagna qualche curva secondo la difficoltà; si vede appena la pista è montata. */
function wetTrack() { const l = G.play ? G.level : 1; if (rain.tr === G.tr && rain.level === l) return; rain.tr = G.tr; rain.level = l; rain.show(false); rain.set(G.tr, soak(G.tr, l, limits, validate)); }
function aimSun() { // in una pista lunga la luce segue l'auto del giocatore, così le ombre restano nitide
  if (!G.center) return; const far = G.radius * world.scale.x > 3, c = world.localToWorld((far && G.slots[0]?.model.group.position || G.center).clone()), r = far ? 2.8 : G.radius * world.scale.x, s = sun.shadow.camera; sun.target.position.copy(c); sun.position.copy(c).add(new V3(1.3, 3.6, 1.7)); s.left = s.bottom = -r; s.right = s.top = r; s.near = .5; s.far = 8; s.updateProjectionMatrix(); }

// ---------- auto e gara ----------
function clearCars() { for (const s of G.slots) s.model.dispose(); G.slots = []; storm.hide(); }
const rivalOf = i => (i + 1 + (G.rnd ??= Math.floor(Math.random() * 3)) * 2) % GARAGE.length; // sempre di un altro modello
function putCars() {
  clearCars(); G.phys.cars.forEach(c => G.phys.w.removeRigidBody(c.b)); G.phys.cars = [];
  [GARAGE[G.car], GARAGE[rivalOf(G.car)]].forEach((spec, k) => {
    const model = new CarModel(spec), car = new SlotCar(G.tr, G.swap ? 1 - k : k); world.add(model.group); model.pose(car);
    G.slots.push({ k, spec, model, car, body: G.phys.addCar(model), st: 'run', laps: [], t0: 0, rival: new Rival(LEVELS[G.play ? G.level : 1]), last: null, best: null, done: null, crashes: 0 });
  });
}
function grid() { if (G.vet.mode === 'scelta' && renderer.xr.isPresenting) G.vet.close(); G.chosen = true; wetTrack(); putCars(); spot.dim(); G.phys.resetCones(); G.state = 'grid'; G.T = 0; G.lit = 0; G.go = 4.2 + Math.random() * 1.2; G.time = 0; G.winner = null; G.tm.setLights(0); }
const human = k => G.play && (k === 0 || G.mode === 'duo');
const nameOf = k => human(k) ? (G.mode === 'duo' ? 'GIOC. ' + (k + 1) : 'TU') : G.play ? 'RIVALE' : 'CPU ' + (k + 1);
const wpos = o => world.localToWorld(o.clone());
const tv = new V3(), carPos = s => tv.copy(s.model.group.position), velOf = s => { const l = G.tr.lanes[s.car.lane], i = s.car.i * 3; return new V3(l.T[i], l.T[i + 1], l.T[i + 2]).multiplyScalar(s.car.v); };

function crash(s) {
  const p = carPos(s).clone(); s.crashes++; s.st = 'crash'; s.rival.oops = s.rival.lift = 0; G.phys.release(s.body, s.car); fx.sparks(p, 26, velOf(s)); fx.smoke(p, 6, 1.6); s.tum = 0; sound.hit(.45, wpos(p)); if (human(s.k)) buzz(s.k, 1, 180);
}
function backOnTrack(s) { s.st = 'back'; s.tb = 0; s.from = s.model.group.position.clone(); s.fq = s.model.group.quaternion.clone(); s.car.recover(); s.model.pose(s.car); s.to = s.model.group.position.clone(); s.tq = s.model.group.quaternion.clone(); }

function runCar(s, dt, live) {
  const { car, model } = s; model.dt = dt;
  if (s.st === 'crash') { model.spin(car.v *= Math.exp(-dt * 1.5)); if ((s.body.still > .45 && s.body.t > .8) || s.body.t > 3) backOnTrack(s); sound.car(s.k, Math.max(0, car.v - s.body.t * 5), 0, 0, wpos(carPos(s))); return; }
  if (s.st === 'back') { s.tb += dt / .75; const t = Math.min(1, s.tb), e = t * t * (3 - 2 * t); model.group.position.lerpVectors(s.from, s.to, e).y += Math.sin(Math.PI * t) * .16; model.group.quaternion.slerpQuaternions(s.fq, s.tq, e); if (t >= 1) { s.st = 'run'; G.phys.capture(s.body); sound.snap(wpos(s.to)); if (human(s.k)) buzz(s.k, .4, 40); } return; }
  let gas = 0;
  if (live && !s.done) { if (human(s.k)) gas = input.gas(s.k); else { const o = G.slots[1 - s.k], turns = c => c.s / c.track.lanes[c.lane].len; gas = s.rival.gas(car, dt, human(1 - s.k) ? turns(car) - turns(o.car) : 0) * storm.care(s); } }
  if (s.stun > 0) { s.stun -= dt; gas = 0; if (Math.random() < dt * 25) fx.sparks(carPos(s), 1, velOf(s), .3); } // fulminata: niente corrente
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
  if (car.wet && car.v > .4) { if (Math.random() < dt * 55 * Math.min(1, car.v / 2)) fx.spray(carPos(s), velOf(s), 2); if (human(s.k) && car.skid > .1) buzz(s.k, .3 + car.skid * .6, 20); }
  sound.car(s.k, Math.abs(car.v), gas, car.slip, wpos(carPos(s)));
}
function lap(s) {
  if (s.car.lap < 1) { s.t0 = G.time; return; } const t = G.time - s.t0; s.t0 = G.time; s.last = t; if (!s.best || t < s.best) { s.best = t; if (human(s.k) && s.car.lap > 1) sound.best(); } if (human(s.k) && G.fav && G.play) favs.record(G.fav, t); s.laps.push(t);
  if (s.car.lap >= G.laps && !s.done) { s.done = G.time; if (!G.winner) { G.winner = s; if (G.play) { const p = new V3(...G.tr.pos.slice(0, 3)).add(new V3(0, .3, 0)); sound.finish(human(s.k), wpos(p)); fx.confetti(p); } G.state = 'finish'; G.T = 0; } }
}

// ---------- comandi ----------
const input = {
  key: 0, touch: 0, xr: { left: 0, right: 0 }, src: {}, prev: {},
  gas(k) { if (renderer.xr.isPresenting) return G.mode === 'duo' ? (k ? this.xr.left : this.xr.right) : Math.max(this.xr.left, this.xr.right); return k ? this.key2 || 0 : Math.max(this.key, this.touch, this.pad || 0); },
};
const down = {}; addEventListener('keydown', e => { if (e.target.tagName === 'BUTTON' && e.code === 'Space') e.preventDefault(); if (e.repeat) return; down[e.code] = 1; if (!G.play) return; if (e.code === 'KeyN') newTrack(); if (e.code === 'KeyR') restart(); if (e.code === 'KeyP') star(); if (e.code === 'KeyF') nextFav(); if (e.code === 'KeyC') camMode(); }); addEventListener('keyup', e => down[e.code] = 0); addEventListener('blur', () => { for (const k in down) down[k] = 0; });
function pollFlat(dt) {
  const k = (cur, on) => Math.max(0, Math.min(1, cur + (on ? 3.2 : -6) * dt)); input.key = k(input.key, down.Space || down.ArrowUp); input.key2 = k(input.key2 || 0, down.KeyW);
  const p = navigator.getGamepads?.()[0]; input.pad = p?.buttons[7]?.value || 0;
}
function buzz(k, a, ms) { if (renderer.xr.isPresenting) { const h = G.mode === 'duo' ? (k ? ['left'] : ['right']) : (input.xr.left > input.xr.right ? ['left'] : ['right']); for (const s of h) input.src[s]?.gamepad?.hapticActuators?.[0]?.pulse?.(a, ms); } else if (ms > 60 && input.touch) navigator.vibrate?.(ms); }
function restart() { if (G.state === 'place') return grid(); if (['race', 'finish', 'grid'].includes(G.state)) { G.swap = !G.swap; grid(); } }
function setLevel(l) { l = Math.max(0, Math.min(2, l)); if (l === G.level) return; G.level = l; memo('livello', l); for (const s of G.slots) s.rival.level = LEVELS[l]; if (G.tr && G.tm && ['place', 'build', 'grid', 'finish'].includes(G.state)) wetTrack(); for (const b of document.querySelectorAll('#livello input')) b.checked = +b.value === l; }
/** Carica l'auto scelta e la sua rivale, poi la mette sul piatto e in pista; le altre lasciano libera la memoria. */
async function useCar(i) {
  G.pick = i; const spec = GARAGE[i], r = GARAGE[rivalOf(i)]; names(); await Promise.all([needCar(spec.model), needCar(r.model)]); if (G.pick !== i) return; G.car = i; memo('auto', i); const s = G.slots[0]; G.vet?.label(spec, i, GARAGE.length); G.vet?.car(spec);
  if (s && s.spec !== spec && s.st === 'run') { const m = new CarModel(spec); s.model.dispose(); s.model = m; s.spec = spec; s.body.model = m; world.add(m.group); m.pose(s.car); sound.snap(wpos(m.group.position)); }
  freeCars(new Set([spec.model, r.model, ...G.slots.map(s => s.spec.model)]));
}
function names() { const s = GARAGE[G.pick]; $('carname').textContent = $('autonome').textContent = s.name; $('autotipo').textContent = `${TIPO[s.model]}, ${G.pick + 1} di ${GARAGE.length}`; }
function swapCar(d) { const v = G.vet, xr = renderer.xr.isPresenting; if (!v || v.mode === 'titolo') return; if (xr && !['race', 'grid'].includes(G.state)) { v.choose(); v.idle = 0; } if (!xr && G.play) { document.body.classList.add('scelta'); clearTimeout(G.tCard); G.tCard = setTimeout(() => document.body.classList.remove('scelta'), 4000); } return useCar((G.pick + d + GARAGE.length) % GARAGE.length); }
/** Conferma l'auto: la scelta si chiude e la gara può partire. */
function confirmCar() { if (G.vet.mode !== 'scelta') return; G.chosen = true; G.vet.close(); sound.snap(); buzz(0, .5, 60); }
/** Il titolo. Se non viene saltato, la sua musica finisce anche a scelta aperta, poi passa da sola al menu. */
function startTitle(next) { G.intera = true; G.vet.title(next); }
function skipTitle() { if (G.vet.mode !== 'titolo') return; G.intera = false; G.vet.skip(); }

// ---------- realtà aumentata ----------
const grips = {}; for (let i = 0; i < 2; i++) { const g = renderer.xr.getControllerGrip(i); scene.add(g); g.addEventListener('connected', e => { const h = e.data.handedness; if (!e.data.gamepad || e.data.hand) return; g.clear(); const q = grips[h] = new Grip(h === 'left' ? '#1c74d6' : '#d8160f'); g.add(q.group); grips[h].node = g; }); g.addEventListener('disconnected', () => g.clear()); }
// Tutto ciò che il visore ha mostrato finora: camminando per casa si aggiungono le altre stanze.
const scan = { p: new Map(), m: new Map() }, map = G.map = new HouseMap();
function readScan(frame) {
  const rs = renderer.xr.getReferenceSpace(), a = new V3(), pose = s => { const o = frame.getPose(s, rs); return o && new THREE.Matrix4().fromArray(o.transform.matrix); };
  const put = (map, k, q) => { if (!map.has(k)) for (const [o, r] of map) if (r.label === q.label && r.c.distanceTo(q.c) < .25 && !q.live.has(o)) { map.delete(o); break; } map.set(k, q); }; // lo stesso oggetto riletto sostituisce il vecchio
  try {
    const live = frame.detectedPlanes || new Set(); for (const p of live) { const M = pose(p.planeSpace); if (!M) continue; const points = Array.from(p.polygon, v => a.set(v.x, v.y, v.z).applyMatrix4(M).toArray()), c = new V3(); points.forEach(v => c.add(a.fromArray(v))); put(scan.p, p, { label: (p.semanticLabel || '').toLowerCase(), orientation: p.orientation, points, c: c.divideScalar(points.length), live }); }
  } catch { /* funzione facoltativa */ }
  try {
    const live = frame.detectedMeshes || new Set(); for (const m of live) { if (m.vertices.length > 900000) continue; const M = pose(m.meshSpace); if (!M) continue; let q = scan.m.get(m);
      if (!q || q.t !== m.lastChangedTime) { const v = new Float32Array(m.vertices), mid = new V3(); for (let i = 0; i < v.length; i += 3) mid.add(a.fromArray(v, i)); q = { label: (m.semanticLabel || '').toLowerCase(), v, i: new Uint32Array(m.indices), mid: mid.divideScalar(v.length / 3 || 1), t: m.lastChangedTime }; }
      q.M = M; q.c = q.mid.clone().applyMatrix4(M); q.live = live; put(scan.m, m, q); } // la posizione si aggiorna a ogni lettura: il visore la corregge mentre si orienta
  } catch { /* funzione facoltativa */ }
  map.seed(frame, rs, scan); // in che punto della casa siamo
}
const meshNow = () => [...scan.m.values()].map(q => { const v = new Float32Array(q.v), a = new V3(); for (let i = 0; i < v.length; i += 3) a.fromArray(v, i).applyMatrix4(q.M).toArray(v, i); return { label: q.label, v, i: q.i }; });
/** Apre la scansione del visore (una sola volta per sessione). */
function capture(ses) {
  if (!ses.initiateRoomCapture || G.asked) return false; G.asked = 1; if (G.state !== 'scan') G.rescan = 1;
  ses.initiateRoomCapture().catch(() => {}).then(() => { G.asked = 2; G.T = 0; }); return true;
}
function xrRoom(frame) {
  const cam = renderer.xr.getCamera(), p = new V3().setFromMatrixPosition(cam.matrixWorld), d = new V3(0, 0, -1).transformDirection(cam.matrixWorld); d.y = 0; d.normalize();
  if (G.asked === 1) return; if (G.T - (G.tR || 0) < .2 && G.T >= (G.tR || 0)) return; G.tR = G.T; readScan(frame); const n = scan.p.size * 1000 + scan.m.size; if (n !== G.nPl) { G.nPl = n; G.tPl = G.T; }
  if (!map.seeded && (map.wait && G.T < 4 || (!scan.p.size || G.T - G.tPl < 1.2) && G.T < 5)) return; map.wait &&= G.T < 4; // con la mappa in memoria si parte subito
  const house = houseNow(p); if (!house && capture(renderer.xr.getSession())) return; useRoom(house || { ...defaultRoom(p, d), floorY: p.y > .9 ? 0 : p.y - 1.6 }, p); newTrack(); // senza mappa: se lo zero è all'altezza degli occhi, il pavimento si stima
}
if (APP) FINE.value = .75;
const houseNow = p => { G.nRoom = scan.p.size * 1000 + scan.m.size; return scan.p.size ? houseFromScan([...scan.p.values()], meshNow(), p) : null; };
/** La pista sta ad altezza bacino di chi gioca. */
function useRoom(room, p) { room.base = G.base ??= Math.max(.7, Math.min(1, (p.y - room.floorY) * .54)); setRoom(room); world.position.set(0, room.floorY, 0); proxies.position.y = room.floorY; }
/** Nuova pista in AR: prima si aggiorna la casa con ciò che il visore ha mostrato nel frattempo. */
function nextTrack() {
  if (G.busy || G.state === 'scan') return; const p = new V3().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld); let h = null; if (scan.p.size) { map.clean(scan); h = houseNow(p); }
  if (h) { clearCars(); G.tm?.dispose(); G.tm = null; G.cones?.removeFromParent(); useRoom(h, p); } newTrack();
}
/** Il visore ha corretto l'origine: le letture vecchie non valgono più, la pista si rimette al suo posto appena si riconosce la casa. */
const onReset = sp => sp.addEventListener?.('reset', () => { if (sp !== renderer.xr.getReferenceSpace()) return; if (!G.snap && scan.p.size) G.snap = [...scan.p.values()]; scan.p.clear(); scan.m.clear(); G.used = []; map.seeded = false; map.wait = !!map.saved; });
function realign() {
  const live = G.snap && [...scan.p.values()].filter(q => !q.old), at = live?.length && locate(G.snap, live); if (!at) return; G.snap = null; const m = matrix(at.T);
  for (const o of [world, proxies]) if (o) { const k = o.scale.x, y = o.rotation.y; o.position.applyMatrix4(m); o.rotation.set(0, y + Math.atan2(at.T.s, at.T.c), 0); o.scale.setScalar(k); } G.bs = null; aimSun();
}
function setRoom(room) { G.room = room; world.position.set(0, 0, 0); world.rotation.set(0, 0, 0); world.scale.setScalar(1); proxies?.removeFromParent(); proxies = null; spot.hide(); demo.group.removeFromParent(); if (renderer.xr.isPresenting) scene.add(proxies = roomProxies(room)); else scene.add(demo.group); }
function pollXR(frame, dt) {
  const ses = renderer.xr.getSession(); input.xr.left = input.xr.right = 0;
  for (const s of ses.inputSources) {
    const g = s.gamepad, h = s.handedness; if (!g || s.hand || h === 'none') continue; input.src[h] = s; const p = input.prev[h] ??= {}, hit = i => { const v = !!g.buttons[i]?.pressed, r = v && !p[i]; p[i] = v; return r; };
    const press = i => { const v = !!g.buttons[i]?.pressed, k = 'h' + i, now = performance.now(); if (v) { p[k] ??= now; if (p[k] > 0 && now - p[k] > 550) { p[k] = -1; g.hapticActuators?.[0]?.pulse?.(.6, 70); return 2; } return 0; } const r = p[k] > 0 ? 1 : 0; p[k] = undefined; return r; }; // 1: premuto e lasciato, 2: tenuto premuto
    const t = g.buttons[0]?.value || 0, V = G.vet; input.xr[h] = t < .04 ? 0 : (t - .04) / .96; if (t > .6 && !p.t) { p.t = 1; if (V.mode === 'titolo') skipTitle(); else confirmCar(); } if (t < .3) p.t = 0; const A = hit(4), B = press(5), x = g.axes[2] || 0, y = g.axes[3] || 0;
    if (h === 'right') { if (A) restart(); if (B === 1) nextTrack(); if (B === 2) nextFav(); }
    else { if (A && G.state !== 'scan' && !G.busy) { if (G.room?.guessed && capture(ses)) { /* il visore apre la sua scansione */ } else { map.forget(); scan.p.clear(); scan.m.clear(); G.rescan = 1; } } if (B === 2) star(); if (B === 1) { G.mode = G.mode === 'cpu' ? 'duo' : 'cpu'; restart(); } }
    if (hit(3)) { setSound('musica', !sound.on.musica); buzz(0, .3, 30); } // stick premuto: musica sì o no
    if (Math.abs(x) > .7 && !p.x && !g.buttons[1]?.pressed) { p.x = 1; swapCar(Math.sign(x)); } if (Math.abs(x) < .4) p.x = 0;
    if (Math.abs(y) > .7 && !p.y && !g.buttons[1]?.pressed && ['place', 'build', 'grid', 'finish'].includes(G.state)) { p.y = 1; setLevel(G.level - Math.sign(y)); } if (Math.abs(y) < .4) p.y = 0;
    const n = grips[h]?.node; if (n && g.buttons[1]?.pressed && ['race', 'grid', 'finish', 'build', 'place'].includes(G.state)) { // sposta tutta la pista
      const c = new V3().setFromMatrixPosition(n.matrixWorld), f = new V3(0, 0, -1).transformDirection(n.matrixWorld), a = Math.atan2(-f.x, -f.z);
      if (!p.d) p.d = { c, a, w: world.position.clone(), r: world.rotation.y }; const da = a - p.d.a; if (Math.abs(y) > .3) { const k = world.scale.x, q = Math.max(.35, Math.min(1.4, k * (1 - y * dt * .7))); world.scale.setScalar(q); p.d.w.sub(p.d.c).multiplyScalar(q / k).add(p.d.c); }
      world.rotation.y = p.d.r + da; world.position.copy(p.d.w).sub(p.d.c).applyAxisAngle(new V3(0, 1, 0), da).add(c); aimSun();
    } else p.d = null;
  }
  if (G.rescan && !G.busy && G.asked !== 1) { G.rescan = 0; G.T = G.tR = 0; G.nPl = -1; G.placed = false; clearCars(); G.tm?.dispose(); G.tm = null; G.cones?.removeFromParent(); spot.hide(); G.state = 'scan'; }
}
async function enterAR() {
  try {
    // Niente confine: la sessione usa solo lo spazio illimitato. Se si chiede anche 'local-floor', il Quest può rimettere il confine: resta solo come ripiego.
    sound.start(); const ask = (req, opt) => navigator.xr.requestSession('immersive-ar', { requiredFeatures: req, optionalFeatures: [...opt, 'anchors', 'plane-detection', 'mesh-detection'] });
    let s; try { s = await ask(APP ? ['local-floor'] : ['unbounded'], []); } catch { s = await ask(['local-floor'], ['unbounded']); }
    G.free = !APP && await s.requestReferenceSpace('unbounded').then(() => true, () => false); if (!G.free) await s.requestReferenceSpace('local-floor').catch(() => { throw Error('il visore non concede uno spazio in cui muoversi'); }); // nell'app il confine lo toglie il manifesto
    renderer.xr.setReferenceSpaceType(G.free ? 'unbounded' : 'local-floor'); G.snap = null;
    s.addEventListener('end', () => { memo('diario', `Ultima partita in AR: spazio senza confine ${G.free ? 'concesso' : 'negato'}, mappa di ${G.room?.polys?.length || 0} stanze, posizione ${map.how || 'letta dal visore'}`); diary(); document.body.classList.remove('xr'); G.vet.close(); G.vet.flat(); G.vet.choose(); sound.hush(); G.play = false; clearCars(); G.tm?.dispose(); G.tm = null; G.cones?.removeFromParent(); G.job++; G.busy = false; if (APP) { setTimeout(enterAR, 600); return; } setRoom(demo.room); newTrack(); });
    if (APP) console.log('colori:', srgbEyes(renderer));
    await renderer.xr.setSession(s); renderer.xr.setFoveation(.67); document.body.classList.add('xr');
    onReset(renderer.xr.getReferenceSpace());
    if (s.supportedFrameRates && s.updateTargetFrameRate) { const r = [...s.supportedFrameRates]; s.updateTargetFrameRate(r.includes(90) ? 90 : Math.max(...r)).catch(() => {}); } G.slow = 0; G.vet.close(); G.vet.xr(scene); G.chosen = !!G.seen; document.body.classList.remove('intro'); if (!G.seen) { G.seen = 1; startTitle(() => G.vet.choose()); }
    clearCars(); G.tm?.dispose(); G.tm = null; G.cones?.removeFromParent(); demo.group.removeFromParent(); G.play = true; G.nPl = 0; G.asked = G.rescan = 0; scan.p.clear(); scan.m.clear(); map.begin(s); G.base = null; G.used = []; G.state = 'scan'; G.T = 0; G.placed = false; G.job++; G.busy = false;
  } catch (e) { $('hint').textContent = 'Non riesco ad aprire la realtà aumentata: ' + e.message; if (APP) { console.error('AR:', e.message); setTimeout(enterAR, 3000); } }
}
G.enterAR = enterAR;

// ---------- ciclo ----------
/** Il tabellone sta appena sopra la pista: nella direzione più sgombra, col bordo basso sopra il punto più alto che si vede lì. */
function boardSpot(c, d) {
  const P = [], v = new V3(), { tr, tm } = G, H = .18, WD = .24; if (tr && tm) { world.updateMatrixWorld(); for (let i = 0; i < tr.n; i += 5) { v.fromArray(tr.pos, i * 3); v.y += .07; world.localToWorld(v); const h = Math.hypot(v.x - c.x, v.z - c.z); if (h > .25) P.push([Math.atan2(v.x - c.x, v.z - c.z), Math.atan2(v.y - c.y, h)]); } }
  const a0 = Math.atan2(d.x, d.z); let best = null; for (let o = -6; o <= 6; o++) { const a = a0 + o * .09; let e = -.02; for (const [x, y] of P) if (Math.abs(Math.atan2(Math.sin(x - a), Math.cos(x - a))) < WD) e = Math.max(e, y); const q = e + Math.abs(o) * .018; if (!best || q < best.q) best = { q, a, e }; }
  const e = Math.min(.42, best.e + .05) + H / 2, D = 2.1; return new V3(c.x + Math.sin(best.a) * D, c.y + Math.tan(e) * D, c.z + Math.cos(best.a) * D); // H e WD: altezza e mezza larghezza apparenti, in radianti
}
function placeBoard(dt) {
  const xr = renderer.xr.isPresenting, m = board.mesh, cam = xr ? renderer.xr.getCamera() : camera, c = new V3().setFromMatrixPosition(cam.matrixWorld), t = new V3(); m.visible = xr ? !G.vet?.open : (G.play && G.cam === 'orbit');
  if (xr) {
    const d = new V3(0, 0, -1).transformDirection(cam.matrixWorld); d.y = 0; d.normalize(); const s = G.tr && G.tm && !['place', 'scan'].includes(G.state) && wpos(spot.group.position);
    if (s && Math.hypot(s.x - c.x, s.z - c.z) < 1.2) { const g = wpos(G.center); d.set(g.x - c.x, 0, g.z - c.z).normalize(); } // al posto pilota: fermo, verso la pista
    else if (G.bd && G.bd.dot(d) > .8) d.copy(G.bd); // altrove segue lo sguardo solo se ci si gira parecchio
    const B = G.bs; if (!B || B.c.distanceTo(c) > .3 || B.d.dot(d) < .97 || B.tm !== G.tm || B.w !== world.position.x + world.position.z + world.position.y + world.rotation.y) G.bs = { c, d: d.clone(), tm: G.tm, w: world.position.x + world.position.z + world.position.y + world.rotation.y, p: boardSpot(c, d) };
    (G.bd ??= new V3()).copy(d); t.copy(G.bs.p); if (!G.placed) { if (G.T < .1 && G.state === 'scan') return; m.position.copy(t); G.placed = true; }
  } else if (G.tm) t.copy(wpos(G.tm.start.pos)).y += .7; else return;
  m.position.lerp(t, 1 - Math.exp(-dt * 3)); m.scale.setScalar(xr ? 1.3 : 1); m.rotation.set(-Math.atan2(c.y - m.position.y, Math.hypot(c.x - m.position.x, c.z - m.position.z)), Math.atan2(c.x - m.position.x, c.z - m.position.z), 0, 'YXZ');
}
function refresh() {
  const xr = renderer.xr.isPresenting, S = G.state;
  const lv = 'Rivale: ' + LEVELS[G.level].name.toUpperCase() + (G.mode === 'duo' ? ' (2 giocatori)' : '');
  if (G.toast && performance.now() > G.toast.end) G.toast = null; if (G.toast && xr) board.message(G.toast.t, G.toast.l);
  else if (S === 'scan') board.message(G.asked === 1 ? 'SCANSIONE' : 'HOUSECARS', G.asked === 1 ? ['Segui le istruzioni del visore', 'per far conoscere la casa al gioco'] : map.saved ? ['Uso la mappa della tua casa'] : ['Prendo la mappa della casa dal Quest', 'Serve solo la prima volta'] );
  else if (S === 'place') board.message('VAI AL POSTO PILOTA', [rain.zones.length ? 'Mettiti sul cerchio giallo. Dove piove si scivola!' : 'Mettiti sul cerchio giallo: da lì vedi la pista', `${lv}   ·   stick su e giù per cambiare`, `A: parti da qui   ·   stick premuto: musica ${sound.on.musica ? 'sì' : 'no'}`, favLine()]);
  else if (S === 'think' && xr) board.message('CERCO IL PERCORSO', ['Provo a far passare la pista', 'tra i mobili e dalle porte…']);
  else if (S === 'build' || S === 'undo' || S === 'think') board.message('PISTA IN ARRIVO', xr ? (G.room.guessed ? ['Casa non rilevata: uso lo spazio davanti a te', APP ? 'Serve il permesso «Dati spaziali», poi X' : 'e non vedo i mobili. X: scansiona la casa'] : [`Mappa della casa: ${G.room.polys.length === 1 ? '1 stanza' : G.room.polys.length + ' stanze'}${S === 'build' && G.tr && G.room.polys.length > 1 ? ', pista in ' + G.tr.rooms : ''}`, G.tr?.rough && S === 'build' ? 'Mappa imprecisa: controlla gli oggetti a terra' : lv]) : ['Alza il gas prima delle curve!']);
  else if (S === 'finish' && G.play) { const w = G.winner; board.message(human(w.k) && G.mode === 'cpu' ? 'HAI VINTO!' : nameOf(w.k) + ' VINCE', [`Miglior giro ${fmt(G.slots[0].best)} s   ·   uscite di pista: ${G.slots[0].crashes}`, xr ? 'A: rivincita a corsie invertite' : 'Rivincita a corsie invertite', xr ? `B: nuova pista   ·   ${lv}` : 'oppure nuova pista', ...(xr ? [favLine()] : [])]); }
  else if (G.slots.length) { const P = G.slots.map(s => s.car.s / G.tr.lanes[s.car.lane].len); board.race(G.slots.map((s, i) => ({ name: nameOf(i), color: s.spec.a, lap: s.car.lap + 1, last: s.last, best: s.best, lead: P[i] >= P[1 - i] })), G.laps, xr ? `A riparti  ·  B nuova pista  ·  Y 1/2 giocatori  ·  tieni Y: ${G.fav ? 'togli' : 'salva'} ★` : 'Rilascia prima delle curve'); }
  const s = G.slots[0]; if (!xr) { const h = G.play && G.toast ? 'T' + G.toast.t + G.toast.l : G.play && S === 'finish' ? (human(G.winner.k) ? 'Hai vinto!' : 'Vince il rivale') : ''; if ($('msg').dataset.k !== h) { $('msg').dataset.k = h; $('msg').innerHTML = G.play && G.toast ? `<b>${G.toast.t}</b>${G.toast.l.join('<br>')}` : h && `<b>${h}</b>Miglior giro ${fmt(G.slots[0].best)} s, uscite di pista: ${G.slots[0].crashes}`; } } if (!xr && s) { $('lap').textContent = `${Math.max(0, Math.min(G.laps, s.car.lap + 1))}/${G.laps}`; $('speed').textContent = (Math.abs(s.st === 'run' ? s.car.v : 0) * 3.6 * 32).toFixed(0); $('best').textContent = fmt(s.best); $('hold').style.width = Math.min(100, (s.st === 'run' ? s.car.load : 0) * 100) + '%'; $('hold').style.background = s.car.load > .9 ? '#ff2418' : s.car.load > .7 ? '#ffc400' : '#36d36b'; $('gasfill').style.height = (s.gas || 0) * 100 + '%'; }
}
let last = 0, tick = 0;
function loop(now, frame) {
  const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, Math.max(0, raw)), xr = renderer.xr.isPresenting; if (!(xr && G.state === 'build' && G.vet?.open && !G.chosen)) G.T += dt; /* il montaggio aspetta che titolo e scelta siano chiusi */ G.time = (G.time || 0) + (G.state === 'race' || G.state === 'finish' ? dt : 0);
  if (xr && frame) { if (raw > .0127 && G.state === 'race') G.slow++; else G.slow = Math.max(0, G.slow - .5); if (G.slow > 90 && FINE.value > .6) { FINE.value = .5; G.slow = -90; } else if (G.slow > 90) { /* prima si alleggeriscono le nuvole, poi si scende a 72 immagini al secondo */ G.slow = -1e9; const s = renderer.xr.getSession(); s.supportedFrameRates?.includes?.(72) && s.updateTargetFrameRate(72).catch(() => {}); } pollXR(frame, dt); if (G.T0 !== (G.T0 = Math.floor(now / 1500)) && G.state !== 'scan') { readScan(frame); realign(); if (G.state !== 'race' && !G.busy && G.room) map.save(frame, renderer.xr.getReferenceSpace(), scan, renderer.xr.getCamera().position, G.room.floorY); } if (G.state === 'scan' && !G.busy) xrRoom(frame); } else pollFlat(dt);
  step(dt); placeBoard(dt); if (now - tick > 120) { tick = now; refresh(); const m = G.vet?.mode; G.schermo = m === 'titolo' || m === 'scelta' && G.intera ? 'titolo' : m === 'scelta' && (xr || !G.play) ? 'menu' : null; if (!m) G.intera = false; musicNow(); }
  for (const [h, g] of Object.entries(grips)) { const s = G.slots[h === 'left' && G.mode === 'duo' ? 1 : 0]; g.set(input.xr[h], s && s.st === 'run' ? s.car.load : 0); }
  { const s = G.slots[0], c = xr ? renderer.xr.getCamera() : camera; arrow.set(G.play && s && s.st === 'run' && G.cam !== 'chase' ? wpos(s.model.group.position) : null, c, s?.spec.a, now); }
  if (!xr) flatCam(dt); const vet = G.vet; if (vet?.open) { vet.tick(dt); if (xr) { vet.follow(renderer.xr.getCamera(), dt); vet.idle = (vet.idle || 0) + dt; if (G.chosen && vet.mode === 'scelta' && vet.idle > 6) vet.close(); } }
  if (sound.c) { const c = xr ? renderer.xr.getCamera() : camera, l = sound.c.listener, p = new V3().setFromMatrixPosition(c.matrixWorld), f = new V3(0, 0, -1).transformDirection(c.matrixWorld), u = new V3(0, 1, 0).transformDirection(c.matrixWorld); sound.ear = p; sound.right = new V3().crossVectors(f, u); if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } }
  fx.tick(dt, xr ? 900 : renderer.domElement.height / 2); if (!xr && vet?.mode === 'titolo') return vet.full(innerWidth, innerHeight); if (!xr && vet?.mode === 'scelta' && (!G.play || document.body.classList.contains('scelta'))) vet.card($('piatto')); renderer.render(scene, camera);
}
function step(dt) {
  spot.tick(dt); rain.show(!!G.tm && ['place', 'grid', 'race', 'finish'].includes(G.state)); rain.tick(dt); rainSound(); const { tm } = G; if (!tm) return; if (G.radius * world.scale.x > 3) aimSun(); tm.tick(G.time2 = (G.time2 || 0) + dt);
  if (G.state === 'undo') { G.T -= dt; G.U = (G.U ?? G.T) - dt * 7; tm.time = G.U; return; } G.U = undefined;
  if (G.state === 'build') {
    tm.time = G.T; while (G.next < tm.K && G.T > tm.pieces[G.next].t + FLY * .72) { const p = new V3(...tm.pieces[G.next].piv); sound.snap(wpos(p)); fx.sparks(p, 5, tv.set(0, 0, 0), .5); if (renderer.xr.isPresenting && G.next % 3 === 0) buzz(0, .2, 10); G.next++; }
    if (G.T > SPREAD + FLY + .1) { G.cones.visible = true; if (renderer.xr.isPresenting) { putCars(); G.state = 'place'; G.T = G.on = 0; } else grid(); }
  } else if (G.state === 'place') { // si parte quando il giocatore è sul posto pilota (o preme A)
    const c = wpos(spot.group.position), p = new V3().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld); G.on = Math.hypot(p.x - c.x, p.z - c.z) < .45 && !G.vet.open ? G.on + dt : 0; // prima si finisce di scegliere l'auto
     if (G.on > .7) { sound.snap(c); buzz(0, .5, 60); grid(); }
  } else if (G.state === 'grid') {
    const k = Math.min(5, Math.floor((G.T - .6) / .7) + 1); if (k > G.lit) { G.lit = k; tm.setLights(k); if (G.play) sound.light(); }
    if (G.T > G.go) { tm.setLights(5, '#1dff5a'); if (G.play) { sound.go(); buzz(0, .7, 120); if (G.mode === 'duo') buzz(1, .7, 120); } G.state = 'race'; G.time = 0; G.T = 0; }
  } else if (G.state === 'race' && G.T > 1.5) tm.setLights(0); else if (G.state === 'finish' && !G.play && G.T > 4) return newTrack();
  if (G.slots.length) { const live = G.state === 'race' || G.state === 'finish'; if (G.play) weather(dt); for (const s of G.slots) runCar(s, dt, live); G.phys.step(dt, (c, i, p) => { const v = new V3(p.x, p.y, p.z); fx.sparks(v, 4 + i * 18, c.lv, .8); sound.hit(i, wpos(v)); const s = G.slots.find(s => s.body === c); if (s && !s.tum && i > .25) { s.tum = 1; sound.tumble(wpos(v)); } if (s && human(s.k)) buzz(s.k, .3 + i * .6, 50); }); }
}
function rainSound() { // distanza dalla zona bagnata più vicina; con la pagina in mostra niente suono
  if (!G.play || !rain.group.visible || !sound.ear) return sound.rain(Infinity, 0); let d = Infinity; for (const p of rain.at) d = Math.min(d, wpos(p).distanceTo(sound.ear)); const s = G.slots[0]; sound.rain(d, s?.st === 'run' && s.car.wet ? s.car.v : 0);
}
/** La nuvoletta lavora solo in gara. */
function weather(dt) {
  if (G.state !== 'race') { if (storm.state !== 'off') storm.hide(); else if (G.state === 'place' || G.state === 'grid') storm.warm(); return; } for (const s of G.slots) s.running = s.st === 'run' && !s.done; const e = storm.tick(dt, G.tr, G.slots, G.level); if (!e) return;
  const p = wpos(storm.at); if (e === 'segno') { sound.warn(p); return; } sound.thunder(p); fx.sparks(storm.at, 40, tv.set(0, 0, 0), 1.05); fx.plume(storm.at); for (const s of e) { s.stun = STUN; s.struck = (s.struck || 0) + 1; fx.smoke(carPos(s), 4, 1.3); if (human(s.k)) buzz(s.k, .9, 220); }
}
/** La musica segue lo schermo. G.schermo: 'titolo' o 'menu' quando è aperto uno di quei due; altrimenti conta la gara. */
function musicNow() { sound.music(G.schermo || (!G.play ? null : ['grid', 'race', 'finish'].includes(G.state) ? 'gara' : 'menu')); }
/** Accende o spegne un suono e lo ricorda. */
function setSound(k, on) { sound.on[k] = +on; const b = document.querySelector(`#suoni input[name=${k}]`); if (b) b.checked = !!on; memo('suoni', JSON.stringify(sound.on)); musicNow(); }
const cp = new V3(), ct = new V3();
function flatCam(dt) {
  const s = G.slots[0]; orbit.autoRotate = !G.play; if (G.cam === 'pilot' && G.play && G.center) { orbit.enabled = false; pilotCam(); camera.lookAt(orbit.target); } else if (G.cam === 'chase' && G.play && s) { orbit.enabled = false; const g = s.model.group, up = new V3(0, 1, 0).applyQuaternion(g.quaternion), z = new V3(0, 0, 1).applyQuaternion(g.quaternion); if (s.st !== 'run') { ct.lerp(g.position, 1 - Math.exp(-dt * 6)); } else { cp.copy(g.position).addScaledVector(z, -.36).addScaledVector(up, .15).y += .04; camera.position.lerp(cp, 1 - Math.exp(-dt * 11)); ct.lerp(g.position.clone().addScaledVector(z, .14).addScaledVector(up, .03), 1 - Math.exp(-dt * 16)); } camera.lookAt(ct); } else { orbit.enabled = true; orbit.update(dt); }
}
function pilotCam() { const p = wpos(spot.group.position), c = wpos(G.center); camera.position.set(p.x, 1.6, p.z); orbit.target.copy(camera.position).lerp(c, .5); }
function camMode() { G.cam = { orbit: 'pilot', pilot: 'chase', chase: 'orbit' }[G.cam]; if (G.cam === 'orbit') { camera.position.set(2.7, 2.3, 2.9); orbit.target.set(0, .3, 0); } if (G.cam === 'pilot' && G.center) pilotCam(); resize(); }
function resize() { const w = innerWidth, h = innerHeight; if (renderer.xr.isPresenting) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = G.cam === 'pilot' && G.play ? (w < h ? 95 : 72) : w < h ? 68 : 46; camera.updateProjectionMatrix(); if (!G.play && w > 900) camera.setViewOffset(w, h, -w * .16, h * .14, w, h); else if (!G.play && w < h) camera.setViewOffset(w, h, 0, h * .14, w, h); else camera.clearViewOffset(); }
addEventListener('resize', resize);

// ---------- pagina ----------
$('ar').onclick = enterAR; $('flat').onclick = () => { G.used = []; sound.start(); G.play = true; if (innerWidth < innerHeight) G.cam = 'chase'; document.body.classList.add('play'); resize(); if (G.state === 'race' || G.state === 'finish' || G.state === 'grid') grid(); };
$('new').onclick = () => newTrack(); $('again').onclick = restart; $('star').onclick = star; $('favs').onclick = nextFav; $('cam').onclick = camMode; $('exit').onclick = () => { G.play = false; if (G.cam !== 'orbit') camera.position.set(2.7, 2.3, 2.9); orbit.target.set(0, .3, 0); G.cam = 'orbit'; sound.hush(); document.body.classList.remove('play'); resize(); };
for (const [id, d] of [['prev', -1], ['nextc', 1], ['autoprima', -1], ['autodopo', 1]]) $(id).onclick = () => swapCar(d);
{ const c = $('piatto'); let x0 = null; c.onpointerdown = e => { c.setPointerCapture(e.pointerId); x0 = e.clientX; G.vet.hold = 1; }; c.onpointermove = e => { if (x0 === null) return; G.vet.turn += (e.clientX - x0) * .011; x0 = e.clientX; }; c.onpointerup = c.onpointercancel = () => { x0 = null; if (G.vet) G.vet.hold = 0; }; } // col dito o col mouse l'auto si gira a mano
const pad = $('gas'), mv = e => { const r = pad.getBoundingClientRect(); input.touch = Math.max(0, Math.min(1, (r.bottom - 12 - e.clientY) / (r.height - 24))); }; pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); mv(e); }; pad.onpointermove = e => { if (pad.hasPointerCapture(e.pointerId)) mv(e); }; pad.onpointerup = pad.onpointercancel = () => input.touch = 0; pad.oncontextmenu = e => e.preventDefault();
navigator.xr?.isSessionSupported('immersive-ar').then(ok => { if (ok) { $('ar').hidden = false; $('hint').textContent = 'Controller in mano: poi segui il cerchio giallo a terra.'; $('flat').classList.add('second'); } }).catch(() => {});
G.step = step; G.stopLoop = () => renderer.setAnimationLoop(null); const saved = (() => { try { return JSON.parse(localStorage.suoni || '{}'); } catch { return {}; } })(); // interruttori dei suoni
for (const b of document.querySelectorAll('#suoni input')) { b.checked = saved[b.name] !== 0; sound.on[b.name] = +b.checked; b.onchange = () => setSound(b.name, b.checked); }
const VER = 22; function diary() { $('ver').textContent = `Versione ${VER}. ${memo('diario') || ''}`; } diary(); // se il browser ha in memoria una versione vecchia, passa da solo alla nuova
fetch('version.json', { cache: 'no-store' }).then(r => r.json()).then(v => { if (v.v > VER && !location.search.includes('agg=' + v.v)) location.replace('?agg=' + v.v); }).catch(() => {});
G.setLevel = setLevel; G.spot = spot; G.storm = storm; G.rain = rain; G.setSound = setSound; for (const b of document.querySelectorAll('#livello input')) { b.checked = +b.value === G.level; b.onchange = () => setLevel(+b.value); }
G.newTrack = newTrack; G.star = star; G.nextFav = nextFav; G.swapCar = swapCar; G.useCar = useCar; G.confirmCar = confirmCar; G.GARAGE = GARAGE; G.loop = loop; G.fx = fx; G.restart = restart; G.camMode = camMode; G.input = input; G.sound = sound; G.resize = resize;
favs.ready.then(() => { if (!renderer.xr.isPresenting) { favs.at(onPage()); showFav(); } }); resize(); setRoom(demo.room); renderer.setAnimationLoop(loop);
G.pick = G.car = Math.max(0, Math.min(GARAGE.length - 1, +memo('auto') || 0)); names();
Promise.all([loadCars(), initPhysics(), useCar(G.car)]).then(() => {
  const v = G.vet = new Vetrina(renderer, sound); v.label(GARAGE[G.car], G.car, GARAGE.length); v.car(GARAGE[G.car]); document.body.classList.add('ready'); if (APP) return enterAR();
  v.flat(); const go = () => { document.body.classList.remove('intro'); v.choose(); }; if (matchMedia('(prefers-reduced-motion:reduce)').matches || new URLSearchParams(location.search).has('agg')) go(); else { document.body.classList.add('intro'); startTitle(go); const sk = () => { if (!renderer.xr.isPresenting) { sound.start(); skipTitle(); } }; addEventListener('pointerdown', sk); addEventListener('keydown', sk); }
  newTrack(+new URLSearchParams(location.search).get('seed') || undefined); }).catch(e => { $('hint').textContent = 'Caricamento non riuscito: ' + e.message; });
