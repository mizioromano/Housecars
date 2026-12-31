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

/** Volume continuo e morbido lungo una curva: ogni punto è [y, z, mezza larghezza, mezzo spessore]. */
function sweep(P, seg = 48, around = 28) {
  const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(0, p[0], p[1])), false, 'centripetal'), v = [], ix = [], n = P.length - 1;
  const rad = (t, k) => { const f = Math.min(n - 1e-6, t * n), i = Math.floor(f), u = f - i, q = j => P[Math.max(0, Math.min(n, j))][k], a = q(i - 1), b = q(i), d = q(i + 1), e = q(i + 2); return Math.max(.0001, b + .5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a)))); };
  for (let s = 0; s <= seg; s++) {
    const t = (1 - Math.cos(s / seg * Math.PI)) / 2, e = Math.max(0, Math.abs(2 * t - 1) - .78) / .22, end = Math.sqrt(Math.max(1e-4, 1 - e * e)), o = c.getPoint(t), T = c.getTangent(t), w = rad(t, 2) * end, h = rad(t, 3) * end;
    for (let a = 0; a <= around; a++) { const g = a / around * Math.PI * 2, x = Math.cos(g) * w, y = Math.sin(g) * h; v.push(x, o.y - T.z * y, o.z + T.y * y); }
  }
  for (let s = 0; s < seg; s++) for (let a = 0; a < around; a++) { const k = s * (around + 1) + a; ix.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; for (let s = 0; s <= seg; s++) { const a = s * (around + 1), b = a + around, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } return g;
}
/** Il pulsante a pistola, come quello vero ma tutto curve: il grilletto segue il dito; sopra, un quadrante con gas e tenuta. */
export class Grip {
  constructor(color) {
    const g = this.group = new THREE.Group(), S = THREE.DoubleSide, m = new THREE.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: .7, clearcoatRoughness: .25, side: S }), d = new THREE.MeshStandardMaterial({ color: '#1b1c21', roughness: .7, side: S }), w = new THREE.MeshStandardMaterial({ color: '#f3efe4', roughness: .35, side: S });
    const add = (geo, mat, p = g) => { const o = new THREE.Mesh(geo, mat); p.add(o); return o; };
    add(sweep([[-.088, .064, .0165, .0195], [-.058, .053, .0165, .0195], [-.024, .038, .0155, .0175], [.008, .021, .0175, .0195], [.027, -.008, .0195, .0195], [.029, -.04, .0165, .0155], [.026, -.066, .0115, .0105]]), m); // impugnatura e corpo in un solo volume
    add(sweep([[-.08, .0665, .0158, .017], [-.058, .0575, .0168, .0178], [-.03, .0455, .0158, .0165], [-.008, .0335, .0145, .0145]], 30), d); // inserto morbido sul dorso
    this.trig = new THREE.Group(); this.trig.position.set(0, .011, -.03); g.add(this.trig); add(sweep([[.006, 0, .0052, .0045], [-.008, -.006, .0062, .0042], [-.022, -.005, .0062, .004], [-.034, .004, .005, .0036]], 26, 18), w, this.trig);
    const guard = new THREE.CatmullRomCurve3([[0, .022, -.054], [0, -.012, -.058], [0, -.034, -.036], [0, -.036, -.004], [0, -.026, .034]].map(p => new THREE.Vector3(...p))); add(new THREE.TubeGeometry(guard, 36, .0032, 12), m);
    const h = this.hud = new THREE.Group(); h.position.set(0, .067, -.012); h.rotation.x = -Math.PI / 2 + .75; g.add(h); add(new THREE.CylinderGeometry(.0275, .0235, .008, 48).rotateX(Math.PI / 2).translate(0, 0, -.0045), d, h); add(new THREE.TorusGeometry(.0268, .0018, 12, 56), w, h);
    const arc = (r, c) => { const geo = () => new THREE.RingGeometry(r, r + .0058, 60, 1, -Math.PI * .25, Math.PI * 1.5), f = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); add(geo(), new THREE.MeshBasicMaterial({ color: '#3b3d46' }), h).position.z = .0004; const q = add(geo(), f, h); q.position.z = .0009; q.scale.x = -1; f.side = S; return q; };
    this.gas = arc(.0175, '#3aa0ff'); this.hold = arc(.0095, '#36d36b');
  }
  set(gas, load) {
    this.trig.rotation.x = -gas * .38; const l = Math.min(1, load), part = (q, v) => q.geometry.setDrawRange(0, Math.round(60 * v) * 6); part(this.gas, gas); part(this.hold, l);
    this.hold.material.color.set(l > .9 ? '#ff2418' : l > .7 ? '#ffc400' : '#36d36b');
  }
}
