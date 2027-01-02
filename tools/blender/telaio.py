"""Telaio comune alle auto con carrozzeria: sezioni, abitacolo, passaruota, pilota, vernice, montaggio ed esportazione."""
import sys
from collections import Counter
from types import SimpleNamespace
from officina import *
from materiali import *
from pezzi import *


def interp(T, f):
    """Interpolazione cubica di una tabella [(avanti, valori...)] ordinata da dietro a davanti."""
    f = max(T[0][0], min(T[-1][0], f)); i = max(j for j in range(len(T) - 1) if T[j][0] <= f); a, b = T[i], T[i + 1]; p, q = T[max(0, i - 1)], T[min(len(T) - 1, i + 2)]; h = b[0] - a[0]; t = (f - a[0]) / h; out = []
    for k in range(1, len(a)):
        m0, m1 = (b[k] - p[k]) / (b[0] - p[0]), (q[k] - a[k]) / (q[0] - a[0]); d = (b[k] - a[k]) / h
        m0, m1 = (0 if d * m0 <= 0 else math.copysign(min(abs(m0), 3 * abs(d)), d)), (0 if d * m1 <= 0 else math.copysign(min(abs(m1), 3 * abs(d)), d))  # monotona: niente gobbe tra un punto e l'altro
        out.append(a[k] * (2 * t ** 3 - 3 * t * t + 1) + m0 * h * (t ** 3 - 2 * t * t + t) + b[k] * (3 * t * t - 2 * t ** 3) + m1 * h * (t ** 3 - t * t))
    return out


class Forma:
    """Carrozzeria. Righe: avanti, alto al centro, crinale (x, alto), mezza larghezza, alto del punto più largo, fondo."""
    def __init__(s, righe, spalla=(.62, .22, .40), fondo=.88): s.T = sorted(righe); s.sp = spalla; s.fo = fondo
    def profilo(s, f):
        c, xf, hf, w, hm, hb = interp(s.T, f); d = hf - c; a, b, e = s.sp
        P = [(-.5 * xf, c - .01), (0, c), (.42 * xf, c + .02 * (d > -.02) + max(0, d) * .06), (.74 * xf, c + d * .80), (xf, hf), (xf + (w - xf) * a, hf - (hf - hm) * b), (w * .985, hm + (hf - hm) * e), (w, hm), (w * .985, hm - (hm - hb) * .45), (w * (s.fo + .05), hb + .05), (w * s.fo, hb)]
        return [(p.x, p.y) for p in curva([Vector((a, b, 0)) for a, b in P], 5)[5:]]
    def sopra(s, x, f, fuori=0):
        P = s.profilo(f); x0 = abs(x)
        for a, b in zip(P, P[1:]):
            if a[0] <= x0 <= b[0]: return G(x, a[1] + (b[1] - a[1]) * (x0 - a[0]) / max(1e-6, b[0] - a[0]) + fuori, f)
        return G(x, P[20][1], f)
    def lato(s, u, f):
        P = s.profilo(f); best = 0
        for a, b in zip(P, P[1:]):
            if min(a[1], b[1]) <= u <= max(a[1], b[1]) and a[1] != b[1]: best = max(best, a[0] + (b[0] - a[0]) * (u - a[1]) / (b[1] - a[1]))
        return best
    def guscio(s, VER, n=48, um=1.2):
        """Il corpo chiuso, con le estremità arrotondate."""
        a, b = s.T[-1][0], s.T[0][0]; L = a - b; Fs = [(a, .86), (a - .03, .94), (a - .09, .985)] + [(a - .18 - (L - .36) * i / n, 1) for i in range(n + 1)] + [(b + .09, .985), (b + .03, .94), (b, .86)]; rows = []
        for f, k in Fs:
            P = [(x * (1 - (1 - k) * .35), um + (u - um) * k) for x, u in s.profilo(f)]; rows.append([G(x, u, f) for x, u in P] + [G(-x, u, f) for x, u in P[::-1][:-1]])
        return griglia('scocca', rows, VER, 1.15, True, (1, 1))


