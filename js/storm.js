// La nuvoletta dispettosa: gira sopra la pista, segna dove colpirà e poi lancia il fulmine. Chi è nel segno resta senza corrente per un attimo.
// Bagliori piccoli e morbidi: niente lampi a tutto campo, che nel visore danno fastidio.
import * as THREE from 'three';
import { Clouds, NOISE, noiseTex } from './nuvola.js?v=19';
export const STORM = [{ every: 15, warn: 2, dodge: .3 }, { every: 10, warn: 1.7, dodge: .55 }, { every: 6.5, warn: 1.4, dodge: .8 }]; // Facile, Media, Difficile: pausa tra i colpi, preavviso, quanto spesso il rivale schiva
export const ZONE = .3, STUN = .9; // mezza lunghezza del tratto colpito (m di pista), secondi senza corrente
const M = new THREE.Matrix4(), SEG = 10, R = new THREE.Vector3(), N = new THREE.Vector3(), V = THREE.Vector3, UP = new V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), wrap = (d, L) => ((d % L) + L * 1.5) % L - L / 2;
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
    const g = this.group = new THREE.Group(); g.visible = false; this.state = 'off'; this.dark = 0; this.age = 9; this.led = false; this.pos = new V(); this.at = new V();
    this.vel = new V(); this.fog = new Clouds(1, { steps: 18 }); this.cloud = this.fog.mesh; this.cloud.count = 1;
    this.light = new THREE.PointLight('#a9c6ff', 0, .95, 2); // sta sempre in scena, spenta: accenderla così non fa ricompilare i materiali
    const glow = (o = {}) => ({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...o });
    this.mark = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(glow({ color: '#ffd400' }))); this.shut = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 40).rotateX(-Math.PI / 2), this.mark.material);
    this.mark.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 6 * 3), 3)); this.mark.frustumCulled = false;
    // saetta: nastri rivolti verso chi guarda, con un cuore bianco e un alone. aS: lato, quanto in basso (0 nuvola, 1 pista), larghezza, 0 tronco o 1 ramo
    this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, uniforms: this.ub = { uN: { value: noiseTex() }, uHead: { value: 0 }, uI: { value: 0 }, uB: { value: 0 }, uAge: { value: 0 } },
      vertexShader: 'attribute vec3 aT;attribute vec4 aS;uniform float uAge;varying vec4 vA;' + NOISE + 'void main(){vA=aS;vec3 p=position;vec3 q=p*26.+uAge*5.;p+=(vec3(noise(q),noise(q+19.),noise(q+41.))-.5)*.05*uAge*sin(aS.y*3.1416);vec4 m=modelViewMatrix*vec4(p,1.);vec3 s=normalize(cross((modelViewMatrix*vec4(aT,0.)).xyz,m.xyz));m.xyz+=s*aS.x*.017*aS.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying vec4 vA;uniform float uHead,uI,uB;void main(){if(vA.y>uHead)discard;float d=abs(vA.x),k=mix(1.,uB,vA.w),tip=smoothstep(.10,0.,uHead-vA.y)*step(uHead,.99);float c=smoothstep(.16,.05,d),a=pow(1.-d,2.6);vec3 L=(vec3(1.)*c*1.1+vec3(.30,.48,1.)*a*.62)*(uI*k+tip*.5);gl_FragColor=vec4(L,min(1.,c*(uI*k+tip*.4)*.85));}' }));
    this.bolt.frustumCulled = false; this.bolt.renderOrder = 4;
    // segno del colpo: alone azzurro, piccole scariche che corrono sull'asfalto, bruciatura che si raffredda
    this.scar = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -4, uniforms: this.us = { uN: { value: noiseTex() }, uAge: { value: 9 }, uK: { value: 0 } },
      vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 p;uniform float uAge,uK;' + NOISE + `void main(){float r=length(p);if(r>1.)discard;float n=noise(vec3(p*7.,uK)),m=noise(vec3(p*19.,uK+4.)),via=smoothstep(3.2,1.6,uAge);
