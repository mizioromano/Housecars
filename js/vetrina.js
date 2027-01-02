// Titolo iniziale e scelta dell'auto: un piccolo palco in 3D. In AR sta nella stanza davanti al giocatore, sulla pagina ha una scena e una luce sue.
import * as THREE from 'three';
import { A, skin } from './arte.js?v=16';
import { CarModel, TIPO } from './cars.js?v=16';

const V3 = THREE.Vector3, F = '"Arial Black","Roboto Black",Roboto,Arial,sans-serif', clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), out = t => 1 - (1 - t) ** 3, back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const LX = [-.5928, -.4332, -.2776, -.1303, .0121, .1592, .3052, .4511, .5959], LY = .222, LZ = -.10; // posto di ogni lettera, da tools/blender/titolo.py
const T0 = .25, DL = .13, FLY = .5, TC = 1.75, TN = 2.75, END = 6.2; // tempi del titolo: lettere, auto, neon, fine
const std = o => new THREE.MeshStandardMaterial(o);

/** Riflessi da studio fotografico: soffitto luminoso e due pareti di luce, così vernice e cromature si leggono bene. */
function studio(renderer) {
  const s = new THREE.Scene(), add = (c, k, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: '#3a3f47', side: THREE.BackSide })));
  add('#fff4e6', 7, 7, 3.4, [0, 7, 1]); add('#ffffff', 5, 1.5, 7, [-7, 2.4, 3]); add('#cfe2ff', 4, 1.3, 7, [7, 2.2, -1]); add('#ffe2bd', 3.5, 6, .7, [0, 1.6, 8]); add('#dfe8ff', 3, 6, 1, [0, 3, -8]); add('#15161a', 1, 18, 18, [0, -6, 0]);
  const t = new THREE.PMREMGenerator(renderer).fromScene(s, .015).texture; s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
}
function alone(col, edge = 0) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, edge, 64, 64, 64); g.addColorStop(0, col + '1)'); g.addColorStop(.45, col + '.42)'); g.addColorStop(1, col + '0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }

function fade() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 20, 128, 128, 126); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); }

