"""GT da endurance anni '60: coupé a motore centrale di fantasia. Uso: blender -b -P gt.py -- foto | cuoci | forma"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from officina import *
from materiali import *
from pezzi import *

vuoto(); MODO = sys.argv[-1]
RF, WF, RR, WR = 1.22, .50, 1.34, .68
XF, XR, FF, FR = 2.72, 2.62, 4.15, -3.9

# avanti, centro, crinale x, crinale alto, mezza larghezza, alto del punto più largo, fondo
ST = [(6.95, 1.22, 1.55, 1.18, 1.95, 1.02, .82), (6.75, 1.44, 1.75, 1.46, 2.35, 1.06, .68), (6.3, 1.66, 1.98, 1.84, 2.75, 1.10, .56), (5.6, 1.84, 2.22, 2.26, 3.05, 1.18, .50), (4.9, 1.97, 2.36, 2.62, 3.26, 1.26, .46), (4.1, 2.08, 2.40, 2.74, 3.35, 1.32, .45), (3.1, 2.19, 2.40, 2.50, 3.28, 1.38, .45), (1.8, 2.28, 2.40, 2.28, 3.12, 1.42, .45), (0, 2.32, 2.42, 2.24, 3.06, 1.44, .45), (-1.5, 2.36, 2.44, 2.44, 3.16, 1.48, .45), (-2.8, 2.40, 2.44, 2.82, 3.34, 1.52, .47), (-3.9, 2.38, 2.44, 3.00, 3.40, 1.56, .50), (-5.0, 2.28, 2.40, 2.84, 3.30, 1.60, .62), (-6.0, 2.24, 2.30, 2.50, 3.10, 1.62, .80), (-6.55, 2.32, 2.24, 2.46, 2.98, 1.62, .94), (-6.8, 2.40, 2.20, 2.47, 2.92, 1.62, 1.0)][::-1]


def interp(T, f):
    f = max(T[0][0], min(T[-1][0], f)); i = max(j for j in range(len(T) - 1) if T[j][0] <= f); a, b = T[i], T[i + 1]; p, q = T[max(0, i - 1)], T[min(len(T) - 1, i + 2)]; h = b[0] - a[0]; t = (f - a[0]) / h; out = []
    for k in range(1, len(a)):
        m0, m1 = (b[k] - p[k]) / (b[0] - p[0]), (q[k] - a[k]) / (q[0] - a[0]); out.append(a[k] * (2 * t ** 3 - 3 * t * t + 1) + m0 * h * (t ** 3 - 2 * t * t + t) + b[k] * (3 * t * t - 2 * t ** 3) + m1 * h * (t ** 3 - t * t))
    return out


def profilo(f):
    """Mezza sezione (x, alto), dal centro alto fino al bordo basso."""
    c, xf, hf, w, hm, hb = interp(ST, f); d = hf - c
    P = [(-.5 * xf, c - .01), (0, c), (.42 * xf, c + .02 + max(0, d) * .06), (.74 * xf, c + d * .80), (xf, hf), (xf + (w - xf) * .62, hf - (hf - hm) * .22), (w * .985, hm + (hf - hm) * .40), (w, hm), (w * .985, hm - (hm - hb) * .45), (w * .93, hb + .05), (w * .88, hb)]
    V = [Vector((a, b, 0)) for a, b in P]; C = curva(V, 5); return [(p.x, p.y) for p in C[5:]]


def sopra(x, f, fuori=0):
    P = profilo(f); x0 = abs(x)
    for a, b in zip(P, P[1:]):
        if a[0] <= x0 <= b[0]: return G(x, a[1] + (b[1] - a[1]) * (x0 - a[0]) / max(1e-6, b[0] - a[0]) + fuori, f)
    return G(x, P[20][1], f)


def lato(u, f):
    """x della fiancata all'altezza u."""
    P = profilo(f); best = 0
    for a, b in zip(P, P[1:]):
        if min(a[1], b[1]) <= u <= max(a[1], b[1]) and a[1] != b[1]: best = max(best, a[0] + (b[0] - a[0]) * (u - a[1]) / (b[1] - a[1]))
    return best


