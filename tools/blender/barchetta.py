"""Barchetta anni '50, di fantasia: parafanghi a onda, posto guida scoperto, pinna dietro la testa. Uso: blender -b -P barchetta.py -- foto | cuoci"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from telaio import *

vuoto()
RF, WF, RR, WR = 1.28, .44, 1.34, .50
XF, XR, FF, FR = 2.72, 2.72, 4.2, -3.8
RUOTE = [(XF, FF, RF, WF), (XR, FR, RR, WR)]
fm = Forma([(7.0, 1.42, 1.15, 1.40, 1.50, 1.20, .92), (6.75, 1.68, 1.55, 1.70, 2.10, 1.24, .74), (6.2, 1.98, 2.02, 2.18, 2.68, 1.30, .60), (5.4, 2.20, 2.36, 2.72, 3.08, 1.38, .52), (4.4, 2.34, 2.46, 3.02, 3.28, 1.44, .48), (3.4, 2.44, 2.44, 2.86, 3.24, 1.46, .46), (2.2, 2.52, 2.40, 2.50, 3.02, 1.48, .46), (.8, 2.56, 2.36, 2.34, 2.88, 1.50, .46), (-.8, 2.54, 2.40, 2.48, 2.94, 1.52, .46),
            (-2.2, 2.44, 2.46, 2.92, 3.18, 1.55, .47), (-3.6, 2.32, 2.48, 3.14, 3.32, 1.58, .50), (-5.0, 2.14, 2.34, 2.86, 3.14, 1.60, .60), (-6.1, 1.88, 1.96, 2.28, 2.68, 1.56, .80), (-6.7, 1.68, 1.45, 1.80, 2.02, 1.48, 1.02), (-6.95, 1.58, 1.10, 1.60, 1.50, 1.42, 1.14)])


def livrea(x, u, f, nx, nu, nf):
    B = (f > 6.05) * 1.0; B = B.max((f - 5.72).abs() < .07)
    lin = (linea(f - 2.05) * (u > 1.0) * (nu > -.2)).max(linea(u - 1.78) * seg(f, 2.05, 6.0) * (x.abs() > 2.2)).max(linea(f + 1.55) * (u > 1.0) * (x.abs() > .2))
    lin = lin.max((linea(f - 1.35).max(linea(f + .75)) * seg(u, .95, 2.2)).max(linea(u - .95) * seg(f, -.77, 1.37)) * (x.abs() > 2.2)).max(linea(u - .74) * seg(f, -2.3, 2.7) * (nu.abs() < .8))
    return B, lin


m = materiali(livrea, ((.72, .70, .66), .22), tuta=(.62, .60, .54)); VER, NER = m.VER, m.NER
sc = fm.guscio(VER, 50, 1.25)
archi(sc, m, RUOTE)
CX, CF = .92, -.05                                                                                  # posto guida: centro
orlo = lambda t, k=1: (CX + math.copysign(abs(math.cos(t)) ** .7, math.cos(t)) * .88 * k, CF + math.copysign(abs(math.sin(t)) ** .75, math.sin(t)) * 1.32 * k)
togli(sc, griglia('vano', [[G(orlo(TAU * j / 44, k)[0], u, orlo(TAU * j / 44, k)[1]) for j in range(44)] for u, k in ((.95, .88), (1.2, .97), (2.2, 1), (4, 1))], m.PEL, .6, True, (1, 1)))
togli(sc, prisma('bocca', [(-1.05, 1.10), (-.98, 1.42), (.98, 1.42), (1.05, 1.10), (.85, .98), (-.85, .98)], 'f', 6.1, 7.5, NER, .14))
for s in (-1, 1):
    togli(sc, prisma('sfogo', [(2.75, 1.25), (2.45, 1.98), (2.05, 1.98), (2.2, 1.25)], 'x', s * 2.72, s * 4, NER, .08))
    for k in range(4): scatola('lamella', G(s * (fm.lato(1.6, 2.4) - .10), 1.36 + k * .16, 2.38 - k * .05), (.16, .03, .42), VER, 0, Matrix.Rotation(s * .5, 3, 'Y'), .6)
scatola('griglia', G(0, 1.22, 6.15), (2.2, .5, .04), m.RET, 0)
tubo('bordobocca', [Vector((p.x, -(7.0 - .05 * abs(p.x) ** 2), p.y)) for p in [Vector((a, b, 0)) for a, b in [(-1.05, 1.24), (-1.0, 1.42), (-.6, 1.47), (0, 1.48), (.6, 1.47), (1.0, 1.42), (1.05, 1.24), (.9, 1.0), (.5, .96), (0, .95), (-.5, .96), (-.9, 1.0)]]], .05, m.CRO, 7, chiuso=True, passi=3)
def faro(s): n = G(s * .10, .62, 1).normalized(); return fm.sopra(s * 2.02, 5.95, -.02) - n * .03, n
for s in (-1, 1): c, n = faro(s); togli(sc, tornio('sede', [(.42, -.5), (.42, .8)], n, c, NER, 24, .5, tappi=(1, 1)))
orli(fm, m, RUOTE, .05)
# bordo in pelle e parabrezza avvolgente
tubo('bordo', [fm.sopra(*orlo(TAU * j / 36), .01) for j in range(36)], .065, m.PEL, 8, chiuso=True)
pv = []
for j in range(25):
    t = math.radians(-12 + 204 * j / 24); x, f = orlo(t, 1.10); b = fm.sopra(x, f, .02); h = .66 * (.30 + .70 * max(0, math.sin(t)) ** .6); k = .26 * max(0, math.sin(t)); pv.append([b + (G(CX + (x - CX) * .9, b.z + h, f - k) - b) * (i / 4) for i in range(5)])
vetro = griglia('vetro', [list(r) for r in zip(*pv)], m.LEN); PEZZI.remove(vetro)
tubo('cornice', [r[0] for r in pv], .035, m.CRO, 6); tubo('cornice2', [r[-1] for r in pv], .024, m.CRO, 6)
for j in (4, 12, 20): tubo('montante', [pv[j][0], pv[j][-1]], .022, m.CRO, 5)
# poggiatesta con pinna
rows = []
for i in range(25):
    t = i / 24; f = -1.30 - 5.1 * t; w = .56 * (1 - t) ** .75 + .035; h = (1.02 * (1 - t) ** .8 + .30 * math.sin(math.pi * min(1, t * 1.05)) ** 1.5) * min(1, .35 + t * 9); z = fm.sopra(CX, f).z; x0 = CX * (1 - .30 * t)
    rows.append([G(x0 + math.copysign(abs(math.cos(a)) ** .8, math.cos(a)) * w, z - .12 + (h + .12) * math.sin(a) ** (.75 + .9 * t), f) for a in [math.pi * k / 16 for k in range(17)]])
griglia('pinna', rows, VER, 1.1, False, (1, 1)); scatola('cuscino', G(CX, 2.88, -1.26), (.72, .48, .16), m.PEL, .07)
# copertura del posto accanto: telo coi bottoni
for k in range(9): a = math.pi * .5 + math.pi * k / 8; p = fm.sopra(-.95 + math.cos(a) * .9, -.05 + math.sin(a) * 1.3); tornio('bottone', [(.05, 0), (.045, .025), (0, .03)], G(0, 1, 0), p, m.CRO, 8)
# cofano: presa, cinghie, sportello
rows = []
for i in range(13):
    t = i / 12; f = 4.9 - 2.5 * t; h = .30 * math.sin(math.pi * min(1, .12 + t * .88)) ** .6; rows.append([G(x * (.52 + .1 * t), fm.sopra(x * .5, f).z - .03 + h * max(0, 1 - abs(x) ** 3.2) + .0, f) for x in [k / 7 - 1 for k in range(15)]])
griglia('presa', rows, VER, 1); scatola('boccapresa', G(0, fm.sopra(0, 4.9).z + .07, 4.93), (.80, .15, .05), NER, .04)
for s in (-1, 1): tubo('cinghia', [fm.sopra(s * x, 3.05 + .0 * x, .012) for x in [.62 + .2 * k for k in range(9)]], .085, m.PEL, 6, 1, schiaccia=.25); p = fm.sopra(s * 1.5, 3.05, .03); scatola('fibbia', p, (.16, .03, .22), m.CRO, .01)
# fari carenati, specchio, tappo
FA = []
for s in (-1, 1):
    c, n = faro(s); tornio('alloggio', [(.44, -.30), (.45, .06), (.40, .10), (.37, .05), (.36, -.12), (0, -.14)], n, c, m.CRO, 28); parabola(m, c - n * .06, n, .32); FA.append((c - n * .03, n, .29))
specchio(m, fm.sopra(CX + .55, 1.55), fm.sopra(CX + .55, 1.55) + G(.10, .36, -.05))
p = fm.sopra(-1.0, -3.0); tornio('tappo', [(.27, -.02), (.27, .05), (.23, .08), (.10, .08), (.09, .05), (0, .05)], G(0, 1, 0), p, m.CRO, 20); scatola('levetta', p + G(0, .09, 0), (.40, .05, .07), m.CRO, .015)
for s in (-1, 1):
    for f in (1.55, -1.75): tornio('sgancio', [(.10, 0), (.10, .02), (.06, .035), (0, .035)], G(s, 0, 0), G(s * (fm.lato(1.9, f) + .005), 1.9, f), m.CRO, 12)
# scarico laterale
for s in (-1, 1): tubo('scarico', [G(s * 2.55, .92, 2.3), G(s * 2.95, .66, 1.6), G(s * 3.02, .60, .4), G(s * 3.02, .60, -1.2), G(s * 3.12, .60, -2.15)], .15, m.SCA, 12, tappi=(1, 0), passi=4); tubo('dentro', [G(s * 3.12, .60, -2.14), G(s * 3.05, .60, -1.7)], .12, NER, 10, .4, tappi=(0, 1))
for s in (-1, 1): scatola('staffa', G(s * 2.95, .74, -.9), (.16, .10, .10), m.ALU, .02)
# interno
sedile(m, CX, -.05, -.05); scatola('plancia', G(CX, 2.18, 1.20), (1.5, .36, .12), m.ALU, .04)
for x, r in ((-.42, .12), (-.05, .17), (.36, .12)): tornio('strumento', [(r, 0), (r, .05), (r * .85, .05), (r * .8, .01), (0, .01)], G(0, .2, -1), G(CX + x, 2.22, 1.12), m.CRO, 16)
pilota(m, CX, .12, -.12, True)
# coda
ST = []
for s in (-1, 1):
    n = G(s * .25, .45, -1).normalized(); c = fm.sopra(s * 1.62, -6.2, .0) - n * .02; tornio('ghiera', [(.17, -.25), (.18, .05), (.15, .07), (.14, .02)], n, c, m.CRO, 18); ST.append((c + n * .02, n, .14))
scatola('targa', G(0, 1.36, -6.96), (1.0, .28, .03), m.CAS, .01)
guida(m); freni(m, RUOTE)
corpo = list(PEZZI); PEZZI.clear()
OF, OR = (20, 0, 0), (30, 0, 0); rf = ruota(RF, WF, OF, m.CER, m.CRO, m.CRO, 18, False, .38); rr = ruota(RR, WR, OR, m.CER, m.CRO, m.CRO, 18, False, .38); PEZZI.clear()
fari = luci('fari', FA, m); stop = luci('stop', ST, m); num = numeri(fm, m, (1.52, .25, .60), (3.9, .55), lambda x, f, k: fm.sopra(-1.45 + x, f, k))
PEZZI.extend(corpo); monta('barchetta', RUOTE, rf, rr, OF, OR, vetro, num, fari, stop)
