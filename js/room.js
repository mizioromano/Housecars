// La stanza: vera (piani rilevati dal Quest) o simulata per l'anteprima su schermo.
import * as THREE from 'three';
import { insidePoly, distPoly } from './track.js';

export const rect = (w, d, x = 0, z = 0) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
export const area = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); };
const wallAngle = p => { let b = 0, a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]); if (l > b) { b = l; a = Math.atan2(r[1] - q[1], r[0] - q[0]); } }); return a; };

/** Senza dati sulla stanza: rettangolo di pavimento davanti al giocatore. */
export function defaultRoom(p, dir) {
  const a = Math.atan2(dir.z, dir.x), c = Math.cos(a), s = Math.sin(a), W = 2.5, D = 2.9;
  return { poly: rect(W, D).map(([x, z]) => { x += W / 2 + .35; return [p.x + x * c - z * s, p.z + x * s + z * c]; }), obstacles: [], angle: a, player: null, ceil: 2.5, floorY: 0, guessed: true };
}

/** planes: [{ label, orientation, points:[[x,y,z]…] }] nello spazio local-floor. */
export function roomFromPlanes(planes, p, dir) {
  const xz = q => q.points.map(v => [v[0], v[2]]), my = q => q.points.reduce((a, v) => a + v[1], 0) / q.points.length;
  const floors = planes.filter(q => q.label === 'floor' || (!q.label && q.orientation === 'horizontal' && Math.abs(my(q)) < .15)).sort((a, b) => area(xz(b)) - area(xz(a)));
  let f = floors.find(q => insidePoly(p.x, p.z, xz(q))) || floors[0]; if (!f || area(xz(f)) < 2) return null;
  const y = my(f), c = planes.find(q => q.label === 'ceiling'), poly = xz(f), obstacles = [];
  for (const q of planes) {
    if (q === f || q.orientation !== 'horizontal' || /floor|ceiling|door|window|wall/.test(q.label || '')) continue;
    const top = my(q) - y, o = xz(q); if (top < .08 || area(o) < .02 || top > 2.2) continue;
    if (!o.some(v => insidePoly(v[0], v[1], poly)) && distPoly(o[0][0], o[0][1], poly) > .3) continue;
    obstacles.push({ poly: o, top, tall: top > .95, slab: /table|desk/.test(q.label || ''), label: q.label });
  }
  return { poly, obstacles, angle: wallAngle(poly), player: [p.x, p.z], ceil: c ? my(c) - y : 2.5, floorY: y };
}

/** Occlusori invisibili dei mobili + superfici che ricevono le ombre (solo in AR). */
export function roomProxies(room) {
  const g = new THREE.Group(), sh = new THREE.ShadowMaterial({ opacity: .42 }), occ = new THREE.MeshBasicMaterial({ colorWrite: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), sh); floor.receiveShadow = true; floor.position.y = .001; g.add(floor);
  for (const o of room.obstacles) {
    const s = new THREE.Shape(o.poly.map(p => new THREE.Vector2(p[0], -p[1]))), h = o.slab ? .03 : o.top - .015, m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), occ); m.position.y = o.top - .008 - h; m.renderOrder = -10; g.add(m);
    if (!o.tall) { const t = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), sh); t.position.y = o.top + .002; t.receiveShadow = true; g.add(t); }
  }
  return g;
}

function wood() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = -1; j < 3; j++) { const y = (j + (i * .37 % 1)) * 512, l = 33 + Math.random() * 9; x.fillStyle = `hsl(${25 + Math.random() * 5},42%,${l}%)`; x.fillRect(i * 128, y, 128, 512); for (let k = 0; k < 26; k++) { x.strokeStyle = `rgba(50,24,8,${Math.random() * .16})`; x.beginPath(); const a = i * 128 + Math.random() * 128; x.moveTo(a, y); x.bezierCurveTo(a + 7, y + 170, a - 7, y + 340, a + 3, y + 512); x.stroke(); } x.strokeStyle = 'rgba(20,8,2,.7)'; x.lineWidth = 2; x.strokeRect(i * 128, y, 128, 512); x.lineWidth = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
/** Salotto finto per provare il gioco senza visore. */
export function demoRoom() {
  const W = 4.6, D = 3.8, g = new THREE.Group(), S = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const box = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const tx = wood(); tx.repeat.set(2.4, 2); const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tx, roughness: .5 })); fl.receiveShadow = true; g.add(fl);
  const wall = S('#d9a441', .95); const b = new THREE.Mesh(new THREE.PlaneGeometry(W, 2.5), wall); b.position.set(0, 1.25, -D / 2); b.receiveShadow = true; g.add(b); const l = new THREE.Mesh(new THREE.PlaneGeometry(D, 2.5), S('#cf9736', .95)); l.rotation.y = Math.PI / 2; l.position.set(-W / 2, 1.25, 0); l.receiveShadow = true; g.add(l);
  box(W, .09, .015, 0, .045, -D / 2 + .008, S('#f4ead2')); box(.015, .09, D, -W / 2 + .008, .045, 0, S('#f4ead2'));
  const sofa = S('#1f5c57'), leg = S('#5b3218', .5); box(1.9, .3, .8, .25, .27, -1.45, sofa); box(1.9, .42, .2, .25, .55, -1.77, sofa); box(.16, .3, .8, -.7, .5, -1.45, sofa); box(.16, .3, .8, 1.2, .5, -1.45, sofa); for (const x of [-.6, 1.1]) for (const z of [-1.1, -1.75]) box(.05, .12, .05, x, .06, z, leg);
  box(1, .04, .55, .1, .38, .1, S('#7a4524', .35)); for (const x of [-.34, .54]) for (const z of [-.12, .32]) box(.045, .36, .045, x, .18, z, leg);
  return { group: g, room: { poly: rect(W, D), obstacles: [{ poly: rect(1, .55, .1, .1), top: .4, slab: true }, { poly: rect(1.94, .84, .25, -1.47), top: .6, tall: true }], angle: 0, player: null, ceil: 2.5, floorY: 0 } };
}
