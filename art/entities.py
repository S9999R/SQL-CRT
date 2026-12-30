"""Design models of five entities, one boss for each chapter, in a rough PlayStation 1 look. They are not in the game.

Run:  python art/entities.py --who screen|operator|chalk|string|crack --out DIR      then: node art/entities_sheet.mjs DIR PAGE_DIR
Needs `bpy`. Metres, Z up, the figure faces -Y with its left at +X. Writes small pictures with a clear background.
"""
import bpy, bmesh, math, random, argparse, json, os
import numpy as np
from mathutils import Vector, Matrix
ap = argparse.ArgumentParser(); ap.add_argument('--who', required=True, choices=('screen', 'operator', 'chalk', 'string', 'crack')); ap.add_argument('--out', required=True); ap.add_argument('--samples', type=int, default=48); ap.add_argument('--only', help='make just this picture')
A = ap.parse_args(); OUT = os.path.join(os.path.abspath(A.out), A.who); os.makedirs(OUT, exist_ok=True)
scene = None; M = {}; DIM = 1                  # DIM: how much light the clothes throw back; in the dark picture only head and hands show

# ---- materials: noise read on a coarse grid, so the surface has visible texels; no shine
def srgb(h): return [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)]
CLOTH = 'suit pants shirt tie shoe robe trim coat flap boot vest slacks apron'.split()
def mat(name, hexa, dirt=.45, texel=.011, scale=9, streak=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    c = [x * (DIM if name in CLOTH else 1) for x in srgb(hexa)]; g = n.new('ShaderNodeNewGeometry'); s = n.new('ShaderNodeVectorMath'); s.operation = 'SNAP'; s.inputs[1].default_value = (texel,) * 3; l.new(g.outputs['Position'], s.inputs[0])
    k = n.new('ShaderNodeVectorMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = streak; l.new(s.outputs[0], k.inputs[0])
    big = n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = scale; big.inputs['Detail'].default_value = 3; l.new(k.outputs[0], big.inputs['Vector'])
    grit = n.new('ShaderNodeTexWhiteNoise'); l.new(s.outputs[0], grit.inputs['Vector']); mix = n.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'; mix.inputs[1].default_value = .16; l.new(grit.outputs['Value'], mix.inputs[0]); l.new(big.outputs[0], mix.inputs[2])
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .40; e[1].position = .74; e[0].color = (*[x * (1 - dirt) for x in c], 1); e[1].color = (*c, 1); l.new(mix.outputs[0], r.inputs[0])
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.samples = 12; ao.inputs['Distance'].default_value = .11; pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.9; l.new(ao.outputs['AO'], pw.inputs[0])
    xyz = n.new('ShaderNodeSeparateXYZ'); l.new(s.outputs[0], xyz.inputs[0]); low = n.new('ShaderNodeMapRange'); low.inputs[2].default_value = .75; low.inputs[3].default_value = .38; low.inputs[4].default_value = 1; l.new(xyz.outputs[2], low.inputs[0])
    mu = n.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; l.new(pw.outputs[0], mu.inputs[0]); l.new(low.outputs[0], mu.inputs[1])
    st = n.new('ShaderNodeTexNoise'); st.inputs['Scale'].default_value = 4.2; st.inputs['Detail'].default_value = 7; st.inputs['Roughness'].default_value = .72; l.new(k.outputs[0], st.inputs['Vector']); sr = n.new('ShaderNodeMapRange'); sr.inputs[1].default_value = .43; sr.inputs[2].default_value = .55; sr.inputs[3].default_value = .34; l.new(st.outputs[0], sr.inputs[0])
    m2 = n.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; l.new(mu.outputs[0], m2.inputs[0]); l.new(sr.outputs[0], m2.inputs[1]); mu = m2; sc = n.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; l.new(r.outputs[0], sc.inputs[0]); l.new(mu.outputs[0], sc.inputs[3]); l.new(sc.outputs[0], b.inputs['Base Color']); return m
def glow(name, hexa, power):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; b.inputs['Emission Color'].default_value = (*srgb(hexa), 1); b.inputs['Emission Strength'].default_value = power; return m
def picture(name, px, power, lit=False):            # px: rows from the top, sRGB 0..1; lit: a painted surface that needs a lamp
    h, w, _ = px.shape; im = bpy.data.images.new(name, w, h); im.pixels = np.dstack([px[::-1], np.ones((h, w))]).ravel().tolist(); im.pack()
    m = glow(name, '000000', power); n = m.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = im; t.interpolation = 'Closest'; m.node_tree.links.new(t.outputs[0], n['Principled BSDF'].inputs['Emission Color'])
    if lit: m.node_tree.links.new(t.outputs[0], n['Principled BSDF'].inputs['Base Color']); n['Principled BSDF'].inputs['Roughness'].default_value = 1; n['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
    return m

# ---- shapes
def finish(bm, material, smooth=0, uv=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if uv:
        lay = bm.loops.layers.uv.new('uv')
        for f in bm.faces:
            for lp in f.loops: lp[lay].uv = uv(lp.vert.co)
    me = bpy.data.meshes.new('part'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('part', me); scene.collection.objects.link(o); me.materials.append(M[material])
    if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth))
    return o
def loft(rings, material, caps=(True, True), smooth=0, uv=None, closed=True):
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rings]; n = len(V[0])
    for a, b in zip(V, V[1:]):
        for i in range(n if closed else n - 1): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if closed and caps[0]: bm.faces.new(V[0][::-1])
    if closed and caps[1]: bm.faces.new(V[-1])
    return finish(bm, material, smooth, uv)
def face(points, material, uv=None):
    bm = bmesh.new(); bm.faces.new([bm.verts.new(p) for p in points]); return finish(bm, material, 0, uv)
def tube(path, radii, material, n=6, flat=1, up=(0, 1, 0), smooth=0, caps=(True, True)):
    P = [Vector(p) for p in path]; R = radii if isinstance(radii, (list, tuple)) else [radii] * len(P); rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); ax = t.cross(Vector(up)); ax = ax.normalized() if ax.length > 1e-3 else Vector((1, 0, 0)); ay = ax.cross(t)
        rings.append([p + ax * R[i] * math.cos(a) + ay * R[i] * flat * math.sin(a) for a in (2 * math.pi * (k + .5) / n for k in range(n))])
    return loft(rings, material, caps, smooth)
def box(c, s, material, X=Matrix.Identity(4), taper=1):
    c = Vector(c); return loft([[X @ (c + Vector((x * s[0] / 2 * k, y * s[1] / 2 * k, z * s[2] / 2))) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, k in ((-1, 1), (1, taper))], material)
def solid(rows, n=0):                                # rows (z, half width, half depth, middle y) -> point on the surface; angle 0 is the front, 90 is its left
    def curve(deg, z, off):
        for a, b in zip(rows, rows[1:]):
            if min(a[0], b[0]) <= z <= max(a[0], b[0]): break
        t = max(0, min(1, (z - a[0]) / (b[0] - a[0]))); w, d, y = (a[i] + (b[i] - a[i]) * t for i in (1, 2, 3)); r = math.radians(deg); return Vector(((w + off) * math.sin(r), y - (d + off) * math.cos(r), z))
    def at(deg, z, off=0):                           # with n flat sides, stay on the side and not on the round shape around it
        if not n: return curve(deg, z, off)
        k = math.floor(deg * n / 360 - .5) + .5; return curve(k * 360 / n, z, off).lerp(curve((k + 1) * 360 / n, z, off), deg * n / 360 - k)
    return at
def bend(pts, k=3):                                  # a soft curve through points
    P = [Vector(p) for p in pts]; out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        out += [.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in (j / k for j in range(k))]
    return out + [P[-1]]
def skin(rows, material, n=10, smooth=0, caps=(True, True)): f = solid(rows, n); loft([[f(360 * (i + .5) / n, r[0]) for i in range(n)] for r in rows], material, caps, smooth); return f
def patch(f, rows, material): loft([[f(a + (b - a) * t, z, off) for t in (0, .25, .5, .75, 1)] for z, a, b, off in rows], material, closed=False)      # a flat piece lying on a surface
def ribbon(f, pts, wide, off, material):             # a jagged line on a surface: pts (angle, z, width 0..1)
    loft([[f(a - wide * w, z, off), f(a + wide * w, z, off)] for a, z, w in pts], material, closed=False)

POSE = {                                             # +1 is its left hand
    'screen': {1: ((.38, -.62, -.68), (-.02, -.90, .44), (-.10, -.62, .78), (0, -.8, -.6)), -1: ((-.90, -.10, -.42), (.42, -.06, .90), (.30, -.10, .95), (1, 0, -.2))},                    # reaches for you, and holds its own head
    'operator': {1: ((.55, -.36, -.75), (.10, -.52, .85), (0, -.18, 1), (0, -1, -.1)), -1: ((-.42, -.20, -.88), (.68, -.68, .26), (.92, -.10, .10), (0, 1, -.1))},                          # one glove up: stop. The other on the gauges
    'chalk': {1: ((.80, -.34, -.50), (.02, -.42, .90), (-.30, -.25, .92), (-.5, -.85, 0)), -1: ((-.45, -.40, -.80), (-.05, -.66, .75), (-.10, -.30, .95), (0, -1, -.2))},                      # writes in the air
    'crack': {1: ((.50, -.48, -.72), (-.84, -.34, .44), (-.10, .04, 1), (0, 1, 0)), -1: ((-.55, -.38, -.74), (-.10, -.55, .83), (-.10, -.20, .97), (0, -1, -.2))},                            # one finger where a mouth would be: quiet
}
def arm(sx, up, S, l1, l2, radii, material, n=7, way=None):    # -> wrist, finger direction, thumb side, palm side
    S = Vector((sx * S[0], S[1], S[2]))
    d1, d2 = (Vector((.93, 0, .36)), Vector((.72, -.10, .69))) if up else (Vector((.17, .03, -.98)), Vector((.05, -.20, -.98)))
    if up == 2: d1, d2 = (Vector((.50, -.34, -.80)), Vector((.02, -.50, .86))) if sx > 0 else (Vector((.62, -.30, -.72)), Vector((-.16, -.62, .77)))
    if way: d1, d2 = map(Vector, way)
    own = POSE.get(A.who, {}).get(sx) if up == 2 and not way else None
    if own: d1, d2 = map(Vector, own[:2]); side = sx
    d1, d2 = (Vector(((1 if own else sx) * d.x, d.y, d.z)).normalized() for d in (d1, d2)); E = S + d1 * l1; W = E + d2 * l2; r = radii
    tube([Vector((S.x * .42, S.y, S.z + (.085 if not up else .055))), Vector((S.x * .86, S.y, S.z + (.028 if not up else .02))), S + d1 * .07, S + d1 * l1 * .6, E - d1 * .03, E + d2 * .04, E + d2 * l2 * .6, W], [r[0] * .45, r[0] * .86, r[0], r[1], r[2], r[2], r[3], r[4]], material, n, up=(0, 0, 1) if up else (0, 1, 0))
    if own: h = Vector(own[2]).normalized(); palm = Vector(own[3]); palm = (palm - h * palm.dot(h)).normalized(); th = h.cross(palm).normalized(); return W, h, th if th.dot(Vector((-side, 0, 0)) if abs(palm.x) < .8 else Vector((0, -1, 0))) > 0 else -th, palm
    palm = Vector((0, -1, 0)) if up else Vector((-sx, 0, 0)); palm = (palm - d2 * palm.dot(d2)).normalized(); thumb = (Vector((-sx, 0, 0)) if up else Vector((0, -1, 0))); thumb = (thumb - d2 * thumb.dot(d2) - palm * thumb.dot(palm)).normalized()
    return W, d2, thumb, palm
def hand(W, d, th, pa, material, size=1, finger=1, thick=1, curl=.5, tips=None, curls=None):
    q = lambda k, w, t: [W + d * k * size + th * a * w * size + pa * b * t * size for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    loft([q(-.02, .024, .020), q(.02, .034, .020), q(.092, .042, .016)], material)
    for i, k in enumerate((.92, 1.05, 1, .82)):
        p = W + d * .088 * size + th * (.031 - i * .0207) * size; ln = .088 * k * finger * size; r = .0105 * thick * size; pts = [p]; ang = .12
        for part in (.42, .33, .25): ang += (curls[i] if curls else curl) * .55; pts.append(pts[-1] + (d * math.cos(ang) + pa * math.sin(ang) + th * (.10 - i * .07)).normalized() * ln * part)
        tube(pts[:3], [r, r, r * .85], material, 3); tube(pts[2:], [r * .85, r * .45], tips or material, 3)
    p = W + d * .025 * size + th * .030 * size; tube([p, p + (d * .7 + th * .8 + pa * .2).normalized() * .042 * size, p + (d * .7 + th * .8 + pa * .2).normalized() * .042 * size + (d + th * .15 + pa * .3).normalized() * .034 * size * finger], [.0135 * thick * size, .0115 * thick * size, .006 * size], material, 4, smooth=0)
def shoe(x, material, L=.27, w=.045, h=.075):
    loft([[(x + a * w * k, y, z) for a, z in ((-1, 0), (1, 0), (.75, t), (-.75, t))] for y, k, t in ((.085, .8, h), (.02, .95, h * 1.25), (-.06, 1.05, h * .85), (.085 - L * .82, 1, h * .5), (.085 - L, .55, h * .32))], material, smooth=0)

# ---- 1. a broken monitor for a head, on a tall thin body in a dirty suit
def screen(up):
    rnd = np.random.default_rng(4); h, w = 44, 56; y, x = np.mgrid[0:h, 0:w]; u, v = (x - w / 2 + .5) / (w / 2), (y - h / 2 + .5) / (h / 2)
    u2 = u + .10 + .012 * np.sin(v * 9); side = abs(u2); spot = lambda x0, cy, rx, ry, k=2: np.exp(-(((side - x0) / rx) ** 2 + ((v - cy) / ry) ** 2) ** k)
    jaw = .60 - .24 * np.clip(v - .05, 0, 1); lum = .035 + .10 * rnd.random((h, w)) + .40 / (1 + np.exp((side / jaw - 1) * 9)) * (.55 + .75 * rnd.random((h, w))) * (1.1 - .35 * abs(v))
    lum -= .9 * spot(.25, -.26 + .35 * (side - .25), .165, .25) + .9 * spot(0, .66, .15, .40) + .30 * spot(.055, .10, .035, .07) + .22 * spot(.43, .30, .10, .34, 1)       # hollow eyes, open mouth, nose, cheeks
    lum[13, [18, 32]] = .85; lum *= np.where(y % 2, .62, 1); lum[24:26] = np.roll(lum[24:26], 3, 1) + .07; lum = np.clip(lum, .012, 1)
    px = np.dstack([lum * .50, lum * 1.18, lum * .66]); hit = (51, 5)
    for a in (20, 75, 128, 170, 215, 262, 318):      # the crack: black lines out of one hit, with a bright edge
        p, q = map(float, hit); a = math.radians(a)
        for step in range(int(rnd.integers(6, 17))):
            a += rnd.normal(0, .22); p += math.cos(a); q += math.sin(a); i, j = int(p), int(q)
            if 0 <= i < w - 1 and 0 <= j < h: px[j, i] = 0; px[j, i + 1] = np.maximum(px[j, i + 1], (.42, .74, .52))
    px[((x - hit[0]) / 4.5) ** 2 + ((y - hit[1]) / 3.6) ** 2 + rnd.random((h, w)) * .5 < 1.1] = 0
    M.update(suit=mat('suit', '4a463c', .6, streak=(1, 1, .35)), pants=mat('pants', '38352e', .6, streak=(1, 1, .35)), shirt=mat('shirt', '8d8465', .6), tie=mat('tie', '4a1a17', .5), case=mat('case', '958a68', .62, scale=8), dark=mat('dark', '1d1c1a', .4), hand=mat('hand', '7d7a66', .5), wire=mat('wire', '2a2b2c', .3), red=mat('red', '7a2a20', .3), glass=picture('glass', np.clip(px, 0, 1), 1.9), shoe=mat('shoe', '2b241d', .5))
    for sx in (-1, 1): tube([(sx * .075, .01, 1.09), (sx * .088, 0, .84), (sx * .092, -.012, .58), (sx * .094, .010, .32), (sx * .096, .02, .07)], [.082, .078, .058, .060, .064], 'pants', 7); shoe(sx * .098, 'shoe', .31)
    f = skin([(.90, .165, .125, .01), (1.00, .158, .118, .01), (1.18, .140, .100, .005), (1.38, .172, .112, .01), (1.53, .188, .100, .02), (1.60, .115, .078, .025), (1.625, .070, .062, .028)], 'suit', 10)
    patch(f, [(1.622, -46, 46, .009), (1.60, -40, 40, .009), (1.54, -26, 26, .008), (1.40, -12, 12, .007), (1.27, -2, 2, .006)], 'shirt'); patch(f, [(1.612, -9, 9, .015), (1.575, -5, 6, .015), (1.38, -5, 9, .012), (1.24, -5, 13, .012), (1.21, 3, 5, .012)], 'tie')
    for sx in (-1, 1): patch(f, [(1.624, sx * 42, sx * 74, .014), (1.54, sx * 23, sx * 56, .014), (1.46, sx * 17, sx * 50, .012), (1.445, sx * 16, sx * 36, .012), (1.27, sx * 1, sx * 7, .009)], 'pants'); patch(f, [(1.055, sx * 34, sx * 72, .009), (1.02, sx * 34, sx * 72, .010)], 'pants')
    for z in (1.20, 1.09, .98): patch(f, [(z, -6, 2, .010), (z - .017, -6, 2, .010)], 'dark')
    for sx in (-1, 1):
        W, d, th, pa = arm(sx, up, (.185, .02, 1.515), .33, .32, (.066, .052, .047, .043, .045), 'suit'); tube([W - d * .01, W + d * .035], .036, 'shirt', 7); tube([W + d * .02, W + d * .10], .021, 'hand', 5); hand(W + d * .095, d, th, pa, 'hand', 1.05, 1.35, .9, .35)
    X = Matrix.Translation((0, .0, 1.90)) @ Matrix.Rotation(math.radians(7), 4, 'Y') @ Matrix.Rotation(math.radians(5), 4, 'X'); R = lambda w, h, y, dz=0, c=.02: [X @ Vector((a, y, b + dz)) for a, b in ((-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c), (-w, -h + c))]
    loft([R(.170, .118, -.140, .018), R(.178, .126, -.172, .018), R(.212, .176, -.176), R(.222, .186, -.150), R(.222, .186, .01), R(.205, .166, .03), R(.150, .125, .19, .01), R(.140, .115, .20, .01)], 'case', (False, True)); face([X @ Vector((a, -.143, b)) for a, b in ((-.172, -.102), (.172, -.102), (.172, .138), (-.172, .138))], 'glass', lambda p: ((((X.inverted() @ p).x + .172) / .344), ((X.inverted() @ p).z + .102) / .240))
    for i in range(2): c = (.15 - i * .045, -.180, -.143); box(c, (.024, .016, .024), 'dark', X)
    for i in range(6): box((-.165 + i * .017, -.177, -.143), (.008, .006, .030), 'dark', X)
    for i in range(5): box((0, .012, .02 + i * .03 - .06), (.446, .012, .010), 'dark', X)
    for q in ([(.222, -.150, .186), (.222, -.150, .118), (.150, -.166, .186)], [(.222, -.150, .186), (.222, -.060, .186), (.222, -.150, .118)], [(.222, -.150, .186), (.150, -.166, .186), (.222, -.060, .186)]): face([X @ (Vector(p) * 1.004 + Vector((0, 0, .001))) for p in q], 'dark')
    random.seed(3)
    for i in range(7):                               # the neck is only cables
        a = 2 * math.pi * i / 7; tube([X @ Vector((.055 * math.sin(a), .03 - .055 * math.cos(a), -.17)), (.052 * math.sin(a + .5), .02 - .050 * math.cos(a + .5), 1.675), (.036 * math.sin(a + .8), .028 - .034 * math.cos(a + .8), 1.60)], .013, 'red' if i in (1, 4) else 'wire', 5)
    for x0, x1, z, m in ((-.10, -.13, 1.16, 'wire'), (-.03, -.02, .92, 'wire'), (.04, .07, 1.28, 'red'), (.10, .10, 1.02, 'wire')): tube(bend([X @ Vector((x0, .195, -.03)), (x0 * 1.1, .275, 1.76), (x1, .20, 1.50), (x1 * 1.1, .150, z + .12), (x1, .155, z)]), .0105, m, 5); box((x1, .155, z - .018), (.024, .018, .045), 'dark')
    return dict(face=((0, -.05, 1.85), 1.50, -28, 4), detail=((0, .08, 1.74), 1.9, 142, 10), mood=(0, 0, 1.79), away=2.25, top=2.10)

# ---- 2. a porcelain head with no eyes and no mouth, one crack, and fingers that are too long
def crack(up):
    M.update(bone=mat('bone', 'aa9d7e', .55, .009, 9, (1, 1, .45)), robe=mat('robe', '3f2a28', .6, streak=(1, 1, .25)), trim=mat('trim', '2a1a19', .5), dark=mat('dark', '120c0c', .3), brass=mat('brass', '9a7a3c', .5), nail=mat('nail', '4a2a26', .4), heat=glow('heat', 'd41a08', 2.6), ember=glow('ember', '7a0a04', 1.1))
    N = 14; rows = [(.13, .235, .200, .02), (.45, .205, .170, .02), (.80, .172, .140, .02), (1.08, .138, .112, .02), (1.32, .160, .115, .02), (1.50, .178, .100, .035), (1.58, .120, .082, .045), (1.61, .075, .070, .048)]; f = solid(rows, N); rag = [.02, -.05, .04, -.02, .06, -.06, .00, .05, -.04, .03, -.05, .05, -.03, .02]
    loft([[f(360 * (i + .5) / N, r[0], (.016 if i % 2 else -.012) * max(0, 1 - r[0])) + Vector((0, 0, rag[i] if j == 0 else 0)) for i in range(N)] for j, r in enumerate(rows)], 'robe', (False, True)); loft([[f(360 * (i + .5) / N, z, -.012) for i in range(N)] for z in (.20, .60)], 'dark', (True, True))
    for sx in (-1, 1): shoe(sx * .085, 'trim', .25, .042, .07); tube([(sx * .085, .03, .30), (sx * .085, .03, .06)], .034, 'dark', 6)
    patch(f, [(1.56, -7, 7, .010), (1.32, -6, 6, .010), (1.08, -6, 6, .010), (.80, -5, 5, .010), (.45, -5, 5, .010), (.16, -5, 5, .010)], 'trim')
    for i in range(9): c = f(0, 1.52 - i * .085, .012); box(c, (.019, .012, .019), 'brass')
    skin([(1.055, .150, .122, .02), (1.095, .150, .122, .02)], 'trim', N); loft([[f(a, 1.56, .012) for a in range(16, 345, 25)], [Vector((.118 * math.sin(math.radians(a)), .048 - .108 * math.cos(math.radians(a)), 1.695 - .060 * math.cos(math.radians(a)))) for a in range(16, 345, 25)]], 'robe', closed=False)
    for sx in (-1, 1): patch(f, [(1.585, sx * 40, sx * 100, .016), (1.50, sx * 34, sx * 96, .020), (1.42, sx * 48, sx * 88, .016)], 'trim')
    for sx in (-1, 1):
        W, d, th, pa = arm(sx, up, (.170, .035, 1.485), .31, .30, (.066, .050, .046, .054, .070), 'robe'); tube([W - d * .012, W + d * .014], .073, 'trim', 7, caps=(False, True)); tube([W, W + d * .05], .022, 'bone', 5); hush = up == 2 and sx > 0; hand(W + d * .045, d, th, pa, 'bone', 1.05, 3.0, .82, .42, 'nail', (.06, 2.6, 2.7, 2.8) if hush else None)
    tube([(0, .05, 1.56), (0, .035, 1.72)], .044, 'bone', 7)
    H = [(1.655, .030, .034, -.030), (1.668, .050, .056, -.020), (1.700, .069, .078, -.004), (1.750, .087, .096, .010), (1.810, .099, .107, .018), (1.870, .104, .111, .022), (1.930, .099, .107, .026), (1.975, .080, .088, .030), (2.005, .050, .056, .032), (2.016, .018, .020, .032)]; g = solid(H)
    nose = lambda a, z: .021 * math.exp(-(a / 9) ** 2 - ((z - 1.795) / .032) ** 2) - .015 * (math.exp(-((a - 27) / 13) ** 2 - ((z - 1.835) / .022) ** 2) + math.exp(-((a + 27) / 13) ** 2 - ((z - 1.835) / .022) ** 2)); s = lambda a, z, off=0: g(a, z, off + nose((a + 180) % 360 - 180, z)); K = 24
    loft([[s(360 * i / K, z) for i in range(K)] for z in (1.655, 1.668, 1.700, 1.735, 1.765, 1.795, 1.820, 1.845, 1.870, 1.930, 1.975, 2.005, 2.016)], 'bone', smooth=80)
    main = [(10, 1.998, .15), (13, 1.976, .45), (10, 1.958, .35), (17, 1.930, .7), (15, 1.912, .5), (24, 1.884, 1.0), (22, 1.862, 1.5), (27, 1.838, 1.5), (21, 1.812, .9), (23, 1.790, .5), (16, 1.764, .7), (18, 1.744, .4), (11, 1.716, .5), (13, 1.700, .3), (8, 1.676, .1)]
    twigs = [[(17, 1.930, .4), (29, 1.938, .35), (38, 1.930, .3), (52, 1.940, .1)], [(24, 1.884, .4), (40, 1.882, .4), (51, 1.866, .3), (64, 1.870, .25), (78, 1.856, .1)], [(22, 1.862, .4), (9, 1.868, .35), (-3, 1.858, .25), (-14, 1.864, .1)], [(21, 1.812, .4), (33, 1.800, .3), (41, 1.782, .1)], [(16, 1.764, .4), (3, 1.754, .3), (-8, 1.760, .1)], [(11, 1.716, .3), (24, 1.706, .1)]]
    for line in [main, *twigs]: dense = [tuple(a[k] + (b[k] - a[k]) * t for k in range(3)) for a, b in zip(line, line[1:]) for t in (0, .5)] + [line[-1]]; ribbon(s, dense, 4.4, .003, 'dark'); ribbon(s, dense, 1.5, .0045, 'heat')
    face([s(a, z, .004) for a, z in ((18, 1.866), (30, 1.878), (43, 1.868), (45, 1.842), (34, 1.818), (22, 1.826))], 'dark'); face([s(a, z, .0055) for a, z in ((29, 1.852), (35, 1.853), (36, 1.842), (30, 1.838))], 'ember')         # a piece is missing where an eye would be
    return dict(face=((0, 0, 1.83), 1.15, 20, 2), detail=((.24, -.03, .72), 1.35, 32, 6), mood=(0, 0, 1.73), away=2.12, top=2.02)

# ---- 3. a welded metal mask with one round window, and hoses down into a long coat
def operator(up):
    rnd = np.random.default_rng(9); n = 40; y, x = np.mgrid[0:n, 0:n]; u, v = (x - n / 2 + .5) / (n / 2), (y - n / 2 + .5) / (n / 2); r = np.hypot(u, v)
    fog = np.clip(.62 - .38 * r + .14 * rnd.random((n, n)) - .12 * v, 0, 1); px = np.dstack([fog * 1.05, fog * .74, fog * .26])
    for c, a, w_, top in ((-.46, 1.1, .085, -.35), (-.10, 2.3, .11, -.62), (.34, .2, .09, -.20)): px[(abs(u - c - .13 * np.sin(v * 5 + a)) < w_ * (.45 + .55 * np.clip((v - top) * 1.6, 0, 1))) & (v > top)] *= .16      # something long moves in there
    eye = np.hypot((u - .16) / 1.35, v + .28); px[eye < .20] = (.93, .86, .60); px[eye < .085] = (.05, .03, .02); px[(r > .93)] *= .25; px[(abs(u + v * .8 + .62) < .05) & (r < .9)] += .16
    M.update(coat=mat('coat', '3f3d2c', .6, streak=(1, 1, .3)), flap=mat('flap', '2f2d20', .55, streak=(1, 1, .3)), iron=mat('iron', '5f5b50', .65, scale=11), rust=mat('rust', '5f3822', .65, scale=12), hose=mat('hose', '26251f', .4), ring=mat('ring', '7d6330', .6), glove=mat('glove', '4a3a2c', .5), boot=mat('boot', '231d18', .4), glass=picture('glass', np.clip(px, 0, 1), 1.15), dark=mat('dark', '14130f', .3), red=glow('red', 'ff3a1a', 2))
    for sx in (-1, 1): tube([(sx * .115, .02, .55), (sx * .118, .015, .30), (sx * .118, .03, .08)], [.082, .076, .080], 'boot', 7); shoe(sx * .120, 'boot', .32, .064, .10); tube([(sx * .118, .015, .33), (sx * .118, .015, .29)], .088, 'dark', 7)
    N = 12; rows = [(.30, .285, .215, .02), (.62, .260, .195, .02), (.98, .230, .170, .02), (1.10, .222, .165, .02), (1.35, .262, .178, .02), (1.49, .262, .150, .03), (1.57, .165, .120, .035), (1.60, .110, .100, .035)]; f = skin(rows, 'coat', N, caps=(False, True)); loft([[f(360 * (i + .5) / N, z, -.012) for i in range(N)] for z in (.36, .8)], 'dark')
    patch(f, [(1.50, -4, 14, .010), (1.10, -4, 14, .012), (.62, -5, 14, .012), (.31, -5, 15, .012)], 'flap'); skin([(1.055, .236, .180, .02), (1.105, .236, .180, .02)], 'boot', N); box(f(0, 1.08, .022), (.070, .018, .056), 'ring'); box(f(0, 1.08, .028), (.044, .018, .030), 'boot')
    for sx in (-1, 1):
        patch(f, [(.90, sx * 36, sx * 78, .012), (.87, sx * 36, sx * 78, .020), (.74, sx * 36, sx * 78, .014)], 'flap'); strap = [f(sx * 30, z, .014) for z in (1.52, 1.40, 1.24, 1.10)] ; tube(strap, .017, 'boot', 4, .4, smooth=0); tube([f(sx * 150, z, .012) for z in (1.52, 1.40, 1.24, 1.10)], .017, 'boot', 4, .4, smooth=0)
        W, d, th, pa = arm(sx, up, (.250, .03, 1.455), .30, .27, (.092, .078, .068, .064, .066), 'coat', 8); tube([W - d * .05, W - d * .02, W + d * .02], [.074, .074, .058], 'glove', 8); hand(W + d * .025, d, th, pa, 'glove', 1.28, .92, 1.45, .55)
    # the gauge box: one big pressure gauge, a small one and a level tube, all different, so they never look like a pair of eyes
    B = f(0, 1.29, .0); box((-.005, B.y - .035, 1.300), (.205, .075, .160), 'iron'); D = B.y - .075
    def gauge(name, x, z, R, n, marks, danger, needle):    # angles go clockwise from the top; danger: where the red part starts
        v, u = np.mgrid[0:n, 0:n]; u, v = (u - n / 2 + .5) / (n / 2), (v - n / 2 + .5) / (n / 2); r = np.hypot(u, v); a = np.degrees(np.arctan2(u, -v)); px = np.full((n, n, 3), (.74, .70, .56)) - .12 * rnd.random((n, n, 1))
        px[(r > .66) & (r < .92) & (a > danger) & (a < 138)] = (.80, .13, .06)
        for m in np.linspace(-130, 130, marks): px[(abs(u * math.cos(math.radians(m)) + v * math.sin(math.radians(m))) < 1.1 / n) & (u * math.sin(math.radians(m)) - v * math.cos(math.radians(m)) > .60) & (r < .92)] = (.07, .06, .05)
        s, c = math.sin(math.radians(needle)), math.cos(math.radians(needle)); px[(abs(u * c + v * s) < 1.9 / n) & (u * s - v * c > -.25) & (r < .74)] = (.04, .035, .03); px[r < .16] = (.04, .035, .03)
        M[name] = picture(name, np.clip(px, 0, 1), .02, True); tube([(x, D + .004, z), (x, D - .016, z)], R, 'ring', 12, up=(0, 0, 1), smooth=0); q = R * .84; face([(x + q * math.sin(2 * math.pi * k / 12), D - .0165, z + q * math.cos(2 * math.pi * k / 12)) for k in range(12)], name, lambda p: ((p.x - x) / (2 * q) + .5, (p.z - z) / (2 * q) + .5))
    gauge('big', .032, 1.312, .056, 30, 9, 70, 96); gauge('small', -.066, 1.268, .026, 14, 5, 200, -52)
    tube([(.032, D - .004, 1.362), (.032, D - .004, 1.392)], .009, 'ring', 6); tube([(-.078, D - .006, 1.305), (-.078, D - .006, 1.368)], .0085, 'dark', 6); tube([(-.078, D - .009, 1.308), (-.078, D - .009, 1.334)], .0075, 'red', 6); [box((-.078, D - .006, z), (.024, .018, .008), 'ring') for z in (1.303, 1.370)]
    box((-.046, D - .004, 1.352), (.016, .014, .016), 'dark'); box((-.046, D - .014, 1.356), (.006, .018, .007), 'ring'); box((.022, D - .004, 1.236), (.090, .006, .016), 'boot')
    # the mask: a bucket of welded plates, flat in front
    Z = [(1.600, .118, .128, .000), (1.625, .140, .150, -.004), (1.72, .152, .166, -.006), (1.86, .150, .162, -.004), (1.945, .122, .130, .004), (1.975, .070, .076, .010)]; h = solid(Z); P8 = (22.5, 52, 90, 128, 157.5, 202.5, 232, 270, 308, 337.5); loft([[h(a, r[0]) for a in P8] for r in Z], 'iron', smooth=0)
    for z in (1.628, 1.878): loft([[h(a, z + k, o) for a in P8] for k, o in ((-.012, 0), (-.012, .010), (.012, .010), (.012, 0))], 'rust', (False, False)); [box(h(a, z, .014), (.013, .013, .013), 'ring') for a in (30, 60, 90, 120, 150, 210, 240, 270, 300, 330)]
    box((0, .01, 1.975), (.050, .20, .035), 'rust', taper=.8); cy, cz = -.150, 1.768; disc = lambda R, y, k=12: [Vector((R * math.cos(2 * math.pi * i / k), y, cz + R * math.sin(2 * math.pi * i / k))) for i in range(k)]
    loft([disc(.112, cy + .02), disc(.112, cy - .026), disc(.104, cy - .038), disc(.086, cy - .038), disc(.082, cy - .016)], 'ring', (False, False)); face(disc(.086, cy - .018), 'glass', lambda p: (.5 + p.x / .172, .5 + (p.z - cz) / .172))
    for i in range(6): a = math.radians(30 + 60 * i); box((.097 * math.cos(a), cy - .042, cz + .097 * math.sin(a)), (.017, .014, .017), 'iron')
    for sx in (-1, 1):                               # hoses: jaw to chest box, and back of the head to the tank
        tube([(sx * .10, -.13, 1.665), (sx * .115, -.165, 1.665)], .034, 'rust', 8, up=(0, 0, 1)); pts = bend([(sx * .112, -.160, 1.660), (sx * .145, -.235, 1.600), (sx * .145, -.255, 1.480), (sx * .080, -.205, 1.318)]); tube(pts, .026, 'hose', 7)
        for a, b in list(zip(pts, pts[1:]))[1::2]: m = (Vector(a) + Vector(b)) / 2; t = (Vector(b) - Vector(a)).normalized() * .009; tube([m - t, m + t], .031, 'dark', 7)
        tube(bend([(sx * .085, .135, 1.74), (sx * .115, .250, 1.70), (sx * .110, .300, 1.58), (sx * .070, .275, 1.45)]), .024, 'hose', 7)
    for sx in (-1, 1): tube([(sx * .070, .265, 1.02), (sx * .070, .265, 1.05), (sx * .070, .265, 1.40), (sx * .070, .265, 1.46)], [.045, .066, .066, .030], 'rust', 8, smooth=30)
    for z in (1.12, 1.33): box((0, .262, z), (.285, .150, .026), 'iron')
    return dict(face=((0, -.06, 1.76), 1.5, 24, 3), detail=((0, .14, 1.46), 2.3, 146, 12), mood=(0, 0, 1.63), away=2.34, top=2.00)

# ---- 4. a broken slate for a head; the face is written on it in chalk: sigma, pi and a join
def chalk(up):
    rnd = np.random.default_rng(12); w, h = 72, 100; y, x = np.mgrid[0:h, 0:w]; u, v = (x + .5) / w, (y + .5) / h; X0, X1, Z0, Z1 = -.20, .20, -.27, .29
    def line(pts, r, rough=.35):                     # chalk strokes: distance to each piece, broken up by grain
        d = np.full((h, w), 9.)
        for a, b in zip(pts, pts[1:]): ax, ay, bx, by = a[0] * w, a[1] * h, b[0] * w, b[1] * h; q = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 + 1e-6), 0, 1); d = np.minimum(d, np.hypot(x - ax - q * (bx - ax), y - ay - q * (by - ay)))
        return (d < r + rnd.normal(0, rough, (h, w))) * 1.
    ring = lambda cx, cy, rx, ry, a0=0, a1=6.4: [(cx + rx * math.cos(a), cy + ry * math.sin(a)) for a in np.linspace(a0, a1, 22)]
    soft = lambda a, k: np.mean([np.roll(np.roll(a, i, 1), j, 0) for i in range(-k, k + 1) for j in (-1, 0, 1)], 0)
    old = sum(line([(.08, z), (.92, z + .02)], .1, .8) * (rnd.random((h, w)) < .34) for z in (.10, .17, .55, .62, .87, .93))      # half wiped writing
    hole = lambda cx, cy, rx, ry: np.exp(-(((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2) ** 3)
    sig = np.maximum(line(ring(.30, .36, .115, .085), 1.9), line([(.27, .272), (.47, .262)], 1.7)); pi = np.maximum.reduce([line([(.54, .285), (.86, .275)], 1.9), line([(.62, .285), (.60, .47)], 1.5), line([(.77, .285), (.79, .52), (.785, .60)], 1.4)]); join = np.maximum.reduce([line([(.24, .68), (.24, .82), (.76, .69), (.76, .83), (.24, .68)], 1.6)])
    dust = soft(np.maximum.reduce([sig, pi, join]), 6); lum = .060 + .045 * rnd.random((h, w)) + .06 * soft(rnd.random((h, w)) > .6, 3) + .10 * old + .30 * dust
    lum *= 1 - .85 * np.maximum.reduce([hole(.30, .36, .085, .062), hole(.695, .39, .075, .085)]); lum = np.maximum(lum, .80 * np.maximum.reduce([sig, pi, join]) * (.55 + .5 * rnd.random((h, w))))
    crackle = np.maximum(line([(.98, .12), (.80, .20), (.74, .27), (.50, .47), (.44, .60), (.20, .74), (.02, .80)], .5, .2), line([(.50, .47), (.62, .58), (.60, .70), (.70, .98)], .3, .2)); lum = np.where(crackle > 0, .012, lum); px = np.clip(np.dstack([lum * .95, lum * 1.02, lum * 1.04]), 0, 1)
    M.update(coat=mat('coat', '4a5052', .6, streak=(1, 1, .3)), flap=mat('flap', '343a3d', .5, streak=(1, 1, .3)), vest=mat('vest', '3a2f27', .55), shirt=mat('shirt', '84806f', .6), pants=mat('pants', '2c2d2c', .5, streak=(1, 1, .3)), shoe=mat('shoe', '1f1a17', .4), slate=mat('slate', '3b4143', .6), wood=mat('wood', '6b4e33', .6, streak=(1, 1, .2)), hand=mat('hand', '948f82', .55), dust=mat('dust', 'c9c5b6', .35), dark=mat('dark', '101213', .3), face=picture('face', px, .22, True))
    for sx in (-1, 1): tube([(sx * .070, .04, 1.02), (sx * .078, .015, .80), (sx * .080, -.02, .56), (sx * .080, .02, .30), (sx * .082, .02, .06)], [.070, .064, .048, .050, .052], 'pants', 7); shoe(sx * .084, 'shoe', .30, .042)
    N = 12; rows = [(.60, .205, .165, .030), (.85, .175, .145, .025), (1.08, .142, .115, .025), (1.30, .160, .118, .020), (1.46, .176, .118, .000), (1.55, .120, .098, -.030), (1.585, .070, .070, -.045)]; f = skin(rows, 'coat', N, caps=(False, True)); loft([[f(360 * (i + .5) / N, z, -.012) for i in range(N)] for z in (.64, .90)], 'dark')
    patch(f, [(1.55, -34, 34, .008), (1.40, -20, 20, .008), (1.10, -15, 15, .008), (.96, -4, 4, .008)], 'vest'); patch(f, [(1.575, -30, 30, .012), (1.50, -14, 14, .013), (1.40, -3, 3, .012)], 'shirt'); patch(f, [(.96, -2, 2, .006), (.62, -14, 14, .006)], 'dark')
    for i in range(5): box(f(0, 1.36 - i * .075, .016), (.016, .012, .016), 'wood')
    for sx in (-1, 1): patch(f, [(1.56, sx * 34, sx * 74, .014), (1.44, sx * 20, sx * 58, .014), (1.30, sx * 17, sx * 40, .012), (1.06, sx * 13, sx * 20, .009)], 'flap'); patch(f, [(.98, sx * 40, sx * 84, .010), (.955, sx * 40, sx * 84, .018), (.82, sx * 40, sx * 84, .012)], 'flap')
    patch(f, [(1.30, 44, 70, .010), (1.235, 44, 70, .012)], 'flap')
    for k, z in ((48, .045), (56, .062), (64, .036)): box(f(k, 1.30 + z / 2, .012), (.014, .014, z), 'dust')
    for sx in (-1, 1):
        W, d, th, pa = arm(sx, up, (.176, .005, 1.455), .37, .37, (.064, .050, .045, .050, .062), 'coat'); tube([W - d * .055, W + d * .004], [.060, .066], 'dust', 7, caps=(False, True)); tube([W, W + d * .06], .022, 'hand', 5); hand(W + d * .05, d, th, pa, 'hand', 1.12, 1.9, .95, .40, 'dust')
        if up == 2 and sx > 0:
            M['spark'] = glow('spark', 'dfeaec', 1.1); tip = W + d * .235 + pa * .045; tube([tip - d * .05 + pa * .01, tip + d * .055 + pa * .02], .0085, 'dust', 5); O = tip + d * .055 + pa * .02; q = lambda a, b: O + Vector((a, 0, b)); [tube([q(*u), q(*v)], .0065, 'spark', 3) for u, v in (((0, 0), (.005, .13)), ((.005, .13), (.18, .005)), ((.18, .005), (.175, .135)), ((.175, .135), (0, 0)))]
    T = Matrix.Translation((.0, -.085, 1.905)) @ Matrix.Rotation(math.radians(-6), 4, 'Y') @ Matrix.Rotation(math.radians(7), 4, 'X')      # the slate, hung on two easel posts
    edge = [(-.185, -.215), (-.110, -.262), (.030, -.250), (.125, -.268), (.182, -.190), (.170, -.060), (.196, .060), (.186, .150), (.105, .185), (.090, .262), (-.030, .286), (-.150, .262), (-.196, .160), (-.176, .020), (-.197, -.090)]; ring_ = lambda y, k=1: [T @ Vector((a * k, y, b * k)) for a, b in edge]
    loft([ring_(-.018, .985), ring_(-.012), ring_(.022), ring_(.030, .97)], 'slate', (False, True)); Ti = T.inverted(); face(ring_(-.0185, .985), 'face', lambda p: (((Ti @ p).x - X0) / (X1 - X0), ((Ti @ p).z - Z0) / (Z1 - Z0)))
    for sx in (-1, 1): tube([T @ Vector((sx * .060, .046, .20)), T @ Vector((sx * .062, .046, -.26)), (sx * .045, -.045, 1.50)], .017, 'wood', 4)
    for z in (-.16, .10): box((0, .046, z), (.24, .026, .034), 'wood', T)
    for a, b, k in ((.215, .235, .042), (.245, .165, .026), (.165, .305, .022)): box((a, -.005, b), (k, .030, k * .8), 'slate', T @ Matrix.Rotation(.0, 4, 'Y'), .6)                        # chips that never fell down
    return dict(face=((0, -.08, 1.88), 1.45, 16, 1), detail=((.24, -.06, .82), 1.25, 34, 5), mood=(0, -.1, 1.84), away=2.50, top=2.20)

# ---- 5. a head of wound string with a diamond hole, and four arms that pull the threads of a diagram
def string(up):
    M.update(twine=mat('twine', '94835a', .55, .008, 14, (1, 1, 2.2)), deep=mat('deep', '4a3f29', .5, .008), coat=mat('coat', '3d3a26', .6, streak=(1, 1, .3)), vest=mat('vest', '4b3a22', .6, streak=(1, 1, .3)), apron=mat('apron', '5d5436', .65, scale=7), pants=mat('pants', '26241b', .5), shoe=mat('shoe', '1c1813', .4), hand=mat('hand', '9a8c68', .55), wood=mat('wood', '8a7448', .6, streak=(1, 1, 3)), dark=mat('dark', '0b0a07', .3), pin=mat('pin', 'b3ab93', .3), red=mat('red', '8a1f16', .3, scale=20))
    for sx in (-1, 1): tube([(sx * .072, .02, 1.00), (sx * .082, .01, .76), (sx * .090, -.02, .52), (sx * .088, .02, .28), (sx * .092, .02, .06)], [.072, .060, .044, .046, .048], 'pants', 7); shoe(sx * .094, 'shoe', .30, .042)
    N = 10; rows = [(.90, .150, .115, .02), (1.02, .128, .098, .02), (1.16, .118, .090, .018), (1.34, .150, .104, .012), (1.50, .170, .104, .005), (1.58, .110, .080, .000), (1.61, .060, .058, -.002)]; f = skin(rows, 'vest', N)
    patch(f, [(1.44, -26, 26, .010), (1.20, -34, 34, .010), (1.02, -46, 46, .012), (.90, -58, 58, .014)], 'apron'); g = solid([(.40, .165, .120, .0), (.62, .165, .122, .008), (.92, .152, .118, .018)]); rag = (.03, -.03, .05, -.04, .02); loft([[g(a, z, .012) + Vector((0, 0, rag[i] if z == .40 else 0)) for i, a in enumerate((-62, -31, 0, 31, 62))] for z in (.40, .62, .915)], 'apron', closed=False)
    skin([(1.005, .136, .106, .02), (1.030, .136, .106, .02)], 'red', N); [tube([f(sx * 26, 1.44, .012), f(sx * 38, 1.55, .012), f(sx * 60, 1.60, .010)], .010, 'red', 4) for sx in (-1, 1)]
    for k, z in ((-30, 1.33), (-18, 1.36), (22, 1.30), (34, 1.34)): c = f(k, z, .012); tube([c, c + Vector((.004, -.050, .018))], .0035, 'pin', 3)
    # the head: rows of thread, each a little tilted, around something black
    H = [(-.170, .040), (-.150, .066), (-.110, .092), (-.050, .112), (.020, .120), (.085, .112), (.130, .088), (.160, .050), (.170, .015)]; T = Matrix.Translation((0, -.030, 1.850)) @ Matrix.Rotation(math.radians(9), 4, 'Y') @ Matrix.Rotation(math.radians(8), 4, 'X'); R = lambda z: next(a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]) for a, b in zip(H, H[1:]) if a[0] <= z <= b[0]); K = 14; rg = random.Random(6); C = 11
    zs = np.linspace(-.166, .166, 15); loft([[T @ Vector(((R(z) - .004) * math.sin(2 * math.pi * i / K), -(R(z) - .004) * 1.06 * math.cos(2 * math.pi * i / K), z)) for i in range(K)] for z in zs[::2]], 'deep')
    gap = lambda a, z: abs(a) / 44 + abs(z - .012) / .098      # the diamond: no thread inside 1
    for j, z in enumerate(np.linspace(-.150, .150, 15)):
        tilt, ph = rg.uniform(.004, .018), rg.uniform(0, 6.28); P = []
        for i in range(C * 2 + 1):
            a = -180 + 360 * i / (C * 2); zz = max(-.165, min(.165, z + tilt * math.sin(math.radians(a) + ph))); open_ = gap(a, zz) < 1
            if open_:
                if len(P) > 1: tube(P, .0125, 'twine' if j % 4 else 'deep', 3, up=(0, 0, 1))
                P = []; continue
            q = R(zz) + .004; P.append(T @ Vector((q * math.sin(math.radians(a)), -q * 1.06 * math.cos(math.radians(a)), zz)))
        if len(P) > 1: tube(P, .0125, 'twine' if j % 4 else 'deep', 3, up=(0, 0, 1))
    at = lambda a, z, o: T @ Vector(((R(z) + o) * math.sin(math.radians(a)), -(R(z) + o) * 1.06 * math.cos(math.radians(a)), z)); rim = [(0, -.090), (22, -.038), (44, .012), (22, .062), (0, .114), (-22, .062), (-44, .012), (-22, -.038)]; [face([at(0, .012, .006), at(*p, .003), at(*q, .003)], 'dark') for p, q in zip(rim, rim[1:] + rim[:1])]
    tube([at(a, z, .014) for a, z in ((0, -.092), (23, -.040), (46, .012), (23, .064), (0, .116), (-23, .064), (-46, .012), (-23, -.040), (0, -.092))], .0075, 'red', 4, up=(0, 0, 1))
    for k in range(4): a = 90 * k + 40; tube([at(a + d, z, .016) for d, z in ((0, -.13), (18, -.05), (30, .04), (44, .13))], .007, 'twine', 3, up=(0, 0, 1))
    tube([(0, 0, 1.58), (0, -.010, 1.72)], .046, 'twine', 7); [loft([[(.052 * math.cos(2 * math.pi * i / 8), -.004 + .052 * math.sin(2 * math.pi * i / 8), z + k) for i in range(8)] for k in (-.008, .008)], 'deep') for z in (1.615, 1.645, 1.675)]
    ends = []; ways = {0: ((.52, -.16, -.84), (.20, -.62, .74)), 1: ((.96, -.02, -.10), (.80, -.10, .28)), 2: ((.80, -.28, -.52), (.10, -.66, .60))}
    for sx in (-1, 1):
        for low in (0, 1):
            W, d, th, pa = arm(sx, up, (.166 - .020 * low, .01 + .02 * low, 1.485 - .185 * low), .33, .33, [x * (1 - .12 * low) for x in (.056, .043, .037, .034, .036)], 'coat', 6, ways[int(up)] if low else None); tube([W - d * .02, W + d * .012], .042, 'red', 6); tube([W, W + d * .05], .019, 'hand', 5); hand(W + d * .042, d, th, pa, 'hand', .98, 1.75, .80, .45); ends.append((sx, low, W + d * .20 + pa * .05))
    def tag(c, kind, k=1):                           # the pieces of a diagram: box, diamond, oval
        n, pts = Vector((0, -1, 0)), dict(box=((-.062, -.036), (.062, -.036), (.062, .036), (-.062, .036)), diamond=((0, -.056), (.076, 0), (0, .056), (-.076, 0)), oval=[(.058 * math.cos(t), .034 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 11)[:-1]])[kind]; q = lambda o, m: [Vector(c) + Vector((a * k * m, o, b * k * m)) for a, b in pts]; loft([q(-.008, 1), q(.008, 1)], 'wood'); face(q(-.0095, .74), 'dark'); face(q(-.0105, .62), 'wood')
    mouth = at(0, -.05, .004); E = {(a, b): c for a, b, c in ends}; thread = lambda a, b, sag=.05, r=.0048: tube(bend([a, (Vector(a) + Vector(b)) / 2 + Vector((0, 0, -sag)), b], 4), r, 'red', 3)
    for sx in (-1, 1): thread(mouth, E[(sx, 1)], .06)
    if int(up) == 2:
        thread(E[(-1, 1)], E[(1, 1)], .10); thread(E[(-1, 0)], E[(-1, 1)], .02); thread(E[(1, 0)], E[(1, 1)], .02); m = (E[(-1, 1)] + E[(1, 1)]) / 2; tag(m + Vector((0, -.01, -.125)), 'diamond', 1.15)
        for sx, kind in ((-1, 'box'), (1, 'oval')): a = E[(sx, 0)]; b = a + Vector((sx * .10, .02, -.22)); thread(a, b, 0); tag(b, kind, 1.05); thread(a, a + Vector((sx * .10, .15, .55)), 0)
    else:
        for sx, kind, kind2 in ((-1, 'box', 'oval'), (1, 'diamond', 'box')): a = E[(sx, 1)]; b = a + Vector((sx * (.015 if not up else -.03), 0, -.26)); c = b + Vector((sx * .02, 0, -.24)); thread(a, b, 0); tag(b, kind); thread(b + Vector((0, 0, -.045)), c, 0); tag(c, kind2, .85)
    return dict(face=((0, -.05, 1.83), 1.30, 14, 2), detail=((.30, -.12, 1.12), 1.30, 24, 3), mood=(0, -.1, 1.69), away=2.55, top=2.03)

# ---- pictures
def reset():
    global scene; bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; M.clear(); r = scene.render; r.engine = 'CYCLES'; r.film_transparent = True; r.image_settings.color_mode = 'RGBA'; r.resolution_percentage = 100; r.threads_mode = 'FIXED'; r.threads = 2
    c = scene.cycles; c.samples = A.samples; c.use_denoising = False; c.max_bounces = 3; c.pixel_filter_type = 'BOX'; r.filter_size = 1; c.filter_width = .01 if hasattr(c, 'filter_width') else 0; scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new('w'); scene.world.use_nodes = True
def look(o, to): o.rotation_euler = (Vector(to) - o.location).to_track_quat('-Z', 'Y').to_euler()
def lamp(at, to, watts, size, col=(1, 1, 1)): d = bpy.data.lights.new('l', 'AREA'); d.energy = watts; d.size = size; d.color = col; o = bpy.data.objects.new('l', d); scene.collection.objects.link(o); o.location = at; look(o, to); return o
def room():
    M.update(wall=mat('wall', '1f1d1a', .8, .012, 5), cable=mat('cable', '2c2c2a', .4), prop=mat('prop', '2b2822', .7, .010, 7), hole=mat('hole', '060606', .2)); face([(-3, 1.1, 0), (3, 1.1, 0), (3, 1.1, 3.2), (-3, 1.1, 3.2)], 'wall'); g = random.Random(5); rnd = np.random.default_rng(3); tilt = lambda x, y, z, a: Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Y')
    def cables(n, lo, hi):
        for i in range(n): x, z = g.uniform(-2.2, -1.5), g.uniform(lo, hi); e = g.uniform(lo, hi); tube(bend([(x, .75, z), (g.uniform(-.7, .7), .65, min(z, e) - g.uniform(.10, .55)), (g.uniform(1.6, 2.4), .75, e), (3.4, .75, e + .2)], 7), g.uniform(.009, .024), 'cable', 5)
    if A.who == 'screen':                             # a wall of dead monitors, a few still awake
        px = np.zeros((14, 18, 3)); px[2::2, 2:15] = (rnd.random((6, 13)) > .45)[..., None] * np.array((.20, .55, .30)); M['on'] = picture('on', px, .55)
        for x, z, a, on in ((-1.02, 1.42, .05, 1), (-.98, 1.86, -.06, 0), (-.55, 1.50, .03, 0), (-1.0, 2.28, .10, 1), (.62, 2.18, -.10, 0), (1.02, 1.80, .05, 1), (.98, 1.38, -.04, 0), (.60, 1.52, .08, 1), (-.42, 2.24, .04, 0)): X = tilt(x, .85, z, a); box((0, 0, 0), (.40, .30, .36), 'prop', X); q = [X @ Vector(p) for p in ((-.15, -.153, -.10), (.15, -.153, -.10), (.15, -.153, .13), (-.15, -.153, .13))]; face(q, 'on' if on else 'hole', lambda p, X=X: (((X.inverted() @ p).x + .15) / .30, ((X.inverted() @ p).z + .10) / .23))
        cables(5, 2.0, 2.6)
    elif A.who == 'operator':                         # pipes, flanges and one warning lamp
        for x, r_ in ((-1.05, .085), (-.74, .05), (-.58, .035), (.66, .06), (.92, .095), (1.20, .04)): tube([(x, .85, .6), (x, .85, 3)], r_, 'prop', 8); [tube([(x, .85, z - .02), (x, .85, z + .02)], r_ * 1.45, 'prop', 8) for z in (1.34 + x * .2, 1.98 - x * .1)]
        for z, r_ in ((2.18, .06), (1.44, .035)): tube([(-3, .72, z), (3, .72, z)], r_, 'prop', 8, up=(0, 0, 1))
        M['lampr'] = glow('lampr', 'ff2a12', 3); box((-.86, .60, 1.92), (.05, .05, .07), 'lampr'); cables(3, 2.0, 2.5)
    elif A.who == 'chalk':                            # a board full of half wiped work
        px = np.full((90, 150, 3), .10) + rnd.random((90, 150, 1)) * .05
        for row in range(6, 86, 9):
            x = 5 + rnd.integers(0, 12)
            while x < 142 and rnd.random() > .04: w_ = int(rnd.integers(2, 9)); shape = rnd.random((6, w_)) > .52; px[row:row + 6, x:x + w_][shape] = .34 + .22 * rnd.random(); x += w_ + int(rnd.integers(1, 4))
        px[30:62, 40:110] = px[30:62, 40:110] * .45 + .07; M['board'] = picture('board', px * .50, .02, True); face([(-1.25, .9, 1.25), (1.25, .9, 1.25), (1.25, .9, 2.45), (-1.25, .9, 2.45)], 'board', lambda p: ((p.x + 1.25) / 2.5, (p.z - 1.25) / 1.2)); [box((0, .88, z), (2.6, .05, .06), 'prop') for z in (1.22, 2.48)]
    elif A.who == 'string':                           # threads from the ceiling with old diagrams on them
        for i in range(26):
            x, y = g.uniform(-1.35, 1.35), g.uniform(.35, .95); z = g.uniform(1.25, 2.15); tube([(x, y, 3), (x + g.uniform(-.05, .05), y, z)], .0045, 'cable' if i % 3 else 'red', 3); X = tilt(x, y, z, g.uniform(-.25, .25) + (math.pi / 4 if i % 3 == 0 else 0)); box((0, 0, 0), (.10, .014, .10) if i % 3 == 0 else (.15, .014, .085), 'prop', X); box((0, -.004, 0), (.075, .014, .075) if i % 3 == 0 else (.12, .014, .058), 'hole', X)
    else:                                             # older faces, all broken
        for x, z, a, k in ((-1.0, 2.12, .15, 1), (-.60, 2.22, -.12, .85), (-1.05, 1.66, -.10, .95), (.58, 2.20, .10, .9), (.98, 2.05, -.18, 1.05), (1.06, 1.60, .12, .9), (-.62, 1.74, .22, .8)):
            X = tilt(x, .98, z, a); n = 14; cut = g.randrange(n); out = [((1 if (i - cut) % n > 2 else .45) * k * .115 * math.sin(2 * math.pi * i / n), (1 if (i - cut) % n > 2 else .45) * k * .165 * math.cos(2 * math.pi * i / n)) for i in range(n)]
            loft([[X @ Vector((p * m, y, q * m)) for p, q in out] for m, y in ((1, 0), (.92, -.05), (.60, -.085), (.12, -.10))], 'prop'); 
        cables(3, 2.0, 2.5)
def shoot(name, w, h, deg, to, dist, elev=0, ortho=None, mood=False):
    if A.only and A.only != name: return
    a, e = math.radians(deg), math.radians(elev); turn = Matrix.Rotation(a, 3, 'Z'); to = Vector(to); cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); scene.collection.objects.link(o); scene.camera = o
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = ortho * max(w, h) / h
    else: cam.lens = 62
    o.location = to + turn @ Vector((0, -dist * math.cos(e), dist * math.sin(e))); look(o, to)
    bg = scene.world.node_tree.nodes['Background'].inputs; bg[0].default_value = (.6, .66, .8, 1); bg[1].default_value = .006 if mood else .30
    L = [lamp((.12, -.80, to.z + 1.10), (0, -.12, to.z), 20, .12, (1, .90, .76)), lamp((.55, -1.9, to.z + .75), (0, -.3, to.z - .22), 95, .10, (1, .88, .74)), lamp((-1.1, -.5, to.z + .7), (-.7, 1, to.z), 7, .2, (1, .85, .7)), lamp((1.5, -.3, to.z + .9), (.9, 1, to.z), 3.5, .2, (1, .85, .7)), lamp((1.0, .75, to.z + .5), to, 5, .3, (.8, .9, 1))] if mood else [lamp(to + turn @ Vector(p), to, w_ * 1.25, s, c) for p, w_, s, c in (((-1.8, -2.4, 1.7), 95, .8, (1, .93, .82)), ((2.4, -1.6, .2), 26, 1.5, (.75, .85, 1)), ((1.4, 2.2, 1.8), 85, .8, (.85, .92, 1)))]
    r = scene.render; r.resolution_x, r.resolution_y, r.filepath = w, h, os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True)
    for x in (*L, o): bpy.data.objects.remove(x)
