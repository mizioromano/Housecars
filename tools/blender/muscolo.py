"""Coupé americana da corsa anni '70, di fantasia: cofano lungo con presa d'aria, cromature, codone corto. Uso: blender -b -P muscolo.py -- foto | cuoci"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from telaio import *

vuoto()
RF, WF, RR, WR = 1.26, .50, 1.36, .66
XF, XR, FF, FR = 2.74, 2.62, 4.15, -3.85
RUOTE = [(XF, FF, RF, WF), (XR, FR, RR, WR)]
fm = Forma([(6.9, 2.02, 2.50, 2.06, 2.96, 1.55, .86), (6.72, 2.18, 2.62, 2.26, 3.10, 1.58, .70), (6.0, 2.34, 2.72, 2.46, 3.22, 1.60, .56), (4.9, 2.46, 2.74, 2.64, 3.30, 1.62, .50), (4.0, 2.52, 2.72, 2.70, 3.32, 1.62, .48), (2.4, 2.58, 2.70, 2.66, 3.24, 1.60, .48), (.5, 2.60, 2.68, 2.58, 3.14, 1.60, .48), (-1.3, 2.62, 2.68, 2.66, 3.20, 1.62, .48), (-2.6, 2.66, 2.70, 2.90, 3.33, 1.64, .50),
            (-3.8, 2.68, 2.70, 3.00, 3.38, 1.66, .52), (-5.2, 2.66, 2.66, 2.90, 3.32, 1.68, .62), (-6.3, 2.62, 2.60, 2.78, 3.16, 1.68, .80), (-6.75, 2.60, 2.54, 2.70, 3.04, 1.66, .94)], (.55, .14, .52), .90)
cu = Cupola([(1.95, 2.20, 2.50), (1.65, 2.28, 2.66), (.9, 2.26, 3.20), (.25, 2.20, 3.66), (-.3, 2.16, 3.90), (-1.0, 2.12, 3.99), (-1.9, 2.08, 3.92), (-2.9, 2.02, 3.64), (-4.0, 1.94, 3.20), (-5.0, 1.84, 2.78), (-5.4, 1.78, 2.60)], 1.9, 4.2, .14)


def livrea(x, u, f, nx, nu, nf):
    fi = nu.abs() < .7
    gancio = (fi * seg(u, 2.02, 2.26) * seg(f, -5.9, 5.4)).max(fi * seg(u, 1.10, 2.26) * seg(f + u * .35, -4.9, -4.45) * 0).max(fi * seg(u, 1.88, 1.94) * seg(f, -5.9, 5.4))
    B = gancio.max((nu > .25) * seg(x.abs(), .42, 1.22)).max((nf.abs() > .6) * seg(x.abs(), .42, 1.22) * ((f < -6.4) * (u > 2.3)))
    s = x.abs() > 2.3; lin = (linea(f - 1.75).max(linea(f + 1.75)) * seg(u, .74, 2.7) * s).max(linea(u - .74) * seg(f, -1.77, 1.77) * s).max(linea(f - 2.05) * (nu > .2) * (u < 2.75)).max(linea(x.abs() - 2.42) * seg(f, 2.05, 6.5) * (nu > .5))
    lin = lin.max(linea(x.abs() - 2.25) * seg(f, -6.5, -5.35) * (nu > .5)).max(linea(f + 5.45) * (nu > .4) * (u < 2.9))
    return B, lin


def curva_piana(P): return [(p.x, p.y) for p in curva([Vector((a, b, 0)) for a, b in P], 4)]


m = materiali(livrea, ((.55, .55, .55), .20), tuta=(.70, .68, .62)); VER, NER = m.VER, m.NER
sc = fm.guscio(VER, 48, 1.55)
togli(sc, scatola('vano', G(0, 2.55, -.85), (3.7, 2.5, 4.3), NER, .15, q=.5)); archi(sc, m, RUOTE)
togli(sc, scatola('bocca', G(0, 1.72, 6.85), (5.1, .62, .7), NER, .10, seg=3)); togli(sc, scatola('coda', G(0, 2.02, -6.75), (5.3, .56, .3), NER, .07)); togli(sc, scatola('presabassa', G(0, .92, 6.85), (2.8, .28, .6), NER, .08))
orli(fm, m, RUOTE, .06)
# muso: griglia fitta, quattro fari, paraurti cromato
for k in range(6): scatola('barra', G(0, 1.50 + k * .088, 6.62), (3.1, .028, .05), m.CRO, 0)
for k in range(15): scatola('barrav', G(-1.47 + k * .21, 1.72, 6.60), (.022, .52, .04), m.ALU, 0)
scatola('retem', G(0, 1.72, 6.53), (5.1, .62, .02), m.RET, 0); FA = []
for s in (-1, 1):
    for x in (1.86, 2.28): c = G(s * x, 1.72, 6.68 if x < 2 else 6.64); parabola(m, c, G(0, 0, 1), .215); FA.append((c + G(0, 0, .02), G(0, 0, 1), .195))
def paraurti(name, F, u, w, ri, sg):
    P = [(-w, F - ri * sg), (-w + .06, F - .35 * sg), (-w + .32, F - .04 * sg), (-w * .5, F + .06 * sg), (0, F + .09 * sg), (w * .5, F + .06 * sg), (w - .32, F - .04 * sg), (w - .06, F - .35 * sg), (w, F - ri * sg)]; C = curva([G(x, u, f) for x, f in P], 4); S_ = [(-.07, -.14), (.03, -.15), (.09, -.07), (.10, .03), (.06, .12), (-.02, .16), (-.07, .13)]; rows = []
    for i, p in enumerate(C): t = (C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]).normalized(); n = Vector((t.y, -t.x, 0)) * (1 if sg > 0 else 1); n = n if n.dot(p - Vector((0, 0, p.z))) > 0 else -n; rows.append([p + n * a + Vector((0, 0, b)) for a, b in S_])
    griglia(name, rows, m.CRO, 1.1, True, (1, 1))
paraurti('paraurti', 7.0, 1.26, 3.13, 1.1, 1); paraurti('paraurtip', -6.86, 1.42, 3.16, 1.0, -1)
for s in (-1, 1): scatola('rostro', G(s * 1.0, 1.28, 7.14), (.17, .44, .16), m.CRO, .06); scatola('rostrop', G(s * 1.0, 1.44, -7.0), (.17, .44, .16), m.CRO, .06); scatola('freccia', G(s * 2.55, .98, 6.62), (.42, .15, .1), m.ORO, .03)
griglia('lama', [[G(x * 2.6, h, 6.72 - .25 * x * x + o) for x in [i / 8 - 1 for i in range(17)]] for h, o in ((.80, -.3), (.62, .12), (.56, .12), (.56, -.3))], NER, .6)
# cofano: presa alta con bocca nera, fermi, ganasce
rows = []
for i in range(17):
    t = i / 16; f = 4.55 - 2.35 * t; h = .42 * (1 - t ** 2.2) + .01; w = .92 - .10 * t; rows.append([G(math.copysign(abs(math.cos(a)) ** .35, math.cos(a)) * w, fm.sopra(.5, f).z - .05 + (h + .05) * math.sin(a) ** .45, f) for a in [math.pi * k / 18 for k in range(19)]])
pr = griglia('presa', rows, VER, 1.1, False, (1, 1)); scatola('boccapresa', G(0, fm.sopra(.5, 4.55).z + .18, 4.56), (1.55, .25, .05), NER, .05)
for k in range(3): scatola('divisorio', G(-.4 + .4 * k, fm.sopra(.5, 4.55).z + .18, 4.60), (.03, .24, .05), m.CRO, 0)
for s in (-1, 1):
    p = fm.sopra(s * 1.9, 6.15); tornio('fermo', [(.13, 0), (.13, .025), (.05, .03), (.05, .08), (0, .08)], G(0, 1, .1), p, m.CRO, 12); tubo('cavetto', [p + G(0, .05, 0), p + G(s * .15, .02, .18), p + G(s * .05, .0, .34)], .012, m.ACC, 4, passi=3)
    for k in range(5): scatola('branchia', fm.sopra(s * 1.72, 3.1 + k * .2, .01), (.62, .045, .10), NER, .015, Matrix.Rotation(.35, 3, 'X'))
    for k in range(3): scatola('sfogo', G(s * (fm.lato(1.55, 2.35 - k * .2) + .0), 1.55, 2.35 - k * .2), (.05, .62, .10), m.CRO, .015, Matrix.Rotation(-.12, 3, 'X'))
# abitacolo
cup = cu.corpo(VER, 42)
togli(cup, prisma('lat', [(1.28, 2.74), (.10, 3.52), (-.30, 3.62), (-1.95, 3.56), (-2.75, 3.20), (-2.30, 2.74)], 'x', -4, 4, m.GOM)); togli(cup, prisma('par', [(-1.98, 2.70), (-1.74, 3.64), (1.74, 3.64), (1.98, 2.70)], 'f', -.02, 5, m.GOM)); togli(cup, prisma('lun', [(-1.52, -2.65), (1.52, -2.65), (1.42, -4.75), (-1.42, -4.75)], 'u', 2.6, 4.4, m.GOM))
vetro = cu.vetro(m.LEN, 1.9, -5.3, .05)
for s in (-1, 1):
    tubo('montante', [G(s * (cu.x(u, -1.15) + .03), u, -1.15) for u in (2.70, 2.95, 3.2, 3.45, 3.66)], .05, NER, 6)
    tubo('listello', [G(s * (cu.x(u, f) + .075), u, f) for f, u in curva_piana([(1.45, 2.68), (1.28, 2.76), (.10, 3.56), (-.30, 3.67), (-1.95, 3.61), (-2.80, 3.22)])], .026, m.CRO, 5)
for x in (-.85, .55): a = G(x, 2.70, 1.72); tubo('tergi', [a, a + G(.35, .25, -.28), a + G(.95, .50, -.68)], .025, NER, 5)
# codino, specchi, maniglie
rows = []
for i in range(25):
    x = -2.55 + 5.1 * i / 24; z = fm.sopra(x, -6.45).z; h = .30 * max(0, 1 - abs(x / 2.56) ** 8) ** .5; rows.append([G(x, z - .05, -5.95), G(x, z + .04 + h * .35, -6.25), G(x, z + .04 + h, -6.66), G(x, z + h, -6.72), G(x, z - .05, -6.60)])
griglia('codino', rows, VER, 1, True, (1, 1))
for s in (-1, 1):
    a = G(s * 2.50, 2.74, 1.0); tubo('gambo', [a, a + G(s * .28, .12, .03)], .045, m.CRO, 7); c = a + G(s * .40, .17, 0); tornio('specchio', [(0, .17), (.14, .14), (.21, .03), (.22, -.06), (.20, -.07), (.19, -.05)], G(0, 0, 1), c, m.CRO, 18); tornio('riflesso', [(.195, 0), (0, .004)], G(0, 0, -1), c + G(0, 0, -.05), m.CRO, 14)
    scatola('maniglia', G(s * (fm.lato(2.38, -1.35) + .02), 2.40, -1.35), (.06, .07, .46), m.CRO, .02)
    # scarico laterale con paracalore
    tubo('scarico', [G(s * 2.6, .70, 2.35), G(s * 3.02, .58, 1.9), G(s * 3.06, .55, .5), G(s * 3.06, .55, -1.6), G(s * 3.30, .55, -2.28)], .17, m.CRO, 12, tappi=(1, 0), passi=4); tubo('dentro', [G(s * 3.30, .55, -2.27), G(s * 3.14, .55, -1.9)], .14, NER, 10, .4, tappi=(0, 1))
    for k in range(7): scatola('feritoia', G(s * 3.22, .58, 1.3 - .42 * k), (.05, .10, .26), NER, .02)
p = fm.sopra(-1.95, -5.3); tornio('tappo', [(.25, -.02), (.25, .05), (.21, .08), (.10, .08), (.09, .05), (0, .05)], G(0, 1, 0), p, m.CRO, 20)
# interno con gabbia
for s in (-1, 1): sedile(m, s * .95, .28, -.25)
scatola('plancia', G(0, 2.48, 1.10), (4.0, .40, .5), m.PEL, .12)
for x in (.55, .9, 1.25): tornio('strumento', [(.14, 0), (.14, .04), (.12, .04), (.11, .01), (0, .01)], G(0, .2, -1), G(x, 2.58, .84), m.CRO, 12)
pilota(m, .95, .22, -.28); tubo('gabbia', [G(-1.75, 1.4, -1.72), G(-1.66, 2.8, -1.7), G(-1.2, 3.60, -1.68), G(1.2, 3.60, -1.68), G(1.66, 2.8, -1.7), G(1.75, 1.4, -1.72)], .06, m.ALU, 7, passi=3); tubo('croce', [G(1.25, 3.5, -1.72), G(-1.6, 1.6, -1.75)], .05, m.ALU, 7)
# coda: fila di luci
SP = []
scatola('fondocoda', G(0, 2.02, -6.64), (5.3, .56, .03), m.ALU, 0)
for s in (-1, 1):
    for k in range(3): x = s * (1.02 + .62 * k); SP.append((G(x, 2.02, -6.70), G(0, 0, -1), (.27, .19))); [scatola('telaietto', G(x, 2.02 + d * .22, -6.72), (.60, .03, .10), m.CRO, .01) for d in (-1, 1)]; scatola('telaietto', G(x + s * .31, 2.02, -6.72), (.03, .46, .10), m.CRO, .01)
tornio('tappoc', [(.24, -.05), (.25, .06), (.20, .09), (.18, .05), (0, .06)], G(0, 0, -1), G(0, 2.02, -6.68), m.CRO, 22); scatola('targa', G(0, 1.06, -6.66), (1.2, .26, .03), m.CAS, .01)
guida(m, 5.3); freni(m, RUOTE)
corpo = list(PEZZI); PEZZI.clear()
OF, OR = (20, 0, 0), (30, 0, 0); rf = ruota(RF, WF, OF, m.CER, m.CRO, m.CRO, 5, True, 2.0); rr = ruota(RR, WR, OR, m.CER, m.CRO, m.CRO, 5, True, 2.0); PEZZI.clear()
fari = luci('fari', FA, m); stop = luci('stop', SP, m); num = numeri(fm, m, (1.44, .1, .66), (-.95, .78), cu.sopra)
PEZZI.extend(corpo); monta('muscolo', RUOTE, rf, rr, OF, OR, vetro, num, fari, stop, 2.0)
