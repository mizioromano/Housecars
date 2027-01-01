// La mappa della casa, tenuta in memoria: la prima volta si prende dal visore, poi si riaggancia alla casa con un'ancora permanente
// e il gioco parte subito, con tutte le stanze. Le novità del visore la aggiornano in silenzio.
import * as THREE from 'three';
import { insidePoly } from './geom.js?v=11';
const DB = 'housecars', KEY = 'casa', A = new THREE.Vector3();
const db = (mode, f) => new Promise((ok, no) => { const o = indexedDB.open(DB, 1); o.onupgradeneeded = () => o.result.createObjectStore('m'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('m', mode), q = f(t.objectStore('m')); t.oncomplete = () => { o.result.close(); ok(q.result); }; t.onerror = t.onabort = () => no(t.error); }; });
const move = (v, M) => A.fromArray(v).applyMatrix4(M).toArray();

export class HouseMap {
  constructor() { this.saved = null; this.ready = db('readonly', s => s.get(KEY)).then(m => { if (m?.v === 1 && m.planes.length) this.saved = m; }).catch(() => {}); }
  /** Nuova sessione: si chiede al visore dove si trova l'ancora della volta scorsa. */
  begin(ses) {
    Object.assign(this, { ses, anchor: null, uuid: null, seeded: false, wait: false, off: false, sig: '', last: '', busy: false });
    const m = this.saved; if (!m || !ses.restorePersistentAnchor) return; this.wait = true;
    ses.restorePersistentAnchor(m.uuid).then(a => { if (this.ses === ses) { this.anchor = a; this.uuid = m.uuid; } }).catch(() => { if (this.ses === ses) this.wait = false; });
  }
  pose(frame, rs) { const o = this.anchor && frame.getPose(this.anchor.anchorSpace, rs); return o && new THREE.Matrix4().fromArray(o.transform.matrix); }
  /** Mette in scan la mappa salvata, al posto giusto. Vero appena è pronta. */
  seed(frame, rs, scan) {
    if (this.seeded || !this.saved || !this.wait) return this.seeded; let M = null; try { M = this.pose(frame, rs); } catch { this.wait = false; } if (!M) return false;
    const had = new Map([scan.p, scan.m].map(m => [m, [...m.values()]])), has = (map, l, c) => had.get(map).some(q => q.label === l && q.c.distanceTo(c) < .25);
    for (const p of this.saved.planes) { const points = p.points.map(v => move(v, M)), c = points.reduce((a, v) => a.add(A.fromArray(v)), new THREE.Vector3()).divideScalar(points.length); if (!has(scan.p, p.label, c)) scan.p.set({}, { label: p.label, orientation: p.orientation, points, c, old: true }); }
    for (const m of this.saved.meshes) { const T = M.clone().multiply(new THREE.Matrix4().fromArray(m.M)), mid = new THREE.Vector3(...m.mid), c = mid.clone().applyMatrix4(T); if (!has(scan.m, m.label, c)) scan.m.set({}, { label: m.label, v: m.v, i: m.i, mid, M: T, c, old: true }); }
    this.wait = false; return this.seeded = true;
  }
  /** Nelle stanze che il visore sta mostrando ora, ciò che nella mappa non c'è più viene tolto. */
  clean(scan) {
    const live = [...scan.p.values()].filter(q => !q.old), floors = live.filter(q => q.label === 'floor').map(q => q.points.map(v => [v[0], v[2]])), gone = q => q.old && floors.some(f => insidePoly(q.c.x, q.c.z, f)); if (!floors.length) return;
    for (const [k, q] of scan.p) if (gone(q)) scan.p.delete(k); if ([...scan.m.values()].some(q => !q.old)) for (const [k, q] of scan.m) if (gone(q)) scan.m.delete(k);
  }
  /** Salva la mappa quando è cambiata ed è ferma da due letture. */
  save(frame, rs, scan, p, y) {
    if (this.off || this.busy || this.wait || ![...scan.p.values()].some(q => !q.old)) return; this.clean(scan);
    let n = 0; for (const q of scan.m.values()) n += q.v.length; const sig = [scan.p.size, scan.m.size, n].join(); if (sig === this.sig) return; if (sig !== this.last) { this.last = sig; return; }
    const ses = this.ses, fail = () => { if (this.ses === ses) { this.off = true; this.busy = false; } };
    try {
      if (!this.anchor) {
        if (!frame.createAnchor) return void (this.off = true); this.busy = true; const old = this.saved?.uuid;
        frame.createAnchor(new XRRigidTransform({ x: p.x, y, z: p.z }), rs).then(a => a.requestPersistentHandle().then(id => { if (this.ses !== ses) return; this.anchor = a; this.uuid = id; this.busy = false; if (old && old !== id) ses.deletePersistentAnchor?.(old).catch(() => {}); })).catch(fail); return;
      }
      const M = this.pose(frame, rs); if (!M) return; M.invert(); this.busy = true;
      const map = { v: 1, uuid: this.uuid, planes: [...scan.p.values()].map(q => ({ label: q.label, orientation: q.orientation, points: q.points.map(v => move(v, M)) })), meshes: [...scan.m.values()].map(q => ({ label: q.label, v: q.v, i: q.i, mid: q.mid.toArray(), M: M.clone().multiply(q.M).toArray() })) };
      db('readwrite', s => s.put(map, KEY)).then(() => { this.saved = map; this.sig = sig; this.busy = false; }).catch(fail);
    } catch { fail(); }
  }
  /** Dimentica la mappa: la si riprende da capo dal visore. */
  forget() { this.saved = null; this.seeded = this.wait = false; this.sig = this.last = ''; db('readwrite', s => s.delete(KEY)).catch(() => {}); }
}
