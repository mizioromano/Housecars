import * as THREE from 'three';
import { A, skin } from './arte.js?v=22';
const F = '"Arial Black","Roboto Black",Roboto,Arial,sans-serif';
export const fmt = t => t == null || !isFinite(t) ? '–' : t.toFixed(2).replace('.', ',');
export class Board {
  constructor() {
    const c = this.c = document.createElement('canvas'); c.width = 1024; c.height = 440; this.x = c.getContext('2d'); this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(.66, .2836), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, toneMapped: false })); this.key = '';
  }
  frame(col = '#d8160f') { const x = this.x; x.clearRect(0, 0, 1024, 440); x.fillStyle = '#121318'; x.beginPath(); x.roundRect(6, 6, 1012, 428, 34); x.fill(); x.lineWidth = 10; x.strokeStyle = col; x.stroke(); }
  text(s, X, Y, size, col = '#fff', al = 'left', w = 960) { const x = this.x; x.font = `900 ${size}px ${F}`; x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillStyle = col; if (!s.includes('★')) return x.fillText(s, X, Y, w);
    // la stella si disegna: nel carattere dell'app per Quest può mancare
    const P = s.split('★'), d = size * .86, W = P.map(q => x.measureText(q).width), tot = W.reduce((a, b) => a + b, 0) + d * (P.length - 1), k = Math.min(1, w / tot); x.save(); x.translate(X, Y); x.scale(k, 1); x.textAlign = 'left';
    let u = al === 'center' ? -tot / 2 : al === 'right' ? -tot : 0; P.forEach((q, i) => { x.fillText(q, u, 0); u += W[i]; if (i === P.length - 1) return; x.beginPath(); for (let j = 0; j < 10; j++) { const r = d * (j % 2 ? .2 : .48), a = j * Math.PI / 5; x.lineTo(u + d / 2 + Math.sin(a) * r, -size * .34 - Math.cos(a) * r); } x.closePath(); x.fill(); u += d; }); x.restore();
  }
  message(title, lines, col = '#ffd400') { const k = title + lines.join('|') + col; if (k === this.key) return; this.key = k; this.frame(); this.text(title, 512, 108, 74, col, 'center'); lines.forEach((l, i) => this.text(l, 512, 186 + i * 58, 38, '#f3efe4', 'center')); this.t.needsUpdate = true; }
  race(rows, laps, foot) {
    const k = JSON.stringify([rows, foot]); if (k === this.key) return; this.key = k; this.frame();
    this.text('GIRO', 50, 62, 28, '#9aa0ad'); this.text('ULTIMO', 690, 62, 28, '#9aa0ad', 'right'); this.text('MIGLIORE', 970, 62, 28, '#9aa0ad', 'right');
    rows.forEach((r, i) => { const y = 148 + i * 112; this.x.fillStyle = r.color; this.x.fillRect(50, y - 62, 14, 74); this.text(`${Math.max(0, Math.min(laps, r.lap))}/${laps}`, 82, y, 66, '#fff'); this.text(r.name, 290, y - 6, 38, r.lead ? '#ffd400' : '#cfd3dc', 'left', 230); this.text(fmt(r.last), 690, y, 54, '#fff', 'right'); this.text(fmt(r.best), 970, y, 54, '#ffd400', 'right'); });
    this.text(foot, 512, 398, 32, '#f3efe4', 'center'); this.t.needsUpdate = true;
  }
}

/** Il comando a pistola modellato in Blender: il grilletto segue il dito, il pomello scende premendo la molla; sopra, un quadrante con gas e tenuta. */
export class Grip {
  constructor(color) {
    const g = this.group = new THREE.Group(), { g: G, t } = A.comando, m = new THREE.MeshStandardMaterial({ ...skin(t), envMapIntensity: 1.5 }), d = new THREE.MeshStandardMaterial({ color: '#15161a', roughness: .5 }), w = new THREE.MeshStandardMaterial({ color, roughness: .35 });
    const add = (geo, mat, p = g) => { const o = new THREE.Mesh(geo, mat); p.add(o); return o; };
    const gun = this.gun = new THREE.Group(); gun.position.set(0, -.004, -.002); gun.rotation.y = Math.PI; g.add(gun); // dal modello (canna verso +z) all'impugnatura del visore (canna verso -z)
    add(G.corpo, m, gun); this.trig = add(G.grilletto, m, gun); this.trig.position.set(0, .0155, .016); this.knob = add(G.pomello, m, gun); this.coil = add(G.molla, m, gun); this.knob.position.set(0, TOP, .0235); this.coil.position.copy(this.knob.position);
    const h = this.hud = new THREE.Group(); h.position.set(0, .0545, -.014); h.scale.setScalar(.82); gun.add(h); add(new THREE.CylinderGeometry(.0035, .0045, .012, 14).translate(0, .0465, -.0155), d, gun); h.rotation.set(-Math.PI / 2 + .55, 0, Math.PI, 'YXZ'); add(new THREE.CylinderGeometry(.0235, .0205, .007, 48).rotateX(Math.PI / 2).translate(0, 0, -.0042), d, h); add(new THREE.TorusGeometry(.0229, .0015, 12, 56), w, h);
    const arc = (r, c) => { const geo = () => new THREE.RingGeometry(r, r + .005, 60, 1, -Math.PI * .25, Math.PI * 1.5), f = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); add(geo(), new THREE.MeshBasicMaterial({ color: '#3b3d46' }), h).position.z = .0004; const q = add(geo(), f, h); q.position.z = .0009; q.scale.x = -1; f.side = THREE.DoubleSide; return q; };
    this.gas = arc(.0150, '#3aa0ff'); this.hold = arc(.0080, '#36d36b');
  }
  set(gas, load) {
    this.trig.rotation.x = gas * .3; this.knob.position.y = TOP - gas * .006; this.coil.scale.y = 1 - gas * .45; const l = Math.min(1, load), part = (q, v) => q.geometry.setDrawRange(0, Math.round(60 * v) * 6); part(this.gas, gas); part(this.hold, l);
    this.hold.material.color.set(l > .9 ? '#ff2418' : l > .7 ? '#ffc400' : '#36d36b');
  }
}
const TOP = .043;
