// Tratti di pista sotto la pioggia: l'asfalto è bagnato e lucido, la tenuta cala davvero (track.wet in slotcar.js) e chi non rallenta scivola fuori.
import * as THREE from 'three';
export const RAIN = [{ n: 1, mu: .77 }, { n: 2, mu: .7 }, { n: 3, mu: .58 }]; // Facile, Media, Difficile: quante zone, tenuta laterale (sull'asciutto ci si ribalta a 1,26)
/** Sceglie curve in piano, lontane dal via e mai prima di un giro della morte, dove serve velocità. Ritorna [{a, b}] in campioni. */
export function wetZones(tr, count, rnd = Math.random) {
  const { n, ds } = tr, at = i => ((i % n) + n) % n, gap = Math.round(2 / ds), L = Math.round(2.4 / ds), flat = i => tr.U[i * 3 + 1] > .8 && Math.abs(tr.T[i * 3 + 1]) < .28, spots = [], out = [];
  for (let i = 0; i < n; i += 4) { let v = 9; for (const l of tr.lanes) v = Math.min(v, l.vLim[i]); if (v > 3.3 || Math.abs(tr.kh[i]) < .8) continue; spots.push([i, rnd() + Math.abs(tr.kh[i]) * .12]); }
  spots.sort((a, b) => b[1] - a[1]);
  for (const [i] of spots) {
    if (out.length >= count) break; const h = Math.round((.32 + rnd() * .16) / ds), a = i - h, b = i + h; if (a * ds < .5 || (n - b) * ds < .7) continue; let ok = true;
    for (let k = a; ok && k <= b + Math.round(.5 / ds); k += 2) ok = flat(at(k)); for (let k = a - 4; ok && k <= b + L; k += 2) ok = !tr.loop[at(k)];
    if (ok && out.every(z => { const d = Math.abs((z.a + z.b) / 2 - i); return Math.min(d, n - d) > gap; })) out.push({ a, b });
  }
  return out;
}
/** Bagna la pista. Le zone si tengono solo se la pista resta percorribile (valid). Ritorna le zone. */
export function soak(tr, level, limits, valid, rnd = Math.random) {
  for (let count = RAIN[level].n, tries = 0; count > 0; (++tries % 3 === 0) && count--) {
    tr.wet = null; limits(tr); const Z = wetZones(tr, count, rnd); if (!Z.length) break; const w = new Float32Array(tr.n); for (const { a, b } of Z) for (let i = a; i <= b; i++) w[i] = RAIN[level].mu; tr.wet = w; if (valid(tr)) return Z;
  }
  tr.wet = null; limits(tr); return [];
}

const W = .156, UP = .3, V = THREE.Vector3;
export class Rain {
  constructor() {
    const g = this.group = new THREE.Group(); this.u = { uTime: { value: 0 } }; this.zones = []; this.show(false);
    // asfalto lucido, con i cerchi delle gocce
    const film = this.film = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#0b1a2b', roughness: .06, metalness: .1, transparent: true, opacity: .62, envMapIntensity: 2.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); film.receiveShadow = true;
    film.material.onBeforeCompile = s => { s.uniforms.uTime = this.u.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aW;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;uniform float uTime;vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float ring(vec2 p,float o){p=p*34.+o*7.3;vec2 c=floor(p),f=fract(p)-.5;float q=uTime*1.1+h2(c+o).x*9.,a=fract(q);vec2 j=(h2(c+floor(q)+o)-.5)*.5;float d=length(f-j);return smoothstep(.05,0.,abs(d-a*.34))*(1.-a);}`).replace('#include <opaque_fragment>', 'float rr=ring(vW.xy,0.)+ring(vW.xy,1.7);outgoingLight+=vec3(.55,.72,.9)*rr*.55;diffuseColor.a=(diffuseColor.a+rr*.25)*vW.z;\n#include <opaque_fragment>'); }; film.material.customProgramCacheKey = () => 'bagnato';
    // gocce: righe che cadono dalla nuvola alla pista, mosse dalla scheda grafica
    const drops = this.drops = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute vec2 aR;uniform float uTime;varying float a;void main(){float t=fract(aR.x+uTime*(1.9+aR.x*.5));float h=position.y*0.+mix(1.,0.,t);vec3 p=position;p.y+=h*' + UP.toFixed(2) + '+aR.y*.022;a=smoothstep(0.,.1,t)*.5*(.5+aR.y*.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.72,.85,1.,a);}' })); drops.frustumCulled = false;
    this.clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: '#5d6a80', roughness: 1 }), 3 * 15); this.clouds.count = 0; this.clouds.castShadow = true; this.clouds.frustumCulled = false;
    g.add(film, drops, this.clouds);
  }
  show(v) { this.group.visible = v; }
  set(tr, zones) {
    this.zones = zones; this.at = []; const P = [], N = [], Q = [], I = [], D = [], R = [], M = new THREE.Matrix4(), o = new V(), r = new V(), u = new V(); let c = 0; const S = (i, x, y) => { const a = ((i % tr.n + tr.n) % tr.n) * 3; r.fromArray(tr.R, a); u.fromArray(tr.U, a); return o.fromArray(tr.pos, a).addScaledVector(r, x).addScaledVector(u, y); };
    for (const { a, b } of zones) {
      const mid = (a + b) >> 1, len = b - a, base = P.length / 3; for (let i = a; i <= b; i++) { const e = Math.min(1, Math.min(i - a, b - i) * tr.ds / .07); for (const s of [-1, 1]) { P.push(...S(i, s * W / 2, .0012).toArray()); N.push(...u.toArray()); Q.push(s * W / 2, i * tr.ds, e); } if (i < b) { const k = base + (i - a) * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      for (let k = 0; k < 110; k++) { const p = S(a + Math.round(Math.random() * len), (Math.random() - .5) * W * 1.15, .002), f = Math.random(); D.push(...p.toArray(), ...p.toArray()); R.push(f, 0, f, 1); }
      const steps = 3; for (let k = 0; k < steps; k++) { const p = S(Math.round(a + len * (k + .5) / steps), 0, 0).clone(); p.y += UP; for (const [dx, dy, s] of [[-.052, -.004, .036], [.05, 0, .038], [-.02, .016, .044], [.022, .02, .04], [0, -.006, .046]]) this.clouds.setMatrixAt(c++, M.makeScale(s * 1.2, s * .72, s * 1.2).setPosition(p.x + r.x * dx, p.y + dy, p.z + r.z * dx)); }
      this.at.push(S(mid, 0, .01).clone());
    }
    this.clouds.count = c; this.clouds.instanceMatrix.needsUpdate = true; const g = this.film.geometry, d = this.drops.geometry, f = (q, k, a, n) => q.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.dispose(); d.dispose(); f(g, 'position', P, 3); f(g, 'normal', N, 3); f(g, 'aW', Q, 3); g.setIndex(I); g.computeBoundingSphere(); f(d, 'position', D, 3); f(d, 'aR', R, 2);
  }
  tick(dt) { if (this.group.visible) this.u.uTime.value = (this.u.uTime.value + dt) % 1000; }
}