class Cupola:
    """Abitacolo chiuso: righe (avanti, mezza larghezza, alto)."""
    def __init__(s, righe, base=1.75, esp=2.55, rastr=.06): s.T = sorted(righe); s.b, s.e, s.r = base, 2 / esp, rastr
    def p(s, f, a, dentro=0):
        w, t = interp(s.T, f); c, k = math.cos(a), math.sin(a); return G(math.copysign(abs(c) ** s.e, c) * (w - dentro) * (1 - s.r * abs(k) ** s.e), s.b + abs(k) ** s.e * (t - dentro - s.b), f)
    def x(s, u, f):
        """Mezza larghezza interna all'altezza u."""
        w, t = interp(s.T, f); k = max(0, min(1, (u - s.b) / (t - s.b))); q = k ** (1 / s.e); return max(0, 1 - q * q) ** (s.e / 2) * w * (1 - s.r * k)
    def sopra(s, x, f, fuori=0):
        a, b = .02, math.pi / 2
        for _ in range(26):
            m = (a + b) / 2
            if s.p(f, m).x > abs(x): a = m
            else: b = m
        return G(x, s.p(f, a).z + .07 + fuori, f)
    def corpo(s, VER, n=38):
        a, b = s.T[-1][0], s.T[0][0]; s.Fs = [a - (a - b) * i / n for i in range(n + 1)]; s.An = [math.pi * j / 32 for j in range(33)]
        o = griglia('cupola', [[s.p(f, a) for a in s.An] for f in s.Fs], VER, 1.15); spessore(o, .07, 1)
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
    def vetro(s, LEN, da, a, dentro=.045):
        F = [f for f in s.Fs if a <= f <= da]; o = griglia('vetro', [[s.p(f, k, dentro) for k in s.An[::2]] for f in F], LEN); PEZZI.remove(o); return o


def prisma(name, poly, asse, da, a, m, r=.12):
    """Poligono arrotondato estruso lungo un asse: 'x' (f, u), 'f' (x, u) o 'u' (x, f)."""
    V = [Vector((p[0], p[1], 0)) for p in poly]; n = len(V); out = []
    for i, p in enumerate(V):
        a0, b0 = (V[i - 1] - p), (V[(i + 1) % n] - p); d0, d1 = a0.normalized() * min(r, a0.length * .45), b0.normalized() * min(r, b0.length * .45)
        for t in (0, .25, .5, .75, 1): out.append((p + d0) * (1 - t) ** 2 + p * 2 * t * (1 - t) + (p + d1) * t * t)
    mk = {'x': lambda p, q: G(q, p.y, p.x), 'f': lambda p, q: G(p.x, p.y, q), 'u': lambda p, q: G(p.x, q, p.y)}[asse]; return griglia(name, [[mk(p, q) for p in out] for q in (da, a)], m, .4, True, (1, 1))


def linea(d, k=.012): return d.abs().step(.032, k)
def seg(v, a, b): return (v > a) * (v < b)


def materiali(livrea, cerchi=((.62, .46, .18), .34), tuta=(.50, .48, .42), casco=1):
    """livrea(x, u, f, nx, nu, nf) rende (B, linee): dove va la seconda tinta e dove passano le giunture dei pannelli."""
    def vernice():
        x, u, f = xuf(); nx, nu, nf = normale(); B, lin = livrea(x, u, f, nx, nu, nf); B = S(B).sat(); lin = S(lin).sat()
        sp = (1 - cavo(.25)).step(.3, .9); n = noise(5, 5); gr = noise(40, 4, .7, vec(x * .25, u * .6, f * .12)).step(.67, .75) * .2; bas = (1.0 - u).step(.0, .5) * noise(3, 5).step(.35, .7) * .45
        C = mix((1, 1, 1), (.35, .32, .3), (lin * .9 + sp * .5 + gr * .3 + bas).sat())
        return dict(C=C, R=(.20 + n * .08 + lin * .4 + sp * .3 + gr * .5 + bas * .5).sat(), A=1 - B, B=B, K=(1 - lin) * (1 - sp * .8) * (1 - bas), H=lin * -.024)
    def rete():
        x, u, f = xuf(); k = (((x + u) * 5).frac() < .24).max(((x - u) * 5).frac() < .24); return dict(C=mix((.006, .006, .006), (.11, .11, .11), k), R=.5, M=k * .7, H=k * .03)
    return SimpleNamespace(VER=mat('vernice', vernice), ALU=metallo('alluminio', (.62, .62, .60), .34), ACC=metallo('acciaio', (.50, .49, .47), .24), CRO=mat('cromo', lambda: (lambda q: dict(C=q[0], R=q[1], M=1))(polvere((.86, .86, .86), S(.05) + noise(7, 4) * .06, .12))), CER=metallo('cerchi', cerchi[0], cerchi[1], .1, .5),
        SCA=metallo('scarico', (.40, .33, .27), .38, .2, .6), ORO=metallo('ottone', (.72, .48, .18), .28), NER=plastica('nero', (.014, .014, .015), .55), GOM=gomma(), PEL=plastica('pelle', (.040, .020, .012), .55, .006, .5, 40), ROS=plastica('rosso', (.42, .015, .01), .42), TUT=stoffa('tuta', tuta), CIN=stoffa('cintura', (.30, .02, .02)),
        GUA=plastica('guanti', (.20, .10, .045), .65, .008, .5, 30), VIS=plastica('viso', (.55, .30, .20), .5), LEN=plastica('lente', (.01, .012, .015), .05, 0, 0), BIA=plastica('bianco', (.70, .69, .65), .35), RET=mat('rete', rete),
        CAS=mat('casco', lambda: dict(C=mix((1, 1, 1), (.3, .28, .26), (1 - cavo(.2)).step(.4, .9)), R=.18, B=casco, A=1 - casco, K=1)))


