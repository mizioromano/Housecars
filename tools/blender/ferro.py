"""Struttura in tubolari di ferro: atlante di 48 x 48 cm. Due strisce ripetibili in verticale (tubo e tondino) e i pezzi
che il gioco ripete lungo la pista: piede, collare, sella, paletto del guard-rail, portale, birillo."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from officina import *
from materiali import *
vuoto(); MODO = sys.argv[-1]

def noise4(u0, v0, su, sv, seed=0, detail=5, rough=.65):
    """Rumore che si ripete: u0 e v0 vanno da 0 a 1, su e sv dicono quanto è fitto."""
    n = S.t.nodes.new('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    a, b = u0 * TAU, v0 * TAU; S.put(n.inputs['Vector'], vec((a + math.pi / 2).sin() * su + seed, a.sin() * su, (b + math.pi / 2).sin() * sv)); S.put(n.inputs['W'], b.sin() * sv + seed); return S(n.outputs[0])

def ferro_striscia(x0, largo, lucido=False):
    def f():
        n = S.t.nodes.new('ShaderNodeSeparateXYZ'); S.put(n.inputs[0], pos()); u, v = (S(n.outputs[0]) - x0) / largo, S(n.outputs[1]) / 48
        g = noise4(u, v, .9, 9); fi = noise4(u, v, 3.2, 1.4, 5, 3); ru = noise4(u, v, .8, 7, 11, 7, .72).step(.56, .68); gr = noise4(u, v, 6, 2.2, 3, 2).step(.66, .70); cs = (u - .5).abs(); sal = cs.step(.030, .012)
        if lucido: C = mix((.42, .42, .41), (.28, .28, .28), g); ru = ru * .25
        else: C = mix(mix((.155, .150, .148), (.255, .245, .235), g.step(.35, .7)), (.36, .35, .34), (fi.step(.55, .75) * .5 + gr * .5).sat()); C = mix(C, (.10, .095, .10), sal * .6)
        rug = mix((.19, .070, .025), (.085, .035, .018), noise4(u, v, 2, 20, 7)); C = mix(C, rug, ru * .8)
        return dict(C=C, R=(.33 + g * .16 - gr * .08 + ru * .42).sat(), M=(1 - ru * .85).sat(), H=g * .012 + ru * .006 + (0 if lucido else sal * (.014 + (v * 260).frac() * .008)))
    return mat('striscia%g' % x0, f)

def ferro():
    g = noise(1.6, 5, .65); ru = noise(1.1, 7, .72).step(.56, .68); gr = noise(5, 3, .7, None).step(.68, .72); ed = spigolo(.05); sp = (1 - cavo(.5)).step(.15, .8)
    C = mix(mix((.155, .150, .148), (.255, .245, .235), g.step(.35, .7)), (.44, .43, .42), (ed * .8 + gr * .4).sat()); r = (ru * .8 + sp * noise(3, 4).step(.35, .6) * .8).sat(); C = mix(C, mix((.19, .070, .025), (.085, .035, .018), noise(6)), r)
    return dict(C=C, R=(.36 + g * .16 + r * .4 - ed * .08).sat(), M=(1 - r * .85).sat(), H=g * .012 + r * .006)
FER = mat('ferro', ferro); ZIN = metallo('zincato', (.46, .46, .45), .36, .1, .6); SAL = mat('saldatura', lambda: dict(C=mix((.16, .14, .15), (.30, .24, .20), noise(3)), R=.45, M=1, H=noise(7, 2) * .05))
ARA = mat('arancio', lambda: (lambda n, sp: dict(C=mix(mix((.72, .11, .008), (.55, .08, .006), n), (.12, .07, .04), sp * .5), R=.42 + n * .2, H=noise(18, 2) * .004))(noise(1.5, 5), (1 - cavo(.4)).step(.2, .9)))
BIA = plastica('bianco', (.72, .71, .67), .38, 0, .4); NER = plastica('gommanera', (.022, .022, .023), .7, .004, .5); ROS = plastica('rosso', (.42, .020, .012), .35, 0, .5)

def dado(c, r=.24, h=.2, su=G(0, 1, 0)): c = Vector(c); cil('dado', c, c + su * (.05 + h), r * 1.1, ZIN, seg=6)
gruppi = {}
def gruppo(n): gruppi[n] = list(PEZZI); PEZZI.clear()

# strisce di texture: piani che non si esportano
def striscia(x0, l, m):
    o = griglia('striscia', [[Vector((x, y, 0)) for x in (x0 - .35, x0 + l + .35)] for y in (0, 48)], m)
    for k, c in zip(range(4), ((x0 - .35, 0), (x0 + l + .35, 0), (x0 + l + .35, 48), (x0 - .35, 48))): o.data.uv_layers[0].data[k].uv = (c[0] / 48, c[1] / 48)
    PEZZI.remove(o); return o
strisce = [striscia(.35, 4.7, ferro_striscia(.35, 4.7)), striscia(5.85, 1.0, ferro_striscia(5.85, 1.0, True))]

# piede: piastra, bussola, fazzoletti, tasselli (origine a terra)
scatola('piastra', G(0, .17, 0), (5.6, .34, 5.6), FER, .09, seg=1)
tornio('cordone', [(1.12, .33), (.93, .52)], G(0, 1, 0), G(0, 0, 0), SAL, 14); tornio('bussola', [(.92, .34), (.92, 2.1), (.84, 2.2), (.74, 2.2)], G(0, 1, 0), G(0, 0, 0), FER, 14)
for i in range(4):
    a = TAU * i / 4; d, t = G(math.cos(a), 0, math.sin(a)), G(-math.sin(a), 0, math.cos(a)); P = [d * .85 + G(0, .33, 0), d * 2.3 + G(0, .33, 0), d * 2.3 + G(0, .5, 0), d * .85 + G(0, 1.8, 0)]; V = [p + t * s for s in (.09, -.09) for p in P]
    obj('fazzoletto', V, [(0, 1, 2, 3), (7, 6, 5, 4), (1, 5, 6, 2), (2, 6, 7, 3)], FER); b = a + TAU / 8; dado(G(math.cos(b) * 2.75, .34, math.sin(b) * 2.75), .25, .2)
gruppo('piede')
# collare: due gusci e due bulloni (asse verticale, origine al centro)
tornio('guscio', [(.76, -.55), (.98, -.52), (.98, .52), (.76, .55)], G(0, 1, 0), G(0, 0, 0), ZIN, 12)
for s in (-1, 1): scatola('orecchia', G(0, 0, s * 1.22), (.52, .9, .62), ZIN, 0, seg=1); cil('bullone', G(-.45, 0, s * 1.26), G(.45, 0, s * 1.26), .17, ZIN, seg=6)
gruppo('collare')
# sella: traversa sotto la pista, larga quanto serve a prendere i due tubi; origine sul piano di sotto della pista, gambe a x = ±6.2
scatola('traversa', G(0, -.62, 0), (17.4, .9, 1.5), FER, 0, seg=1)
for s in (-1, 1):
    scatola('tampone', G(s * 7.8, -.08, 0), (1.5, .18, 1.5), NER, 0, seg=1); tornio('manicotto', [(.74, -2.3), (.92, -2.25), (.92, -1.1), (1.12, -1.02)], G(0, 1, 0), G(s * 6.2, 0, 0), FER, 12)
    for d in (-1, 1): V = [G(s * 6.2 + d * .85 + 0, -1.05, .08), G(s * 6.2 + d * 2.0, -1.05, .08), G(s * 6.2 + d * .85, -2.1, .08)]; V += [v + G(0, 0, -.16) for v in V]; obj('fazzoletto', V, [(0, 1, 2), (5, 4, 3), (1, 4, 5, 2)], FER)
    cil('bullone', G(s * 7.8, -1.22, 0), G(s * 7.8, -1.05, 0), .22, ZIN, seg=6)
gruppo('sella')
# paletto del guard-rail: profilo a U con piastrina, origine sul bordo della pista; guarda verso +x (esterno)
scatola('paletto', G(.22, .75, 0), (.34, 3.4, .55), ZIN, 0, seg=1); scatola('distanziale', G(-.06, 1.45, 0), (.24, .8, .42), ZIN, 0, seg=1); cil('bullone', G(-.34, 1.45, 0), G(-.2, 1.45, 0), .16, ZIN, seg=6); scatola('staffa', G(.1, -.45, 0), (.6, .14, 1.1), ZIN, 0, seg=1); gruppo('paletto')
# portale: traliccio largo 28 cm a 20 cm dalla pista; origine al centro in alto, guarda +avanti
for s in (-1, 1):
    tubo('montante', [G(s * 14, -22, 0), G(s * 14, 1.9, 0)], .5, FER, 12); tubo('montante2', [G(s * 14, -22, -2.4), G(s * 14, 1.9, -2.4)], .5, FER, 12); scatola('tappo', G(s * 14, 2.05, -1.2), (1.4, .3, 3.8), FER, .06, seg=1)
    for k in range(5): y = -20 + k * 4.2; cil('diagonale', G(s * 14, y, 0 if k % 2 else -2.4), G(s * 14, y + 4.2, -2.4 if k % 2 else 0), .2, ZIN, seg=8)
for u, f in ((1.5, 0), (-1.9, 0), (1.5, -2.4), (-1.9, -2.4)): cil('corrente', G(-14, u, f), G(14, u, f), .36, FER, seg=10)
for k in range(8): x = -14 + 3.5 * k; a, b = (1.5, -1.9) if k % 2 else (-1.9, 1.5); cil('diagonale', G(x, a, -2.4), G(x + 3.5, b, -2.4), .2, ZIN, seg=8); cil('diagonale', G(x, 1.5, 0 if k % 2 else -2.4), G(x + 3.5, 1.5, -2.4 if k % 2 else 0), .2, ZIN, seg=8)
def insegna():
    x, u, z = xuf(); x = x * (1 - 2 * (normale()[2] < 0)); q = ((x * (1 / .78)).floor() + ((u + 4) * (1 / .78)).floor()); sc = (((q * .5).frac()) > .25) * 1.0; lat = x.abs() > 10.9; fac = scritta((x + 9.6) / 19.2, (u + 1.45) / 2.9); n = noise(1.5, 5); gr = noise(4, 3, .7, vec(x * .4, u * 1.5, 1)).step(.70, .73)
    bor = ((u + .0).abs() > 1.92) * 1.0; C = mix(mix((.46, .018, .010), (.38, .014, .008), n), (.90, .62, .03), fac); C = mix(C, mix((.02, .02, .02), (.74, .73, .69), sc), lat * 1.0); C = mix(C, (.74, .73, .69), bor); C = mix(C, (.30, .28, .26), gr * .5); C, R = polvere(C, .34 + n * .15, .4); return dict(C=C, R=R, H=fac * .015)
def insegna_dietro(): d = insegna(); return d
INS = mat('insegna', insegna)
scatola('pannello', G(0, -.0, .55), (26.6, 4.2, .36), INS, .06, seg=1)
for s in (-1, 1):
    for u in (-1.6, 1.6): cil('vite', G(s * 12.9, u, .7), G(s * 12.9, u, .82), .2, ZIN, seg=6)
scatola('semaforo', G(0, -3.05, .2), (17.6, 2.3, 1.3), NER, .18)
for i in range(5):
    x = (i - 2) * 3.4
    for d in (1, -1): tornio('visiera', [(.98, .0), (1.02, .0), (1.02, 1.15), (.96, 1.15), (.94, 0)], G(0, 0, d), G(x, -3.05, .2 + d * .6), NER, 16, giro=(0, TAU));
gruppo('portale')
# birillo
scatola('base', G(0, .16, 0), (2.9, .32, 2.9), NER, .10, seg=1); pr = [(1.12, .30), (1.06, .42), (.84, 1.35), (.58, 2.35), (.30, 3.62), (.20, 3.86), (0, 3.90)]
def cono():
    x, u, f = xuf(); b = ((u - 1.85).abs() < .42).max((u - 2.95).abs() < .25); n = noise(1.5, 5); gr = noise(5, 4, .75).step(.66, .70); C = mix(mix((.80, .13, .008), (.66, .10, .006), n), (.74, .73, .69), b); C = mix(C, (.10, .08, .07), (gr * .5 + (1.1 - u).step(0, .8) * .4).sat()); return dict(C=C, R=.45 + n * .15, H=noise(14) * .005)
tornio('cono', pr, G(0, 1, 0), G(0, 0, 0), mat('cono', cono), 16); gruppo('birillo')

# semaforo: il gioco accende le lenti; qui si tolgono le visiere dal conto delle luci
o, nomi = prepara(gruppi, 40, .004); print('TRI', len(o.data.polygons))
l = o.data.uv_layers[0].data; u = np.empty(len(l) * 2, 'f4'); l.foreach_get('uv', u); u = u.reshape(-1, 2); K = 40.4 / 48; u *= K; u[:, 0] += 7.6 / 48; u[:, 1] += (1 - K) / 2; l.foreach_set('uv', u.ravel())
# i pezzi si cuociono distanti, perché non si facciano ombra
gr = np.empty(len(o.data.polygons), 'i4'); o.data.attributes['gruppo'].data.foreach_get('value', gr); v = np.empty(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', v); v0 = v.copy(); v = v.reshape(-1, 3)
me = o.data.copy(); via = np.zeros(len(v), 'f4')
for p in o.data.polygons:
    for i in p.vertices: via[i] = gr[p.index]
if MODO == 'foto':
    v[:, 0] += np.array([-24, -17, -2, 14, 4, 20], 'f4')[via.astype('i4')]; v[:, 1] += np.array([-8, -8, -10, -8, 8, -8], 'f4')[via.astype('i4')]; v[:, 2] += np.array([0, 1, 3, 1, 22, 0], 'f4')[via.astype('i4')]; o.data.vertices.foreach_set('co', v.ravel()); o.data.update()
    for s in strisce: s.hide_render = True
    scena_foto(); foto('ferro_a.png', G(-20, 22, 50), G(0, 8, 0), 50); foto('ferro_b.png', G(-26, 10, 24), G(-12, 1.5, 8), 50)
else:
    # i materiali usano la posizione: si cuoce con i pezzi fermi, e le ombre vicine si evitano rendendo piccolo il raggio
    AO_DIST[0] = 1.0; pezzi = []
    for s in strisce:
        a = s.data.attributes.new('gruppo', 'INT', 'FACE'); a.data.foreach_set('value', [99])
    # separa i gruppi lungo l'alto e sposta i materiali con loro: un oggetto per gruppo, ognuno con la sua origine
    obs = []
    for i, n in enumerate(nomi):
        c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); bm = bmesh.new(); bm.from_mesh(c.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if gr[f.index] != i], context='FACES'); bm.to_mesh(c.data); bm.free(); c.location = (200 * (i + 1), 0, 0); obs.append(c)
    o.hide_render = True; s0 = motore(24); res = {}
    lato = 2048
    for m in MATS.values(): n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'foto'; m.node_tree.nodes.active = n
    bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT')
    for c in obs + strisce: c.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    for k in 'CMN':
        im = bpy.data.images.new(k, lato * 2, lato * 2, float_buffer=True, is_data=True)
        for m in MATS.values(): m.node_tree.nodes['foto'].image = im
        passo('P' if k == 'N' else k); bpy.ops.object.bake(type='NORMAL' if k == 'N' else 'EMIT', margin=10, margin_type='EXTEND', use_clear=True)
        a = np.empty(lato * lato * 16, 'f4'); im.pixels.foreach_get(a); f = 2 if k == 'C' else 4; a = a.reshape(lato * 2, lato * 2, 4)[:, :, :3].reshape(lato * 2 // f, f, lato * 2 // f, f, 3).mean((1, 3))
        if k == 'N': a = a * 2 - 1; a = a / np.maximum(np.linalg.norm(a, axis=2, keepdims=True), 1e-6) * .5 + .5
        salva('ferro_' + k.lower(), a, k == 'C', 88 if k == 'N' else 78)
    esporta(o, nomi, 'ferro.glb')
