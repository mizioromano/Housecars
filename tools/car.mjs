// Riduce CarConcept (Khronos/DGG, CC-BY 4.0) a un modello leggero per il visore, senza loghi.
import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,quantize,prune,reorder,meshopt} from '@gltf-transform/functions';import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const src=await io.read(process.argv[2]);
const drop=/Wiper|InteriorDoor|InteriorRear|Pedal|License|Emblem|Handle[LR]$|Handle0|Column|SteeringCylinder|SteeringBase|Engine|BrakePad|Floormats|SeatsFrame|InteriorMid|InteriorFloor$/;
const G={},add=(g,p,M,off)=>{const o=G[g]??={p:[],n:[],i:[]};const P=p.getAttribute('POSITION'),N=p.getAttribute('NORMAL'),I=p.getIndices();const b=o.p.length/3;const v=[];
 for(let k=0;k<P.getCount();k++){P.getElement(k,v);o.p.push(M[0]*v[0]+M[4]*v[1]+M[8]*v[2]+M[12]-off[0],M[1]*v[0]+M[5]*v[1]+M[9]*v[2]+M[13]-off[1],M[2]*v[0]+M[6]*v[1]+M[10]*v[2]+M[14]-off[2]);
  N.getElement(k,v);const n=[M[0]*v[0]+M[4]*v[1]+M[8]*v[2],M[1]*v[0]+M[5]*v[1]+M[9]*v[2],M[2]*v[0]+M[6]*v[1]+M[10]*v[2]];const l=Math.hypot(...n)||1;o.n.push(n[0]/l,n[1]/l,n[2]/l)}
 for(let k=0;k<I.getCount();k++)o.i.push(b+I.getScalar(k))};
const cls=(node,m)=>/Paint 1/.test(m)?'paint1':/Paint 2/.test(m)?'paint2':m=='Glass'?'glass':m=='Brakelight'?'brake':m=='Headlight'?'head':m=='Signallight'?'signal':/Hardware|Mirror/.test(m)?'metal':/Interior 3/.test(m)?'accent':'trim';
const wheels=[];
const walk=(n,wheel)=>{const name=n.getName();if(drop.test(name))return;const M=n.getWorldMatrix();
 if(/^Wheel(Front|Rear)[LR]$/.test(name)){wheels.push([name,...[M[12],M[13],M[14]].map(x=>+x.toFixed(3))]);if(name!='WheelFrontL')return;wheel=[M[12],M[13],M[14]]}
 const me=n.getMesh();if(me)for(const p of me.listPrimitives()){const m=p.getMaterial()?.getName()||'';
  if(wheel)add(/Rim|Disc/.test(m)?(m=='Rim1'?'wrimdark':'wrim'):'wtyre',p,M,wheel);else add(cls(name,m),p,M,[0,0,0])}
 n.listChildren().forEach(c=>walk(c,wheel))};
src.getRoot().listScenes()[0].listChildren().forEach(n=>walk(n,null));
console.log(wheels);
const doc=new Document(),buf=doc.createBuffer(),sc=doc.createScene();
const ratio={paint1:+(process.env.P||.6),paint2:.5,glass:.4,trim:.5,accent:.4,metal:.6,wrim:.35,wrimdark:.12,wtyre:1};
await MeshoptSimplifier.ready;
for(const g in G){const o=G[g];const d2=new Document(),b2=d2.createBuffer();const mk=(d,b,a,t)=>d.createAccessor().setArray(a).setType(t).setBuffer(b);
 const pr=d2.createPrimitive().setAttribute('POSITION',mk(d2,b2,new Float32Array(o.p),'VEC3')).setAttribute('NORMAL',mk(d2,b2,new Float32Array(o.n),'VEC3')).setIndices(mk(d2,b2,new Uint32Array(o.i),'SCALAR'));
 d2.createScene().addChild(d2.createNode().setMesh(d2.createMesh().addPrimitive(pr)));
 await d2.transform(weld(),simplify({simplifier:MeshoptSimplifier,lockBorder:/paint|glass/.test(g),ratio:ratio[g]??1,error:+(process.env.ERR||.0006)}));
 const q=d2.getRoot().listMeshes()[0].listPrimitives()[0];
 const pr2=doc.createPrimitive().setAttribute('POSITION',mk(doc,buf,q.getAttribute('POSITION').getArray().slice(),'VEC3')).setAttribute('NORMAL',mk(doc,buf,q.getAttribute('NORMAL').getArray().slice(),'VEC3')).setIndices(mk(doc,buf,q.getIndices().getArray().slice(),'SCALAR'));
 sc.addChild(doc.createNode(g).setMesh(doc.createMesh(g).addPrimitive(pr2)));console.log(g,o.i.length/3,'->',q.getIndices().getCount()/3)}
await doc.transform(quantize({quantizePosition:14,quantizeNormal:10}));
await io.write('assets/gt.glb',doc);