def archi(sc, m, ruote, gioco=.10):
    """Scava i quattro vani ruota. ruote: [(x, avanti, raggio, mezza larghezza)]."""
    for s in (-1, 1):
        for X, F, R, w in ruote: togli(sc, tornio('arco', [(R + gioco, 0), (R + gioco, 2.4)], G(s, 0, 0), G(s * (X - w - .18), R + .02, F), m.NER, 40, .5, tappi=(1, 1)))


def orli(fm, m, ruote, r=.065):
    """Bordo tondo attorno all'arco."""
    for s in (-1, 1):
        for X, F, R, w in ruote:
            arc = []
            for i in range(31):
                a = math.radians(-12 + 204 * i / 30); u, f = R + .02 + math.sin(a) * (R + .11), F + math.cos(a) * (R + .11)
                if u > interp(fm.T, f)[5] + .03: arc.append(G(s * fm.lato(u, f), u, f))
            tubo('arco', arc, r, m.VER, 7)


def allargati(fm, m, ruote, largo=.40, sporge=.06):
    """Passaruota squadrati e allargati."""
    for s in (-1, 1):
        for X, F, R, w in ruote:
            rows = []
            for i in range(29):
                a = math.radians(-14 + 208 * i / 28); q = lambda r: (R + .02 + math.sin(a) * r, F + math.cos(a) * r); r0, r1 = R + .09, R + .09 + largo; xo = X + w + sporge; (u0, f0), (u1, f1) = q(r0), q(r1); u0, u1 = max(u0, .5), max(u1, .5)
                xi = min(fm.lato(min(u1, interp(fm.T, f1)[2]), f1), xo) - .03; u15, f15 = q(r0 + largo * .55); u15 = max(u15, .5); rows.append([G(s * (X - w - .24), u0, f0), G(s * (xo - .05), u0, f0), G(s * xo, max(.5, u0 + .03 * math.sin(a)), f0), G(s * (xo - .03), u15, f15), G(s * xi, u1, f1), G(s * (X - w - .24), u1, f1)])
            griglia('allargato', rows, m.VER, 1, True, (1, 1)); a0 = math.asin(min(.98, (2.25 - R) / (R + .14))); prisma('tappoarco', [(F + math.cos(a) * (R + .14), R + .02 + math.sin(a) * (R + .14)) for a in [a0 + (math.pi - 2 * a0) * k / 8 for k in range(9)]], 'x', s * (X - w - .23), s * (X - w - .17), m.VER, .02)


