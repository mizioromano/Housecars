// Tratti di pista sotto la pioggia: l'asfalto è bagnato e lucido, la tenuta cala davvero (track.wet in slotcar.js) e chi non rallenta scivola fuori.
import * as THREE from 'three';
import { Clouds, NOISE, noiseTex } from './nuvola.js?v=19';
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

const W = .156, UP = .3, V = THREE.Vector3, GOCCE = 130;
// Ogni goccia cade in un punto un po' diverso a ogni giro; lo schizzo nasce dove la goccia precedente ha toccato.
const CADE = 'attribute vec3 aA,aB;attribute vec4 aR;uniform float uTime;uniform vec2 uW;float h1(float n){return fract(sin(n*91.7)*4371.5);}float passo(){return aR.x*17.+uTime*(2.3+aR.y*1.5);}vec3 dove(float k){return position+aA*(h1(k+aR.x*50.)-.5)*.05+aB*(h1(k*1.7+aR.y*50.)-.5)*.05;}';
export class Rain {
  constructor() {
    const g = this.group = new THREE.Group(); this.u = { uTime: { value: 0 }, uW: { value: new THREE.Vector2() }, uN: { value: noiseTex() } }; this.zones = []; this.t = 0; this.show(false);
    // velo d'acqua: pozze irregolari, increspate dal vento e dai cerchi delle gocce, che muovono davvero i riflessi
    const film = this.film = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#05080c', roughness: .07, metalness: 0, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); film.receiveShadow = true;
    film.material.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aW;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;uniform float uTime;uniform vec2 uW;${NOISE}
vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
vec2 cerchi(vec2 p,float o){p+=o*7.3;vec2 c=floor(p),f=fract(p)-.5;float q=uTime*1.5+h2(c+o).x*9.,a=fract(q);vec2 j=(h2(c+floor(q)+o)-.5)*.4,d=f-j;float l=length(d)+1e-4,x=(l-a*.34)*24.;return d/l*sin(x)*exp(-x*x*.10)*(1.-a);}
vec2 acqua(vec2 p){vec2 e=vec2(.02,0.),q=p*vec2(95.,70.)+uW*uTime*9.;float n=noise(vec3(q,uTime*1.4));return (cerchi(p*40.,0.)+cerchi(p*63.,1.7)*.7)*.5+vec2(noise(vec3(q+vec2(.35,0.),uTime*1.4))-n,noise(vec3(q+vec2(0.,.35),uTime*1.4))-n)*.16*(1.+length(uW)*4.);}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);vec2 s=dFdx(vW.xy),t=dFdy(vW.xy);float k=sign(s.x*t.y-s.y*t.x);vec3 X=normalize(a*t.y-b*s.y)*k,Y=normalize(b*s.x-a*t.x)*k;vec2 w=acqua(vW.xy);normal=normalize(normal-X*w.x-Y*w.y);}`)
      .replace('#include <opaque_fragment>', 'float poz=noise(vec3(vW.xy*vec2(38.,20.),3.))*.65+noise(vec3(vW.xy*90.,9.))*.35;diffuseColor.a*=vW.z*mix(.45,1.,smoothstep(.32,.55,poz));float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.5);outgoingLight+=vec3(.42,.56,.74)*fr*.2;diffuseColor.a=min(1.,diffuseColor.a+fr*.2*vW.z);\n#include <opaque_fragment>'); }; film.material.customProgramCacheKey = () => 'bagnato2';
    // gocce: strisce sottili rivolte a chi guarda, piegate dal vento
    const quad = (vs, fs) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'varying vec3 v;' + CADE + vs, fragmentShader: 'varying vec3 v;' + fs })); m.frustumCulled = false; m.renderOrder = 2; return m; };
    this.drops = quad(`void main(){float q=passo(),k=floor(q),t=fract(q);vec3 d=vec3(uW.x,1.,uW.y),p=dove(k)+d*(1.-t)*${UP.toFixed(2)};float l=.016+aR.y*.018;vec4 m=modelViewMatrix*vec4(p+d*l*(aR.w*.5+.5),1.);vec3 s=normalize(cross((modelViewMatrix*vec4(d,0.)).xyz,m.xyz));m.xyz+=s*aR.z*max(.0007,-m.z*.0007);v=vec3(aR.zw,smoothstep(0.,.12,t)*(.45+.4*aR.y));gl_Position=projectionMatrix*m;}`,
      'void main(){float a=(1.-v.x*v.x)*smoothstep(-1.,-.6,v.y)*(.5-.5*v.y)*v.z;gl_FragColor=vec4(vec3(.74,.85,1.)*a,a*.55);}');
    this.splash = quad('varying float vH;void main(){vH=aR.x+floor(passo())*.37;float q=passo(),k=floor(q)-1.,t=fract(q)/(2.3+aR.y*1.5)/.17;vec4 m=modelViewMatrix*vec4(dove(k),1.);m.xy+=vec2(aR.z,aR.w*.5+.5)*.013*(t<1.?1.:0.);v=vec3(aR.z,aR.w*.5+.5,t);gl_Position=projectionMatrix*m;}',
      'varying float vH;void main(){if(v.z>=1.)discard;float t=v.z,a=0.;for(int i=0;i<5;i++){float j=fract(sin(float(i)*12.9+vH*78.2)*437.5),x=(float(i)-2.)*.34+j*.3-.15,h=.7+j*1.5;vec2 p=vec2(x*t*1.3,h*t*(1.-t)*1.9+.03);a+=smoothstep(.10+.05*j,.0,length(v.xy-p))*(.4+.6*j);}a+=smoothstep(.10,0.,abs(length(vec2(v.x,v.y*3.))-t*.8))*.35*(1.-t);a=min(1.,a)*(1.-t*t)*.7;gl_FragColor=vec4(vec3(.80,.90,1.)*a,a*.5);}');
    this.fog = new Clouds(9, { steps: 10, grain: 46, thick: 5 }); this.fog.u.uDark.value = .55; this.clouds = this.fog.mesh; this.nubi = []; g.add(film, this.drops, this.splash, this.clouds);
  }
  show(v) { this.group.visible = v; }
  set(tr, zones) {
    this.zones = zones; this.at = []; this.nubi = []; const P = [], N = [], Q = [], I = [], D = [], A = [], B = [], K = [], J = [], o = new V(), r = new V(), u = new V(), w = new V(); const S = (i, x, y) => { const a = ((i % tr.n + tr.n) % tr.n) * 3; r.fromArray(tr.R, a); u.fromArray(tr.U, a); w.fromArray(tr.T, a); return o.fromArray(tr.pos, a).addScaledVector(r, x).addScaledVector(u, y); };
    for (const { a, b } of zones) {
      const mid = (a + b) >> 1, len = b - a, base = P.length / 3; for (let i = a; i <= b; i++) { const e = Math.min(1, Math.min(i - a, b - i) * tr.ds / .07); for (const s of [-1, 1]) { P.push(...S(i, s * W / 2, .0012).toArray()); N.push(...u.toArray()); Q.push(s * W / 2, i * tr.ds, e); } if (i < b) { const k = base + (i - a) * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      for (let k = 0; k < GOCCE; k++) { const p = S(a + Math.round(Math.random() * len), (Math.random() - .5) * W * .72, .002), x = Math.random(), y = Math.random(), c = D.length / 3; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { D.push(...p.toArray()); A.push(...r.toArray()); B.push(...w.toArray()); K.push(x, y, e, f); } J.push(c, c + 1, c + 2, c, c + 2, c + 3); }
      for (let k = 0; k < 3; k++) { const p = S(Math.round(a + len * (k + .5) / 3), 0, 0).clone(); p.y += UP + .012 * (k % 2); this.nubi.push({ p, f: Math.random() * 9, s: .9 + Math.random() * .25 }); }
      this.at.push(S(mid, 0, .01).clone());
    }
    const f = (q, k, a, n) => q.setAttribute(k, new THREE.Float32BufferAttribute(a, n)), g = this.film.geometry; g.dispose(); f(g, 'position', P, 3); f(g, 'normal', N, 3); f(g, 'aW', Q, 3); g.setIndex(I); g.computeBoundingSphere();
    for (const m of [this.drops, this.splash]) { const d = m.geometry; d.dispose(); f(d, 'position', D, 3); f(d, 'aA', A, 3); f(d, 'aB', B, 3); f(d, 'aR', K, 4); d.setIndex(J); } this.clouds.count = this.nubi.length; this.place();
  }
  /** Le nuvole oscillano nel vento e cambiano grandezza piano. */
  place() { const t = this.t, w = this.u.uW.value; this.nubi.forEach((n, i) => { const s = n.s * (1 + .07 * Math.sin(t * .7 + n.f)); this.clouds.setMatrixAt(i, M.makeScale(.105 * s, .058 * s, .088 * s).setPosition(n.p.x + w.x * .07 + .012 * Math.sin(t * .5 + n.f), n.p.y + .008 * Math.sin(t * .8 + n.f * 2), n.p.z + w.y * .07 + .012 * Math.cos(t * .43 + n.f))); }); this.clouds.instanceMatrix.needsUpdate = true; }
  tick(dt) {
    if (!this.group.visible) return; const t = this.t += dt, g = .5 + .5 * Math.sin(t * .47) * Math.sin(t * .29 + 1), f = t * .11; this.u.uTime.value = t % 1000; // raffiche: il vento cresce, cala e gira piano
    this.u.uW.value.set(Math.cos(f), Math.sin(f)).multiplyScalar(.10 + .34 * g); this.fog.u.uLean.value.set(this.u.uW.value.x * .5, 0, this.u.uW.value.y * .5); this.fog.tick(dt); this.place();
  }
}
const M = new THREE.Matrix4();