float bru=smoothstep(.46,.12,r+(n-.5)*.34)*via,cal=exp(-uAge*2.1),brace=smoothstep(.34,.05,r+(m-.5)*.3)*cal*smoothstep(.35,.7,m+.2);
float w=noise(vec3(p*4.5,uK+uAge*3.)),arco=smoothstep(.035,0.,abs(w-.5))*smoothstep(.95,.2,r)*smoothstep(.55,.0,uAge),alone=pow(1.-r,2.)*exp(-uAge*6.);
gl_FragColor=vec4(vec3(1.,.34,.07)*brace*1.3+vec3(.55,.75,1.)*arco+vec3(.30,.48,1.)*alone*.9,bru*.8);}` }));
    this.scar.renderOrder = 1;
    g.add(this.cloud, this.mark, this.shut, this.bolt, this.scar); this.hide();
  }
  /** Prima della gara disegna tutto, minuscolo, per pochi fotogrammi: così il primo fulmine non fa scattare l'immagine mentre prepara gli effetti. */
  warm() { const h = this.hot = (this.hot || 0) + 1; if (h > 4) return; if (h === 4) return this.hide(); if (h === 1) { this.at.set(0, 0, 0); this.pos.set(0, .3, 0); this.draw(); } const g = this.group; g.visible = true; g.scale.setScalar(.001); for (const o of g.children) { o.visible = true; o.frustumCulled = false; } }
  hide() { this.group.visible = false; this.group.scale.setScalar(1); this.state = 'off'; this.mark.visible = this.shut.visible = this.bolt.visible = this.scar.visible = false; this.light.intensity = 0; this.age = 9; this.t = 0; }
  /** Striscia gialla sul tratto che verrà colpito: ciò che si vede è ciò che conta. */
  paint(tr, j) {
    const A = this.mark.geometry.attributes.position, p = new V(), m = Math.max(2, Math.round(2 * ZONE / tr.ds / SEG)), on = Math.ceil(m * .55), at = (q, side) => { const i = ((j + q - (m * SEG >> 1)) % tr.n + tr.n) % tr.n, a = i * 3; return p.fromArray(tr.pos, a).addScaledVector(R.fromArray(tr.R, a), side * .076).addScaledVector(N.fromArray(tr.U, a), .0045); }; let k = 0;
    for (let i = 0; i < SEG; i++) for (const [q, side] of [[0, -1], [on, 1], [0, 1], [0, -1], [on, -1], [on, 1]]) { at(i * m + q, side); A.setXYZ(k++, p.x, p.y, p.z); } A.needsUpdate = true;
  }
  /** Una saetta nuova dalla nuvola alla pista: il tronco nasce per punti medi spostati, i rami se ne staccano e si spengono a mezz'aria. */
  draw() {
    const P = [], T = [], S = [], I = [], a = this.pos.clone(), b = this.at; a.y -= .02; const H = a.distanceTo(b), D = new V();
    const spezza = (p, q, amp, n) => { let l = [p, q]; for (; n--; amp *= .54) l = l.flatMap((v, i) => i ? [new V().lerpVectors(l[i - 1], v, rnd(.38, .62)).add(new V(rnd(-amp, amp), rnd(-amp, amp) * .35, rnd(-amp, amp))), v] : [v]); return l; };
    const nastro = (l, w0, w1, ramo) => { const k = P.length / 3; l.forEach((v, i) => { D.subVectors(l[Math.min(l.length - 1, i + 1)], l[Math.max(0, i - 1)]).normalize(); const s = Math.max(0, Math.min(1, (a.y - v.y) / Math.max(.01, a.y - b.y))), w = w0 + (w1 - w0) * i / (l.length - 1); for (const e of [-1, 1]) { P.push(v.x, v.y, v.z); T.push(D.x, D.y, D.z); S.push(e, s, w, ramo); } if (i) { const j = k + i * 2; I.push(j - 2, j - 1, j, j - 1, j + 1, j); } }); };
    const tronco = spezza(a, b.clone(), H * .15, 5); nastro(tronco, 1.1, .8, 0);
    for (let r = 0, n = 5 + Math.floor(Math.random() * 4); r < n; r++) { const i = 4 + Math.floor(Math.random() * 20), p = tronco[i], g = rnd(0, 6.283), l = H * rnd(.16, .42) * (1 - i / 44), q = p.clone().add(new V(Math.cos(g) * l * .75, -l * rnd(.35, .8), Math.sin(g) * l * .75)); q.y = Math.max(q.y, b.y + .03); const s = spezza(p, q, l * .16, 3); nastro(s, .62, .12, 1);
      if (Math.random() < .6) { const u = s[3 + Math.floor(Math.random() * 3)], h = g + rnd(-1.2, 1.2), m = l * .45; nastro(spezza(u, u.clone().add(new V(Math.cos(h) * m, -m * .5, Math.sin(h) * m)), m * .16, 2), .36, .08, 1); } }
    const G = this.bolt.geometry; G.dispose(); for (const [k, v, c] of [['position', P, 3], ['aT', T, 3], ['aS', S, 4]]) G.setAttribute(k, new THREE.Float32BufferAttribute(v, c)); G.setIndex(I);
  }
  /** cars: [{car, running}]. Ritorna 'segno' quando appare il segno, oppure l'elenco delle auto colpite quando cade il fulmine. */
  tick(dt, tr, cars, level) {
    const L = STORM[level], up = .34; this.t += dt; this.left = L.warn - this.t; let out = null;
    if (this.state === 'off') { this.group.visible = true; this.state = 'calma'; this.t = 0; this.wait = rnd(4, 6); this.j = target(tr, Math.floor(Math.random() * tr.n)); this.pos.fromArray(tr.pos, Math.max(0, this.j) * 3).y += up + .25; this.vel.set(0, 0, 0); this.go = this.pos.clone(); this.turn = 0; }
    if (this.state === 'calma') {
      if ((this.turn -= dt) < 0) { this.turn = rnd(2, 4); const j = Math.floor(Math.random() * tr.n); this.go.fromArray(tr.pos, j * 3).y += up + .05; }
      if (this.t > this.wait) {
        const on = cars.filter(c => c.running && c.car.v > .5), c = on[Math.floor(Math.random() * on.length)]?.car; // mira dove sarà una delle auto se tiene il passo: basta cambiare andatura
        if (c) { const j = target(tr, reach(c, L.warn * rnd(.95, 1.05)));
          if (j >= 0) { this.j = j; this.at.fromArray(tr.pos, j * 3); const n = new V().fromArray(tr.U, j * 3); this.at.addScaledVector(n, .006); this.paint(tr, j); this.shut.quaternion.setFromUnitVectors(UP, n); this.shut.position.copy(this.at); this.go.copy(this.at).y += up; this.state = 'segno'; this.t = 0; this.led = false; out = 'segno'; for (const c of cars) c.dodge = Math.random() < L.dodge; } }
      }
    } else if (this.state === 'segno' && this.t >= L.warn) { this.state = 'colpo'; this.t = this.age = 0; if (!this.led) this.draw(); this.led = false; this.scar.position.copy(this.at); this.scar.quaternion.copy(this.shut.quaternion); this.us.uK.value = Math.random() * 90; this.light.position.copy(this.at).addScaledVector(N.set(0, 1, 0), .075); out = cars.filter(c => c.running && inZone(c.car, this.j)); }
    else if (this.state === 'colpo' && this.t > .32) { this.state = 'calma'; this.t = 0; this.wait = L.every * rnd(.75, 1.25); this.turn = 0; }
    const warn = this.state === 'segno', hit = this.state === 'colpo', k = warn ? Math.min(1, this.t / L.warn) : 0, age = this.age += dt, u = this.fog.u, P = this.pos, v = this.vel;
    // la nuvola ha un peso: accelera, supera di poco il punto e si piega all'indietro mentre corre
    const w = warn || hit ? 4.2 : 1.25, z = warn || hit ? 1.9 : 1.5; v.addScaledVector(R.subVectors(this.go, P), w * w * dt).multiplyScalar(Math.exp(-z * w * dt)); P.addScaledVector(v, dt);
    const C = this.fog, T = u.uT.value, near = 1 + .10 * k + (age < .5 ? .10 * Math.sin(Math.PI * age / .5) : 0); C.tick(dt * (1 + 1.6 * this.dark)); this.cloud.position.copy(P); this.cloud.position.y += Math.sin(T * .9) * .009; this.cloud.setMatrixAt(0, M.makeScale(.180 * near, .112 * near, .140 * near)); this.cloud.instanceMatrix.needsUpdate = true;
    u.uLean.value.lerp(R.set(Math.max(-.5, Math.min(.5, v.x * .9)), 0, Math.max(-.5, Math.min(.5, v.z * .9))), 1 - Math.exp(-dt * 4)); const dark = warn || hit ? 1 : 0; this.dark += (dark - this.dark) * Math.min(1, dt * (dark ? 2.6 : 1.1)); u.uDark.value = this.dark;
    // luce interna: cresce nel preavviso con due o tre respiri lenti, culmina nel colpo e si spegne piano. Niente lampeggi.
    const colpo = Math.min(1, age / .035) * Math.exp(-age * 5.2); u.uGlow.value = Math.max(k * k * k * (.75 + .25 * Math.sin(this.t * 8)), colpo * 3); u.uLp.value.set(.38 * Math.sin(T * 1.3), -.18 + .1 * Math.sin(T * 1.9), .3 * Math.cos(T * 1.1)).multiplyScalar(1 - .7 * k);
    this.mark.visible = warn || hit; this.shut.visible = warn; this.shut.scale.setScalar(.1 + .16 * (1 - k)); this.mark.material.opacity = hit ? 1 - this.t / .32 : .65 + .35 * k;
    // la scarica scende a scatti nell'ultimo quarto di secondo, poi il colpo percorre tutto il canale
    const B = this.ub, giu = warn ? 1 - (L.warn - this.t) / .26 : 0; if (giu > 0 && !this.led) { this.led = true; this.draw(); }
    this.bolt.visible = giu > 0 || age < .7; if (giu > 0) { const g = Math.min(.999, giu) * 5, f = g % 1; B.uHead.value = (Math.floor(g) + Math.min(1, f / .35)) / 5 * .94; B.uI.value = .22; B.uB.value = .8; B.uAge.value = 0; } else if (age < .7) { B.uHead.value = 2; B.uI.value = Math.min(1, age / .02) * Math.exp(-age * 5) * (1 - age / .7); B.uB.value = Math.exp(-age * 7); B.uAge.value = age; }
    this.scar.visible = age < 3.2; this.us.uAge.value = age; this.light.intensity = age < 1 ? .085 * colpo : 0;
    return out;
  }
  /** Il rivale che ha visto il segno alza il gas se ci finirebbe dentro. */
  care(c) { return this.state === 'segno' && c.dodge && headed(c.car, this.j, Math.max(0, this.left)) ? .25 : 1; }
}
