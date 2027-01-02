"""Texture della pista: un riquadro di 48 x 48 cm con due pezzi da 24. Colonne: sopra, fianco, sotto, cordolo, guard-rail.
Le stesse colonne sono scritte in js/trackmesh.js."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from officina import *
from materiali import *
vuoto(); LATO = 48
SOPRA, FIANCO, SOTTO, CORD, GUARD = 10.5, 21.8, 33, 44.7, 47.0  # centro di ogni colonna

def loc(c):
    n = S.t.nodes.new('ShaderNodeSeparateXYZ'); S.put(n.inputs[0], pos()); x, y = S(n.outputs[0]) - c, S(n.outputs[1]); return x, y, (y / 24).frac() * 24, (y / 24).floor()

def graffi(x, y, n=.68, sc=(3.0, .10)): return noise(4, 4, .7, vec(x * sc[0], y * sc[1], 3.3)).step(n, n + .06)

def plastica_pista(c, sotto=False):
    """Plastica quasi nera, uniforme e satinata, con la grana fine dello stampo: niente striature né macchie, la luce la disegnano i riflessi."""
    def f():
        x, y, v, pz = loc(c); g = noise(10, 2, .55); va = noise(.5, 3, .5)
        C = mix((.0042, .0074, .0108), (.0056, .0092, .0132), va.step(.35, .65)); R = .43 + va * .03 + g * .06; H = g * (.022 if c == FIANCO else .065)
        gi = v.min(24 - v).step(.16, .10); C = mix(C, (.0015, .0015, .0016), gi); R = lerp(R, .95, gi); H = H * (1 - gi)  # fessura tra un pezzo e l'altro
        if not sotto:
            d = (x.abs() - 5).abs(); C = mix(C, (.0015, .0015, .0016), d.step(.20, .15)); R = lerp(R, .95, d.step(.20, .15)); H = H * (1 - d.step(.20, .15))
            # scritta stampata nella plastica, su un pezzo solo, e quadratino dello stampo: si vedono solo dal rilievo
            t = scritta((x + 1.9) / 3.8, (v - 20.9) / .62) * (pz.abs() < .5); q = ((x.abs() - .45).max((v - 2.2).abs() - .45)).abs().step(.07, .03); H = H + t * .03 + q * .02
        else:
            t = scritta((x + 3.9) / 7.8, (v - 12.1) / 1.25) * (1.0 if c == SOTTO else 0.0); H = H + t * .06
        return dict(C=C, R=R.sat(), H=H)
    return mat('plastica' + str(c), f)

def acciaio_binario():
    """Lamierino chiaro e pulito, appena brunito alle giunzioni."""
    x, y, v, pz = loc(SOPRA); n = noise(1, 4, .6, vec(x * 12, y * .35, 1)); j = v.min(24 - v).step(.45, 0); ru = (j * .55).sat()
    C = mix(mix((.56, .50, .43), (.44, .39, .33), n.step(.35, .7)), (.16, .085, .04), ru); return dict(C=C, R=(.33 + n * .10 + ru * .4).sat(), M=(1 - ru * .7).sat(), H=n * .003)
def cordolo():
    x, y, v, pz = loc(CORD); per = (y / 6).frac(); ros = per.step(.02, .035) * (1 - per.step(.44, .455)); n = noise(1.4, 5, .65); ch = noise(3.2, 5, .75, vec(x, y, 5)).step(.66, .70); g = noise(11, 2)
    C = mix(mix((.68, .66, .60), (.50, .47, .41), n.step(.4, .75)), mix((.52, .035, .022), (.36, .03, .02), n.step(.35, .7)), ros); C = mix(C, (.035, .035, .038), ch); s = graffi(x, y, .64) * .35; C = mix(C, (.05, .045, .04), s)
    C, R = polvere(C, .42 + n * .2 + ch * .2, .5, .5, (.10, .085, .07)); return dict(C=C, R=R, H=g * .006 - ch * .008)
def guardia():
    x, y, v, pz = loc(GUARD); n = voronoi(2.2, None, 'F1', 1); k = noise(1.2, 5); sp = noise(1, 4, .6, vec(x * 1.2, y * .25, 2)).step(.5, .8); q = ((y / 12).frac() - .5) * 12; b = (((q.abs() - .5) ** 2 + (x.abs() - .33) ** 2).sqrt()).step(.13, .10); l = (q - 1).abs().step(.05, .01)
    C = mix((.52, .54, .55), (.40, .41, .42), k); C = mix(C, (.17, .13, .10), (sp * .45 + l * .7).sat()); return dict(C=C, R=.36 + k * .2 + sp * .2, M=1 - sp * .3 - l * .4, H=b * .03 - l * .02)

PS, PB, PF, BI, CO, GU = plastica_pista(SOPRA), plastica_pista(SOTTO, True), plastica_pista(FIANCO, True), mat('binario', acciaio_binario), mat('cordolo', cordolo), mat('guardia', guardia)

def estruso(name, prof, c, y0, y1, m, giu=.06, fondo=-.9):
    """Profilo (x, z) tirato lungo y, coi bordi del pezzo un po' smussati."""
    P = [[Vector((c + x, y, z - d)) for x, z in prof] for y, d in ((y0, 1.2), (y0 + .03, giu), (y0 + .09, 0), (y1 - .09, 0), (y1 - .03, giu), (y1, 1.2))]; return griglia(name, P, m)

