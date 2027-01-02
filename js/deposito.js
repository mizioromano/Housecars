// Dove si conserva la mappa della casa: IndexedDB nel browser; nell'app per Quest, che non ce l'ha, localStorage con i numeri compressi.
const DB = 'housecars', KEY = 'casa';
const db = (mode, f) => new Promise((ok, no) => { const o = indexedDB.open(DB, 1); o.onupgradeneeded = () => o.result.createObjectStore('m'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('m', mode), q = f(t.objectStore('m')); t.oncomplete = () => { o.result.close(); ok(q.result); }; t.onerror = t.onabort = () => no(t.error); }; });
export const text = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
export const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

/** Mappa in testo: i vertici diventano interi a 16 bit (errore sotto il millimetro in una stanza). */
export function encode(map) {
  return JSON.stringify({ ...map, meshes: map.meshes.map(m => { let k = 1e-6, top = 0; for (const x of m.v) k = Math.max(k, Math.abs(x)); for (const x of m.i) top = Math.max(top, x); k /= 32767; const wide = top > 65535;
    return { ...m, v: text(Int16Array.from(m.v, x => Math.round(x / k))), k, i: text(wide ? Uint32Array.from(m.i) : Uint16Array.from(m.i)), wide }; }) });
}
export function decode(s) {
  const map = JSON.parse(s); map.meshes = map.meshes.map(({ k, wide, ...m }) => ({ ...m, v: Float32Array.from(new Int16Array(bytes(m.v)), x => x * k), i: wide ? new Uint32Array(bytes(m.i)) : Uint32Array.from(new Uint16Array(bytes(m.i))) })); return map;
}
const local = {
  async get() { const s = localStorage.getItem(KEY); return s ? decode(s) : undefined; },
  async put(map) { // se non ci sta tutto si rinuncia alle superfici più pesanti: muri, pavimenti e porte restano sempre
    for (let meshes = [...map.meshes].sort((a, b) => a.v.length - b.v.length); ; meshes = meshes.slice(0, -1)) try { return localStorage.setItem(KEY, encode({ ...map, meshes })); } catch (e) { if (!meshes.length) throw e; }
  },
  async del() { localStorage.removeItem(KEY); },
};
export const store = typeof indexedDB === 'undefined' ? local : { get: () => db('readonly', s => s.get(KEY)), put: m => db('readwrite', s => s.put(m, KEY)), del: () => db('readwrite', s => s.delete(KEY)) };
const fav = 'preferite';
/** Le piste preferite: testo JSON, accanto alla mappa ma separate, così rileggere la casa non le tocca. */
export const shelf = typeof indexedDB === 'undefined' ? { async get() { return localStorage.getItem(fav); }, async put(s) { localStorage.setItem(fav, s); } } : { get: () => db('readonly', s => s.get(fav)), put: v => db('readwrite', s => s.put(v, fav)) };