def pilota(m, x=.85, du=0, df=0, scoperto=False):
    """Pilota, volante e cinture; con scoperto ha anche la fascia e gli occhiali."""
    g = lambda a, b, c: G(x + a, b + du, c + df); VC, VA = g(0, 2.25, .85), G(0, .35, -1).normalized(); toro('volante', VC, VA, .42, .042, m.PEL, 24, 6)
    for a in (90, 210, 330): cil('razza', VC, VC + (Matrix.Rotation(math.radians(a), 3, VA) @ VA.orthogonal().normalized()) * .40, .03, m.ALU, seg=5)
    griglia('busto', [[g(math.cos(TAU * j / 16) * a, u, c + math.sin(TAU * j / 16) * b) for j in range(16)] for u, a, b, c in [(1.35, .42, .30, -.35), (1.9, .50, .33, -.48), (2.35, .54, .29, -.58), (2.55, .34, .22, -.60), (2.72, .16, .16, -.58)]], m.TUT, .8, True, (1, 1))
    H = g(0, 2.95, -.50); sfera('testa', H, (.27, .31, .29), m.VIS, .7, 16, 10); tornio('casco', [(.35 * math.sin(a), .36 * math.cos(a)) for a in [math.radians(k) for k in (1, 14, 28, 44, 62, 80, 98)]], G(0, 1, -.35), H + G(0, .02, -.02), m.CAS, 24)
    if scoperto:
        sfera('naso', H + G(0, -.07, .30), (.04, .06, .06), m.VIS, .5, 8, 6)
        for s in (-1, 1): tornio('occhiale', [(.115, 0), (.12, .04), (.095, .05), (.09, .035)], G(s * .42, 0, 1), H + G(s * .115, .02, .245), m.CRO, 14); tornio('lente', [(.10, .03), (.05, .05), (0, .055)], G(s * .42, 0, 1), H + G(s * .115, .02, .245), m.LEN, 12)
        tubo('fascia', [H + G(math.sin(a) * .35, .05, math.cos(a) * .33 - .01) for a in [TAU * k / 24 for k in range(24)]], .025, m.PEL, 5, chiuso=True)
    else: tubo('visiera', [H + G(math.sin(a) * .31, .02, math.cos(a) * .32) for a in [math.radians(-75 + 15 * k) for k in range(11)]], .085, m.LEN, 6, 1, schiaccia=.5)
    for s in (-1, 1):
        ma = VC + G(s * .41, .05, 0); tubo('braccio', [g(s * .48, 2.42, -.58), g(s * .64, 2.15, -.1), ma + G(0, -.04, -.1)], lambda t: .16 - .05 * t, m.TUT, 9, passi=4); sfera('guanto', ma, (.10, .13, .12), m.GUA, .7, 10, 7); tubo('cintura', [g(s * .2, 2.60, -.74), g(s * .22, 2.57, -.40), g(s * .17, 2.0, -.15)], .07, m.CIN, 6, .8, schiaccia=.25, passi=3)


def sedile(m, x, du=0, df=0): scatola('sedile', G(x, 1.25 + du, -.25 + df), (1.05, .30, 1.2), m.PEL, .1); scatola('schienale', G(x, 1.95 + du, -.95 + df), (1.05, 1.5, .25), m.PEL, .1, Matrix.Rotation(-.35, 3, 'X'))


def guida(m, f=5.2):
    scatola('porta', G(0, .28, f), (.5, .14, 1.0), m.NER, .04); cil('perno', G(0, .2, f), G(0, .7, f), .16, m.NER, seg=10)
    for s in (-1, 1): scatola('spazzola', G(s * .30, .17, f - .1), (.24, .035, .95), m.ORO, .012)


def freni(m, ruote):
    for s in (-1, 1):
        for X, F, R, w in ruote: cil('mozzo', G(s * (X - w - .6), R, F), G(s * X, R, F), .12, m.ACC, seg=8); cil('disco', G(s * (X - w * .55), R, F), G(s * (X - w * .48), R, F), R * .56, m.ACC, seg=24); scatola('pinza', G(s * (X - w * .5), R + .1, F - R * .46), (.20, .42, .22), m.ROS, .04, seg=1)


def parabola(m, c, n, r): tornio('parabola', [(r, .10), (r * 1.09, .10), (r * 1.09, .03), (r * .98, .07), (r * .8, -.02), (r * .4, -.08), (0, -.10)], n, c, m.CRO, 22)


def specchio(m, a, b, guscio=None):
    tubo('gambo', [a, b], .045, m.NER, 6); c = b + G(math.copysign(.10, b.x), .06, 0); sfera('specchio', c, (.24, .16, .15), guscio or m.VER, 1, 14, 8); tornio('riflesso', [(.2, 0), (0, .004)], G(0, 0, -1), c + G(0, 0, -.135), m.CRO, 14)