build = globals()[A.who]
reset(); s = build(False); tris = sum(len(p.vertices) - 2 for o in scene.objects if o.type == 'MESH' for p in o.data.polygons); tall = s['top'] + .16; mid = (0, 0, tall / 2 - .07)
for name, deg in (('front', 0), ('side', 90), ('back', 180)): shoot(name, 150, 300, deg, mid, 6, ortho=tall)
shoot('face', 160, 280, s['face'][2], Vector(s['face'][0]) - Vector((0, 0, .06)), s['face'][1] * 1.3, s['face'][3]); shoot('detail', 160, 280, s['detail'][2], Vector(s['detail'][0]) - Vector((0, 0, .06)), s['detail'][1] * 1.4, s['detail'][3]); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, A.who + '.blend'), compress=True)
json.dump(dict(tris=tris, height=round(s['top'], 2)), open(os.path.join(OUT, 'info.json'), 'w')); reset(); build(True); shoot('arms', 288, 300, 0, mid, 6, ortho=tall); DIM = .07; reset(); build(2); room(); shoot('mood', 426, 280, -8, s['mood'], s['away'], -2, mood=True)
if A.only in (None, 'room'):                       # the room with nobody in it
    [bpy.data.objects.remove(o) for o in list(scene.objects)]; room(); lamp((-.25, -.75, 2.75), (0, .9, 1.75), 190, .10, (1, .90, .76)); lamp((1.3, -.6, 1.2), (.7, .9, 1.7), 34, .10, (1, .90, .76)); shoot('room', 640, 360, -5, (0, .8, 1.84), 4.3, -1, mood=True)
print('done', A.who, tris)
