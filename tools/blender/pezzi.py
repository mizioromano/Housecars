"""Pezzi usati da tutte le auto."""
from officina import *


def ruota(r, w, off, MAG, ORO, CRO, n=8, filo=True, razza=1):
    c = Vector(off); X = Vector((1, 0, 0)); giu = len(PEZZI)
    def battistrada():
        p = pos(); q = S.t.nodes.new('ShaderNodeVectorMath'); q.operation = 'SUBTRACT'; S.put(q.inputs[0], p); q.inputs[1].default_value = c; x, u, f = xuf(S(q.outputs[0])); a = u.atan2(f); ra = (u * u + f * f).sqrt(); top = (ra > r * .955) * 1.0
        z = ((a * (72 / TAU)).frac() - .5).abs() * .11; g = 0
        for k in (-.62, -.22, .22, .62): g = ((x + z - .03 - k * w).abs()).step(.035, .018).max(g)
        tac = (((a * (72 / TAU) + x * 1.2).frac() - .5).abs()).step(.44, .47) * (x.abs() > w * .55); g = g.max(tac) * top
        an = (1 - top); filo_ = an * ((ra - r * .80).abs() < .022) * (x > 0); lett = scritta((a * (2 / TAU) + .5).frac() * 2.2 - .6, (ra - r * .835) / (r * .09)) * (x > 0)
        sp = noise(4, 5); C = mix(mix((.016, .016, .017), (.05, .047, .042), (sp.step(.45, .8) * .8 + g * .3).sat()), (.72, .42, .03), filo_ * (1.0 if filo else 0.0)); C = mix(C, (.55, .54, .50), lett * .8)
        return dict(C=C, R=(.62 + sp * .25 - top * .06).sat(), H=noise(50, 2) * .003 - g * .05 + lett * .008 + an * ((ra * 22).sin()) * .002)
    gm = mat(f'pneumatico{r}', battistrada)
    tornio('gomma', [(r * .60, -w * .80), (r * .66, -w * .95), (r * .80, -w * 1.02), (r * .92, -w * .97), (r * .975, -w * .84), (r, -w * .55), (r * 1.004, 0), (r, w * .55), (r * .975, w * .84), (r * .92, w * .97), (r * .80, w * 1.02), (r * .66, w * .95), (r * .60, w * .80)], X, c, gm, 48, 1.1)
    tornio('cerchio', [(r * .55, -w * .82), (r * .62, -w * .86), (r * .60, -w * .70), (r * .50, -w * .55), (r * .47, w * .2), (r * .52, w * .55), (r * .60, w * .76), (r * .64, w * .90), (r * .625, w * .93), (r * .59, w * .84), (r * .545, w * .60), (r * .50, w * .30), (r * .48, -w * .3)], X, c, MAG, 32)
    tornio('calotta', [(r * .22, w * .15), (r * .22, w * .36), (r * .18, w * .50), (r * .12, w * .52)], X, c, MAG, 32, tappi=(0, 1))
    for i in range(n):
        a = TAU * i / n; d = G(0, math.sin(a), math.cos(a)); t = d.cross(X); P = []
        for k, (ra, la, x, sp) in enumerate(((.16, .11, .42, .16), (.28, .085, .46, .15), (.40, .075, .42, .13), (.52, .10, .30, .12))): o = c + d * r * ra; P.append([o + t * (r * la * razza * y) + X * (w * (x + sp * h)) for y, h in ((-1, -1), (-1, .55), (-.6, 1), (.6, 1), (1, .55), (1, -1))])
        griglia('razza', P, MAG, 1, True, (1, 1))
    cil('gallettoB', c + X * w * .45, c + X * w * .86, r * .12, ORO, r * .10, 16, smusso=.02); cil('gallettoP', c + X * w * .84, c + X * w * .98, r * .05, ORO, seg=10)
    for i in range(3): a = TAU * i / 3 + .3; d = G(0, math.sin(a), math.cos(a)); scatola('aletta', c + X * w * .80 + d * r * .155, (w * .12, r * .10, r * .15), ORO, .015, Matrix.Rotation(-a + math.pi / 2, 3, 'X'))
    cil('valvola', c + X * w * .6 + G(0, 0, r * .53), c + X * w * .9 + G(0, 0, r * .50), .018, CRO, seg=6)
    return PEZZI[giu:]


# tondi coi numeri: pezze di carrozzeria appena rialzate, con UV proprie
def pezza(name, pts, VER, n=10):
    P = pts(n); o = griglia(name, P, VER); PEZZI.remove(o); l = o.data.uv_layers[0].data; k = 0
    for i in range(n):
        for j in range(n):
            for a, b in ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1)): l[k].uv = (a / n, b / n); k += 1
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o
