"""Officina di Housecars: forme, materiali a nodi, cottura delle texture ed esportazione per il gioco.

Unità: centimetri del modellino (auto lunga 14 cm). Le posizioni si danno come nel gioco: G(x, alto, avanti).
"""
import math
import os
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

QUI = os.path.dirname(os.path.abspath(__file__))
ASSET = os.path.join(QUI, '..', '..', 'assets')
RENDER = os.path.join(QUI, 'render')
TAU = math.tau


def G(x, u, f):
    return Vector((x, -f, u))


# ---------------------------------------------------------------- nodi: si scrivono come formule
class S:
    """Una presa di un nodo (o un numero) con cui fare conti."""
    t = None

    def __init__(s, v): s.v = v.v if isinstance(v, S) else v
    @staticmethod
    def op(kind, *a):
        if not any(isinstance(x, S) and not isinstance(x.v, (int, float)) for x in a):
            pass
        n = S.t.nodes.new('ShaderNodeMath'); n.operation = kind
        for i, x in enumerate(a): S.put(n.inputs[i], x)
        return S(n.outputs[0])
    @staticmethod
    def put(sock, x):
        if isinstance(x, S): x = x.v
        if isinstance(x, (int, float)):
            if sock.type == 'RGBA': sock.default_value = (x, x, x, 1)
            elif sock.type == 'VECTOR': sock.default_value = (x, x, x)
            else: sock.default_value = x
        elif isinstance(x, (tuple, list)): sock.default_value = (*x, 1) if sock.type == 'RGBA' else x
        else: S.t.links.new(x, sock)
    def __add__(s, o): return S.op('ADD', s, o)
    def __sub__(s, o): return S.op('SUBTRACT', s, o)
    def __mul__(s, o): return S.op('MULTIPLY', s, o)
    def __truediv__(s, o): return S.op('DIVIDE', s, o)
    __radd__ = __add__
    __rmul__ = __mul__
    def __rsub__(s, o): return S.op('SUBTRACT', o, s)
    def __rtruediv__(s, o): return S.op('DIVIDE', o, s)
    def __pow__(s, o): return S.op('POWER', s, o)
    def __neg__(s): return S.op('MULTIPLY', s, -1)
    def __lt__(s, o): return S.op('LESS_THAN', s, o)
    def __gt__(s, o): return S.op('GREATER_THAN', s, o)
    def abs(s): return S.op('ABSOLUTE', s)
    def frac(s): return S.op('FRACT', s)
    def floor(s): return S.op('FLOOR', s)
    def sqrt(s): return S.op('SQRT', s)
    def sin(s): return S.op('SINE', s)
    def min(s, o): return S.op('MINIMUM', s, o)
    def max(s, o): return S.op('MAXIMUM', s, o)
    def atan2(s, o): return S.op('ARCTAN2', s, o)
    def sat(s): return s.max(0).min(1)
    def step(s, a, b):
        """Da 0 a 1 mentre passa da a a b, morbido."""
        n = S.t.nodes.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'
        S.put(n.inputs[0], s); n.inputs[1].default_value = a; n.inputs[2].default_value = b
        return S(n.outputs[0])


def mix(a, b, k):
    n = S.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'
    S.put(n.inputs[0], k); S.put(n.inputs[6], a); S.put(n.inputs[7], b)
    return S(n.outputs[2])


def lerp(a, b, k): return S(a) + (S(b) - a) * k


def vec(x, y, z):
    n = S.t.nodes.new('ShaderNodeCombineXYZ')
    for i, q in enumerate((x, y, z)): S.put(n.inputs[i], q)
    return S(n.outputs[0])


def noise(scale, detail=3, rough=.55, at=None, dist=0):
    n = S.t.nodes.new('ShaderNodeTexNoise'); S.put(n.inputs['Vector'], at or pos())
    n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist
    return S(n.outputs[0])


def voronoi(scale, at=None, feature='F1', out=0):
    n = S.t.nodes.new('ShaderNodeTexVoronoi'); n.feature = feature; S.put(n.inputs['Vector'], at or pos()); n.inputs['Scale'].default_value = scale
    return S(n.outputs[out])


def pos():
    n = S.t.nodes.new('ShaderNodeTexCoord'); return S(n.outputs['Object'])