for k in (0, 1):
    y0, y1 = 24 * k, 24 * (k + 1)
    pr = [(-10.3, 0)]
    for o in (-5, 5): pr += [(o - .62, 0), (o - .60, -.05), (o - .28, -.05), (o - .26, 0), (o - .19, 0), (o - .15, -.04), (o - .13, -.55), (o + .13, -.55), (o + .15, -.04), (o + .19, 0), (o + .26, 0), (o + .28, -.05), (o + .60, -.05), (o + .62, 0)]
    estruso('sopra', pr + [(10.3, 0)], SOPRA, y0, y1, PS)
    for o in (-5, 5):
        for s in (-1, 1): a = o + s * .44; estruso('binario', [(a - .15, -.06), (a - .14, .02), (a - .10, .04), (a + .10, .04), (a + .14, .02), (a + .15, -.06)], SOPRA, y0 - .0, y1, BI, .02)
    # fianco: una faccia liscia con un incastro
    estruso('fianco', [(-.7, 0), (.7, 0)], FIANCO, y0, y1, PF); scatola('clip', Vector((FIANCO, y0 + 6, 0)), (.55, .22, 1.3), PF, .05); scatola('clip', Vector((FIANCO, y0 + 18, 0)), (.55, .22, 1.3), PF, .05)
    # sotto: fondo ribassato e nervature
    estruso('sotto', [(-10.3, -.7), (10.3, -.7)], SOTTO, y0, y1, PB)
    for x in (-9.75, -6.2, -3.8, 3.8, 6.2, 9.75): scatola('nervo', Vector((SOTTO + x, y0 + 12, -.35)), (.22 if abs(x) < 9 else .5, .7, 23.9), PB, .04)
    for y in (.3, 4, 8, 16, 20, 23.7): scatola('nervo', Vector((SOTTO, y0 + y, -.38)), (19.6, .64, .2), PB, .04)
    for x in (-5, 5): scatola('canale', Vector((SOTTO + x, y0 + 12, -.45)), (.9, .5, 23.9), PB, .06);
    for x in (-8, 8):
        for y in (2.2, 21.8): cil('borchia', Vector((SOTTO + x, y0 + y, -.7)), Vector((SOTTO + x, y0 + y, -.1)), .5, PB, .45, 24, smusso=.05); cil('vite', Vector((SOTTO + x, y0 + y, -.12)), Vector((SOTTO + x, y0 + y, -.02)), .28, metallo('zinco', (.5, .5, .48), .35), seg=20, smusso=.04)
griglia('cordolo', [[Vector((CORD + x, y, z)) for x, z in ((-1.25, 0), (1.25, 0))] for y in (-.5, 48.5)], CO); griglia('guardia', [[Vector((GUARD + x, y, 0)) for x in (-.9, .9)] for y in (-.5, 48.5)], GU)
for o in PEZZI:
    uv_cm(o); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if o.name.split('.')[0] in ('sopra', 'binario', 'fianco', 'sotto', 'cordolo', 'guardia'):
        for f in bm.faces:
            if f.normal.z < -.01: f.normal_flip()
    bm.to_mesh(o.data); bm.free()
AO_DIST[0] = 1.2
tutto = unisci(list(PEZZI), 'tutto'); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(25))
me = bpy.data.meshes.new('piano'); me.from_pydata([(0, 0, 1), (LATO, 0, 1), (LATO, LATO, 1), (0, LATO, 1)], [], [(0, 1, 2, 3)]); l = me.uv_layers.new(name='UVMap')
for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): l.data[i].uv = c
piano = bpy.data.objects.new('piano', me); bpy.context.collection.objects.link(piano)
cuoci(tutto, 'pista', 2048, 2, 32, 'CMN', basso=piano, meta='M', qual={'C': 93, 'M': 88, 'N': 93})
