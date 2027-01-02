// La nuvoletta dispettosa: gira sopra la pista, segna dove colpirà e poi lancia il fulmine. Chi è nel segno resta senza corrente per un attimo.
// Bagliori piccoli e morbidi: niente lampi a tutto campo, che nel visore danno fastidio.
import * as THREE from 'three';
export const STORM = [{ every: 15, warn: 2, dodge: .3 }, { every: 10, warn: 1.7, dodge: .55 }, { every: 6.5, warn: 1.4, dodge: .8 }]; // Facile, Media, Difficile: pausa tra i colpi, preavviso, quanto spesso il rivale schiva
export const ZONE = .3, STUN = .9; // mezza lunghezza del tratto colpito (m di pista), secondi senza corrente
const SEG = 10, R = new THREE.Vector3(), N = new THREE.Vector3(), V = THREE.Vector3, UP = new V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wrap = (d, L) => ((d % L) + L * 1.5) % L - L / 2;
/** Punto della pista adatto al colpo: in piano, mai in salita ripida, nel giro della morte o subito prima (senza corrente si cadrebbe per forza). Ritorna l'indice o -1. */
export function target(tr, i) { const far = Math.ceil(1.4 / tr.ds), free = j => { for (let k = 0; k < far; k++) if (tr.loop[(j + k) % tr.n]) return false; return true; }; for (let k = 0; k < tr.n; k++) { const j = (i + k) % tr.n; if (tr.U[j * 3 + 1] > .85 && Math.abs(tr.lanes[0].T[j * 3 + 1]) < .25 && free(j)) return j; } return -1; }
/** Dove sarà l'auto tra t secondi se continua col suo passo: rallenta nelle curve come sta facendo ora. Ritorna l'indice del campione. */
export function reach(car, t) { const l = car.track.lanes[car.lane], n = car.track.n; let i = car.i; const k = Math.max(.5, Math.min(1.25, car.v / Math.max(.3, l.vRef[i]))); while (t > 0) { t -= (l.s[i + 1] - l.s[i]) / Math.max(.3, l.vRef[i] * k); i = (i + 1) % n; } return i; }
/** L'auto sta nel tratto che verrà colpito? */
export const inZone = (car, j) => { const l = car.track.lanes[car.lane]; return Math.abs(wrap(car.s - l.s[j], l.len)) < ZONE; };
/** Ci starà tra t secondi? */
const headed = (car, j, t) => { const l = car.track.lanes[car.lane]; return Math.abs(wrap(l.s[reach(car, t)] - l.s[j], l.len)) < ZONE * 1.6; };

