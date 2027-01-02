"""Materiali comuni: ogni funzione rende un materiale di officina."""
from officina import *


def polvere(C, R, forza=.35, d=.4, tinta=(.11, .09, .07)):
    """Sporco nelle cavità, rotto da un rumore."""
    k = (1 - cavo(d)).step(.25, .95) * (.5 + noise(6, 4) * .9) * forza
    return mix(C, tinta, k.sat()), lerp(R, .85, k.sat())


def metallo(name, col, rough, graffi=.1, sporco=.4):
    def f():
        n = noise(14, 5, .65); C, R = polvere(mix(col, [c * .72 for c in col], n.step(.45, .7)), lerp(rough, rough + graffi * 1.6, n), sporco)
        return dict(C=C, R=R, M=1, H=noise(60, 3) * .0012)
    return mat(name, f)


def plastica(name, col, rough, grana=0, sporco=.3, scala=60):
    def f():
        n = noise(9, 4); C, R = polvere(mix(col, [c * 1.35 + .004 for c in col], n.step(.5, .75)), S(rough) + (n - .5) * .16, sporco)
        return dict(C=C, R=R, H=noise(scala, 2) * grana if grana else None)
    return mat(name, f)


def gomma(name='gomma'):
    return plastica(name, (.013, .013, .014), .72, .002, .5)


def stoffa(name, col):
    def f():
        x, u, z = xuf(); w = ((x * 95).sin() * (z * 95 + u * 95).sin()); C, R = polvere(mix(col, [c * .6 for c in col], noise(3, 4).step(.4, .75)), .92, .5, .6)
        return dict(C=C, R=R, H=w * .0015 + noise(2.2, 3) * .05)
    return mat(name, f)