TETTO = [(2.75, 1.55, 2.12), (2.3, 1.90, 2.40), (1.6, 2.12, 2.86), (.8, 2.20, 3.28), (.1, 2.20, 3.46), (-.7, 2.14, 3.47), (-1.8, 1.96, 3.30), (-3.2, 1.62, 2.93), (-4.6, 1.20, 2.50), (-5.4, .95, 2.20)][::-1]


def cupola(f, a, dentro=0):
    w, t = interp(TETTO, f); b = 1.75; e = 2 / 2.55; c, s = math.cos(a), math.sin(a); return G(math.copysign(abs(c) ** e, c) * (w - dentro) * (1 - .06 * abs(s)), b + abs(s) ** e * (t - dentro - b), f)


def vernice():
    x, u, f = xuf(); nx, nu, nf = normale()
    alto = (nu > .12) + (f > 6.3) * (u > 1.0); fas = ((x.abs() - .42).abs() < .26) * (alto > 0); B = fas.sat()
    def linea(d, k=.012): return d.abs().step(.032, k)
    def seg(v, a, b): return (v > a) * (v < b)
    fi = x.abs() > 2.2; su = nu.abs() < .8
    porta = linea(f - 1.95 + (u - 1.4) * .12) * seg(u, .78, 2.3) * fi
    porta = porta.max(linea(f + 1.25 - (u - 1.4) * .18) * seg(u, .78, 2.3) * fi).max(linea(u - .78) * seg(f, -1.38, 2.02) * fi)
    cof = linea(f - 2.55) * (u > 1.1) * (nu > -.2); cof = cof.max(linea(f + 1.75) * (u > 1.1) * (x.abs() > 1.9)).max(linea(u - .92) * ((f > 2.55).max(f < -1.75)) * su)
    lin = porta.max(cof).sat()
    def riv(f0, passo=.34):
        q = (((u + x.abs()) / passo).frac() - .5) * passo * .75; return ((f - f0) ** 2 + q ** 2).sqrt().step(.045, .02)
    r = (riv(2.68).max(riv(-1.88)) * (u > 1.1)); pf = (((f / .36).frac() - .5) * .36); r = r.max((pf ** 2 + (u - 1.04) ** 2).sqrt().step(.042, .018) * su * ((f > 2.7).max(f < -1.9))).sat()
    sp = (1 - cavo(.25)).step(.3, .9); n = noise(5, 5); gr = noise(40, 4, .7, vec(x * .25, u * .6, f * .12)).step(.67, .75) * .22; bas = (1.0 - u).step(.0, .5) * noise(3, 5).step(.35, .7) * .45
    C = mix((1, 1, 1), (.35, .32, .3), (lin * .9 + sp * .5 + gr * .3 + bas).sat())
    return dict(C=C, R=(.22 + n * .08 + lin * .4 + sp * .3 + gr * .5 + bas * .5).sat(), A=1 - B, B=B, K=(1 - lin) * (1 - sp * .8) * (1 - bas), H=r * .014 - lin * .024)


