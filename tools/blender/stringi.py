"""Dimezza il peso dei GLB in assets: posizioni, normali e UV in interi a 16 bit (KHR_mesh_quantization, senza riempitivi: li legge js/arte.js).
Si usa con il Python di Blender, dopo aver rifatto i modelli: python stringi.py"""
import glob, json, os, struct
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__)); ASSET = os.path.join(QUI, '..', '..', 'assets')
if not os.path.isdir(ASSET): ASSET = os.path.join(QUI, '..', '..', 'assets')
for f in sorted(glob.glob(os.path.join(ASSET, '*.glb'))):
    d = open(f, 'rb').read(); n = struct.unpack_from('<I', d, 12)[0]; J = json.loads(d[20:20 + n]); B = d[28 + n:]
    if 'KHR_mesh_quantization' in J.get('extensionsUsed', []): continue
    def leggi(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; t = {5126: 'f4', 5123: 'u2', 5125: 'u4'}[a['componentType']]
        assert 'byteStride' not in v or v['byteStride'] == k * 4; return np.frombuffer(B, '<' + t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    out, AC, BV = bytearray(), [], []
    def scrivi(x, tipo, comp, norm=False, **k):
        while len(out) % 4: out.append(0)
        BV.append(dict(buffer=0, byteOffset=len(out), byteLength=x.nbytes)); out.extend(x.tobytes()); AC.append(dict(bufferView=len(BV) - 1, componentType=comp, count=len(x), type=tipo, **({'normalized': True} if norm else {}), **k)); return len(AC) - 1
    for q in J['nodes']:
        if 'mesh' not in q: continue
        assert not {'rotation', 'scale', 'matrix', 'translation'} & set(q), (f, q); P = J['meshes'][q['mesh']]['primitives']; assert len(P) == 1; a = P[0]['attributes']; p = leggi(a['POSITION']); c = (p.min(0) + p.max(0)) / 2; s = float(np.abs(p - c).max()) or 1.0
        i = np.round((p - c) / s * 32767).astype('<i2'); N = {'POSITION': scrivi(i, 'VEC3', 5122, True, min=i.min(0).tolist(), max=i.max(0).tolist())}; q['translation'] = [float(x) for x in c]; q['scale'] = [s] * 3
        if 'NORMAL' in a: N['NORMAL'] = scrivi(np.round(np.clip(leggi(a['NORMAL']), -1, 1) * 32767).astype('<i2'), 'VEC3', 5122, True)
        if 'TEXCOORD_0' in a:
            u = leggi(a['TEXCOORD_0']); N['TEXCOORD_0'] = scrivi(np.round(u * 65535).astype('<u2'), 'VEC2', 5123, True) if u.min() >= 0 and u.max() <= 1 else scrivi(u, 'VEC2', 5126)
        x = leggi(P[0]['indices']); P[0]['attributes'] = N; P[0]['indices'] = scrivi(x.astype('<u2') if x.max() < 65535 else x.astype('<u4'), 'SCALAR', 5123 if x.max() < 65535 else 5125)
    while len(out) % 4: out.append(0)
    J.update(accessors=AC, bufferViews=BV, buffers=[dict(byteLength=len(out))], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization']); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    w = struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + bytes(out); open(f, 'wb').write(w); print(os.path.basename(f), len(d) // 1024, '->', len(w) // 1024, 'KB')
