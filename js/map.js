// La mappa della casa, tenuta in memoria: la prima volta si prende dal visore, poi il gioco capisce da solo in che punto della casa si trova,
// da un'ancora permanente o dalla forma della stanza che il visore vede, e usa tutte le stanze. Le novità la aggiornano in silenzio.
import * as THREE from 'three';
import { insidePoly } from './geom.js?v=12';
import { locate } from './align.js?v=12';
const DB = 'housecars', KEY = 'casa', A = new THREE.Vector3();
const db = (mode, f) => new Promise((ok, no) => { const o = indexedDB.open(DB, 1); o.onupgradeneeded = () => o.result.createObjectStore('m'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('m', mode), q = f(t.objectStore('m')); t.oncomplete = () => { o.result.close(); ok(q.result); }; t.onerror = t.onabort = () => no(t.error); }; });
const move = (v, M) => A.fromArray(v).applyMatrix4(M).toArray();

/** Matrice dallo spostamento trovato da locate(). */
export const matrix = T => new THREE.Matrix4().set(T.c, 0, T.s, T.x, 0, 1, 0, T.y, -T.s, 0, T.c, T.z, 0, 0, 0, 1);
const fresh = scan => [...scan.p.values()].filter(q => !q.old);

export class HouseMap {
  constructor() { this.saved = null; this.ready = db('readonly', s => s.get(KEY)).then(m => { if (m?.v === 2 && m.planes.length) this.saved = m; }).catch(() => {}); }
  /** Nuova sessione: si chiede al visore dove si trova l'ancora della volta scorsa. local: uno spazio in cui le ancore si possono creare. */
  begin(ses) {
    Object.assign(this, { ses, anchor: null, uuid: null, local: null, seeded: false, how: '', wait: !!this.saved, tries: 0, sig: '', last: '', busy: false, born: performance.now() });
    ses.requestReferenceSpace('local').then(l => { if (this.ses === ses) this.local = l; }).catch(() => {});
    const m = this.saved; if (!m?.uuid || !ses.restorePersistentAnchor) return;
    ses.restorePersistentAnchor(m.uuid).then(a => { if (this.ses === ses) { this.anchor = a; this.uuid = m.uuid; } }).catch(() => {});
  }
  pose(frame, rs) { try { const o = this.anchor && frame.getPose(this.anchor.anchorSpace, rs); return o ? new THREE.Matrix4().fromArray(o.transform.matrix) : null; } catch { return null; } }
  /** Capisce dove siamo e mette in scan tutta la mappa salvata, al posto giusto. */
  seed(frame, rs, scan) {
    const S = this.saved; if (this.seeded || !S) return this.seeded; const live = fresh(scan); let T = null;
    const at = live.length && locate(S.planes, live); if (at) { T = matrix(at.T); this.how = 'forma'; } // prima ciò che il visore vede, che è sempre al posto giusto
    else if (S.A) { const P = this.uuid === S.uuid && this.pose(frame, rs); if (P) { T = P.multiply(new THREE.Matrix4().fromArray(S.A).invert()); this.how = 'ancora'; } }
    if (!T) return false; const had = new Map([scan.p, scan.m].map(m => [m, [...m.values()]])), has = (map, l, c) => had.get(map).some(q => q.label === l && q.c.distanceTo(c) < .3);
    for (const p of S.planes) { const points = p.points.map(v => move(v, T)), c = points.reduce((a, v) => a.add(A.fromArray(v)), new THREE.Vector3()).divideScalar(points.length); if (!has(scan.p, p.label, c)) scan.p.set({}, { label: p.label, orientation: p.orientation, points, c, old: true }); }
    for (const m of S.meshes) { const M = T.clone().multiply(new THREE.Matrix4().fromArray(m.M)), mid = new THREE.Vector3(...m.mid), c = mid.clone().applyMatrix4(M); if (!has(scan.m, m.label, c)) scan.m.set({}, { label: m.label, v: m.v, i: m.i, mid, M, c, old: true }); }
    this.wait = false; return this.seeded = true;
  }
  /** Nelle stanze che il visore sta mostrando ora, ciò che nella mappa non c'è più viene tolto. */
  clean(scan) {
    const floors = fresh(scan).filter(q => q.label === 'floor').map(q => q.points.map(v => [v[0], v[2]])), gone = q => q.old && floors.some(f => insidePoly(q.c.x, q.c.z, f)); if (!floors.length) return;
    for (const [k, q] of scan.p) if (gone(q)) scan.p.delete(k); if ([...scan.m.values()].some(q => !q.old)) for (const [k, q] of scan.m) if (gone(q)) scan.m.delete(k);
  }
  /** Un'ancora permanente vicino al giocatore. Nello spazio illimitato alcuni browser non le creano: si prova da altri riferimenti, poi se ne fa a meno. */
  anchorHere(frame, rs, p, y) {
    if (this.anchor || this.busy || this.tries > 2 || !frame.createAnchor) return; const ses = this.ses, n = this.tries++; let base = rs, t = new XRRigidTransform({ x: p.x, y, z: p.z });
    try { if (n < 2 && this.local) { const o = frame.getPose(rs, this.local); if (!o) return; base = this.local; const v = A.set(p.x, y, p.z).applyMatrix4(new THREE.Matrix4().fromArray(o.transform.matrix)); t = new XRRigidTransform({ x: v.x, y: v.y, z: v.z }, o.transform.orientation); }
      const old = this.saved?.uuid; this.busy = true; frame.createAnchor(t, base).then(a => a.requestPersistentHandle().then(id => { if (this.ses !== ses) return; this.anchor = a; this.uuid = id; if (old && old !== id) ses.deletePersistentAnchor?.(old).catch(() => {}); })).catch(() => {}).finally(() => { if (this.ses === ses) this.busy = false; });
    } catch { this.busy = false; }
  }
  /** Salva la mappa quando è cambiata ed è ferma da due letture. */
  save(frame, rs, scan, p, y) {
    const live = fresh(scan), floors = a => a.filter(q => q.label === 'floor').length; if (!floors(live)) return; this.anchorHere(frame, rs, p, y); if (this.busy) return;
    if (this.saved && !this.seeded && floors(live) < floors(this.saved.planes) && performance.now() - this.born < 6e4) return; // non si sa ancora dove siamo: la mappa buona non si butta
    this.clean(scan); const P = this.pose(frame, rs), ses = this.ses; let n = 0; for (const q of scan.m.values()) n += q.v.length; const sig = [scan.p.size, scan.m.size, n, P ? this.uuid : ''].join(); if (sig === this.sig) return; if (sig !== this.last) { this.last = sig; return; }
    const map = { v: 2, uuid: P ? this.uuid : null, A: P ? P.toArray() : null, planes: [...scan.p.values()].map(q => ({ label: q.label, orientation: q.orientation, points: q.points })), meshes: [...scan.m.values()].map(q => ({ label: q.label, v: q.v, i: q.i, mid: q.mid.toArray(), M: q.M.toArray() })) };
    this.busy = true; db('readwrite', s => s.put(map, KEY)).then(() => { this.saved = map; if (this.ses === ses) { this.sig = sig; this.seeded = true; } }).catch(() => { this.sig = sig; }).finally(() => { if (this.ses === ses) this.busy = false; });
  }
  /** Dimentica la mappa: la si riprende da capo dal visore. */
  forget() { this.saved = null; this.seeded = this.wait = false; this.sig = this.last = ''; db('readwrite', s => s.delete(KEY)).catch(() => {}); }
}
