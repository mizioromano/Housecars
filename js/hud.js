import * as THREE from 'three';
const F = '"Arial Black","Roboto Black",Roboto,Arial,sans-serif';
export const fmt = t => t == null || !isFinite(t) ? '–' : t.toFixed(2).replace('.', ',');
export class Board {
  constructor() {
    const c = this.c = document.createElement('canvas'); c.width = 1024; c.height = 440; this.x = c.getContext('2d'); this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(.66, .2836), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, toneMapped: false })); this.key = '';
  }
  frame(col = '#d8160f') { const x = this.x; x.clearRect(0, 0, 1024, 440); x.fillStyle = '#121318'; x.beginPath(); x.roundRect(6, 6, 1012, 428, 34); x.fill(); x.lineWidth = 10; x.strokeStyle = col; x.stroke(); }
  text(s, X, Y, size, col = '#fff', al = 'left', w = 960) { const x = this.x; x.font = `900 ${size}px ${F}`; x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillStyle = col; x.fillText(s, X, Y, w); }
  message(title, lines, col = '#ffd400') { const k = title + lines.join('|') + col; if (k === this.key) return; this.key = k; this.frame(); this.text(title, 512, 108, 74, col, 'center'); lines.forEach((l, i) => this.text(l, 512, 186 + i * 58, 38, '#f3efe4', 'center')); this.t.needsUpdate = true; }
  race(rows, laps, foot) {
    const k = JSON.stringify([rows, foot]); if (k === this.key) return; this.key = k; this.frame();
    this.text('GIRO', 50, 62, 28, '#9aa0ad'); this.text('ULTIMO', 690, 62, 28, '#9aa0ad', 'right'); this.text('MIGLIORE', 970, 62, 28, '#9aa0ad', 'right');
    rows.forEach((r, i) => { const y = 148 + i * 112; this.x.fillStyle = r.color; this.x.fillRect(50, y - 62, 14, 74); this.text(`${Math.max(0, Math.min(laps, r.lap))}/${laps}`, 82, y, 66, '#fff'); this.text(r.name, 290, y - 6, 38, r.lead ? '#ffd400' : '#cfd3dc', 'left', 230); this.text(fmt(r.last), 690, y, 54, '#fff', 'right'); this.text(fmt(r.best), 970, y, 54, '#ffd400', 'right'); });
    this.text(foot, 512, 398, 32, '#f3efe4', 'center'); this.t.needsUpdate = true;
  }
}

/** Il pulsante a pistola, come quello vero: il grilletto si muove con il dito; sopra, gas e tenuta. */
export class Grip {
  constructor(color) {
    const g = this.group = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, roughness: .4 }), d = new THREE.MeshStandardMaterial({ color: '#15161a', roughness: .6 }), add = (geo, mat, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
    add(new THREE.CapsuleGeometry(.0165, .085, 6, 16), m, 0, -.035, .03, .35); add(new THREE.BoxGeometry(.03, .034, .085), m, 0, .028, -.012); add(new THREE.BoxGeometry(.0312, .006, .07), d, 0, .047, -.012);
    for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(.0316, .02, .003), d, 0, .03, .016 - i * .008);
    this.trig = add(new THREE.BoxGeometry(.011, .03, .012), new THREE.MeshStandardMaterial({ color: '#f3efe4', roughness: .35 }), 0, .002, -.048, -.2);
    const bar = (y, c) => { const back = new THREE.Mesh(new THREE.PlaneGeometry(.074, .009), new THREE.MeshBasicMaterial({ color: '#0b0c10', transparent: true, opacity: .75 })), f = new THREE.Mesh(new THREE.PlaneGeometry(.07, .0055).translate(.035, 0, 0), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); back.position.y = f.position.y = y; f.position.x = -.035; f.position.z = .001; h.add(back, f); return f; };
    const h = this.hud = new THREE.Group(); h.position.set(0, .085, -.02); h.rotation.x = -.5; g.add(h); this.gas = bar(0, '#3aa0ff'); this.hold = bar(.013, '#36d36b');
  }
  set(gas, load) { this.trig.position.z = -.048 + gas * .016; this.gas.scale.x = Math.max(.001, gas); const l = Math.min(1, load); this.hold.scale.x = Math.max(.001, l); this.hold.material.color.set(l > .9 ? '#ff2418' : l > .7 ? '#ffc400' : '#36d36b'); }
}