export class Vetrina {
  constructor(renderer, sound) {
    this.renderer = renderer; this.sound = sound; this.mode = null; this.t = 0; this.turn = .7; this.cam = new THREE.PerspectiveCamera(30, 1.6, .02, 30);
    this.env = studio(renderer); const root = this.root = new THREE.Group(); root.visible = false;
    // scena per la pagina; in AR il palco passa nella scena del gioco
    const s = this.scene = new THREE.Scene(), L = (c, k, x, y, z) => { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); s.add(l); return l; }; s.environment = this.env; s.environmentIntensity = .85; s.background = new THREE.Color('#0d0e11'); s.add(root);
    const fl = this.floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1a1c21', roughness: .5, envMapIntensity: .5, transparent: true, alphaMap: fade() })); fl.receiveShadow = true; fl.position.y = -.05; s.add(fl);
    const k = L('#fff2e0', 3.3, .8, 2.2, 1.5); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -.0005; k.shadow.normalBias = .003; k.shadow.radius = 4; Object.assign(k.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .3, far: 6 }); L('#a9c6ff', 1.3, -2, 1.1, -1.4);
    this.stage(); this.sign();
  }
  mat(o) { const m = std({ ...o, envMap: this.env }); m.envMapIntensity = o.envMapIntensity ?? 1; return m; }

  // ---------- scelta ----------
  stage() {
    const g = this.pick = new THREE.Group(); this.root.add(g); g.visible = false; const d = this.disk = new THREE.Group(); g.add(d); const add = (geo, m, y, p = g) => { const o = new THREE.Mesh(geo, m); o.position.y = y; p.add(o); return o; };
    const top = add(new THREE.CylinderGeometry(.088, .088, .004, 96), this.mat({ color: '#1b1d22', roughness: .28, metalness: .6 }), -.002, d); top.receiveShadow = true;
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, n = add(new THREE.BoxGeometry(.0009, .0004, i % 6 ? .004 : .009), this.mat({ color: '#d9dce2', roughness: .4, metalness: 1 }), .0001, d); n.position.x = Math.sin(a) * .0815; n.position.z = Math.cos(a) * .0815; n.rotation.y = a; }
    add(new THREE.TorusGeometry(.0885, .0021, 14, 110).rotateX(Math.PI / 2), this.mat({ color: '#eceef2', roughness: .07, metalness: 1 }), -.0012); add(new THREE.CylinderGeometry(.092, .097, .009, 96), this.mat({ color: '#101114', roughness: .35, metalness: .3 }), -.0085);
    add(new THREE.TorusGeometry(.0935, .0009, 8, 110).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb43c', toneMapped: false }), -.0042);
    this.shade = add(new THREE.PlaneGeometry(.098, .180).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: alone('rgba(0,0,0,', 18), transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), .0002, d);
    const c = this.c = document.createElement('canvas'); c.width = 1024; c.height = 300; this.x = c.getContext('2d'); this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(.170, .0498), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false })); this.plate.position.set(0, -.041, .098); this.plate.rotation.x = -.42; g.add(this.plate);
  }
  label(spec, i, n) {
    const k = spec.name + i, x = this.x; if (k === this.key) return; this.key = k; x.clearRect(0, 0, 1024, 300); x.fillStyle = '#121318'; x.beginPath(); x.roundRect(6, 6, 1012, 288, 40); x.fill(); x.lineWidth = 8; x.strokeStyle = '#ffd400'; x.stroke();
    const t = (s, X, Y, z, c, al = 'center', w = 800) => { x.font = `900 ${z}px ${F}`; x.textAlign = al; x.fillStyle = c; x.fillText(s, X, Y, w); }; t(spec.name.toUpperCase(), 512, 98, 66, '#ffd400'); t(`${TIPO[spec.model]}   ·   ${i + 1} di ${n}`, 512, 164, 38, '#f3efe4'); t('Stick: cambia auto   ·   Grilletto: scegli questa', 512, 244, 34, '#9fd0ff', 'center', 940);
    for (const [X, s] of [[62, -1], [962, 1]]) { x.fillStyle = '#ffd400'; x.beginPath(); x.moveTo(X + s * 24, 84); x.lineTo(X - s * 18, 50); x.lineTo(X - s * 18, 118); x.fill(); } this.tex.needsUpdate = true;
  }
  /** Mostra un'auto sul piatto (il suo modello dev'essere già caricato). */
  car(spec) {
    if (this.spec === spec) return; this.drop(); this.spec = spec; const m = this.model = new CarModel(spec); this.dress(m); m.body.traverse(o => { if (o.isMesh && !o.material.transparent && o.material.colorWrite) o.castShadow = o.receiveShadow = true; }); this.place(); this.tl = 0;
  }
  dress(m) { m.group.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.envMap = this.env; o.material.envMapIntensity *= .85; } }); m.steer = .28; m.spin(0, 0); }
  place() { const m = this.model; if (!m) return; if (m.brake) m.brake.emissiveIntensity = .6; if (this.mode === 'titolo') { this.show.add(m.group); m.group.scale.setScalar(3); m.steer = 0; m.spin(0, 0); } else { this.disk.add(m.group); m.group.scale.setScalar(1); m.group.position.set(0, 0, 0); m.group.rotation.set(0, 0, 0); m.steer = .28; m.spin(0, 0); } }
  drop() { this.model?.dispose(); this.model = this.spec = null; }

  // ---------- titolo ----------
  sign() {
    const g = this.show = new THREE.Group(), T = A.titolo; this.root.add(g); g.visible = false; const cr = this.mat({ color: '#eef0f3', roughness: .10, metalness: 1, envMapIntensity: 1.15 }), red = new THREE.MeshPhysicalMaterial({ color: '#b30d08', roughness: .3, clearcoat: 1, clearcoatRoughness: .05, envMap: this.env }), add = (n, m, p = g) => { const o = new THREE.Mesh(T[n], m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const base = this.base = new THREE.Group(); g.add(base); add('mensola', this.mat({ color: '#0c0d0f', roughness: .42 }), base); add('cromo', cr, base); add('cordoloR', this.mat({ color: '#b5120c', roughness: .4 }), base); add('cordoloB', this.mat({ color: '#e9e6dc', roughness: .4 }), base); const halo = alone('rgba(255,120,40,');
    this.letters = LX.map((x, i) => {
      const q = new THREE.Group(); g.add(q); add('bordo' + i, cr, q); add('faccia' + i, red, q); const n = std({ color: '#3a2a20', roughness: .3, emissive: '#ff8a2a', emissiveIntensity: 0 }), t = add('neon' + i, n, q); t.castShadow = false;
      const h = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ map: halo, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); h.position.set(0, .068, .035); q.add(h); return { q, n, h, x, r: [Math.sin(i * 9.1), Math.cos(i * 5.3)], on: TN + .07 * ((i * 4) % 9) };
    });
    this.sh2 = new THREE.Mesh(new THREE.PlaneGeometry(.29, .53).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.shade.material.map, transparent: true, opacity: .8, depthWrite: false })); g.add(this.sh2);
  }
  pose(t) {
    const { letters, base, model, show } = this, s0 = out(clamp(t / .35)), bye = clamp((t - END + .35) / .35); show.scale.setScalar((1 - bye * bye) * (.6 + .4 * s0) + .0001); base.scale.set(s0, 1, 1); let snaps = 0;
    letters.forEach((l, i) => {
      const u = clamp((t - T0 - i * DL) / FLY), e = back(u); if (u >= 1) snaps++; l.q.visible = u > 0; l.q.position.set(l.x + (1 - e) * l.r[0] * .6, LY + (1 - e) * (.45 + .2 * l.r[1]), LZ + (1 - e) * 1.0); l.q.rotation.set((1 - e) * 1.9 * l.r[1], (1 - e) * 2.4 * l.r[0], 0);
      const a = t - l.on, on = a < 0 ? 0 : a < .5 ? (Math.sin(a * 71 + i * 3) + Math.sin(a * 43 + i) > .1 ? 1 : .12) : 1 - .05 * Math.sin(t * 5 + i); l.n.emissiveIntensity = on * 3.4; l.h.material.opacity = on * .34;
    });
    if (model) { // l'auto arriva lanciata da sinistra, atterra sulla pista e si ferma di traverso
      const u = clamp((t - TC) / 1.15), e = 1 - (1 - u) ** 2.4, x = -2.7 + 2.78 * e, y = x < -.62 ? .30 * Math.max(0, Math.sin(Math.PI * clamp((x + 2.7) / 2.08, .25, 1))) : .018 * Math.abs(Math.sin((x + .62) * 9)) * Math.exp(-(x + .62) * 5), k = clamp((u - .55) / .45), d = k * k * (3 - 2 * k), g = model.group;
      g.visible = u > 0; g.position.set(x, y + .003, .005); g.rotation.set(x < -.62 ? -.16 * Math.cos(Math.PI * clamp((x + 2.7) / 2.08)) : 0, Math.PI / 2 - d * .95 - Math.sin(Math.PI * k) * .25, 0, 'YXZ'); model.steer = .35 * Math.sin(Math.PI * k) - .2 * d; model.spin((1 - u) * 6, .016); this.sh2.visible = x > -.66; this.sh2.position.set(x, .0035, .005); this.sh2.rotation.y = g.rotation.y;
      if (model.brake) model.brake.emissiveIntensity = u > .5 ? 5 : .6;
      if (u > 0 && !this.hitL && x > -.62) { this.hitL = 1; this.sound.hit(.35); this.sound.play('stridio', { vol: .5, rate: .9, dur: .8 }); }
    }
    if (snaps > (this.sn || 0)) { this.sn = snaps; this.sound.snap(); } if (t > TN && !this.zz) { this.zz = 1; this.sound.light(); }
  }

  // ---------- stati ----------
  /** Il titolo: dura pochi secondi, poi chiama end. Si può saltare con skip(). */
  title(end) { this.mode = 'titolo'; this.t = 0; this.sn = this.hitL = this.zz = 0; this.end = end; this.root.visible = this.show.visible = true; this.pick.visible = false; this.place(); this.pose(0); this.sound.music?.('titolo'); }
  skip() { if (this.mode === 'titolo' && this.t > .5) this.t = Math.max(this.t, END - .35); }
  choose() { if (this.mode === 'scelta') return; this.mode = 'scelta'; this.t = 0; this.root.visible = this.pick.visible = true; this.show.visible = false; this.place(); this.sound.music?.('menu'); }
  close() { this.mode = null; this.root.visible = false; this.at = null; this.sound.music?.(null); }
  get open() { return !!this.mode; }
  tick(dt) {
    if (!this.mode) return; this.t += dt; if (this.mode === 'titolo') { this.pose(this.t); if (this.t >= END) { const e = this.end; this.end = null; this.show.visible = false; this.mode = null; e?.(); } return; }
    if (!this.hold) this.turn += dt * .55; this.disk.rotation.y = this.turn; const k = out(clamp(this.t / .4)); this.tl = (this.tl || 0) + dt; this.pick.scale.setScalar(this.size * (.3 + .7 * k));
    if (this.model) { const u = clamp(this.tl / .38), b = u < .6 ? (1 - (u / .6) ** 2) * .035 : .0035 * Math.sin(Math.PI * (u - .6) / .4); this.model.group.position.y = b; this.shade.material.opacity = .85 * (1 - b * 18); }
  }
  size = 1;
  /** In AR: davanti al giocatore, fermo; si sposta solo se ci si gira o ci si allontana parecchio. */
  follow(cam, dt) {
    const c = new V3().setFromMatrixPosition(cam.matrixWorld), d = new V3(0, 0, -1).transformDirection(cam.matrixWorld); d.y = 0; if (d.lengthSq() < .01) return; d.normalize(); const big = this.mode === 'titolo', D = big ? 1.9 : 1.35, a = this.at;
    this.size = 3.7; if (!a || a.big !== big || a.d.dot(d) < .70 || a.c.distanceTo(c) > .6) { const old = a && !big && a.d.dot(d) > .70 && a.c.distanceTo(c) < .6; this.at = { c, d: old ? a.d : d, big }; }
    const p = this.at.c.clone().addScaledVector(this.at.d, D); p.y = c.y - (big ? .25 : .27); if (!a) this.root.position.copy(p); else this.root.position.lerp(p, 1 - Math.exp(-dt * 4)); const e = this.root.position; this.root.rotation.set(0, Math.atan2(c.x - e.x, c.z - e.z), 0); this.root.scale.setScalar(big ? 1.15 : 1);
  }
  // ---------- pagina ----------
  flat() { if (this.root.parent !== this.scene) this.scene.add(this.root); this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0); this.root.scale.setScalar(1); this.plate.visible = false; this.size = 3.7; }
  xr(scene) { if (this.root.parent !== scene) scene.add(this.root); this.plate.visible = true; }
  /** Il titolo a tutto schermo. */
  full(w, h) { const c = this.cam, a = w / h, t = this.t; c.aspect = a; c.fov = 28; const D = Math.max(1.72 / 2 / Math.tan(14 * Math.PI / 180) / a, 1.5) * (1.10 - .10 * out(clamp(t / 4))); c.position.set(Math.sin(-.28 + t * .05) * D, .30 + .05 * D, Math.cos(-.28 + t * .05) * D); c.lookAt(0, .155, 0); c.updateProjectionMatrix(); this.renderer.render(this.scene, c); }
  /** Disegna l'auto che gira e la copia nel riquadro della pagina. */
  card(cv) {
    const r = this.renderer, q = r.getPixelRatio(), b = cv.getBoundingClientRect(), g = r.domElement, W = Math.min(g.width, Math.round(b.width * q)), H = Math.min(g.height, Math.round(b.height * q)); if (W < 8 || H < 8) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const c = this.cam; c.aspect = W / H; c.fov = 24; const D = Math.max(1.28, .60 / 2 / Math.tan(12 * Math.PI / 180) / c.aspect); c.position.set(0, .05 + .33 * D, .944 * D); c.lookAt(0, .05, 0); c.updateProjectionMatrix();
    r.setViewport(0, 0, W / q, H / q); r.setScissor(0, 0, W / q, H / q); r.setScissorTest(true); r.render(this.scene, c); r.setScissorTest(false); r.setViewport(0, 0, g.width / q, g.height / q); cv.getContext('2d').drawImage(g, 0, g.height - H, W, H, 0, 0, W, H);
  }
}
