"""Prototipo a cuneo anni '80, di fantasia: bassissimo, cupola a goccia, ruote dietro carenate, grande ala. Uso: blender -b -P prototipo.py -- foto | cuoci"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from telaio import *

vuoto()
RF, WF, RR, WR = 1.14, .52, 1.24, .62
XF, XR, FF, FR = 2.74, 2.58, 4.05, -3.7
RUOTE = [(XF, FF, RF, WF), (XR, FR, RR, WR)]
fm = Forma([(7.05, .80, 2.0, .80, 2.55, .70, .52), (6.8, .98, 2.15, .98, 2.90, .78, .44), (6.1, 1.22, 2.35, 1.36, 3.15, .92, .40), (5.1, 1.42, 2.46, 2.12, 3.30, 1.10, .38), (4.05, 1.58, 2.48, 2.52, 3.36, 1.22, .38), (3.1, 1.74, 2.46, 2.30, 3.34, 1.24, .38), (1.9, 1.92, 2.40, 1.92, 3.28, 1.22, .38), (.4, 2.04, 2.45, 1.98, 3.28, 1.24, .38), (-1.2, 2.16, 2.52, 2.34, 3.34, 1.32, .38),
            (-2.6, 2.24, 2.58, 2.68, 3.38, 1.42, .40), (-3.8, 2.26, 2.60, 2.78, 3.40, 1.48, .44), (-5.2, 2.22, 2.58, 2.66, 3.38, 1.52, .56), (-6.4, 2.14, 2.52, 2.46, 3.32, 1.56, .80), (-7.0, 2.08, 2.46, 2.34, 3.24, 1.56, .98)], (.62, .18, .46), .94)
cu = Cupola([(3.0, 1.35, 1.72), (2.5, 1.62, 2.06), (1.7, 1.78, 2.62), (.9, 1.82, 3.08), (.2, 1.80, 3.36), (-.5, 1.74, 3.44), (-1.3, 1.62, 3.38), (-2.6, 1.32, 3.06), (-4.0, .95, 2.66), (-5.2, .62, 2.30), (-5.7, .45, 2.12)], 1.3, 2.9, .22)


def livrea(x, u, f, nx, nu, nf):
    k = f * .16 + u                                                                                 # fascia larga che sale verso la coda, con due filetti
    fi = nu.abs() < .55; B = (fi * (k < 1.42)).max(fi * seg(k, 1.52, 1.60)).max((nu > .3) * (x.abs() < 2.1 - f * .18) * (x.abs() > 1.55 - f * .18) * (f > 2.6)).max((nu > .3) * (x.abs() < .5) * (f > 2.9)).max((u > 3.3) * (f < -4.5) * 1.0)
    s = x.abs() > 2.3; lin = ((linea(f - 2.35).max(linea(f + 1.25))) * (u < 2.6) * (u > .6) * (x.abs() > 1.7)).max(linea(u - .66) * seg(f, -2.3, 2.9) * s).max(linea(f - 5.9) * (nu > .2) * (u < 2.0))
    lin = lin.max((linea(x.abs() - .72) * seg(f, .1, 2.4)) * (u > 3.0)).max(linea(f + 4.9) * (nu > .2) * (x.abs() > .7) * (u < 3.1)).max(linea(x.abs() - 1.62) * seg(f, -6.6, -1.25) * (nu > .5) * (u < 3.0))
    return B, lin


m = materiali(livrea, ((.05, .05, .055), .38), tuta=(.06, .10, .40)); VER, NER = m.VER, m.NER
sc = fm.guscio(VER, 50, .95)
togli(sc, scatola('vano', G(0, 2.1, .3), (2.9, 2.2, 3.9), NER, .2, q=.5)); archi(sc, m, RUOTE, .09)
for s in (-1, 1):
    togli(sc, prisma('faro', [(s * 1.72, 6.0), (s * 1.95, 5.05), (s * 2.95, 4.95), (s * 2.85, 5.75), (s * 2.5, 6.15)], 'u', .98, 3, NER, .12))
    togli(sc, prisma('presa', [(s * 2.02, 1.55), (s * 2.02, .35), (s * 2.95, .05), (s * 2.95, 1.05)], 'u', 1.35, 3.2, NER, .12)); scatola('retepresa', G(s * 2.5, 1.62, .32), (.9, .42, .04), m.RET, 0, Matrix.Rotation(s * .3, 3, 'Z'))
    togli(sc, scatola('sfogor', fm.sopra(s * 2.72, 3.95, .02), (.62, .5, .95), NER, .05))                # feritoie sopra le ruote davanti
    for k in range(6): scatola('lamella', fm.sopra(s * 2.72, 3.58 + k * .15, -.10), (.62, .025, .15), VER, 0, Matrix.Rotation(.6, 3, 'X'), .6)
    togli(sc, prisma('naca', [(s * .62, 4.95), (s * .74, 4.35), (s * 1.02, 4.05), (s * 1.30, 4.35), (s * 1.18, 4.95)][::1], 'u', 1.38, 3, NER, .05))
    togli(sc, prisma('fiancata', [(-1.55, .70), (-1.35, 1.55), (-.35, 1.35), (.75, .78), (.6, .70)], 'x', s * 3.02, s * 4, NER, .08))
togli(sc, prisma('bocca', [(-1.3, .56), (-1.2, .74), (1.2, .74), (1.3, .56)], 'f', 6.3, 7.6, NER, .05)); togli(sc, scatola('coda', G(0, 1.72, -7.05), (5.6, .70, .5), NER, .08))
scatola('retecoda', G(0, 1.72, -6.84), (5.6, .7, .03), m.RET, 0)
orli(fm, m, RUOTE[:1], .05)
for s in (-1, 1):                                                                                   # carenatura sulle ruote dietro
    rows = []
    for i in range(17):
        f = FR + (RR + .10) * (1 - i / 8) * .985; top = RR + .02 + math.sqrt(max(0, (RR + .09) ** 2 - (f - FR) ** 2)) + .05; lo = RR + .10; rows.append([G(s * (fm.lato(lo + (max(top, lo + .02) - lo) * j / 7, f) + .012), lo + (max(top, lo + .02) - lo) * j / 7, f) for j in range(8)])
    o = griglia('carena', rows, VER, 1); spessore(o, .05, 0)
    for a in (30, 90, 150): p = (FR + math.cos(math.radians(a)) * (RR - .12), RR + .05 + math.sin(math.radians(a)) * (RR - .12)); tornio('vite', [(.07, 0), (.07, .015), (.03, .02), (0, .01)], G(s, 0, 0), G(s * (fm.lato(p[1], p[0]) + .035), p[1], p[0]), m.CRO, 10)
# lama davanti e fondo
griglia('lama', [[G(x * 2.75, h, 7.0 - .55 * x * x + o) for x in [i / 10 - 1 for i in range(21)]] for h, o in ((.50, -.5), (.50, .18), (.44, .18), (.44, -.5))], NER, .6)
for s in (-1, 1): scatola('minigonna', G(s * 3.18, .46, .0), (.14, .14, 4.9), NER, .03)
for k in range(7): scatola('pinna', G(-1.8 + .6 * k, .82, -6.75), (.05, .60, .85), NER, .01)
scatola('fondo', G(0, .62, -6.3), (5.4, .05, 1.5), NER, .01, Matrix.Rotation(-.22, 3, 'X'))
# fari sotto il plexiglas, a filo
FA = []
for s in (-1, 1):
    for x, f, r in ((2.13, 5.26, .25), (2.64, 5.20, .25), (2.30, 5.66, .15)): c = G(s * x, 1.52 if f < 5.5 else 1.24, f); n = G(0, .30, 1).normalized(); parabola(m, c, n, r); FA.append((c + n * .02, n, r * .9))
# abitacolo
cup = cu.corpo(VER, 42)
togli(cup, prisma('lat', [(1.50, 2.12), (.42, 2.92), (-.55, 3.02), (-1.20, 2.86), (-1.05, 2.14)], 'x', -4, 4, m.GOM)); togli(cup, prisma('par', [(-2.6, 1.80), (-1.10, 3.14), (1.10, 3.14), (2.6, 1.80)], 'f', .78, 5, m.GOM, .10))
pl = []
for s in (-1, 1):
    A = [(1.72, 6.0), (1.95, 5.05), (2.95, 4.95), (2.85, 5.75), (2.5, 6.15)]; q = lambda a, b, s=s: fm.sopra(s * (lambda t: (A[0][0] * .55 + A[4][0] * .0 + 0) if 0 else t)(a), b, .012)
    def plexi(n, s=s, q=q):
        R = []
        for i in range(n + 1):
            v = i / n; lx, lf = 1.95 + (1.74 - 1.95) * v, 5.03 + (6.0 - 5.03) * v; rx, rf_ = 2.96 + (2.60 - 2.96) * v, 4.93 + (6.14 - 4.93) * v; R.append([q(lx + (rx - lx) * j / n, lf + (rf_ - lf) * j / n) for j in range(n + 1)])
        return R
    pl.append(pezza('plexi', plexi, m.LEN, 9))
vetro = unisci([cu.vetro(m.LEN, 2.9, -1.4, .05)] + pl, 'vetro')
for i in range(6): f = -2.0 - i * .36; w, t = interp(cu.T, f); scatola('sfiatoM', G(0, t + .0, f), (w * .80, .05, .22), NER, .01, Matrix.Rotation(-.1, 3, 'X'), .8)
scatola('periscopio', cu.p(-1.0, math.pi / 2, -.15), (.62, .30, .9), VER, .08, taper=(.8, .65)); scatola('boccaper', cu.p(-1.0, math.pi / 2, -.15) + G(0, .0, .44), (.44, .17, .05), NER, .02)
tubo('tergi', [cu.p(2.45, 1.6, -.09), cu.p(1.7, 1.5, -.09), cu.p(1.0, 1.42, -.09)], .028, NER, 6)
for s in (-1, 1): a = cu.p(1.55, .35 if s > 0 else math.pi - .35, -.05); b = a + G(s * .62, .28, .05); tubo('gambo', [a, b], .045, NER, 6); scatola('specchio', b + G(s * .16, .04, 0), (.42, .24, .26), VER, .07); scatola('riflesso', b + G(s * .16, .04, -.14), (.34, .17, .02), m.CRO, .004)
# ala
def profiloala(x, cu_, al, f0, u0, sp): return [G(x, u0 + cu_ * (math.sin(al) * (t - .5)) + sp * math.sin(math.pi * t ** .6) * k - .10 * cu_ * math.sin(math.pi * t), f0 - cu_ * math.cos(al) * (t - .5)) for t, k in [(i / 8, 1) for i in range(9)] + [(i / 8, -.25) for i in range(7, 0, -1)]]
griglia('ala', [profiloala(-3.1 + 6.2 * i / 20, 1.35, .10, -6.35, 3.66, .07) for i in range(21)], VER, 1.1, True, (1, 1)); griglia('flap', [profiloala(-3.1 + 6.2 * i / 20, .46, .55, -7.12, 3.86, .035) for i in range(21)], NER, .9, True, (1, 1))
for s in (-1, 1):
    o = prisma('paratia', [(-5.35, 3.30), (-5.55, 3.95), (-7.45, 4.22), (-7.45, 3.05), (-6.2, 3.02)], 'x', s * 3.08, s * 3.15, VER, .10); o['q'] = .9; scatola('pilone', G(s * .95, 2.90, -6.25), (.07, 1.16, .75), NER, .02, Matrix.Rotation(.18, 3, 'X'))
    for f in (-5.9, -6.7): cil('rivetto', G(s * 3.14, 3.62, f), G(s * 3.19, 3.62, f), .05, m.CRO, seg=8)
# interno
sedile(m, .55, -.25, .15); scatola('plancia', G(0, 1.98, 1.95), (2.7, .32, .4), m.PEL, .1); pilota(m, .55, -.28, .28)
for x in (.3, .6): tornio('strumento', [(.12, 0), (.12, .04), (.10, .04), (.09, .01), (0, .01)], G(0, .2, -1), G(x, 2.1, 1.74), m.CRO, 12)
tubo('rollbar', [G(-1.25, 1.2, -.85), G(-1.18, 2.5, -.85), G(-.8, 3.12, -.85), G(.8, 3.12, -.85), G(1.18, 2.5, -.85), G(1.25, 1.2, -.85)], .06, m.ALU, 7, passi=3)
# coda
SP = []
for s in (-1, 1):
    for k in (0, 1): c = G(s * (1.72 + .56 * k), 1.74, -6.96); tornio('ghiera', [(.23, .16), (.24, -.04), (.20, -.05), (.19, .02)], G(0, 0, 1), c, m.CRO, 18); SP.append((c, G(0, 0, -1), .19))
    tubo('scarico', [G(s * .55, 1.46, -6.3), G(s * .55, 1.50, -7.22)], .19, m.SCA, 16, tappi=(1, 0)); tubo('dentro', [G(s * .55, 1.50, -7.21), G(s * .55, 1.48, -6.7)], .155, NER, 12, .4, tappi=(0, 1)); toro('labbro', G(s * .55, 1.50, -7.22), G(0, 0, 1), .172, .02, m.SCA, 16, 5)
scatola('lucepioggia', G(0, 1.86, -6.9), (.5, .2, .1), m.ROS, .03)
p = fm.sopra(-2.0, -1.9); tornio('tappo', [(.24, -.02), (.24, .04), (.19, .06), (.17, .02), (0, .02)], G(0, 1, 0), p, m.ROS, 18)
guida(m, 5.1); freni(m, RUOTE)
corpo = list(PEZZI); PEZZI.clear()
OF, OR = (20, 0, 0), (30, 0, 0); rf = ruota(RF, WF, OF, m.CER, m.ORO, m.CRO, 10, True, .9); rr = ruota(RR, WR, OR, m.CER, m.ORO, m.CRO, 10, True, .9); PEZZI.clear()
fari = luci('fari', FA, m); stop = luci('stop', SP, m); num = numeri(fm, m, (1.35, -1.95 + .0, .0001) if 0 else (1.16, 1.74, .50), (3.55, .62))
PEZZI.extend(corpo); monta('prototipo', RUOTE, rf, rr, OF, OR, vetro, num, fari, stop, 1.7)
