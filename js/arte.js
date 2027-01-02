// Modelli e texture fatti con Blender (sorgenti in tools/blender): auto, pista, struttura in tubolari, comandi e titolo.
// Ogni famiglia ha un solo atlante: _c colore, _m ombra/ruvidità/metallo, _n rilievo, _k maschere di vernice e lucido.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

const url = f => new URL('../assets/' + f, import.meta.url).href;
export const A = {};
/** Legge un GLB e ne restituisce le geometrie per nome, già in metri. */
async function glb(f) {
  const g = await new GLTFLoader().loadAsync(url(f)), o = {}; g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (!m.isMesh) return; const q = m.geometry.clone(); for (const k of ['position', 'normal', 'uv']) { const a = q.attributes[k]; if (a && !(a.array instanceof Float32Array)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); q.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } } // i file tengono interi a 16 bit, qui tornano decimali
    q.applyMatrix4(m.matrixWorld); const v = q.attributes.uv; if (v) for (let i = 0; i < v.count; i++) v.setY(i, 1 - v.getY(i)); o[m.name] = q; }); // il glTF misura le v dall'alto
  return o;
}
async function maps(f, letters, wrap) {
  const o = {}; await Promise.all([...letters].map(async k => { const t = o[k] = await new THREE.TextureLoader().loadAsync(url(`${f}_${k}.jpg`)); if (k === 'c') t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.shared = true; }));
  return o;
}
/** Le proprietà di un materiale three per un atlante. */
export const skin = t => ({ map: t.c, aoMap: t.m, roughnessMap: t.m, metalnessMap: t.m, normalMap: t.n, roughness: 1, metalness: 1 });
const FILE = { gt: ['gt60', 'gt'], f1: ['monoposto', 'monoposto'] }, auto = {};
/** Carica un'auto solo quando serve; le volte dopo è già pronta. */
export const needCar = k => auto[k] ??= (async () => { const [f, t] = FILE[k] || [k, k], [g, m] = await Promise.all([glb(f + '.glb'), maps(t, 'cmnk')]); A[k] = { g, t: m }; })().catch(e => { delete auto[k]; throw e; });
/** Libera la memoria grafica delle auto che non si vedono: three la riempie da solo se tornano in scena. */
export function freeCars(keep) { for (const k in auto) if (A[k] && !keep.has(k)) { for (const t of Object.values(A[k].t)) t.dispose(); for (const g of Object.values(A[k].g)) g.dispose(); } }
export async function loadArt() {
  const set = async (k, file, letters, wrap) => { const [g, t] = await Promise.all([file && glb(file + '.glb'), maps(k, letters, wrap)]); A[k] = { g, t }; };
  await Promise.all([glb('ombre.glb').then(g => { A.ombre = g; }), glb('titolo.glb').then(g => { A.titolo = g; }), set('ferro', 'ferro', 'cmn', true), set('pista', null, 'cmn', true), set('comando', 'comando', 'cmn')]);
}
