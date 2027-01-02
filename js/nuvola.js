// Nuvole vere: un volume morbido calcolato nel fragment shader dentro un piccolo ellissoide. Ribolle di continuo, prende luce dall'alto e può accendersi da dentro.
// Costa poco perché ogni nuvola occupa pochi pixel: da lontano pochi passi, e vicinissima al viso svanisce (così non copre mai la vista).
import * as THREE from 'three';
const V = THREE.Vector3;
let tex; /** Rumore 256 × 256: il verde è il rosso spostato di (37, 239), così una sola lettura dà due strati di un rumore a tre dimensioni. */
export function noiseTex() {
  if (tex) return tex; const n = 256, d = new Uint8Array(n * n * 4), r = new Uint8Array(n * n).map(() => Math.random() * 256);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; d[i * 4] = r[i]; d[i * 4 + 1] = r[((y - 239 + n) % n) * n + (x - 37 + n) % n]; d[i * 4 + 2] = r[(i * 7 + 13) % (n * n)]; d[i * 4 + 3] = 255; }
  tex = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; return tex;
}
export const NOISE = 'uniform sampler2D uN;float noise(vec3 x){vec3 p=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 u=p.xy+vec2(37.,239.)*p.z+f.xy;vec2 r=textureLod(uN,(u+.5)/256.,0.).yx;return mix(r.x,r.y,f.z);}';
/** Posizione dell'occhio ricavata dalla matrice di vista: giusta per ciascun occhio del visore. */
const EYE = 'vec3 eye(){return -(transpose(mat3(viewMatrix))*viewMatrix[3].xyz);}';
/** Colori in luce lineare con alfa già moltiplicato; con alfa zero è luce pura che si somma a ciò che sta dietro. */
export const OUT = 'void esci(vec3 c,float a){gl_FragColor=vec4(c/max(a,.001),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*a,a);}';

const BLOB = [[0, 0, 0, .78], [.44, -.12, .08, .60], [-.44, -.14, -.06, .60], [.2, .30, -.1, .54], [-.24, .24, .12, .56], [.02, -.10, .34, .56]];
/** Precisione di tutte le nuvole, da 1 in giù: il gioco la abbassa se il visore non tiene il passo. */
export const FINE = { value: 1 };
export class Clouds {
  /** n: quante nuvole; passi: precisione; seme: nuvole diverse. */
  constructor(n, { steps = 16, grain = 34, thick = 5.5 } = {}) {
    const U = this.u = { uF: FINE, uN: { value: noiseTex() }, uT: { value: Math.random() * 50 }, uDark: { value: 0 }, uGlow: { value: 0 }, uLp: { value: new V() }, uLean: { value: new V() }, uB: { value: BLOB.map(b => new THREE.Vector4(...b)) } };
    const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: `varying vec3 vP,vO,vS;varying float vK,vF;${EYE}
void main(){mat4 M=modelMatrix*instanceMatrix;vec3 e=eye();vP=position;vO=(inverse(M)*vec4(e,1.)).xyz;vS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vK=fract(float(gl_InstanceID)*.381)*40.;
float d=distance(e,M[3].xyz);vF=smoothstep(.28,.55,d);gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vP,vO,vS;varying float vK,vF;uniform float uT,uDark,uGlow,uF;uniform vec3 uLp,uLean;uniform vec4 uB[6];${NOISE}${OUT}
float dens(vec3 q){float e=1.-dot(q,q);if(e<=0.)return 0.;vec3 w=q-uLean*(q.y+.25);if(w.y<-.12)w.y=-.12+(w.y+.12)*1.7;float f=0.;for(int i=0;i<6;i++){vec3 d=(w-uB[i].xyz)/uB[i].w;float k=max(0.,1.-dot(d,d));f+=k*k;}if(f<=.02)return 0.;
vec3 x=q*vS*${grain.toFixed(1)}+vK;float n=noise(x+vec3(0.,-uT*.55,uT*.2))*.62+noise(x*2.4+vec3(uT*.3,-uT*1.1,0.))*.38;return clamp((f*.9+(n-.60)*1.5)*1.6,0.,1.)*smoothstep(0.,.22,e);}
void main(){if(vF<=.01)discard;vec3 d=normalize(vP-vO);float b=dot(vO,d),c=dot(vO,vO)-1.,h=b*b-c;if(h<=0.)discard;h=sqrt(h);float t=max(0.,-b-h),nP=floor(${steps.toFixed(1)}*uF),s=(-b+h-t)/nP;t+=s*.5;
vec3 L=normalize(vec3(.45,.8,.4)),C=vec3(0.);float a=0.;vec3 chi=mix(vec3(1.02,1.,.97),vec3(.20,.23,.31),uDark),scu=mix(vec3(.36,.43,.55),vec3(.016,.021,.036),uDark);
for(int i=0;i<${steps};i++){if(float(i)>=nP)break;vec3 p=vO+d*t;float n=dens(p);if(n>.01){float o=dens(p+L*.2)+.6*dens(p+L*.42);vec3 k=mix(scu,chi,exp(-o*1.5)*(.55+.45*smoothstep(-.6,.7,p.y)));vec3 g=(p-uLp)*vec3(1.,.8,1.);k+=vec3(.50,.68,1.)*uGlow*exp(-dot(g,g)*9.)*(.35+.65*n);float q=1.-exp(-n*s*${thick.toFixed(1)});C+=(1.-a)*q*k;a+=(1.-a)*q;if(a>.97)break;}t+=s;}
if(a<.004)discard;esci(C*vF,a*vF);}` });
    const m = this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.06, 3), mat, n); m.count = 0; m.frustumCulled = false; m.renderOrder = 3; m.castShadow = true;
    m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.customDepthMaterial.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position*.7;'); };
  }
  tick(dt) { const t = this.u.uT.value += dt; this.u.uB.value.forEach((b, i) => { const [x, y, z, r] = BLOB[i], k = t * (.55 + i * .07); b.set(x + .09 * Math.sin(k + i * 2.1), y + .07 * Math.sin(k * 1.3 + i), z + .09 * Math.cos(k * .9 + i * 1.7), r * (1 + .13 * Math.sin(k * 1.7 + i * 2.6))); }); }
}