VER = mat('vernice', vernice)
ALU = metallo('alluminio', (.62, .62, .60), .34); ACC = metallo('acciaio', (.50, .49, .47), .24); CRO = metallo('cromo', (.86, .86, .86), .07, .05, .2); CER = metallo('cerchi', (.62, .46, .18), .34, .1, .5); SCA = metallo('scarico', (.40, .33, .27), .38, .2, .6); ORO = metallo('ottone', (.72, .48, .18), .28)
NER = plastica('nero', (.014, .014, .015), .55); GOM = gomma(); PEL = plastica('pelle', (.030, .022, .018), .55, .006, .5, 40); ROS = plastica('rosso', (.42, .015, .01), .42); TUT = stoffa('tuta', (.50, .48, .42)); CIN = stoffa('cintura', (.30, .02, .02)); GUA = plastica('guanti', (.20, .10, .045), .65, .008, .5, 30); VIS = plastica('viso', (.55, .30, .20), .5); LEN = plastica('lente', (.01, .012, .015), .05, 0, 0)
CAS = mat('casco', lambda: dict(C=mix((1, 1, 1), (.3, .28, .26), (1 - cavo(.2)).step(.4, .9)), R=.18, B=1, K=1))
def rete_():
    x, u, f = xuf(); k = (((x + u) * 5).frac() < .24).max(((x - u) * 5).frac() < .24); return dict(C=mix((.006, .006, .006), (.11, .11, .11), k), R=.5, M=k * .7, H=k * .03)
RET = mat('rete', rete_)

# ---------------------------------------------------------------- carrozzeria
Fs = [6.95, 6.9, 6.8, 6.65] + [6.45 - 13.05 * i / 46 for i in range(47)] + [-6.72, -6.8]
rows = []
for f in Fs:
    P = profilo(f); k = {6.95: .90, 6.9: .96}.get(f, 1); um = 1.05
    P = [(x * (.97 if k < 1 else 1), um + (u - um) * k) for x, u in P]; P = P[::2] if False else P
    rows.append([G(x, u, f) for x, u in P] + [G(-x, u, f) for x, u in P[::-1][:-1]])
scocca = griglia('scocca', rows, VER, 1.15, True, (1, 1))
def scava(c): return togli(scocca, c)
scava(scatola('vano', G(0, 2.05, .25), (3.5, 2.0, 3.4), NER, .15, q=.5))                     # abitacolo
scava(scatola('motore', G(0, 2.3, -3.1), (2.0, 1.1, 2.5), NER, .1, q=.5))
for s in (-1, 1):
    for X, F, R, w in ((XF, FF, RF, WF), (XR, FR, RR, WR)):                                     # passaruota
        scava(tornio('arco', [(R + .10, 0), (R + .10, 2.2)], G(s, 0, 0), G(s * (X - w - .18), R + .02, F), NER, 40, .5, tappi=(1, 1)))
    scava(scatola('faro', sopra(s * 1.98, 6.02, -.10), (.80, .55, 1.05), NER, .16, Matrix.Rotation(.45, 3, 'X') @ Matrix.Rotation(-s * .12, 3, 'Z'), .6, 3))
    scava(scatola('presa', G(s * 3.2, 1.95, -2.05), (.70, .62, .85), NER, .14, Matrix.Rotation(s * .25, 3, 'Z'), .6, 3))
    scava(scatola('uscita', sopra(s * .72, 3.75, -.02), (1.05, .40, .75), NER, .10, Matrix.Rotation(.2, 3, 'X'), .6, 3))
    scava(scatola('feritoia', G(s * 3.25, 1.95, 2.95), (.5, .46, .30), NER, .07, Matrix.Rotation(-s * .2, 3, 'Z'), .6))
