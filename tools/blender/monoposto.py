"""Monoposto anni '60: siluro in alluminio verniciato, V8 a vista, pilota. Uso: blender -b -P monoposto.py -- foto | cuoci"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from officina import *
from materiali import *
from pezzi import *

vuoto()
MODO = sys.argv[-1]
RF, WF, RR, WR = 1.25, .50, 1.42, .70  # ruote: raggio e mezza larghezza, davanti e dietro
XF, XR, FF, FR = 3.05, 3.05, 4.6, -4.1

# ---------------------------------------------------------------- corpo: sezioni (avanti, mezza larghezza, alto, basso, esponente)
SEZ = [(7.02, .60, 2.40, 1.50, 2.0), (6.80, .80, 2.56, 1.37, 2.0), (6.3, 1.02, 2.74, 1.18, 2.05), (5.4, 1.25, 2.95, 1.02, 2.15), (4.2, 1.45, 3.12, .90, 2.3), (2.8, 1.62, 3.30, .80, 2.5), (1.4, 1.74, 3.46, .74, 2.65), (0, 1.80, 3.56, .72, 2.7), (-1.2, 1.76, 3.52, .74, 2.7), (-2.0, 1.66, 3.36, .80, 2.6)]


def sez(f):
    """Interpolazione cubica monotona delle sezioni."""
    S0 = SEZ[::-1]; f = max(S0[0][0], min(S0[-1][0], f)); i = max(j for j in range(len(S0) - 1) if S0[j][0] <= f); a, b = S0[i], S0[i + 1]; t = (f - a[0]) / (b[0] - a[0]); out = []
    for k in range(1, 5):
        h = b[0] - a[0]; m0 = (b[k] - S0[max(0, i - 1)][k]) / (b[0] - S0[max(0, i - 1)][0]); q = S0[min(len(S0) - 1, i + 2)]; m1 = (q[k] - a[k]) / (q[0] - a[0])
        out.append(a[k] * (2 * t ** 3 - 3 * t * t + 1) + m0 * h * (t ** 3 - 2 * t * t + t) + b[k] * (3 * t * t - 2 * t ** 3) + m1 * h * (t ** 3 - t * t))
    return out


def punto(f, a, fuori=0):
    """Punto della carrozzeria: a è l'angolo attorno all'asse (0 = lato +x, 90° = sopra)."""
    w, t, b, n = sez(f); m, h = (t + b) / 2, (t - b) / 2; c, s = math.cos(a), math.sin(a); e = 2 / n
    return G(math.copysign(abs(c) ** e, c) * (w + fuori), m + math.copysign(abs(s) ** e, s) * (h + fuori), f)


def sopra(x, f, fuori=0):
    w, t, b, n = sez(f); m, h = (t + b) / 2, (t - b) / 2; return G(x, m + h * max(0, 1 - abs(x / w) ** n) ** (1 / n) + fuori, f)


def vernice():
    x, u, f = xuf(); nx, nu, nf = normale()
    riga = (x.abs() < .36) * (nu > .25) * (f > -3)
    filo = ((x.abs() - .47).abs() < .035) * (nu > .25) * (f > -3)
    muso = (f > 5.75).max((f - 5.5).abs() < .05)
    B = riga.max(filo).max(muso).sat()
    ang = (u - 2.1).atan2(x)
    def giunto(f0): return ((f - f0).abs()).step(.035, .012)
    def rivetti(f0, n=46):
        d = ((f - f0) * (f - f0) + (((ang * (n / TAU)).frac() - .5) * (TAU / n * 1.7)) * (((ang * (n / TAU)).frac() - .5) * (TAU / n * 1.7))).sqrt(); return d.step(.05, .022)
    lin = giunto(4.95).max(giunto(-1.0)).max(((u - 1.52).abs()).step(.03, .012) * (x.abs() > .8) * (f < 4.95))
    riv = rivetti(4.82).max(rivetti(5.08)).max(rivetti(-1.14)).max(rivetti(2.3) * (nu < .55)) + ((u - 1.68).abs() < .05) * ((((f * 3.2).frac() - .5) * .31) ** 2 + (u - 1.68) ** 2).sqrt().step(.045, .02) * (f < 4.95) * (x.abs() > .8)
    sp = (1 - cavo(.25)).step(.3, .9); n = noise(5, 5); gr = noise(40, 4, .7, vec(x * .25, u * .6, f * .12)).step(.66, .74) * .25
    C = mix((1, 1, 1), (.35, .32, .3), (lin * .85 + sp * .5 + gr * .3).sat())
    return dict(C=C, R=(.24 + n * .08 + lin * .4 + sp * .3 + gr * .5).sat(), M=.0, A=1 - B, B=B, K=(1 - lin) * (1 - sp * .8), H=riv.sat() * .016 - lin * .022 + noise(1.1, 2) * .004)


VER = mat('vernice', vernice)
ALU = metallo('alluminio', (.62, .62, .60), .34); ACC = metallo('acciaio', (.50, .49, .47), .24); CRO = metallo('cromo', (.86, .86, .86), .07, .05, .2)
MAG = metallo('magnesio', (.34, .30, .22), .48, .12, .6); SCA = metallo('scarico', (.40, .33, .27), .38, .2, .6); GHI = metallo('ghisa', (.10, .10, .11), .55); ORO = metallo('ottone', (.72, .48, .18), .28)
NER = plastica('nero', (.016, .016, .017), .5); GOM = gomma(); TUB = plastica('tubi', (.02, .02, .022), .6, .004, .3, 30); ROS = plastica('rosso', (.42, .015, .01), .42); GIA = plastica('molla', (.75, .36, .01), .35)
PEL = plastica('pelle', (.045, .018, .010), .55, .006, .5, 40); TUT = stoffa('tuta', (.34, .50, .66)); CIN = stoffa('cintura', (.04, .07, .22)); GUA = plastica('guanti', (.20, .10, .045), .65, .008, .5, 30); VIS = plastica('viso', (.55, .30, .20), .5, .003, .5); LEN = plastica('lente', (.01, .012, .015), .06, 0, 0)
CAS = mat('casco', lambda: dict(C=mix((1, 1, 1), (.3, .28, .26), (1 - cavo(.2)).step(.4, .9)), R=.18 + noise(8) * .06, A=0, B=1, K=1))
RET = mat('radiatore', lambda: (lambda x, u, f: dict(C=mix((.012, .012, .012), (.16, .15, .13), ((u * 9).frac() < .35).max((x * 5).frac() < .18)), R=.55, M=.6, H=((u * 9).frac() < .35) * .02))(*xuf()))

corpo = []
def quale(da): corpo.extend(PEZZI[da:])

# siluro chiuso, poi si scava l'abitacolo
SEG = 44; Fs = [7.02 - 9.02 * (i / 42) ** 1.15 for i in range(43)]
rows = [[punto(7.02, TAU * j / SEG, 0) * 1 for j in range(SEG)]]
bocca = [(6.35, .74), (6.75, .78), (6.95, .84), (7.05, .93)]
def anello(f, k): c = punto(7.02, 0); w, t, b, n = sez(7.02); m = (t + b) / 2; return [G(punto(7.02, TAU * j / SEG).x * k, m + (punto(7.02, TAU * j / SEG).z - m) * k, f) for j in range(SEG)]
rows = [anello(f, k) for f, k in bocca] + [[punto(f, TAU * j / SEG) for j in range(SEG)] for f in Fs]
tub = griglia('siluro', rows, VER, 1.25, True, (1, 1)); tub.data.materials.append(RET)
tub.data.materials.append(NER)
for i, p in enumerate(tub.data.polygons):
    if i < 3 * SEG: p.material_index = 2
    if len(p.vertices) > 4 and p.center.y < -6: p.material_index = 1
CX, CF, CM = 1.02, 1.55, .05  # abitacolo: mezza larghezza, mezza lunghezza, centro
orlo = lambda t, k=1: (math.copysign(abs(math.cos(t)) ** .72, math.cos(t)) * CX * k, CM + math.copysign(abs(math.sin(t)) ** .8, math.sin(t)) * CF * k)
tz = [[G(*(lambda p: (p[0], u, p[1]))(orlo(TAU * j / 48, k))) for j in range(48)] for u, k in ((1.05, .84), (1.25, .93), (2.2, .97), (3.2, 1), (4.5, 1.0))]
togli(tub, griglia('abitacolo', tz, NER, .5, True, (1, 1)))
for s in (-1, 1):  # sfoghi del radiatore sul muso
    c = scatola('sfogo', sopra(s * .62, 4.55, .08), (.42, .30, .95), NER, .05, Matrix.Rotation(.10, 3, 'X') @ Matrix.Rotation(-s * .32, 3, 'Y'), .6); togli(tub, c)
    for k in range(3): scatola('lamella', sopra(s * .62, 4.27 + k * .27, -.11), (.40, .025, .16), ALU, .008, Matrix.Rotation(.75, 3, 'X') @ Matrix.Rotation(-s * .3, 3, 'Y'), .6, 1)
toro_orlo = [sopra(*orlo(TAU * j / 60), .01) for j in range(0, 60, 2)]
tubo('bordo', toro_orlo, .07, PEL, 8, chiuso=True)
tubo('bocca', [punto(7.03, TAU * j / 36) for j in range(36)], .045, CRO, 6, chiuso=True)
# parabrezza e cornice
pv = []
for j in range(29):
    t = math.radians(-8 + 196 * j / 28); x, f = orlo(t, 1.05); h = .92 * (.35 + .65 * max(0, math.sin(t)) ** .55); b = sopra(x, f, .03); k = .30 * max(0, math.sin(t)); pv.append([b + (G(x * .86, b.z + h, f - k - .05) - b) * (i / 5) for i in range(6)])
vetro = griglia('vetro', [list(r) for r in zip(*pv)], LEN); PEZZI.remove(vetro)
tubo('cornice', [r[0] for r in pv], .035, ALU, 6); tubo('cornice2', [r[-1] for r in pv], .022, ALU, 6)
for j in range(1, 28, 3): sfera('vite', pv[j][0] + G(0, .05, 0) + (pv[j][0] - G(0, pv[j][0].z, 0)).normalized() * .025, .035, CRO, .5, 6, 4)
# specchietti
for s in (-1, 1):
    a = sopra(s * 1.25, 1.25); b = G(s * 2.0, 3.72, 1.42); tubo('gambo', [a, (a + b) / 2 + G(0, .1, 0), b], .04, CRO, 8, passi=3); c = b + G(s * .18, .06, 0)
    tornio('specchio', [(.03, .30), (.20, .22), (.29, .06), (.31, -.03), (.29, -.05), (.27, -.03)], G(0, 0, 1), c, VER, 24); tornio('riflesso', [(.27, 0), (.14, .004), (.0, .006)], G(0, 0, 1), c + G(0, 0, -.035), CRO, 24)
# ---- interno: sedile, cruscotto, volante
griglia('schienale', [[G(x * .86, 1.15 + 2.1 * v, -.55 - .75 * v - .18 * (1 - (x) ** 2)) for x in [i / 6 - 1 for i in range(13)]] for v in [k / 8 for k in range(9)]], PEL, .6)
scatola('cruscotto', G(0, 3.02, 1.22), (1.55, .42, .05), ALU, .02, Matrix.Rotation(-.15, 3, 'X'))
for x, r in ((0, .19), (-.42, .13), (.42, .13)): tornio('strumento', [(r, 0), (r, .05), (r * .86, .05), (r * .84, .02), (0, .02)], G(0, 0, -1), G(x, 3.05, 1.19), CRO if x else ORO, 20); tornio('quadrante', [(r * .84, .03), (0, .031)], G(0, 0, -1), G(x, 3.05, 1.19), NER, 16)
VA = G(0, .38, -1).normalized(); VC = G(0, 3.10, .72)
toro('volante', VC, VA, .46, .052, PEL, 36, 8)
for a in (90, 210, 330): d = Matrix.Rotation(math.radians(a), 3, VA) @ VA.orthogonal().normalized(); cil('razza', VC, VC + d * .45, .035, ALU, .03, 6)
cil('mozzo', VC - VA * .05, VC + VA * .05, .1, NER, smusso=.02); cil('piantone', VC, VC - VA * 1.2, .05, ACC)
# ---- pilota
tr = [(1.35, .66, .46, -.25), (1.9, .74, .46, -.42), (2.5, .80, .46, -.62), (3.0, .84, .42, -.78), (3.38, .76, .36, -.86), (3.62, .42, .28, -.88), (3.82, .24, .24, -.84)]
griglia('busto', [[G(math.cos(TAU * j / 20) * a, u, c + math.sin(TAU * j / 20) * b) for j in range(20)] for u, a, b, c in tr], TUT, .9, True, (1, 1))
H = G(0, 4.28, -.72)
sfera('testa', H + G(0, -.06, .05), (.37, .45, .42), VIS, .7); sfera('naso', H + G(0, -.10, .48), (.06, .09, .08), VIS, .5, 10, 8)
cas = tornio('casco', [(.52 * math.sin(a), .55 * math.cos(a)) for a in [math.radians(k) for k in (1, 12, 25, 40, 55, 70, 85, 100, 118)]], G(0, 1, 0), H + G(0, .03, 0), CAS, 32); taglio = scatola('taglio', H + G(0, -.35, .62), (.80, .86, .9), NER, .12);
bpy.context.view_layer.objects.active = cas; m = cas.modifiers.new('s', 'SOLIDIFY'); m.thickness = .05; m.offset = -1; bpy.ops.object.modifier_apply(modifier='s'); togli(cas, taglio)
tubo('fascia', [H + G(math.sin(a) * .535, .12 - abs(math.sin(a)) * .02, math.cos(a) * .535) for a in [TAU * k / 32 for k in range(32)]], .035, PEL, 6, chiuso=True)
for s in (-1, 1): tornio('occhiale', [(.17, 0), (.175, .05), (.14, .065), (.13, .05)], G(s * .42, 0, 1), H + G(s * .165, -.01, .40), CRO, 18, sx=1); tornio('lente', [(.145, .045), (.07, .07), (0, .075)], G(s * .42, 0, 1), H + G(s * .165, -.01, .40), LEN, 16)
tubo('sottogola', [H + G(s * .5 * math.cos(a), -.12 - .42 * math.sin(a), .06 + .1 * math.sin(a)) for s, a in [(1, math.radians(k)) for k in range(0, 181, 15)]], .03, PEL, 6)
for s in (-1, 1):
    ma = VC + (Matrix.Rotation(0, 3, 'X') @ G(s * .45, .06, 0)); tubo('braccio', [G(s * .66, 3.34, -.80), G(s * .92, 2.95, -.35), G(s * .84, 2.72, .18), ma + G(s * .04, -.08, -.18)], lambda t: .23 - .09 * t, TUT, 12, passi=5); sfera('guanto', ma, (.13, .17, .15), GUA, .8, 14, 10); tubo('polso', [ma + G(s * .05, -.10, -.24), ma + G(s * .02, -.03, -.10)], .145, GUA, 12)
    for k in range(4): tubo('dito', [ma + G(s * .02, .10 - k * .065, .06), ma + G(-s * .06, .11 - k * .065, .10), ma + G(-s * .11, .10 - k * .065, .02)], .036, GUA, 6, .6, passi=2)
    tubo('cintura', [G(s * .40, 3.66, -.95), G(s * .40, 3.58, -.56), G(s * .33, 2.9, -.27), G(s * .14, 2.2, .0)], .11, CIN, 8, .8, schiaccia=.22, passi=4)
    tubo('gamba', [G(s * .36, 1.45, -.1), G(s * .44, 2.15, .9), G(s * .32, 1.7, 2.0)], lambda t: .30 - .08 * t, TUT, 10, .4, passi=4)
scatola('fibbia', G(0, 2.15, .06), (.22, .16, .06), CRO, .02)
# roll-bar
tubo('rollbar', [G(-.92, 2.2, -1.75), G(-.90, 3.9, -1.72), G(-.58, 4.72, -1.70), G(0, 4.86, -1.70), G(.58, 4.72, -1.70), G(.90, 3.9, -1.72), G(.92, 2.2, -1.75)], .075, CRO, 10, passi=6)
for s in (-1, 1): tubo('controvento', [G(s * .72, 4.5, -1.72), G(s * .72, 2.9, -3.6)], .05, CRO, 8)
# ---------------------------------------------------------------- motore V8
scatola('basamento', G(0, 1.75, -3.15), (1.25, 1.25, 2.45), GHI, .1); scatola('coppa', G(0, 1.02, -3.15), (1.0, .35, 2.3), MAG, .1)
for s in (-1, 1):
    R = Matrix.Rotation(s * .72, 3, 'Y'); c = G(s * .80, 2.62, -3.12); scatola('testata', c, (.66, .80, 2.30), ALU, .05, R); k = c + R @ G(0, .50, 0); scatola('punterie', k, (.60, .24, 2.34), MAG if s > 2 else ROS, .07, R, 1.2)
    for i in range(6): cil('nervatura', k + R @ G(-.18 + .072 * i, .12, -1.0), k + R @ G(-.18 + .072 * i, .12, 1.0), .018, ALU, seg=6)
    for z in (-1.05, 0, 1.05):
        for x in (-.25, .25): cil('dado', k + R @ G(x, .1, z), k + R @ G(x, .17, z), .04, CRO, seg=6)
    for i in range(4):
        z = -2.28 - i * .56; b = G(s * .28, 2.78, z); t = G(s * .36, 3.62, z)
        tornio('tromboncino', [(.13, 0), (.12, .35), (.13, .62), (.20, .80), (.235, .84), (.22, .85), (.17, .80), (.105, .60), (.10, .30), (0, .30)], t - b, b, ALU, 13); cil('farfalla', b + G(-s * .02, -.15, 0), b + G(0, .06, 0), .16, ACC, seg=10)
        e = G(s * 1.22, 2.42, z); tubo('collettore', [e, e + G(s * .28, -.02, -.02), e + G(s * .36, -.28 - .03 * i, -.28), G(s * (1.34 + .05 * (i % 2)), 1.98 + .10 * (i // 2), -4.6), G(s * 1.28, 2.02, -5.1)], .085, SCA, 8, passi=3)
        tubo('candela', [k + R @ G(0, .12, .86 - i * .56), k + R @ G(-s * .1, .42, .80 - i * .5), G(s * .2, 3.25, -3.7 - i * .05), G(0, 3.02, -4.12)], .024, GIA if i % 2 else ROS, 5, passi=3)
    tubo('megafono', [G(s * 1.28, 2.02, -4.95), G(s * 1.26, 2.05, -5.5), G(s * 1.18, 2.22, -7.0), G(s * 1.16, 2.28, -7.75)], lambda t: .13 + (.05 if t > .1 else 0) + .13 * t * t, SCA, 16, tappi=(1, 0), passi=3)
    tubo('megafono2', [G(s * 1.16, 2.28, -7.74), G(s * 1.18, 2.22, -7.0)], .285, NER, 20, .4, tappi=(0, 1)); toro('bocchetta', G(s * 1.16, 2.28, -7.75), G(0, .08, -1), .305, .02, SCA, 16, 5)
    tubo('acqua', [G(s * 1.45, 1.35, -1.7), G(s * 1.15, 1.5, -2.1), G(s * .9, 1.9, -2.0)], .12, TUB, 10, passi=5)
cil('distributore', G(0, 2.9, -4.15), G(0, 3.12, -4.15), .2, NER, .15, smusso=.03); cil('filtro', G(.35, 1.45, -1.95), G(.35, 2.1, -1.95), .2, ROS, smusso=.05)
tubo('benzina', [G(-.5, 2.2, -1.9), G(-.1, 3.0, -2.1), G(0, 2.98, -3.0), G(0, 2.95, -4.0)], .045, ORO, 8, passi=6)
# cambio
griglia('cambio', [[G(math.cos(TAU * j / 20) * a, u + math.sin(TAU * j / 20) * b, f) for j in range(20)] for f, a, b, u in ((-4.3, .78, .72, 1.85), (-4.5, .78, .72, 1.85), (-4.52, .60, .58, 1.85), (-5.3, .48, .50, 1.85), (-5.32, .56, .56, 1.85), (-5.42, .56, .56, 1.85), (-5.44, .44, .46, 1.85), (-6.2, .38, .40, 1.85), (-6.3, .28, .30, 1.85))], MAG, 1, True, (1, 1))
for i in range(8): a = TAU * i / 8; cil('bullone', G(math.cos(a) * .69, 1.85 + math.sin(a) * .64, -4.5), G(math.cos(a) * .69, 1.85 + math.sin(a) * .64, -4.6), .045, CRO, seg=6)
scatola('batteria', G(0, 2.55, -5.2), (.8, .3, .6), NER, .04); cil('leva', G(.1, 2.2, -5.9), G(.1, 2.5, -5.8), .03, ACC)
# ---------------------------------------------------------------- sospensioni
def biella(a, b, r=.045, m=CRO): cil('tirante', a, b, r, m, seg=8, q=.8); [sfera('snodo', p, r * 1.55, ACC, .5, 6, 4) for p in (a, b)]
def molla(a, b, R=.17, giri=7):
    a, b = Vector(a), Vector(b); d = b - a; x = d.orthogonal().normalized(); y = d.normalized().cross(x); cil('ammortizzatore', a, a + d * .55, .085, ROS, seg=12, smusso=.02); cil('stelo', a + d * .5, b, .035, CRO, seg=8)
    tubo('molla', [a + d * (.22 + .68 * t / (giri * 9)) + x * math.cos(t / 9 * TAU) * R + y * math.sin(t / 9 * TAU) * R for t in range(giri * 9 + 1)], .030, GIA, 5, .7)
    for t in (.20, .92): cil('piattello', a + d * t, a + d * (t + .03), R * 1.15, ALU, seg=16)
for s in (-1, 1):
    X = s * 2.36; dx = s * 1.25
    for u, l in ((.80, .75), (2.02, .55)):
        for d in (-l, l + .1): biella(G(s * (1.12 if u < 1 else 1.18), u + .18, FF + d), G(X, u, FF))
    scatola('montante', G(X, 1.38, FF), (.14, 1.35, .30), MAG, .05); cil('fusello', G(X, RF, FF), G(s * 3.0, RF, FF), .09, ACC); biella(G(s * 1.2, 1.35, FF - .5), G(X, 1.3, FF - .36), .035); molla(G(X - s * .12, .95, FF + .05), G(s * 1.25, 2.55, FF + .05), .15)
    cil('disco', G(s * 2.46, RF, FF), G(s * 2.52, RF, FF), .74, ACC, seg=32); scatola('pinza', G(s * 2.49, RF + .12, FF - .62), (.24, .5, .26), ROS, .05)
    Y = s * 2.22
    scatola('montante2', G(Y, 1.42, FR), (.18, 1.5, .36), MAG, .06); biella(G(s * .55, 1.2, -4.9), G(Y, .74, FR - .2)); biella(G(s * .62, 1.25, -3.6), G(Y, .74, FR + .2)); biella(G(s * .55, 2.45, -4.2), G(Y, 2.15, FR))
    biella(G(s * 1.62, 1.15, -1.95), G(Y, .86, FR + .2), .05); biella(G(s * 1.60, 2.55, -1.95), G(Y, 2.02, FR + .15), .05); molla(G(Y - s * .1, .9, FR - .32), G(s * .82, 3.02, FR - .32), .18, 8)
    cil('semiasse', G(s * .5, 1.7, FR), G(Y, RR, FR), .07, ACC); cil('giunto', G(s * .62, 1.68, FR), G(s * .84, 1.64, FR), .24, GOM, seg=18, smusso=.05); cil('giunto', G(s * 1.86, 1.47, FR), G(s * 2.06, 1.44, FR), .24, GOM, seg=18, smusso=.05)
    cil('mozzo', G(Y, RR, FR), G(s * 2.9, RR, FR), .1, ACC); cil('disco2', G(s * 1.50, 1.56, FR), G(s * 1.56, 1.55, FR), .55, ACC, seg=28)
# sotto: guida della pista con spazzolini
scatola('porta', G(0, .32, 5.6), (.5, .14, 1.0), NER, .04); cil('perno', G(0, .2, 5.6), G(0, 1.25, 5.6), .16, NER)
for s in (-1, 1): scatola('spazzola', G(s * .30, .20, 5.5), (.24, .035, .95), ORO, .012, Matrix.Rotation(.10, 3, 'X'))
quale(0); PEZZI.clear()
from collections import Counter
ct = Counter()
for o in corpo: o.data.calc_loop_triangles(); ct[o.name.split('.')[0]] += len(o.data.loop_triangles)
print('CONTO', ct.most_common(40))

# ---------------------------------------------------------------- ruote, al loro posto per la cottura lontano dal corpo
OF, OR = (20, 0, 0), (30, 0, 0); rf = ruota(RF, WF, OF, MAG, ORO, CRO); rr = ruota(RR, WR, OR, MAG, ORO, CRO)

L = .74
def fianco(s):
    def f(n):
        out = []
        for i in range(n + 1):
            r = []
            for j in range(n + 1):
                z = -s * (j / n * 2 - 1) * L - 2.15 + 5.15; u = 2.35 + (i / n * 2 - 1) * L; w, t, b, e = sez(z); m, h = (t + b) / 2, (t - b) / 2; x = w * max(0, 1 - abs((u - m) / h) ** e) ** (1 / e); r.append(G(s * (x + .018), u, z))
            out.append(r)
        return out
    return f
num = unisci([pezza('a', fianco(1), VER), pezza('b', fianco(-1), VER), pezza('c', lambda n: [[sopra(-(j / n * 2 - 1) * .62, 3.55 + (i / n * 2 - 1) * .62, .02) for j in range(n + 1)] for i in range(n + 1)], VER)], 'num')
solo(num); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
for p in num.data.polygons:
    if p.normal.z < 0 and abs(p.normal.z) > .5: p.flip()

if MODO == 'foto':
    # montata: copie delle ruote al loro posto
    def metti(pz, x, r, f, off):
        for o in pz: c = o.copy(); bpy.context.collection.objects.link(c); c.matrix_world = Matrix.Translation(G(x, r, f)) @ (Matrix.Rotation(math.pi, 4, 'Z') if x < 0 else Matrix()) @ Matrix.Translation(-Vector(off))
    for x in (XF, -XF): metti(rf, x, RF, FF, OF)
    for x in (XR, -XR): metti(rr, x, RR, FR, OR)
    for o in bpy.data.objects:
        if o.type == 'MESH' and len(o.data.polygons) and o is not vetro and o is not num: solo(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(44))
    vetro.data.materials.clear(); g = bpy.data.materials.new('g'); g.use_nodes = True; b = g.node_tree.nodes['Principled BSDF']; b.inputs['Alpha'].default_value = .18; b.inputs['Roughness'].default_value = .03; vetro.data.materials.append(g); num.hide_render = True
    me = bpy.data.meshes.new('t'); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)]); t = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(t); z = bpy.data.materials.new('z'); z.use_nodes = True; z.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.05, .05, .055, 1); me.materials.append(z)
    scena_foto(); foto('mono_a.png', G(-17, 10, 19), G(0, 1.9, 0)); foto('mono_b.png', G(15, 13, -17), G(0, 2, -1.5)); foto('mono_c.png', G(20, 3.5, 2), G(0, 2.1, -.4))
else:
    o, nomi = prepara({'corpo': corpo, 'ruota_a': rf, 'ruota_p': rr}); print('TRI', len(o.data.polygons), flush=True)
    num.hide_render = vetro.hide_render = True
    if MODO == 'cuoci': cuoci(o, 'monoposto')
    vetro.name = 'vetro'; num.name = 'num'; esporta(o, nomi, 'monoposto.glb', (vetro, num), {'ruota_a': OF, 'ruota_p': OR})
