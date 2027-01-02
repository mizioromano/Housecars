"""Compatta da rally anni '80, di fantasia: squadrata, parafanghi larghi, fari supplementari, alettone sul tetto. Uso: blender -b -P rally.py -- foto | cuoci"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from telaio import *

vuoto()
RF, WF, RR, WR = 1.22, .52, 1.225, .54
XF, XR, FF, FR = 2.74, 2.74, 3.95, -3.75
RUOTE = [(XF, FF, RF, WF), (XR, FR, RR, WR)]
fm = Forma([(6.35, 2.02, 2.50, 2.00, 2.78, 1.45, .72), (6.2, 2.14, 2.56, 2.12, 2.90, 1.48, .60), (5.5, 2.27, 2.60, 2.24, 2.96, 1.50, .50), (3.95, 2.42, 2.64, 2.38, 3.00, 1.52, .48), (2.4, 2.54, 2.66, 2.50, 3.02, 1.54, .48), (0, 2.60, 2.68, 2.56, 3.03, 1.56, .48), (-3.7, 2.66, 2.68, 2.62, 3.02, 1.58, .50),
            (-5.3, 2.66, 2.66, 2.62, 2.98, 1.58, .58), (-5.95, 2.60, 2.60, 2.56, 2.88, 1.56, .74), (-6.1, 2.52, 2.54, 2.48, 2.78, 1.54, .86)], (.55, .10, .55), .93)
cu = Cupola([(2.75, 2.42, 2.45), (2.45, 2.44, 2.62), (1.7, 2.42, 3.20), (1.0, 2.40, 3.74), (.55, 2.38, 4.02), (.1, 2.36, 4.16), (-.8, 2.34, 4.24), (-2.4, 2.32, 4.25), (-3.8, 2.30, 4.18), (-4.55, 2.30, 4.05), (-5.1, 2.32, 3.45), (-5.6, 2.36, 2.80), (-5.9, 2.38, 2.45)], 1.9, 5.5, .13)


def livrea(x, u, f, nx, nu, nf):
    d = f * .62 + u                                                                                 # strisce diagonali sul fianco, che salgono verso la coda
    fi = nu.abs() < .75; B = ((nf > -.5) * (seg(d, -1.9, -1.1).max(seg(d, -.75, -.35))).max(seg(d, -.1, .05)) * fi * (f < 2.3)).max((u < .86) * 1.0).max((nu > .6) * seg(x.abs(), .9, 1.5) * (f > 2.4)).max((u > 2.7) * (nu > .6) * seg(x.abs(), .9, 1.5) * (f < .3))
    s = x.abs() > 2.2; lin = (linea(f - 2.05).max(linea(f + 1.35)) * seg(u, .72, 2.62) * s).max(linea(u - .72) * seg(f, -1.37, 2.07) * s)
    lin = lin.max(linea(f - 2.62) * (nu > .3) * (u < 2.7)).max(linea(x.abs() - 2.34) * seg(f, 2.62, 6.1) * (nu > .5) * (u < 2.7)).max(linea(u - 1.98) * (f > 5.2))
    lin = lin.max((linea(u - 2.42) * (x.abs() < 2.1)).max(linea(x.abs() - 2.1) * seg(u, 1.1, 2.9)) * (nf < -.4)).max(linea(u - 1.02) * (f < -5.0))
    return B, lin


m = materiali(livrea, ((.80, .79, .75), .30), tuta=(.55, .06, .04)); VER, NER = m.VER, m.NER
sc = fm.guscio(VER, 44, 1.45)
togli(sc, scatola('vano', G(0, 2.55, -1.35), (4.3, 2.5, 6.6), NER, .15, q=.5)); archi(sc, m, RUOTE, .12)
togli(sc, scatola('griglia', G(0, 1.72, 6.4), (4.9, .46, .5), NER, .06)); togli(sc, scatola('presabassa', G(0, .98, 6.4), (2.6, .34, .6), NER, .08))
for s in (-1, 1):
    togli(sc, scatola('sfogo', fm.sopra(s * 1.2, 4.55, .05), (1.15, .30, .9), NER, .08, Matrix.Rotation(.09, 3, 'X')))
    for k in range(5): scatola('lamella', fm.sopra(s * 1.2, 4.22 + k * .165, -.06), (1.12, .03, .15), NER, 0, Matrix.Rotation(.65, 3, 'X'), .6)
    togli(sc, scatola('fanalino', G(s * 2.3, 1.78, -6.1), (.84, .56, .3), NER, .05)); togli(sc, scatola('vent', G(s * 3.05, 1.95, 2.45), (.3, .5, .36), NER, .05))
allargati(fm, m, RUOTE, .42, .05)
scatola('reteg', G(0, 1.72, 6.17), (4.9, .46, .03), m.RET, 0); scatola('reteb', G(0, .98, 6.12), (2.6, .34, .03), m.RET, 0)
for k in (-1, 0, 1): scatola('listello', G(0, 1.72 + k * .12, 6.27), (2.5, .035, .06), NER, .01)
# paraurti e minigonne
scatola('paraurti', G(0, 1.30, 6.42), (5.62, .30, .34), NER, .09, seg=3); scatola('paraurtip', G(0, 1.28, -6.16), (5.5, .34, .32), NER, .09, seg=3); scatola('labbro', G(0, .60, 6.30), (4.9, .07, .55), NER, .02); scatola('paramotore', G(0, .74, 6.05), (2.6, .05, .8), m.ALU, .02, Matrix.Rotation(.35, 3, 'X'))
for s in (-1, 1): scatola('minigonna', G(s * 2.98, .62, .1), (.26, .22, 4.7), VER, .05)
# fari: due larghi nella griglia e quattro supplementari
FA = []
for s in (-1, 1):
    for x, r in ((2.05, .225), (1.52, .20)): c = G(s * x, 1.72, 6.26); parabola(m, c, G(0, 0, 1), r); FA.append((c + G(0, 0, .02), G(0, 0, 1), r * .92))
    scatola('freccia', G(s * 2.72, 1.72, 6.12), (.30, .30, .20), m.ORO, .05, Matrix.Rotation(-s * .5, 3, 'Z'))
    for x in (.48, 1.42):
        c = G(s * x, 2.28, 6.52); tornio('faretto', [(0, -.34), (.14, -.33), (.28, -.20), (.365, -.02), (.37, .05), (.335, .06), (.33, .0)], G(0, 0, 1), c, m.CRO if x < 1 else m.CRO, 26); tornio('fondo', [(.33, .01), (.2, -.10), (0, -.14)], G(0, 0, 1), c, m.CRO, 20); FA.append((c + G(0, 0, .0), G(0, 0, 1), .325)); cil('sostegno', c + G(0, -.32, -.05), c + G(0, -.86, -.12), .04, NER, seg=7)
tubo('barrafari', [G(-1.85, 1.50, 6.50), G(-1.80, 1.92, 6.45), G(1.80, 1.92, 6.45), G(1.85, 1.50, 6.50)], .045, NER, 8)
# cofano: fermi e presa; tetto: presa d'aria e antenna
for s in (-1, 1): p = fm.sopra(s * 1.9, 5.75); tornio('fermo', [(.13, 0), (.13, .025), (.05, .03), (.05, .07), (0, .07)], G(0, 1, .1), p, m.CRO, 12)
def sotto_tetto(x, f): return cu.p(f, math.acos(max(-1, min(1, x / interp(cu.T, f)[0]))) if 0 else math.pi / 2, -.07) + G(x, 0, 0)
scatola('presatetto', sotto_tetto(0, -.15) + G(0, .09, 0), (1.15, .22, .95), VER, .06, Matrix.Rotation(.05, 3, 'X'), taper=(.88, .70)); scatola('boccatetto', sotto_tetto(0, .30) + G(0, .09, .02), (.92, .12, .06), NER, .02)
p = sotto_tetto(.9, -3.2); cil('base', p, p + G(0, .08, 0), .07, NER, seg=10); tubo('antenna', [p, p + G(.02, .75, -.34)], .014, NER, 5)
cup = cu.corpo(VER, 44)
TA = lambda *a: togli(cup, prisma(*a, m.GOM, .14))
TA('latA', [(1.86, 2.72), (.72, 3.72), (.45, 3.84), (-1.10, 3.90), (-1.10, 2.72)], 'x', -4, 4); TA('latB', [(-1.36, 2.72), (-1.36, 3.90), (-3.55, 3.86), (-4.25, 3.20), (-4.1, 2.72)], 'x', -4, 4)
TA('par', [(-2.06, 2.66), (-1.86, 3.86), (1.86, 3.86), (2.06, 2.66)], 'f', .62, 5); TA('lun', [(-1.84, 2.98), (-1.74, 3.80), (1.74, 3.80), (1.84, 2.98)], 'f', -4.62, -8)
vetro = cu.vetro(m.LEN, 2.7, -5.6, .05)
# alettone sul tetto
rows = []
for i in range(25):
    x = -2.25 + 4.5 * i / 24; k = 1 - .16 * abs(x / 2.25) ** 4; P = []
    for j in range(14): a = TAU * j / 14; P.append(G(x, 4.20 + .10 * math.cos(a) * 0 + .085 * math.sin(a) * (1.3 if math.cos(a) > 0 else .7) + .10 * (-math.cos(a)) * .5, -4.95 + .62 * k * math.cos(a)))
    rows.append(P)
griglia('alettone', rows, VER, 1, True, (1, 1))
for s in (-1, 1): scatola('guancia', G(s * 2.20, 4.08, -4.85), (.07, .42, .95), VER, .03, Matrix.Rotation(.1, 3, 'X'))
# tergicristalli, specchi, maniglie, paraspruzzi
for x in (-.9, .7): a = G(x, 2.62, 2.66); tubo('tergi', [a, a + G(.35, .28, -.26), a + G(1.0, .56, -.66)], .025, NER, 5)
tubo('tergip', [G(0, 2.82, -5.68), G(-.5, 3.2, -5.36), G(-.95, 3.4, -5.22)], .025, NER, 5)
for s in (-1, 1):
    a = G(s * 2.52, 2.74, 1.55); scatola('specchio', a + G(s * .32, .12, 0), (.44, .32, .24), VER, .07); cil('gambo', a, a + G(s * .25, .08, 0), .06, NER, seg=7); scatola('riflesso', a + G(s * .32, .12, -.13), (.35, .24, .02), m.CRO, .005)
    scatola('maniglia', G(s * (fm.lato(2.28, -.95) + .02), 2.28, -.95), (.06, .09, .44), NER, .02)
    for X, F, R, w in RUOTE: scatola('paraspruzzi', G(s * X, .62, F - R - .30), (w * 2.1, .95, .05), m.ROS, .015, Matrix.Rotation(-.12, 3, 'X'))
    scatola('gancio', G(s * 1.9, 1.02, 6.45), (.10, .26, .30), m.ROS, .03)
# interno con gabbia
for s in (-1, 1): sedile(m, s * 1.0, .45, .2)
scatola('plancia', G(0, 2.50, 1.75), (4.2, .42, .6), m.PEL, .12)
for x in (.65, 1.0, 1.35): tornio('strumento', [(.13, 0), (.13, .04), (.11, .04), (.10, .01), (0, .01)], G(0, .2, -1), G(x, 2.64, 1.46), m.CRO, 12)
pilota(m, 1.0, .38, .2)
for f, u in ((.45, 3.90), (-1.25, 4.08)): tubo('gabbia', [G(-2.0, 1.4, f - .1), G(-1.85, 2.8, f), G(-1.58, u - .18, f - .02), G(-1.3, u - .04, f - .05), G(1.3, u - .04, f - .05), G(1.58, u - .18, f - .02), G(1.85, 2.8, f), G(2.0, 1.4, f - .1)], .06, m.ALU, 7, passi=3)
for s in (-1, 1): tubo('gabbia', [G(s * 1.5, 3.76, .42), G(s * 1.5, 3.94, -1.25), G(s * 1.5, 2.3, -4.1)], .055, m.ALU, 7); tubo('croce', [G(s * 1.55, 3.8, -1.3), G(-s * 1.8, 1.6, -1.4)], .05, m.ALU, 7)
tornio('scorta', [(.5, -.25), (1.05, -.28), (1.12, 0), (1.05, .28), (.5, .25), (.2, .1), (0, .1)], G(0, 1, .05), G(-.4, 2.35, -3.7), m.GOM, 26)
# coda
SP = []
for s in (-1, 1):
    SP.append((G(s * 2.3, 1.78, -6.08), G(0, 0, -1), (.38, .24))); scatola('cornicef', G(s * 2.3, 1.78, -6.0), (.82, .54, .05), m.CRO, .01)
scatola('targa', G(0, 1.80, -6.13), (1.4, .36, .04), m.CAS, .01)
for x in (1.5, 1.86): tubo('scarico', [G(x, .76, -5.6), G(x, .76, -6.55)], .15, m.SCA, 14, tappi=(1, 0)); tubo('dentro', [G(x, .76, -6.54), G(x, .76, -6.1)], .12, NER, 12, .4, tappi=(0, 1)); toro('labbrosc', G(x, .76, -6.55), G(0, 0, 1), .135, .018, m.SCA, 14, 5)
guida(m, 5.0); freni(m, RUOTE)
corpo = list(PEZZI); PEZZI.clear()
OF, OR = (20, 0, 0), (30, 0, 0); rf = ruota(RF, WF, OF, m.CER, m.NER, m.CRO, 8, False, 1.0); rr = ruota(RR, WR, OR, m.CER, m.NER, m.CRO, 8, False, 1.0); PEZZI.clear()
fari = luci('fari', FA, m); stop = luci('stop', SP, m); num = numeri(fm, m, (1.66, .35, .66), (-1.9, .85), cu.sopra)
PEZZI.extend(corpo); monta('rally', RUOTE, rf, rr, OF, OR, vetro, num, fari, stop, 2.1)
