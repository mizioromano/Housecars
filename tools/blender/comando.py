"""Il comando a pistola, dalla foto di riferimento: plastica nera vissuta, targhetta HOUSECARS, molla e pomello. Avanti = canna."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from officina import *
from materiali import *
vuoto(); MODO = sys.argv[-1]; MEZZO = 1.35

def sagoma(name, P, mezzo, R, m, x=0, ris=5, q=1):
    """Contorno (avanti, alto, raggio) chiuso, arrotondato, estruso di mezzo spessore per parte e smussato con raggio R."""
    n = len(P); out = []
    for i, (f, u, r) in enumerate(P):
        p = Vector((f, u, 0)); a, b = Vector((*P[i - 1][:2], 0)) - p, Vector((*P[(i + 1) % n][:2], 0)) - p; ra, rb = min(r, a.length * .48), min(r, b.length * .48); a, b = a.normalized() * ra, b.normalized() * rb
        k = max(2, int(r * 5) + 2)
        for t in [j / k for j in range(k + 1)]: out.append((p + a) * (1 - t) ** 2 + p * 2 * t * (1 - t) + (p + b) * t * t)
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = mezzo - R; c.bevel_depth = R; c.bevel_resolution = ris; c.offset = -R
    s = c.splines.new('POLY'); s.points.add(len(out) - 1); s.use_cyclic_u = True
    for a, p in zip(s.points, out): a.co = (p.x, p.y, 0, 1)
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); solo(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.view_layer.objects.active; me = o.data.copy(); bpy.data.objects.remove(o)
    for v in me.vertices: f, u, z = v.co; v.co = G(z + x, u, f)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for l in list(me.uv_layers): me.uv_layers.remove(l)
    return finisci(name, me, m, q)

TC, TU, TA = 1.15, 2.72, 0.0  # centro della targhetta
def nera(grana=False):
    def f():
        x, u, z = xuf(); nx, nu, nf = normale(); n = noise(1.1, 5, .6); mi = noise(26, 2); ed = spigolo(.10); graf = (noise(3.5, 4, .7, vec(x * .4, u * 1.6 + z * .9, z * .3 - u * .2)).step(.68, .72) + noise(3.5, 4, .7, vec(x * .4 + 9, u * .3 - z * .2, z * 1.7 + u * .8)).step(.70, .74)).sat()
        C = mix((.015, .0155, .017), (.026, .026, .028), n.step(.35, .7)); R = .34 + n * .14; H = mi * .002
        if grana:
            ve = voronoi(9, None, 'DISTANCE_TO_EDGE'); H = (ve * 2.2).min(.5) * .035 + noise(18, 3) * .012; R = .52 + n * .12
            s = x.step(-.1, .1) * -2 + 1; tx = (z - TC) * s; ty = u - TU; dentro = (tx.abs().step(2.42, 2.36)) * (ty.abs().step(.53, .47)); lt = scritta((tx + 2.15) / 4.3, (ty + .33) / .66) * dentro
            bordo = tx.abs().step(2.52, 2.46) * ty.abs().step(.63, .57) * (1 - dentro); H = H * (1 - dentro) - dentro * .07 + lt * .085 + bordo * .03 + dentro * mi * .003; R = lerp(R, .36, dentro); C = mix(C, (.008, .008, .009), dentro * (1 - lt) * .8); C = mix(C, (.045, .045, .048), lt * .55)
        else:
            sal = x.abs().step(.03, .012); H = H - sal * .03; C = mix(C, (.006, .006, .006), sal)
        us = (ed * noise(2.2, 4).step(.35, .6)).sat(); C = mix(C, (.060, .060, .062), (us * .8 + graf * .7).sat()); R = R - us * .08 + graf * .2; H = H - graf * .003
        pol = (1 - cavo(.35, 24)).step(.18, .75) * noise(3, 5).step(.3, .6); mac = noise(1.7, 6, .7).step(.64, .72) * .35; C = mix(C, (.11, .088, .062), (pol * .75 + mac * .5).sat()); R = R + (pol + mac) * .3
        return dict(C=C, R=R.sat(), H=H)
    return mat('nera' + str(grana), f)
N, P = nera(), nera(True); CRO = metallo('asta', (.66, .62, .55), .20, .1, .5); MOL = metallo('molla', (.46, .38, .27), .30, .1, .8); LUC = plastica('pomello', (.008, .008, .009), .14, 0, .4); CAV = plastica('cavo', (.010, .010, .011), .42); BUI = plastica('buio', (.004, .004, .004), .8)

CORPO = [(-2.75, 4.25, .9), (4.55, 4.25, .55), (5.05, 1.75, .7), (3.75, .45, .7), (2.9, 1.15, .6), (.55, 1.15, .9), (-.15, -.35, .5), (.15, -1.15, .45), (-.85, -1.75, .9), (-1.95, -6.95, .5), (-5.35, -6.35, .55), (-4.45, -2.3, 3.2), (-2.55, .95, 1.5), (-3.55, 2.55, .8)]
sagoma('corpo', CORPO, MEZZO, .72, N, ris=6, q=1.1)
for s in (-1, 1):
    X = s * (MEZZO - .0)
    sagoma('pannello', [(-1.75, 3.25, .35), (3.85, 3.25, .30), (4.15, 2.0, .4), (3.35, 1.55, .6), (.15, 1.72, .7), (-1.15, .45, .35), (-2.05, 1.35, .5), (-2.5, 2.4, .5)], .05, .035, P, X, 2, 1.3)
    sagoma('guancia', [(-1.55, -.35, .45), (-1.35, -2.0, .5), (-2.45, -6.0, .5), (-4.65, -5.6, .5), (-3.85, -2.3, 2.6), (-2.25, .05, .6)], .05, .035, P, X, 2, 1.2)
    sagoma('costola', [(-1.6, 3.95, .22), (3.9, 3.95, .22), (3.9, 3.47, .22), (-1.6, 3.47, .22)], .11, .09, N, X, 4)
for f, u in ((-2.42, 3.68), (-.78, -1.02)):  # viti da una parte sola
    tornio('sede', [(.24, 0), (.20, -.06), (0, -.06)], G(-1, 0, 0), G(-MEZZO - .005, u, f), BUI, 16, .7); tornio('vite', [(.17, -.05), (.16, .005), (.10, .02), (0, .02)], G(-1, 0, 0), G(-MEZZO - .005, u, f), CRO, 14, .7)
cil('boccola', G(0, 4.1, 2.35), G(0, 4.42, 2.35), .36, CRO, .33, 18, smusso=.05); scatola('passacavo', G(0, -6.78, -3.75), (.95, .5, .75), N, .15)
tornio('sede spia', [(.24, -.02), (.24, .10), (.17, .13), (.155, .06)], G(0, 1, 0), G(0, 4.25, -1.75), N, 16)
for s in (-1, 1): tubo('cavo', [G(s * .155 + .5 * (t / 22) ** 2, -6.8 - 9.5 * math.sin(t / 22 * 1.25), -3.75 - 1.2 * (t / 22) - 7.5 * (t / 22) ** 2.4) for t in range(23)], .15, CAV, 8)
scatola('feritoia', G(0, 1.12, 1.75), (.92, .10, 2.0), BUI, .03)
corpo = list(PEZZI); PEZZI.clear()
sagoma('grilletto', [(.75, 1.75, .15), (2.55, 1.75, .15), (2.45, .75, .8), (2.15, .05, .9), (2.55, -1.25, .22), (2.05, -1.42, .22), (1.15, -.75, .8), (.70, .35, .7)], .46, .14, N, 0, 3, 1.3); sagoma('incavo', [(1.15, 1.0, .3), (1.95, 1.0, .3), (1.75, .0, .6), (1.95, -.85, .15), (1.3, -.4, .5), (1.05, .3, .5)], .49, .02, P, 0, 1); gri = list(PEZZI); PEZZI.clear()
B = G(0, 4.3, 2.35); cil('asta', B + G(0, -.6, 0), B + G(0, 3.5, 0), .155, CRO, seg=14); tornio('pomello', [(.22, 3.05), (.36, 3.1), (.37, 3.55), (.46, 3.62), (.72, 3.66), (.80, 3.80), (.80, 3.95), (.72, 4.10), (.5, 4.18), (.2, 4.20), (0, 4.20)], G(0, 1, 0), B, LUC, 28, 1.2); cil('seeger', B + G(0, 1.32, 0), B + G(0, 1.40, 0), .25, CRO, seg=14); pom = list(PEZZI); PEZZI.clear()
gi = 4.5; tubo('molla', [B + G(math.cos(t / 12 * TAU) * .33, .06 + 1.25 * t / (gi * 12), math.sin(t / 12 * TAU) * .33) for t in range(int(gi * 12) + 1)], .042, MOL, 6); mol = list(PEZZI); PEZZI.clear()
if MODO == 'foto':
    for o in corpo + gri + pom + mol: solo(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    me = bpy.data.meshes.new('t'); me.from_pydata([(-90, -90, -12), (90, -90, -12), (90, 90, -12), (-90, 90, -12)], [], [(0, 1, 2, 3)]); t = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(t); me.materials.append(mat('legno', lambda: dict(C=(.25, .11, .04), R=.5)))
    scena_foto(); foto('comando_a.png', G(27, 14, 15), G(0, -.6, 0), 50); foto('comando_b.png', G(-27, 8, -17), G(0, -1.5, 0), 50)
else:
    o, nomi = prepara({'corpo': corpo, 'grilletto': gri, 'pomello': pom, 'molla': mol}, 40, .003); print('TRI', len(o.data.polygons)); AO_DIST[0] = 1.5
    if MODO == 'cuoci': cuoci(o, 'comando', 2048, 2, 32, 'CMN', meta='M')
    esporta(o, nomi, 'comando.glb', (), {'grilletto': G(0, 1.55, 1.6), 'pomello': B, 'molla': B})