scava(scatola('bocca', G(0, 1.02, 6.75), (2.5, .36, 1.3), NER, .14, q=.6, seg=3)); scava(scatola('coda', G(0, 1.80, -6.85), (4.9, .78, .30), NER, .10, q=.7, seg=3))
scatola('griglia', G(0, 1.02, 6.25), (2.5, .40, .04), RET, 0); scatola('grigliac', G(0, 1.80, -6.68), (4.9, .80, .03), RET, 0)
for s in (-1, 1):
    for k in range(4): scatola('lamella', sopra(s * .72, 3.50 + k * .17, -.13), (1.02, .03, .17), VER, 0, Matrix.Rotation(.7, 3, 'X'), .6)
    scatola('retep', G(s * 2.85, 1.95, -2.15), (.03, .7, .9), RET, 0)
    for X, F, R, w in ((XF, FF, RF, WF), (XR, FR, RR, WR)):                                     # bordi svasati degli archi
        arc = []
        for a in [math.radians(-12 + 204 * i / 30) for i in range(31)]:
            u, f = R + .02 + math.sin(a) * (R + .11), F + math.cos(a) * (R + .11)
            if u > interp(ST, f)[5] + .03: arc.append(G(s * (lato(u, f) + .0), u, f))
        tubo('arco', arc, .065, VER, 7, 1, passi=0)
    # fari: due parabole, vetro chiaro a parte
    for d, r in ((.19, .25), (-.20, .20)):
        c = sopra(s * (1.98 + d * .55), 6.02 - d * .9, -.16); n = G(0, .25, 1); tornio('parabola', [(r, .10), (r * 1.08, .10), (r * 1.08, .04), (r, .08), (r * .8, -.02), (r * .4, -.08), (0, -.10)], n, c, CRO, 20)
    tornio('antinebbia', [(.16, .08), (.18, .06), (.17, 0), (.10, -.12), (0, -.14)], G(0, 0, 1), G(s * .98, 1.02, 6.56), CRO, 16)
    # specchi, tappo, chiusure
    a = sopra(s * 2.35, 1.95); b = a + G(s * .12, .34, -.05); tubo('gambo', [a, b], .05, NER, 6); sfera('specchio', b + G(s * .08, .10, 0), (.24, .16, .15), VER, 1, 14, 8); tornio('riflesso', [(.2, 0), (0, .004)], G(0, 0, -1), b + G(s * .08, .10, -.135), CRO, 14)
    for f in (2.58, -2.1): p = G(s * (lato(1.15, f) + .01), 1.15, f); tornio('sgancio', [(.11, 0), (.11, .02), (.06, .035), (0, .035)], G(s, 0, 0), p, CRO, 12)