def xuf(at=None):
    """Coordinate come nel gioco: x, alto, avanti."""
    n = S.t.nodes.new('ShaderNodeSeparateXYZ'); S.put(n.inputs[0], at or pos())
    return S(n.outputs[0]), S(n.outputs[2]), -S(n.outputs[1])


def normale():
    n = S.t.nodes.new('ShaderNodeNewGeometry'); m = S.t.nodes.new('ShaderNodeSeparateXYZ'); S.t.links.new(n.outputs['Normal'], m.inputs[0])
    return S(m.outputs[0]), S(m.outputs[2]), -S(m.outputs[1])


def cavo(dist=.5, samples=16):
    n = S.t.nodes.new('ShaderNodeAmbientOcclusion'); n.samples = samples; n.inputs['Distance'].default_value = dist
    return S(n.outputs['AO'])


def spigolo(r=.03):
    """1 sugli spigoli vivi, 0 altrove."""
    t = S.t; b, g, d = t.nodes.new('ShaderNodeBevel'), t.nodes.new('ShaderNodeNewGeometry'), t.nodes.new('ShaderNodeVectorMath')
    b.samples = 8; b.inputs['Radius'].default_value = r; d.operation = 'DOT_PRODUCT'
    t.links.new(b.outputs[0], d.inputs[0]); t.links.new(g.outputs['Normal'], d.inputs[1])
    return (1 - S(d.outputs['Value'])).step(.01, .16)


def uvmap():
    n = S.t.nodes.new('ShaderNodeUVMap'); n.uv_map = 'cm'; m = S.t.nodes.new('ShaderNodeSeparateXYZ'); S.t.links.new(n.outputs[0], m.inputs[0])
    return S(m.outputs[0]), S(m.outputs[1])


def scritta(x, y):
    """Maschera della scritta HOUSECARS: x e y da 0 a 1."""
    n = S.t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(QUI, 'scritta.png'), check_existing=True); n.image.colorspace_settings.name = 'Non-Color'; n.extension = 'CLIP'; S.put(n.inputs[0], vec(x, y, 0)); return S(n.outputs[0])


MATS = {}
AO_DIST = [2.0]


def mat(name, fn):
    """fn() rende i canali: C colore, R ruvido, M metallo, A e B vernice a scelta, K trasparente lucido, H rilievo in cm."""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; t = S.t = m.node_tree; t.nodes.clear()
    c = dict(C=(.5, .5, .5), R=.5, M=0, A=0, B=0, K=0, H=None); c.update(fn())
    new, out = t.nodes.new, t.nodes.new('ShaderNodeOutputMaterial'); out.name = 'out'
    def emit(label, sock):
        e = new('ShaderNodeEmission'); e.name = label; S.put(e.inputs[0], sock)
    def pack(*q):
        n = new('ShaderNodeCombineColor')
        for i, x in enumerate(q): S.put(n.inputs[i], x)
        return S(n.outputs[0])
    emit('C', c['C'] if isinstance(c['C'], S) else c['C']); emit('M', pack(cavo(AO_DIST[0], 48), c['R'], c['M'])); emit('K', pack(c['A'], c['B'], c['K']))
    p = new('ShaderNodeBsdfPrincipled'); p.name = 'P'
    a, b = new('ShaderNodeRGB'), new('ShaderNodeRGB'); a.name, b.name = 'tintaA', 'tintaB'; a.outputs[0].default_value, b.outputs[0].default_value = (.5, .01, .01, 1), (.8, .8, .75, 1)
    def mul(x, y):
        n = new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = 'MULTIPLY'; n.inputs[0].default_value = 1; S.put(n.inputs[6], x); S.put(n.inputs[7], y); return S(n.outputs[2])
    base = c['C']
    if c['A'] != 0 or c['B'] != 0: base = mix(mix(base, mul(base, S(a.outputs[0])), c['A']), mul(base, S(b.outputs[0])), c['B'])
    S.put(p.inputs['Base Color'], base); S.put(p.inputs['Roughness'], c['R']); S.put(p.inputs['Metallic'], c['M']); S.put(p.inputs['Coat Weight'], c['K']); p.inputs['Coat Roughness'].default_value = .03
    if c['H'] is not None:
        h = new('ShaderNodeBump'); h.inputs['Distance'].default_value = 1; h.inputs['Strength'].default_value = 1; S.put(h.inputs['Height'], c['H']); t.links.new(h.outputs[0], p.inputs['Normal'])
    t.links.new(p.outputs[0], out.inputs[0]); t.nodes.active = out; MATS[name] = m; return m  # out attivo: con un'immagine attiva Blender deforma le UV secondo le sue proporzioni


