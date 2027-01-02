// Modelli e texture fatti con Blender (sorgenti in tools/blender): auto, pista, struttura in tubolari e comandi.
// Ogni famiglia ha un solo atlante: _c colore, _m ombra/ruvidità/metallo, _n rilievo, _k maschere di vernice e lucido.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

const url = f => new URL('../assets/' + f, import.meta.url).href;
export const A = {};
/** Legge un GLB e ne restituisce le geometrie per nome, già in metri. */
async function glb(f) {
  const g = await new GLTFLoader().loadAsync(url(f)), o = {}; g.scene.updateMatrixWorld(true);
  g.scene.traverse(m => { if (!m.isMesh) return; const q = m.geometry.clone().applyMatrix4(m.matrixWorld), v = q.attributes.uv; if (v) for (let i = 0; i < v.count; i++) v.setY(i, 1 - v.getY(i)); o[m.name] = q; }); // il glTF misura le v dall'alto
  return o;
}
async function maps(f, letters, wrap) {
  const o = {}; await Promise.all([...letters].map(async k => { const t = o[k] = await new THREE.TextureLoader().loadAsync(url(`${f}_${k}.jpg`)); if (k === 'c') t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.shared = true; }));
  return o;
}
/** Le proprietà di un materiale three per un atlante. */
export const skin = t => ({ map: t.c, aoMap: t.m, roughnessMap: t.m, metalnessMap: t.m, normalMap: t.n, roughness: 1, metalness: 1 });
export async function loadArt() {
  const set = async (k, file, letters, wrap) => { const [g, t] = await Promise.all([file && glb(file + '.glb'), maps(k === 'f1' ? 'monoposto' : k, letters, wrap)]); A[k] = { g, t }; };
  await Promise.all([glb('ombre.glb').then(g => { A.ombre = g; }), set('gt', 'gt60', 'cmnk'), set('f1', 'monoposto', 'cmnk'), set('ferro', 'ferro', 'cmn', true), set('pista', null, 'cmn', true), set('comando', 'comando', 'cmn')]);
}
