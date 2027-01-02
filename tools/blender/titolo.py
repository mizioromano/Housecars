"""Insegna del titolo: lettere di lamiera smaltata col bordo cromato e il tubo al neon, sopra un pezzo di pista. Uso: blender -b -P titolo.py -- foto | cuoci"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from officina import *

vuoto(); MODO = sys.argv[-1]
FONT = bpy.data.fonts.load(os.path.join(os.environ.get('WINDIR', 'C:/Windows'), 'Fonts', 'ariblk.ttf')); SH = .16  # inclinazione
OUT = {}


def metti(name, o): o.name = o.data.name = name; OUT[name] = o; return o


def testo(ch, **k):
    c = bpy.data.curves.new('t', 'FONT'); c.font = FONT; c.body = ch; c.shear = SH; c.resolution_u = 4
    for a, v in k.items(): setattr(c, a, v)
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); solo(o); bpy.ops.object.convert(target='MESH'); return bpy.context.object


x = 0; L = []
for i, ch in enumerate('HOUSECARS'):
    o = testo(ch, extrude=.10, bevel_depth=.018, bevel_resolution=2, offset=-.018); f = testo(ch, extrude=.006, offset=-.036); n = testo(ch, fill_mode='NONE', offset=-.060, bevel_depth=.0085, bevel_resolution=1, resolution_u=3)
    y0, y1 = min(v.co.y for v in o.data.vertices), max(v.co.y for v in o.data.vertices)
    for v in f.data.vertices: v.co.z += .117; v.co.y = max(y0 + .034, min(y1 - .034, v.co.y))
    for v in n.data.vertices: v.co.z += .142; v.co.y = max(y0 + .055, min(y1 - .055, v.co.y))
    a, b = min(v.co.x for v in o.data.vertices), max(v.co.x for v in o.data.vertices); L.append((o, f, n, x, b - a, a)); x += b - a + (.035 if ch not in 'A' else .0) - (.03 if i < 8 and 'HOUSECARS'[i + 1] == 'A' else 0)
W = x; K = 134 / W  # larghezza totale: 134 cm
for i, (o, f, n, dx, w, a) in enumerate(L):
    for nome, q in (('bordo', o), ('faccia', f), ('neon', n)):
        # ogni lettera ha l'origine al suo centro: il gioco la fa arrivare da sola
        for v in q.data.vertices: p = v.co.copy(); v.co = G((p.x - a - w / 2) * K, p.y * K, p.z * K)
        metti(f'{nome}{i}', q)
POS = []
for i, (o, f, n, dx, w, a) in enumerate(L): POS.append(round((dx + w / 2 - W / 2) * K / 100, 4))
H = max(v.co.z for v in L[0][0].data.vertices); print('POS', POS, 'ALTO', round(H / 100, 4))

# ---- pezzo di pista: mensola nera, corsie coi binari, cordoli, bordo cromato, montanti
NE, CR, RO, BI, FE = (bpy.data.materials.new(n) for n in 'nero cromo rosso bianco ferro'.split())
PEZZI.clear(); A, B, D = 78, 17, 2.2
def fascia(f0, f1, u, m, n=1): return griglia('f', [[G(-A, u, f0), G(A, u, f0)], [G(-A, u, f1), G(A, u, f1)]], m)
prof = [(-B, 0), (-B, -D), (B, -D), (B, 0), (5.9, 0), (5.9, -.7), (5.4, -.7), (5.4, 0), (-5.4, 0), (-5.4, -.7), (-5.9, -.7), (-5.9, 0)]
griglia('mensola', [[G(sx, u, f) for f, u in prof] for sx in (-A, A)], NE, 1, True, (1, 1)); metti('mensola', unisci(list(PEZZI), 'mensola')); PEZZI.clear()
for c in (5.65, -5.65):
    for d in (-1, 1): scatola('binario', G(0, .02, c + d * .62), (2 * A, .10, .42), CR, .04, seg=1)
for s in (-1, 1): scatola('profilo', G(0, -1.1, s * (B + .2)), (2 * A + .8, 1.5, .5), CR, .18); scatola('testata', G(s * (A + .2), -1.1, 0), (.5, 1.5, 2 * B), CR, .18)
for s in (-1, 1):
    X = s * 50; tubo('montante', [G(X, -1, -13.5), G(X, 22, -13.5)], 1.15, CR, 16); tornio('flangia', [(2.6, 0), (2.6, .5), (1.6, .9), (1.15, 1.6)], G(0, 1, 0), G(X, 0, -13.5), CR, 20, tappi=(0, 0))
    for k in range(4): a = math.pi / 4 + k * math.pi / 2; cil('bullone', G(X + math.cos(a) * 2.1, .4, -13.5 + math.sin(a) * 2.1), G(X + math.cos(a) * 2.1, .95, -13.5 + math.sin(a) * 2.1), .32, CR, seg=6)
tubo('traversa', [G(-58, 22, -13.5), G(58, 22, -13.5)], .9, CR, 14)
metti('cromo', unisci(list(PEZZI), 'cromo')); PEZZI.clear()
for nome, m, r in (('cordoloR', RO, 0), ('cordoloB', BI, 1)):
    N = 24
    for s in (-1, 1):
        for k in range(r, N, 2): x0 = -A + 2 * A * k / N; griglia('c', [[G(sx, u, s * f) for f, u in ((B - 2.9, .02), (B - 2.7, .32), (B - .6, .75), (B - .05, .70), (B, .0))] for sx in (x0, x0 + 2 * A / N)], m)
    metti(nome, unisci(list(PEZZI), nome)); PEZZI.clear()
for n, o in OUT.items():
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if n.startswith('cordolo'):
        for f in bm.faces:
            if f.normal.z < 0: f.normal_flip()
    bm.to_mesh(o.data); bm.free(); solo(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38)); o.data.calc_loop_triangles(); print('PEZZO', n, len(o.data.loop_triangles))
if MODO == 'foto':
    def mm(c, r, me=0, em=0):
        g = bpy.data.materials.new('g'); g.use_nodes = True; b = g.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me; b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = em; return g
    MA = {'bordo': mm((.85,) * 3, .08, 1), 'faccia': mm((.35, .008, .005), .25), 'neon': mm((1, .62, .22), .3, 0, 7), 'mensola': mm((.03,) * 3, .5), 'cromo': mm((.85,) * 3, .08, 1), 'cordoloR': mm((.5, .01, .01), .4), 'cordoloB': mm((.8,) * 3, .4)}
    for n, o in OUT.items():
        o.data.materials.clear(); o.data.materials.append(MA[n.rstrip('0123456789')])
        if n[-1].isdigit(): o.location = G(POS[int(n[-1])] * 100, 20, -10)
    scena_foto(); [setattr(o, 'location', o.location * 6) or setattr(o.data, 'energy', o.data.energy * 30) or setattr(o.data, 'size', o.data.size * 5) for o in bpy.data.objects if o.type == 'LIGHT']; foto('titolo_a.png', G(-60, 45, 190), G(0, 17, 0), 42, 1400, 800, 48)
else:
    for o in OUT.values():
        o.data.transform(Matrix.Scale(.01, 4)); o.data.materials.clear()
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in OUT.values()]
    f = os.path.join(ASSET, 'titolo.glb'); bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', use_selection=True, export_materials='NONE', export_animations=False, export_yup=True, export_normals=True, export_texcoords=False); print('GLB', os.path.getsize(f) // 1024, 'KB')