export class Storm {
  constructor() {
    const g = this.group = new THREE.Group(); g.visible = false; this.state = 'off'; this.pos = new V(); this.at = new V();
    this.mat = new THREE.MeshStandardMaterial({ color: '#e9eef6', roughness: 1, emissive: '#7f9dff', emissiveIntensity: 0 }); const ball = new THREE.SphereGeometry(1, 20, 14);
    const P = [[0, 0, 0, .075], [.075, -.008, .01, .055], [-.078, -.01, -.006, .052], [.032, .042, -.008, .052], [-.034, .034, .012, .047], [.118, -.02, 0, .034], [-.118, -.022, .004, .033], [0, -.014, .046, .046]];
    this.cloud = new THREE.InstancedMesh(ball, this.mat, P.length); P.forEach(([x, y, z, r], i) => this.cloud.setMatrixAt(i, new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion(), new V(r, r * .82, r)))); this.cloud.castShadow = true; this.cloud.frustumCulled = false;
    const glow = (o = {}) => ({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...o });
    this.mark = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(glow({ color: '#ffd400' }))); this.shut = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 40).rotateX(-Math.PI / 2), this.mark.material);
    this.mark.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 6 * 3), 3)); this.mark.frustumCulled = false;
    this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(glow({ color: '#cfe0ff', blending: THREE.AdditiveBlending }))); this.bolt.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 9 * 6 * 3), 3)); this.bolt.frustumCulled = false;
    g.add(this.cloud, this.mark, this.shut, this.bolt); this.hide();
  }
  hide() { this.group.visible = false; this.state = 'off'; this.mark.visible = this.shut.visible = this.bolt.visible = false; this.t = 0; }
  /** Striscia gialla sul tratto che verrà colpito: ciò che si vede è ciò che conta. */
  paint(tr, j) {
    const A = this.mark.geometry.attributes.position, p = new V(), m = Math.max(2, Math.round(2 * ZONE / tr.ds / SEG)), on = Math.ceil(m * .55), at = (q, side) => { const i = ((j + q - (m * SEG >> 1)) % tr.n + tr.n) % tr.n, a = i * 3; return p.fromArray(tr.pos, a).addScaledVector(R.fromArray(tr.R, a), side * .076).addScaledVector(N.fromArray(tr.U, a), .0045); }; let k = 0;
    for (let i = 0; i < SEG; i++) for (const [q, side] of [[0, -1], [on, 1], [0, 1], [0, -1], [on, -1], [on, 1]]) { at(i * m + q, side); A.setXYZ(k++, p.x, p.y, p.z); } A.needsUpdate = true;
  }
  /** Saetta a zig zag dalla nuvola alla pista: due nastri incrociati, così si vede da ogni lato. */
  draw() {
    const a = this.pos, b = this.at, N = 9, pts = Array.from({ length: N + 1 }, (_, i) => new V().lerpVectors(a, b, i / N).add(i && i < N ? new V(rnd(-.03, .03), 0, rnd(-.03, .03)) : new V())), A = this.bolt.geometry.attributes.position, w = .0045; let k = 0;
    for (const s of [new V(w, 0, 0), new V(0, 0, w)]) for (let i = 0; i < N; i++) for (const [p, q] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) { const t = 1 - p / N * .55; A.setXYZ(k++, pts[p].x + s.x * q * t, pts[p].y, pts[p].z + s.z * q * t); }
    A.needsUpdate = true;
  }
  /** cars: [{car, running}]. Ritorna 'segno' quando appare il segno, oppure l'elenco delle auto colpite quando cade il fulmine. */
  tick(dt, tr, cars, level) {
    const L = STORM[level], up = .34; this.t += dt; this.left = L.warn - this.t; let out = null;
    if (this.state === 'off') { this.group.visible = true; this.state = 'calma'; this.t = 0; this.wait = rnd(4, 6); this.j = target(tr, Math.floor(Math.random() * tr.n)); this.pos.fromArray(tr.pos, Math.max(0, this.j) * 3).y += up + .25; this.go = this.pos.clone(); this.turn = 0; }
    if (this.state === 'calma') {
      if ((this.turn -= dt) < 0) { this.turn = rnd(2, 4); const j = Math.floor(Math.random() * tr.n); this.go.fromArray(tr.pos, j * 3).y += up + .05; }
      if (this.t > this.wait) {
        const on = cars.filter(c => c.running && c.car.v > .5), c = on[Math.floor(Math.random() * on.length)]?.car; // mira dove sarà una delle auto se tiene il passo: basta cambiare andatura
        if (c) { const j = target(tr, reach(c, L.warn * rnd(.95, 1.05)));
          if (j >= 0) { this.j = j; this.at.fromArray(tr.pos, j * 3); const n = new V().fromArray(tr.U, j * 3); this.at.addScaledVector(n, .006); this.paint(tr, j); this.shut.quaternion.setFromUnitVectors(UP, n); this.shut.position.copy(this.at); this.go.copy(this.at).y += up; this.state = 'segno'; this.t = 0; out = 'segno'; for (const c of cars) c.dodge = Math.random() < L.dodge; } }
      }
    } else if (this.state === 'segno' && this.t >= L.warn) { this.state = 'colpo'; this.t = 0; this.pos.copy(this.go); this.draw(); this.frame = 0; out = cars.filter(c => c.running && inZone(c.car, this.j)); }
    else if (this.state === 'colpo' && this.t > .32) { this.state = 'calma'; this.t = 0; this.wait = L.every * rnd(.75, 1.25); this.turn = 0; }
    const warn = this.state === 'segno', hit = this.state === 'colpo', k = warn ? this.t / L.warn : 0; if (hit && Math.floor(this.t / .09) !== this.frame) { this.frame = Math.floor(this.t / .09); this.draw(); }
    this.pos.lerp(this.go, 1 - Math.exp(-dt * (warn ? 3.5 : .9))); this.cloud.position.copy(this.pos); this.cloud.position.y += Math.sin(performance.now() / 700) * .008;
    this.mark.visible = warn || hit; this.shut.visible = warn; this.shut.scale.setScalar(.1 + .16 * (1 - k)); this.mark.material.opacity = hit ? 1 - this.t / .32 : .65 + .35 * k;
    this.bolt.visible = hit; this.bolt.material.opacity = hit ? .9 * (1 - this.t / .36) : 0; const dark = warn || hit ? 1 : 0; this.dark = (this.dark || 0) + (dark - (this.dark || 0)) * Math.min(1, dt * 5); this.mat.color.setRGB(.9 - .76 * this.dark, .93 - .77 * this.dark, .97 - .72 * this.dark); this.mat.emissiveIntensity = hit ? .5 * (1 - this.t / .32) : 0;
    return out;
  }
  /** Il rivale che ha visto il segno alza il gas se ci finirebbe dentro. */
  care(c) { return this.state === 'segno' && c.dodge && headed(c.car, this.j, Math.max(0, this.left)) ? .25 : 1; }
}
