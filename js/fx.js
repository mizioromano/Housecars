import * as THREE from 'three';
// Particelle: scintille, fumo, coriandoli. Un solo draw call per tipo.
class Pool {
  constructor(n, additive) {
    this.n = n; this.k = 0; this.v = new Float32Array(n * 3); this.l = new Float32Array(n); this.m = new Float32Array(n).fill(1); this.g = new Float32Array(n); this.s = new Float32Array(n); this.grow = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-99), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute float size;attribute vec4 color;varying vec4 c;uniform float h;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*h*projectionMatrix[1][1]/max(.05,-p.z);}',
      fragmentShader: `varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(c.rgb,c.a*${additive ? 'pow(1.-d,1.5)' : '(1.-d)*(1.-d*.3)'});}`, uniforms: { h: { value: 500 } } })); this.pts.frustumCulled = false; this.live = 0;
  }
  emit(p, v, color, size, life, g = -4, grow = 0) { const i = this.k = (this.k + 1) % this.n, a = this.pts.geometry.attributes; a.position.setXYZ(i, p.x, p.y, p.z); a.color.setXYZW(i, color[0], color[1], color[2], color[3] ?? 1); this.v.set([v.x, v.y, v.z], i * 3); this.l[i] = this.m[i] = life; this.g[i] = g; this.s[i] = size; this.grow[i] = grow; this.live = Math.max(this.live, life); }
  tick(dt) {
    this.pts.visible = this.live > 0; if (this.live <= 0) return; this.live -= dt; const a = this.pts.geometry.attributes, P = a.position.array;
    for (let i = 0; i < this.n; i++) { if (this.l[i] <= 0) { a.size.array[i] = 0; continue; } this.l[i] -= dt; const k = i * 3; this.v[k + 1] += this.g[i] * dt; for (let c = 0; c < 3; c++) P[k + c] += this.v[k + c] * dt; if (P[k + 1] < .004) { P[k + 1] = .004; this.v[k + 1] *= -.4; } const f = Math.max(0, this.l[i] / this.m[i]); a.color.array[i * 4 + 3] = f * (this.grow[i] ? .28 : 1); a.size.array[i] = this.s[i] * (1 + this.grow[i] * (1 - f)); }
    a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = true;
  }
}
const r = s => (Math.random() - .5) * s, V = new THREE.Vector3();
export class FX {
  constructor() { this.group = new THREE.Group(); this.a = new Pool(360, true); this.b = new Pool(320, false); this.group.add(this.a.pts, this.b.pts); }
  sparks(p, n, v, s = 1) { for (let i = 0; i < n; i++) this.a.emit(p, V.set(v.x * .4 + r(1.4) * s, v.y * .4 + Math.random() * 1.1 * s, v.z * .4 + r(1.4) * s), Math.random() < .5 ? [1, .75, .3] : [.6, .8, 1], .006 + Math.random() * .006, .15 + Math.random() * .35); }
  smoke(p, n = 1, s = 1) { for (let i = 0; i < n; i++) this.b.emit(p, V.set(r(.12), .04 + Math.random() * .06, r(.12)), [.75, .75, .78], .016 * s, .5 + Math.random() * .4, .05, 3); }
  /** Colonna di fumo che sale dal punto colpito e si allarga. */
  plume(p, n = 22) { for (let i = 0; i < n; i++) { const k = .3 + Math.random() * .25; this.b.emit(p, V.set(r(.09), .05 + Math.random() * .20, r(.09)), [k, k, k * 1.06], .020 + Math.random() * .016, .9 + Math.random() * 1.3, -.02, 4.5); } }
  /** Spruzzi d'acqua dietro le ruote. */
  spray(p, v, n = 1) { for (let i = 0; i < n; i++) this.b.emit(p, V.set(v.x * .35 + r(.5), .25 + Math.random() * .45, v.z * .35 + r(.5)), [.78, .88, 1], .007 + Math.random() * .006, .22 + Math.random() * .2, -3.2); }
  confetti(p) { const c = [[1, .82, 0], [.85, .08, .06], [.1, .5, 1], [1, 1, 1], [.1, .75, .4]]; for (let i = 0; i < 240; i++) this.b.emit(p, V.set(r(1.6), 1 + Math.random() * 1.8, r(1.6)), c[i % 5], .013, 2 + Math.random() * 1.6, -1.6); }
  tick(dt, h) { this.a.pts.material.uniforms.h.value = this.b.pts.material.uniforms.h.value = h; this.a.tick(dt); this.b.tick(dt); }
}