def passo(label):
    for m in MATS.values():
        t = m.node_tree; t.links.new(t.nodes[label].outputs[0], t.nodes['out'].inputs[0])


# ---------------------------------------------------------------- forme
PEZZI = []


def obj(name, verts, faces, m, uv=None, q=1, smooth=True):
    """Crea un pezzo. uv: lista per faccia di coordinate in cm; senza, si apre da solo. q: quanta texture merita."""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    me.materials.append(m); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); o['q'] = q
    if uv and len(me.polygons) == len(faces):
        l = me.uv_layers.new(name='UVMap'); k = 0
        for f in uv:
            for c in f: l.data[k].uv = c; k += 1
    PEZZI.append(o); return o


def griglia(name, P, m, q=1, chiuso=False, tappi=(0, 0), uvs=1):
    """Superficie da una griglia di punti P[i][j]; chiuso: l'anello j si richiude; tappi: chiude il primo e l'ultimo anello."""
    n, k = len(P), len(P[0]); V = [p for r in P for p in r]; F, U = [], []
    lj = max(sum((P[i][(j + 1) % k] - P[i][j]).length for j in range(k if chiuso else k - 1)) for i in range(n)); J = k if chiuso else k - 1
    du = [sum((P[i][(b + 1) % k] - P[i][b]).length for i in range(n)) / n for b in range(J)]; uj = [0]
    for d in du: uj.append(uj[-1] + d)
    vi = [0]
    for i in range(1, n): vi.append(vi[-1] + sum((P[i][j] - P[i - 1][j]).length for j in range(k)) / k)
    for i in range(n - 1):
        for j in range(J):
            a, b = i * k + j, i * k + (j + 1) % k; F.append((a, b, b + k, a + k)); U.append([(uj[j], vi[i]), (uj[j + 1], vi[i]), (uj[j + 1], vi[i + 1]), (uj[j], vi[i + 1])])
    for t, i, d in ((tappi[0], 0, -1), (tappi[1], n - 1, 1)):
        if not t: continue
        ring = list(range(i * k, i * k + k)); c = sum((V[a] for a in ring), Vector()) / k; x = (V[ring[0]] - c).normalized(); e = [(V[ring[a]] - c).cross(V[ring[(a + k // 4) % k]] - c) for a in (0,)][0].normalized(); y = e.cross(x)
        pts = [((V[a] - c).dot(x) + uj[-1] + lj * .5 * d, (V[a] - c).dot(y) + lj * (i > 0)) for a in ring]; r = ring if d > 0 else ring[::-1]; F.append(tuple(r)); U.append([pts[a - i * k] for a in r])
    return obj(name, V, F, m, U, q)


def frames(P):
    """Terne lungo una linea, senza torsioni."""
    T = [((P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()) for i in range(len(P))]; n = T[0].orthogonal().normalized(); out = []
    for i, t in enumerate(T):
        if i: n = (T[i - 1].rotation_difference(t) @ n)
        n = (n - t * n.dot(t)).normalized(); out.append((t, n, t.cross(n)))
    return out


def curva(P, passi=6, chiusa=False):
    """Catmull-Rom per i punti dati."""
    P = [Vector(p) for p in P]; n = len(P); out = []
    for i in range(n if chiusa else n - 1):
        g = (lambda k: P[k % n]) if chiusa else (lambda k: P[max(0, min(n - 1, k))]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for s in range(passi): t = s / passi; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    if not chiusa: out.append(P[-1].copy())
    return out


def tubo(name, P, r, m, seg=10, q=1, tappi=(1, 1), schiaccia=1, passi=0, chiuso=False):
    P = [Vector(p) for p in P]
    if passi: P = curva(P, passi, chiuso)
    if chiuso: P = P + [P[0], P[1]]
    R = r if callable(r) else (lambda t: r); rows = []; F = frames(P)
    for i, p in enumerate(P):
        t, a, b = F[i]; rr = R(i / (len(P) - 1)); rows.append([p + a * math.cos(k / seg * TAU) * rr + b * math.sin(k / seg * TAU) * rr * schiaccia for k in range(seg)])
    if chiuso: rows = rows[:-1]; rows[-1] = [v.copy() for v in min(([rows[0][(k + s) % seg] for k in range(seg)] for s in range(seg)), key=lambda z: sum((a - b).length for a, b in zip(z, rows[-1])))]; tappi = (0, 0)
    return griglia(name, rows, m, q, True, tappi)


def tornio(name, prof, asse, centro, m, seg=32, q=1, giro=(0, TAU), tappi=(0, 0), sx=1):
    """Profilo [(raggio, lungo asse)] girato attorno a un asse dato come vettore."""
    a = Vector(asse).normalized(); x = a.orthogonal().normalized(); y = a.cross(x); c = Vector(centro); full = abs(giro[1] - giro[0] - TAU) < 1e-6; n = seg if full else seg + 1
    P = [[c + a * l + (x * math.cos(t) + y * math.sin(t) * sx) * max(r, 1e-4) for t in (giro[0] + (giro[1] - giro[0]) * k / seg for k in range(n))] for r, l in prof]
    return griglia(name, P, m, q, full, tappi)


def cil(name, a, b, r1, m, r2=None, seg=16, q=1, smusso=0):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; r2 = r1 if r2 is None else r2; s = min(smusso, L * .4)
    prof = [(r1, 0), (r2, L)] if not s else [(r1 - s, 0), (r1, s), (r2, L - s), (r2 - s, L)]
    return tornio(name, prof, d, a, m, seg, q, tappi=(1, 1))


def scatola(name, c, dim, m, smusso=.04, rot=None, q=1, seg=2, taper=None):
    """Scatola con dimensioni (x, alto, avanti) e spigoli smussati; taper: (sx, sf) scala della faccia alta."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if taper and v.co.z > 0 else (1, 1); v.co = Vector((v.co.x * dim[0] * k[0], v.co.y * dim[2] * k[1], v.co.z * dim[1]))
    if smusso: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=smusso, segments=seg, affect='EDGES', profile=.5)
    M = Matrix.Translation(Vector(c)) @ (rot.to_4x4() if rot else Matrix()); bm.transform(M); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return finisci(name, me, m, q)


def sfera(name, c, r, m, q=1, seg=24, rings=14, rot=None):
    """r: raggio o (x, alto, avanti)."""
    r = (r, r, r) if isinstance(r, (int, float)) else r; bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    bm.transform(Matrix.Translation(Vector(c)) @ (rot.to_4x4() if rot else Matrix()) @ Matrix.Diagonal((r[0], r[2], r[1], 1))); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return finisci(name, me, m, q)


def toro(name, c, asse, R, r, m, seg=36, lato=8, q=1, sx=1):
    a = Vector(asse).normalized(); x = a.orthogonal().normalized(); y = a.cross(x); c = Vector(c)
    P = [[c + (x * math.cos(i / seg * TAU) + y * math.sin(i / seg * TAU)) * (R + r * math.cos(j / lato * TAU)) + a * r * sx * math.sin(j / lato * TAU) for j in range(lato)] for i in range(seg + 1)]
    return griglia(name, P, m, q, True)


def finisci(name, me, m, q=1):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o['q'] = q; PEZZI.append(o); return o


def togli(a, b, modo='DIFFERENCE'):
    """Operazione booleana a - b; i tagli prendono il materiale di b."""
    for o in (a, b): bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    bpy.context.view_layer.objects.active = a; d = a.modifiers.new('b', 'BOOLEAN'); d.operation = modo; d.solver = 'EXACT'; d.object = b; d.material_mode = 'TRANSFER'
    bpy.ops.object.modifier_apply(modifier='b'); PEZZI.remove(b); bpy.data.objects.remove(b); return a


def uv_cm(o):
    """UV in centimetri (per q): quello che manca si apre da solo."""
    me = o.data; solo(o)
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.02, correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT')
        bm = bmesh.new(); bm.from_mesh(me); l = bm.loops.layers.uv.active; a3 = sum(f.calc_area() for f in bm.faces); a2 = 0
        for f in bm.faces:
            p = [k[l].uv for k in f.loops]; a2 += abs(sum(p[i].x * p[i - 1].y - p[i - 1].x * p[i].y for i in range(len(p)))) / 2
        k = math.sqrt(a3 / max(a2, 1e-9)); bm.free()
    else: k = 1
    d = me.uv_layers[0].data; u = np.empty(len(d) * 2, 'f4'); d.foreach_get('uv', u); u *= k; c = me.uv_layers.new(name='cm'); c.data.foreach_set('uv', u); me.uv_layers[0].data.foreach_set('uv', u * o['q']); me.uv_layers[0].active = True; me.uv_layers[0].active_render = True


def solo(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


def unisci(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; return o


def prepara(gruppi, angolo=44, margine=.0025, impacca=True):
    """gruppi: {nome: [pezzi]}. Unisce tutto in un oggetto con un solo atlante; la faccia ricorda il gruppo."""
    nomi = list(gruppi); tutti = []
    for i, n in enumerate(nomi):
        for o in gruppi[n]:
            uv_cm(o); a = o.data.attributes.new('gruppo', 'INT', 'FACE'); a.data.foreach_set('value', [i] * len(o.data.polygons)); tutti.append(o)
    o = unisci(tutti, 'tutto'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angolo)); w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 70; bpy.ops.object.modifier_apply(modifier='w')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(quad_method='BEAUTY', ngon_method='BEAUTY')
    if impacca: bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=margine, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT'); return o, nomi


def motore(samples=32):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'; s.cycles.samples = samples; s.cycles.use_denoising = False; return s


def salva(name, a, srgb=False, q=92):
    a = np.clip(a, 0, 1)
    if srgb: a = np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-9), 1 / 2.4) - .055)
    h, w = a.shape[:2]; im = bpy.data.images.new(name, w, h, alpha=False, is_data=True); im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1), a.dtype)], 2).astype('f4').ravel())
    f = os.path.join(ASSET, name + '.jpg'); im.filepath_raw = f; im.file_format = 'JPEG'; im.save(quality=q); bpy.data.images.remove(im); print('FILE', name, w, h, os.path.getsize(f) // 1024, 'KB', flush=True)


def cuoci(o, name, lato=2048, sopra=2, samples=24, mappe='CMNK', alto=None, basso=None, qual=None, meta='MN'):
    """Cuoce i canali nell'atlante. basso: se c'è, si cuoce da o (tutti i pezzi fini) su questo piano."""
    s = motore(samples); alto = alto or lato; W, H = lato * sopra, alto * sopra; res = {}
    for m in MATS.values():
        n = m.node_tree.nodes.get('foto') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'foto'; m.node_tree.nodes.active = n
    solo(o); dest = o
    if basso:
        basso.select_set(True); bpy.context.view_layer.objects.active = basso; dest = basso; t = bpy.data.materials.new('dest'); t.use_nodes = True; n = t.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'foto'; t.node_tree.nodes.active = n; basso.data.materials.clear(); basso.data.materials.append(t)
    for k in mappe:
        t0 = time.time(); im = bpy.data.images.new(k, W, H, float_buffer=True, is_data=True)
        for m in (dest.data.materials if basso else MATS.values()): m.node_tree.nodes['foto'].image = im
        passo('P' if k == 'N' else k); kw = dict(use_selected_to_active=True, cage_extrusion=2, max_ray_distance=8) if basso else {}
        bpy.ops.object.bake(type='NORMAL' if k == 'N' else 'EMIT', margin=6 * sopra, margin_type='EXTEND', use_clear=True, **kw)
        a = np.empty(W * H * 4, 'f4'); im.pixels.foreach_get(a); bpy.data.images.remove(im); a = a.reshape(H, W, 4)[:, :, :3]; a = a.reshape(alto, sopra, lato, sopra, 3).mean((1, 3))
        if k in meta: a = a.reshape(alto // 2, 2, lato // 2, 2, 3).mean((1, 3))
        if k == 'N': v = a * 2 - 1; v /= np.maximum(np.linalg.norm(v, axis=2, keepdims=True), 1e-6); a = v * .5 + .5
        res[k] = a; print('COTTO', name, k, round(time.time() - t0, 1), 's', a.mean((0, 1)).round(3), flush=True)
        salva(f'{name}_{k.lower()}', a, k == 'C', (qual or {}).get(k, {'C': 82, 'M': 76, 'N': 88, 'K': 78}[k]))
    return res


def esporta(o, nomi, file, extra=(), spost=None, scala=.01):
    """Separa di nuovo i gruppi e scrive un GLB senza materiali. spost: {gruppo: vettore da sottrarre}."""
    gr = np.empty(len(o.data.polygons), 'i4'); o.data.attributes['gruppo'].data.foreach_get('value', gr); out = []
    for i, n in enumerate(nomi):
        c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); bm = bmesh.new()
        # le normali calcolate vanno conservate: si tengono come attributo d'angolo
        nn = np.empty(len(o.data.loops) * 3, 'f4'); o.data.corner_normals.foreach_get('vector', nn); at = c.data.attributes.new('nn', 'FLOAT_VECTOR', 'CORNER'); at.data.foreach_set('vector', nn)
        bm.from_mesh(c.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if gr[f.index] != i], context='FACES'); bm.to_mesh(c.data); bm.free()
        nn = np.empty(len(c.data.loops) * 3, 'f4'); c.data.attributes['nn'].data.foreach_get('vector', nn); c.data.normals_split_custom_set(nn.reshape(-1, 3)); c.name = n; out.append(c)
    for e in extra: out.append(e)
    tot = 0
    for c in out:
        me = c.data
        if spost and c.name in spost: me.transform(Matrix.Translation(-Vector(spost[c.name])))
        me.transform(Matrix.Scale(scala, 4)); me.materials.clear(); me.calc_loop_triangles(); tot += len(me.loop_triangles); print('PEZZO', c.name, len(me.loop_triangles), flush=True)
        for a in list(me.attributes):
            if a.name in ('nn', 'gruppo'): me.attributes.remove(a)
        for l in [l.name for l in me.uv_layers if l.name == 'cm']: me.uv_layers.remove(me.uv_layers[l])
    bpy.ops.object.select_all(action='DESELECT')
    for c in out: c.select_set(True)
    f = os.path.join(ASSET, file); bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', use_selection=True, export_materials='NONE', export_animations=False, export_yup=True, export_normals=True, export_texcoords=True, export_attributes=False, export_vertex_color='NONE')
    print('GLB', file, tot, 'triangoli', os.path.getsize(f) // 1024, 'KB', flush=True)


def spessore(o, t, verso):
    """Dà spessore a una lamiera. La pelle interna e i bordi hanno un posto loro nell'atlante, altrimenti coprirebbero quella esterna."""
    n = len(o.data.polygons); bpy.context.view_layer.objects.active = o; m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = t; m.offset = verso; bpy.ops.object.modifier_apply(modifier='s'); l = o.data.uv_layers[0].data
    for p in o.data.polygons:
        k = 0 if p.index < n else 1 if p.index < 2 * n else 2
        for i in p.loop_indices:
            if k: l[i].uv = (l[i].uv[0] * .4 + 60 * k, l[i].uv[1] * .4)


def scena_foto():
    """Studio: pavimento, tre luci morbide."""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .6, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .35
    for p, e, d in ((G(-25, 35, 20), 9000, 22), (G(30, 25, -5), 4000, 14), (G(0, 30, -35), 6000, 20)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = d; o = bpy.data.objects.new('l', l); o.location = p; o.rotation_euler = (-p).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)


def foto(file, da, a, obiettivo=70, w=1600, h=1000, samples=96):
    s = motore(samples); s.cycles.use_denoising = True; passo('P'); c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(c); c.data.lens = obiettivo; c.location = da; c.rotation_euler = (Vector(a) - Vector(da)).to_track_quat('-Z', 'Y').to_euler(); s.camera = c
    s.render.resolution_x, s.render.resolution_y = w, h; s.view_settings.view_transform = 'AgX'; s.render.filepath = os.path.join(RENDER, file); bpy.ops.render.render(write_still=True)


def vuoto():
    bpy.ops.wm.read_factory_settings(use_empty=True); PEZZI.clear(); MATS.clear()