def luci(name, L, m):
    """L: [(centro, direzione, raggio)] oppure [(centro, direzione, (mezza x, mezza altezza))] per quelle rettangolari."""
    for c, n, r in L:
        if isinstance(r, tuple):
            q = Vector(n).normalized().to_track_quat('Y', 'Z').to_matrix(); scatola(name, c, (r[0] * 2, r[1] * 2, .08), m.LEN, .025, q, seg=1)
        else: tornio(name, [(r, 0), (r * .8, .05 * r / .2), (r * .4, .085 * r / .2), (0, .1 * r / .2)], n, c, m.LEN, 18)
    o = unisci(list(PEZZI), name); PEZZI.clear(); return o


def numeri(fm, m, fianco, cofano=None, piano=None):
    """Tondi coi numeri: fianco = (alto, avanti, mezzo lato); cofano = (avanti, mezzo lato)."""
    U, F, L = fianco; K = lambda i, n: i / n * 2 - 1
    def fi(s): return lambda n: [[G(s * (fm.lato(U + K(i, n) * L, F - s * K(j, n) * L) + .02), U + K(i, n) * L, F - s * K(j, n) * L) for j in range(n + 1)] for i in range(n + 1)]
    P = [pezza('a', fi(1), m.VER), pezza('b', fi(-1), m.VER)]
    if cofano: P.append(pezza('c', lambda n: [[(piano or fm.sopra)(K(j, n) * cofano[1], cofano[0] - K(i, n) * cofano[1], .02) for j in range(n + 1)] for i in range(n + 1)], m.VER))
    return unisci(P, 'num')


def monta(nome, ruote, rf, rr, OF, OR, vetro, num, fari, stop, vista=1.7):
    """Ultimo passo: con 'foto' fa le fotografie in studio, altrimenti prepara l'atlante, lo cuoce ed esporta."""
    modo = sys.argv[-1]; corpo = list(PEZZI); PEZZI.clear(); ct = Counter()
    for o in corpo: o.data.calc_loop_triangles(); ct[o.name.split('.')[0]] += len(o.data.loop_triangles)
    print('CONTO', sum(ct.values()), ct.most_common(14), flush=True)
    for o, fuori in ((num, G(0, .8, 1)), (vetro, G(0, 1.5, 0))):
        for p in o.data.polygons:
            if p.normal.dot(p.center - fuori) < 0: p.flip()
    (XF, FF, RF, _), (XR, FR, RR, _) = ruote
    if modo == 'foto':
        def metti(pz, x, r, f, off):
            for o in pz: c = o.copy(); bpy.context.collection.objects.link(c); c.matrix_world = Matrix.Translation(G(x, r, f)) @ (Matrix.Rotation(math.pi, 4, 'Z') if x < 0 else Matrix()) @ Matrix.Translation(-Vector(off))
        for x in (XF, -XF): metti(rf, x, RF, FF, OF)
        for x in (XR, -XR): metti(rr, x, RR, FR, OR)
        for o in list(bpy.data.objects):
            if o.type == 'MESH' and len(o.data.polygons) and o not in (vetro, num): solo(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(44))
        def semplice(o, **k):
            g = bpy.data.materials.new('g'); g.use_nodes = True; b = g.node_tree.nodes['Principled BSDF']
            for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
            o.data.materials.clear(); o.data.materials.append(g)
        semplice(vetro, Alpha=.3, Roughness=.03, Base_Color=(.02, .03, .04, 1)); semplice(fari, Emission_Color=(1, .9, .7, 1), Emission_Strength=3.0); semplice(stop, Base_Color=(.5, .01, .01, 1), Roughness=.1); semplice(num, Base_Color=(.8, .78, .7, 1), Roughness=.3)
        me = bpy.data.meshes.new('t'); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)]); t = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(t); semplice(t, Base_Color=(.05, .05, .055, 1))
        scena_foto(); k = dict(w=1100, h=690, samples=48)
        foto(nome + '_a.png', G(-17, 9, 19), G(0, vista, 0), **k); foto(nome + '_b.png', G(16, 11, -18), G(0, vista, 0), **k); foto(nome + '_c.png', G(25, 3.5, 2), G(0, vista, 0), **k); foto(nome + '_d.png', G(3, 27, 8), G(0, vista, 0), **k)
    else:
        o, nomi = prepara({'corpo': corpo, 'ruota_a': rf, 'ruota_p': rr}); print('TRI', len(o.data.polygons), flush=True)
        for q in (num, vetro, fari, stop): q.hide_render = True
        if modo == 'cuoci': cuoci(o, nome)
        esporta(o, nomi, nome + '.glb', (vetro, num, fari, stop), {'ruota_a': OF, 'ruota_p': OR})
