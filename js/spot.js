// Il posto pilota (cerchio a terra con impronte, freccia e colonna di luce) e la freccia che indica la propria auto da lontano.
import * as THREE from 'three';
const F = '"Arial Black","Roboto Black",Roboto,Arial,sans-serif', canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const flat = (map, o = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, ...o });
export class PilotSpot {
  constructor() {
    const g = this.group = new THREE.Group(); g.visible = false; this.t = 0; this.k = 1;
    const foot = (x, X, s) => { x.save(); x.translate(X, 270); x.rotate(s * .12); x.beginPath(); x.ellipse(0, -30, 27, 46, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(-s * 3, 48, 21, 27, 0, 0, 7); x.fill(); x.restore(); };
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(.72, .72).rotateX(-Math.PI / 2), flat(canvas(512, 512, x => { // il lato alto del disegno guarda la pista
      x.fillStyle = 'rgba(23,18,12,.78)'; x.beginPath(); x.arc(256, 270, 200, 0, 7); x.fill(); x.lineWidth = 24; x.strokeStyle = '#ffd400'; x.stroke(); x.fillStyle = '#ffd400'; x.beginPath(); x.moveTo(256, 4); x.lineTo(316, 84); x.lineTo(196, 84); x.fill(); foot(x, 212, -1); foot(x, 300, 1);
      x.font = `900 34px ${F}`; x.textAlign = 'center'; x.fillText('PILOTA', 256, 412); }))); this.disc.position.y = .006;
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, 1.5, 40, 1, true), flat(canvas(4, 128, x => { const q = x.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,212,0,0)'); q.addColorStop(1, 'rgba(255,212,0,.75)'); x.fillStyle = q; x.fillRect(0, 0, 4, 128); }), { side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.beam.position.y = .76;
    this.sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvas(512, 128, x => { x.fillStyle = '#d8160f'; x.beginPath(); x.roundRect(4, 4, 504, 120, 28); x.fill(); x.lineWidth = 8; x.strokeStyle = '#ffd400'; x.stroke(); x.fillStyle = '#fff'; x.font = `900 58px ${F}`; x.textAlign = 'center'; x.fillText('POSTO PILOTA', 256, 85, 470); }), toneMapped: false, depthTest: false, transparent: true })); this.sign.scale.set(.52, .13, 1); this.sign.position.y = 1.62; this.sign.renderOrder = 20;
    g.add(this.disc, this.beam, this.sign);
  }
  /** La pista può essere in scala: il posto resta a grandezza vera e segue la pista se la si sposta. */
  place(tr, center) { const g = this.group, k = tr.scale; g.position.set(tr.pilot[0] / k, 0, tr.pilot[1] / k); g.scale.setScalar(1 / k); g.rotation.y = Math.atan2(-(center.x - g.position.x), -(center.z - g.position.z)); g.visible = true; this.on = true; }
  dim() { this.on = false; }
  hide() { this.group.visible = false; }
  tick(dt) { if (!this.group.visible) return; this.t += dt; this.k += ((this.on ? 1 : 0) - this.k) * Math.min(1, dt * 4); this.beam.visible = this.sign.visible = this.k > .03; this.beam.material.opacity = this.k * (.75 + Math.sin(this.t * 4) * .25); this.sign.material.opacity = this.k; this.disc.material.opacity = .45 + .55 * this.k; }
}
/** Freccia sopra l'auto del giocatore: si vede anche attraverso i muri, quando la pista passa in un'altra stanza. */
export class CarArrow {
  constructor() { this.mesh = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.1, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, toneMapped: false })); this.mesh.renderOrder = 19; this.mesh.visible = false; this.c = new THREE.Vector3(); }
  set(p, cam, color, now) { const m = this.mesh; if (!p) { m.visible = false; return; } const d = this.c.setFromMatrixPosition(cam.matrixWorld).distanceTo(p); m.visible = d > 2.2; if (!m.visible) return; const s = d * .013; m.scale.setScalar(s); m.position.copy(p); m.position.y += .07 + s * (1 + Math.sin(now / 160) * .25); m.material.color.set(color); }
}