p = sopra(2.28, 3.25); tornio('tappo', [(.26, -.02), (.26, .05), (.22, .08), (.10, .08), (.09, .05), (0, .05)], G(.15, 1, 0), p, CRO, 20); scatola('levetta', p + G(0, .09, .0), (.07, .05, .40), CRO, .015)
# spoiler e lamina anteriore
tubo('nolder', [sopra(x, -6.72, .06) for x in [2.5 * (i / 12 - 1) for i in range(25)]], .05, NER, 6, schiaccia=1.6)
griglia('lama', [[G(x * 2.35, h, 6.72 - .28 * x * x + o) for x in [i / 8 - 1 for i in range(17)]] for h, o in ((.66, -.35), (.66, .10), (.60, .10), (.60, -.35))], NER, .6)
# ---- cupola con finestrature
Gs = [2.75 - 8.15 * i / 38 for i in range(39)]; An = [math.pi * j / 32 for j in range(33)]
cup = griglia('cupola', [[cupola(f, a) for a in An] for f in Gs], VER, 1.15); bpy.context.view_layer.objects.active = cup; m = cup.modifiers.new('s', 'SOLIDIFY'); m.thickness = .07; m.offset = 1
bpy.ops.object.modifier_apply(modifier='s')
bm = bmesh.new(); bm.from_mesh(cup.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(cup.data); bm.free()
if max(v.co.z for v in cup.data.vertices) > 3.52: print('ATTENZIONE spessore verso fuori')
def prisma(name, poly, asse, da, a, r=.12):
    """Poligono arrotondato estruso lungo un asse: 'x', 'f' o 'u'."""
    V = [Vector((p[0], p[1], 0)) for p in poly]; n = len(V); out = []
    for i, p in enumerate(V):
        a0, b0 = (V[i - 1] - p), (V[(i + 1) % n] - p); d0, d1 = a0.normalized() * min(r, a0.length * .45), b0.normalized() * min(r, b0.length * .45)
        for t in (0, .25, .5, .75, 1): out.append((p + d0) * (1 - t) ** 2 + p * 2 * t * (1 - t) + (p + d1) * t * t)
    mk = {'x': lambda p, q: G(q, p.y, p.x), 'f': lambda p, q: G(p.x, p.y, q), 'u': lambda p, q: G(p.x, q, p.y)}[asse]; return griglia(name, [[mk(p, q) for p in out] for q in (da, a)], GOM, .4, True, (1, 1))
togli(cup, prisma('lat', [(1.35, 2.50), (.42, 3.16), (-.80, 3.20), (-1.55, 3.00), (-1.30, 2.46)], 'x', -4, 4))
togli(cup, prisma('par', [(-1.72, 2.42), (-1.42, 3.22), (1.42, 3.22), (1.72, 2.42)], 'f', .60, 4))
togli(cup, prisma('lun', [(-1.10, -1.75), (1.10, -1.75), (.62, -4.3), (-.62, -4.3)], 'u', 2, 4.2))
vetro = griglia('vetro', [[cupola(f, a, .045) for a in An[::2]] for f in Gs[:21:1]], LEN); PEZZI.remove(vetro)
for i in range(9):
    f = -1.92 - i * .28; w, t = interp(TETTO, f); k = 1.06 - .055 * i; scatola('persiana', G(0, t - .10, f), (k * 2, .035, .30), VER, 0, Matrix.Rotation(-.15, 3, 'X'), .8)
tubo('tergi', [G(-.2, 2.30, 2.55), G(.35, 2.60, 2.18), G(1.05, 2.82, 1.62)], .022, NER, 5); tubo('spazzola', [cupola(2.35, 1.35, -.03), cupola(1.75, 1.0, -.03), cupola(1.15, .85, -.03)], .025, NER, 5)
# ---- interni e pilota
scatola('plancia', G(0, 2.15, 1.55), (3.2, .40, .5), PEL, .12); scatola('tunnel', G(0, 1.35, 0), (.5, .7, 3), ALU, .05)
for x in (.5, .85, 1.2): tornio('strumento', [(.13, .0), (.13, .04), (.11, .04), (.10, .01), (0, .01)], G(0, .2, -1), G(x, 2.2, 1.30), CRO, 12)
for s in (-1, 1): scatola('sedile', G(s * .85, 1.25, -.25), (1.05, .30, 1.2), PEL, .1); scatola('schienale', G(s * .85, 1.95, -.95), (1.05, 1.5, .25), PEL, .1, Matrix.Rotation(-.35, 3, 'X'))
VC, VA = G(.85, 2.25, .85), G(0, .35, -1).normalized(); toro('volante', VC, VA, .40, .04, PEL, 22, 6)
for a in (90, 210, 330): cil('razza', VC, VC + (Matrix.Rotation(math.radians(a), 3, VA) @ VA.orthogonal().normalized()) * .39, .03, ALU, seg=5)
griglia('busto', [[G(.85 + math.cos(TAU * j / 14) * a, u, c + math.sin(TAU * j / 14) * b) for j in range(14)] for u, a, b, c in [(1.35, .42, .30, -.35), (1.9, .48, .32, -.48), (2.35, .50, .28, -.58), (2.55, .32, .22, -.60), (2.68, .16, .16, -.58)]], TUT, .8, True, (1, 1))
H = G(.85, 2.90, -.50); sfera('testa', H, (.26, .29, .27), VIS, .7, 14, 9); tornio('casco', [(.33 * math.sin(a), .34 * math.cos(a)) for a in [math.radians(k) for k in (1, 20, 42, 64, 84, 100)]], G(0, 1, -.35), H + G(0, .02, -.02), CAS, 20)
tubo('visiera', [H + G(math.sin(a) * .30, .02, math.cos(a) * .31) for a in [math.radians(-75 + 15 * k) for k in range(11)]], .075, LEN, 6, 1, schiaccia=.5)
for s in (-1, 1):
    ma = VC + G(s * .39, .05, 0); tubo('braccio', [G(.85 + s * .46, 2.42, -.58), G(.85 + s * .60, 2.15, -.1), ma + G(0, -.04, -.1)], lambda t: .15 - .05 * t, TUT, 8, passi=3); sfera('guanto', ma, (.10, .12, .12), GUA, .7, 10, 7); tubo('cintura', [G(.85 + s * .2, 2.60, -.72), G(.85 + s * .22, 2.56, -.42), G(.85 + s * .16, 2.0, -.17)], .07, CIN, 6, .8, schiaccia=.25, passi=3)
# roll-bar e motore sotto le persiane
tubo('rollbar', [G(-1.5, 1.3, -1.45), G(-1.35, 2.6, -1.4), G(-1.0, 3.06, -1.38), G(1.0, 3.06, -1.38), G(1.35, 2.6, -1.4), G(1.5, 1.3, -1.45)], .06, ALU, 7, passi=3)
scatola('v8', G(0, 2.0, -3.0), (1.3, .6, 2.1), ALU, .08)
for s in (-1, 1): scatola('coperchio', G(s * .45, 2.32, -3.0), (.42, .22, 2.0), ROS, .06, Matrix.Rotation(s * .5, 3, 'Y'))
# ---- coda: scarichi
for s in (-1, 1):
    for k in range(2): x = s * (.32 + .40 * k); tubo('scarico', [G(x, 1.30, -6.3), G(x, 1.34, -7.05)], .155, SCA, 14, tappi=(1, 0)); tubo('dentro', [G(x, 1.34, -7.04), G(x, 1.32, -6.6)], .125, NER, 12, .4, tappi=(0, 1)); toro('labbro', G(x, 1.34, -7.05), G(0, 0, 1), .14, .018, SCA, 14, 5)
    scatola('staffa', G(s * 2.0, 1.08, -6.78), (.5, .12, .1), ALU, .02)
    for k in range(2): tornio('ghiera', [(.30, .0), (.31, .08), (.27, .09), (.25, .04)], G(0, 0, -1), G(s * (1.32 + .66 * k), 1.84, -6.72), CRO, 20)
scatola('targa', G(0, 1.90, -6.73), (1.3, .34, .03), CAS, .01)
# guida
scatola('porta', G(0, .28, 5.2), (.5, .14, 1.0), NER, .04); cil('perno', G(0, .2, 5.2), G(0, .7, 5.2), .16, NER, seg=10)
for s in (-1, 1): scatola('spazzola', G(s * .30, .17, 5.1), (.24, .035, .95), ORO, .012)
for s in (-1, 1):
    for X, F, R, w in ((XF, FF, RF, WF), (XR, FR, RR, WR)): cil('mozzo', G(s * (X - w - .6), R, F), G(s * X, R, F), .12, ACC, seg=8); cil('disco', G(s * (X - w * .55), R, F), G(s * (X - w * .48), R, F), R * .56, ACC, seg=24); scatola('pinza', G(s * (X - w * .5), R + .1, F - R * .46), (.20, .42, .22), ROS, .04, seg=1)
corpo = list(PEZZI); PEZZI.clear()
from collections import Counter
ct = Counter()
for o in corpo: o.data.calc_loop_triangles(); ct[o.name.split('.')[0]] += len(o.data.loop_triangles)
print('CONTO', ct.most_common(25))
OF, OR = (20, 0, 0), (30, 0, 0); rf = ruota(RF, WF, OF, CER, CRO, CRO, 6, False, 1.35); rr = ruota(RR, WR, OR, CER, CRO, CRO, 6, False, 1.35); PEZZI.clear()

# ---- luci: pezzi a parte, che si accendono
def luci(name, L):
    for c, n, r in L: tornio(name, [(r, 0), (r * .8, .05 * r / .2), (r * .4, .085 * r / .2), (0, .1 * r / .2)], n, c, LEN, 18)
    o = unisci(list(PEZZI), name); PEZZI.clear(); return o
head = luci('fari', [(sopra(s * (1.98 + d * .55), 6.02 - d * .9, -.17), G(0, .25, 1), r * .62) for s in (-1, 1) for d, r in ((.19, .25), (-.20, .20))] + [(G(s * .98, 1.02, 6.58), G(0, 0, 1), .14) for s in (-1, 1)])
stop = luci('stop', [(G(s * (1.32 + .66 * k), 1.84, -6.75), G(0, 0, -1), .25) for s in (-1, 1) for k in (0, 1)])
# plexiglas dei fari, nello stesso pezzo dei vetri
pl = [pezza('plexi', lambda n, s=s: [[(lambda a, b: sopra(s * (1.98 + a * math.sqrt(1 - b * b * .45) * .50), 6.02 + b * math.sqrt(1 - a * a * .45) * .66, .012))(j / n * 2 - 1, i / n * 2 - 1) for j in range(n + 1)] for i in range(n + 1)], LEN, 8) for s in (-1, 1)]
vetro = unisci([vetro] + pl, 'vetro')
L = .78
def fianco(s): return lambda n: [[G(s * (lato(1.48 + (i / n * 2 - 1) * .68, .32 - s * (j / n * 2 - 1) * .68) + .02), 1.48 + (i / n * 2 - 1) * .68, .32 - s * (j / n * 2 - 1) * .68) for j in range(n + 1)] for i in range(n + 1)]
num = unisci([pezza('a', fianco(1), VER), pezza('b', fianco(-1), VER), pezza('c', lambda n: [[sopra(-(-1) * (j / n * 2 - 1) * .8 * -1, 5.1 + (i / n * 2 - 1) * -.8, .02) for j in range(n + 1)] for i in range(n + 1)], VER)], 'num')
for o, fuori in ((num, G(0, .8, 1)), (vetro, G(0, 1.5, 0))):
    for p in o.data.polygons:
        if p.normal.dot(p.center - fuori) < 0: p.flip()

if MODO == 'foto':
    def metti(pz, x, r, f, off):
        for o in pz: c = o.copy(); bpy.context.collection.objects.link(c); c.matrix_world = Matrix.Translation(G(x, r, f)) @ (Matrix.Rotation(math.pi, 4, 'Z') if x < 0 else Matrix()) @ Matrix.Translation(-Vector(off))
    for x in (XF, -XF): metti(rf, x, RF, FF, OF)
    for x in (XR, -XR): metti(rr, x, RR, FR, OR)
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and len(o.data.polygons) and o is not vetro and o is not num: solo(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(44))
    def semplice(o, **k):
        g = bpy.data.materials.new('g'); g.use_nodes = True; b = g.node_tree.nodes['Principled BSDF']
        for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
        o.data.materials.clear(); o.data.materials.append(g)
    semplice(vetro, Alpha=.3, Roughness=.03, Base_Color=(.02, .03, .04, 1)); semplice(head, Emission_Color=(1, .9, .7, 1), Emission_Strength=3.0); semplice(stop, Base_Color=(.5, .01, .01, 1), Roughness=.1); num.hide_render = True
    me = bpy.data.meshes.new('t'); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)]); t = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(t); semplice(t, Base_Color=(.05, .05, .055, 1))
    scena_foto(); foto('gt_a.png', G(-17, 9, 19), G(0, 1.5, 0)); foto('gt_b.png', G(16, 11, -18), G(0, 1.5, 0)); foto('gt_c.png', G(24, 3.5, 3), G(0, 1.7, 0)); foto('gt_d.png', G(6, 27, 6), G(0, 1.5, 0))
else:
    o, nomi = prepara({'corpo': corpo, 'ruota_a': rf, 'ruota_p': rr}); print('TRI', len(o.data.polygons), flush=True)
    for q in (num, vetro, head, stop): q.hide_render = True
    if MODO == 'cuoci': cuoci(o, 'gt')
    esporta(o, nomi, 'gt60.glb', (vetro, num, head, stop), {'ruota_a': OF, 'ruota_p': OR})
