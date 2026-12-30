"""Design models of three entities, in a rough PlayStation 1 look. They are not in the game.

Run:  python art/entities.py --who screen|crack|operator --out DIR      then: node art/entities_sheet.mjs DIR PAGE_DIR
Needs `bpy`. Metres, Z up, the figure faces -Y with its left at +X. Writes small pictures with a clear background.
"""
import bpy, bmesh, math, random, argparse, json, os
import numpy as np
from mathutils import Vector, Matrix
ap = argparse.ArgumentParser(); ap.add_argument('--who', required=True, choices=('screen', 'crack', 'operator')); ap.add_argument('--out', required=True); ap.add_argument('--samples', type=int, default=48)
A = ap.parse_args(); OUT = os.path.join(os.path.abspath(A.out), A.who); os.makedirs(OUT, exist_ok=True)
scene = None; M = {}

# ---- materials: noise read on a coarse grid, so the surface has visible texels; no shine
def srgb(h): return [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)]
def mat(name, hexa, dirt=.45, texel=.011, scale=9, streak=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    c = srgb(hexa); g = n.new('ShaderNodeNewGeometry'); s = n.new('ShaderNodeVectorMath'); s.operation = 'SNAP'; s.inputs[1].default_value = (texel,) * 3; l.new(g.outputs['Position'], s.inputs[0])
    k = n.new('ShaderNodeVectorMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = streak; l.new(s.outputs[0], k.inputs[0])
    big = n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = scale; big.inputs['Detail'].default_value = 3; l.new(k.outputs[0], big.inputs['Vector'])
    grit = n.new('ShaderNodeTexWhiteNoise'); l.new(s.outputs[0], grit.inputs['Vector']); mix = n.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'; mix.inputs[1].default_value = .16; l.new(grit.outputs['Value'], mix.inputs[0]); l.new(big.outputs[0], mix.inputs[2])
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .40; e[1].position = .74; e[0].color = (*[x * (1 - dirt) for x in c], 1); e[1].color = (*c, 1); l.new(mix.outputs[0], r.inputs[0])
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.samples = 12; ao.inputs['Distance'].default_value = .11; pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.9; l.new(ao.outputs['AO'], pw.inputs[0])
    xyz = n.new('ShaderNodeSeparateXYZ'); l.new(s.outputs[0], xyz.inputs[0]); low = n.new('ShaderNodeMapRange'); low.inputs[2].default_value = .75; low.inputs[3].default_value = .38; low.inputs[4].default_value = 1; l.new(xyz.outputs[2], low.inputs[0])
    mu = n.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; l.new(pw.outputs[0], mu.inputs[0]); l.new(low.outputs[0], mu.inputs[1]); sc = n.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; l.new(r.outputs[0], sc.inputs[0]); l.new(mu.outputs[0], sc.inputs[3]); l.new(sc.outputs[0], b.inputs['Base Color']); return m
def glow(name, hexa, power):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (*srgb(hexa), 1); b.inputs['Emission Strength'].default_value = power; return m
def picture(name, px, power):                       # px: rows from the top, sRGB 0..1
    h, w, _ = px.shape; im = bpy.data.images.new(name, w, h); im.pixels = np.dstack([px[::-1], np.ones((h, w))]).ravel().tolist(); im.pack()
    m = glow(name, '000000', power); n = m.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = im; t.interpolation = 'Closest'; m.node_tree.links.new(t.outputs[0], n['Principled BSDF'].inputs['Emission Color']); return m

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

def arm(sx, up, S, l1, l2, radii, material, n=7):    # -> wrist, finger direction, thumb side, palm side
    S = Vector((sx * S[0], S[1], S[2]))
    d1, d2 = (Vector((.93, 0, .36)), Vector((.72, -.10, .69))) if up else (Vector((.17, .03, -.98)), Vector((.05, -.20, -.98)))
    d1, d2 = (Vector((sx * d.x, d.y, d.z)).normalized() for d in (d1, d2)); E = S + d1 * l1; W = E + d2 * l2; r = radii
    tube([Vector((S.x * .42, S.y, S.z + (.085 if not up else .055))), Vector((S.x * .86, S.y, S.z + (.028 if not up else .02))), S + d1 * .07, S + d1 * l1 * .6, E - d1 * .03, E + d2 * .04, E + d2 * l2 * .6, W], [r[0] * .45, r[0] * .86, r[0], r[1], r[2], r[2], r[3], r[4]], material, n, up=(0, 0, 1) if up else (0, 1, 0))
    palm = Vector((0, -1, 0)) if up else Vector((-sx, 0, 0)); palm = (palm - d2 * palm.dot(d2)).normalized(); thumb = (Vector((-sx, 0, 0)) if up else Vector((0, -1, 0))); thumb = (thumb - d2 * thumb.dot(d2) - palm * thumb.dot(palm)).normalized()
    return W, d2, thumb, palm
def hand(W, d, th, pa, material, size=1, finger=1, thick=1, curl=.5, tips=None):
    q = lambda k, w, t: [W + d * k * size + th * a * w * size + pa * b * t * size for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    loft([q(-.02, .024, .020), q(.02, .034, .020), q(.092, .042, .016)], material)
    for i, k in enumerate((.92, 1.05, 1, .82)):
        p = W + d * .088 * size + th * (.031 - i * .0207) * size; ln = .088 * k * finger * size; r = .0105 * thick * size; pts = [p]; ang = .12
        for part in (.42, .33, .25): ang += curl * .55; pts.append(pts[-1] + (d * math.cos(ang) + pa * math.sin(ang) + th * (.10 - i * .07)).normalized() * ln * part)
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
    return dict(face=((0, -.05, 1.85), 1.50, -28, 4), detail=((0, .08, 1.74), 1.9, 142, 10), mood=(0, 0, 1.76), away=2.15, top=2.10)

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
        W, d, th, pa = arm(sx, up, (.170, .035, 1.485), .31, .30, (.066, .050, .046, .054, .070), 'robe'); tube([W - d * .012, W + d * .014], .073, 'trim', 7, caps=(False, True)); tube([W, W + d * .05], .022, 'bone', 5); hand(W + d * .045, d, th, pa, 'bone', 1.05, 3.0, .82, .42, 'nail')
    tube([(0, .05, 1.56), (0, .035, 1.72)], .044, 'bone', 7)
    H = [(1.655, .030, .034, -.030), (1.668, .050, .056, -.020), (1.700, .069, .078, -.004), (1.750, .087, .096, .010), (1.810, .099, .107, .018), (1.870, .104, .111, .022), (1.930, .099, .107, .026), (1.975, .080, .088, .030), (2.005, .050, .056, .032), (2.016, .018, .020, .032)]; g = solid(H)
    nose = lambda a, z: .021 * math.exp(-(a / 9) ** 2 - ((z - 1.795) / .032) ** 2) - .015 * (math.exp(-((a - 27) / 13) ** 2 - ((z - 1.835) / .022) ** 2) + math.exp(-((a + 27) / 13) ** 2 - ((z - 1.835) / .022) ** 2)); s = lambda a, z, off=0: g(a, z, off + nose((a + 180) % 360 - 180, z)); K = 24
    loft([[s(360 * i / K, z) for i in range(K)] for z in (1.655, 1.668, 1.700, 1.735, 1.765, 1.795, 1.820, 1.845, 1.870, 1.930, 1.975, 2.005, 2.016)], 'bone', smooth=80)
    main = [(10, 1.998, .15), (13, 1.976, .45), (10, 1.958, .35), (17, 1.930, .7), (15, 1.912, .5), (24, 1.884, 1.0), (22, 1.862, 1.5), (27, 1.838, 1.5), (21, 1.812, .9), (23, 1.790, .5), (16, 1.764, .7), (18, 1.744, .4), (11, 1.716, .5), (13, 1.700, .3), (8, 1.676, .1)]
    twigs = [[(17, 1.930, .4), (29, 1.938, .35), (38, 1.930, .3), (52, 1.940, .1)], [(24, 1.884, .4), (40, 1.882, .4), (51, 1.866, .3), (64, 1.870, .25), (78, 1.856, .1)], [(22, 1.862, .4), (9, 1.868, .35), (-3, 1.858, .25), (-14, 1.864, .1)], [(21, 1.812, .4), (33, 1.800, .3), (41, 1.782, .1)], [(16, 1.764, .4), (3, 1.754, .3), (-8, 1.760, .1)], [(11, 1.716, .3), (24, 1.706, .1)]]
    for line in [main, *twigs]: dense = [tuple(a[k] + (b[k] - a[k]) * t for k in range(3)) for a, b in zip(line, line[1:]) for t in (0, .5)] + [line[-1]]; ribbon(s, dense, 4.4, .003, 'dark'); ribbon(s, dense, 1.5, .0045, 'heat')
    face([s(a, z, .004) for a, z in ((18, 1.866), (30, 1.878), (43, 1.868), (45, 1.842), (34, 1.818), (22, 1.826))], 'dark'); face([s(a, z, .0055) for a, z in ((29, 1.852), (35, 1.853), (36, 1.842), (30, 1.838))], 'ember')         # a piece is missing where an eye would be
    return dict(face=((0, 0, 1.83), 1.15, 20, 2), detail=((.24, -.03, .72), 1.35, 32, 6), mood=(0, 0, 1.68), away=1.75, top=2.02)

# ---- 3. a welded metal mask with one round window, and hoses down into a long coat
def operator(up):
    rnd = np.random.default_rng(9); n = 40; y, x = np.mgrid[0:n, 0:n]; u, v = (x - n / 2 + .5) / (n / 2), (y - n / 2 + .5) / (n / 2); r = np.hypot(u, v)
    fog = np.clip(.62 - .38 * r + .14 * rnd.random((n, n)) - .12 * v, 0, 1); px = np.dstack([fog * 1.05, fog * .74, fog * .26])
    for c, a, w_, top in ((-.46, 1.1, .085, -.35), (-.10, 2.3, .11, -.62), (.34, .2, .09, -.20)): px[(abs(u - c - .13 * np.sin(v * 5 + a)) < w_ * (.45 + .55 * np.clip((v - top) * 1.6, 0, 1))) & (v > top)] *= .16      # something long moves in there
    eye = np.hypot((u - .16) / 1.35, v + .28); px[eye < .20] = (.93, .86, .60); px[eye < .085] = (.05, .03, .02); px[(r > .93)] *= .25; px[(abs(u + v * .8 + .62) < .05) & (r < .9)] += .16
    M.update(coat=mat('coat', '3f3d2c', .6, streak=(1, 1, .3)), flap=mat('flap', '2f2d20', .55, streak=(1, 1, .3)), iron=mat('iron', '5f5b50', .65, scale=11), rust=mat('rust', '5f3822', .65, scale=12), hose=mat('hose', '26251f', .4), ring=mat('ring', '7d6330', .6), glove=mat('glove', '2f2620', .45), boot=mat('boot', '231d18', .4), dial=mat('dial', 'c9bf9d', .2), glass=picture('glass', np.clip(px, 0, 1), 1.15), dark=mat('dark', '14130f', .3), red=glow('red', 'ff3a1a', 2))
    for sx in (-1, 1): tube([(sx * .115, .02, .55), (sx * .118, .015, .30), (sx * .118, .03, .08)], [.082, .076, .080], 'boot', 7); shoe(sx * .120, 'boot', .32, .064, .10); tube([(sx * .118, .015, .33), (sx * .118, .015, .29)], .088, 'dark', 7)
    N = 12; rows = [(.30, .285, .215, .02), (.62, .260, .195, .02), (.98, .230, .170, .02), (1.10, .222, .165, .02), (1.35, .262, .178, .02), (1.49, .262, .150, .03), (1.57, .165, .120, .035), (1.60, .110, .100, .035)]; f = skin(rows, 'coat', N, caps=(False, True)); loft([[f(360 * (i + .5) / N, z, -.012) for i in range(N)] for z in (.36, .8)], 'dark')
    patch(f, [(1.50, -4, 14, .010), (1.10, -4, 14, .012), (.62, -5, 14, .012), (.31, -5, 15, .012)], 'flap'); skin([(1.055, .236, .180, .02), (1.105, .236, .180, .02)], 'boot', N); box(f(0, 1.08, .022), (.070, .018, .056), 'ring'); box(f(0, 1.08, .028), (.044, .018, .030), 'boot')
    for sx in (-1, 1):
        patch(f, [(.90, sx * 36, sx * 78, .012), (.87, sx * 36, sx * 78, .020), (.74, sx * 36, sx * 78, .014)], 'flap'); strap = [f(sx * 30, z, .014) for z in (1.52, 1.40, 1.24, 1.10)] ; tube(strap, .017, 'boot', 4, .4, smooth=0); tube([f(sx * 150, z, .012) for z in (1.52, 1.40, 1.24, 1.10)], .017, 'boot', 4, .4, smooth=0)
        W, d, th, pa = arm(sx, up, (.250, .03, 1.455), .30, .27, (.092, .078, .068, .064, .066), 'coat', 8); tube([W - d * .05, W - d * .02, W + d * .02], [.074, .074, .058], 'glove', 8); hand(W + d * .025, d, th, pa, 'glove', 1.28, .92, 1.45, .55)
    B = f(0, 1.29, .0); box((-.005, B.y - .035, 1.305), (.175, .075, .135), 'iron'); D = B.y - .075
    for x, z, s_, m in ((-.045, 1.325, .032, 'dial'), (.040, 1.325, .032, 'dial')): tube([(x, D, z), (x, D - .012, z)], s_, 'ring', 8, up=(0, 0, 1), smooth=0); tube([(x, D - .010, z), (x, D - .015, z)], s_ * .78, m, 8, up=(0, 0, 1), smooth=0); box((x + .006, D - .017, z + .008), (.005, .004, .026), 'dark')
    box((-.005, D - .004, 1.262), (.03, .012, .016), 'red'); box((.05, D - .004, 1.262), (.02, .012, .012), 'dark')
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
    return dict(face=((0, -.06, 1.76), 1.5, 24, 3), detail=((0, .14, 1.46), 2.3, 146, 12), mood=(0, 0, 1.60), away=2.05, top=2.00)

# ---- pictures
def reset():
    global scene; bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; M.clear(); r = scene.render; r.engine = 'CYCLES'; r.film_transparent = True; r.image_settings.color_mode = 'RGBA'; r.resolution_percentage = 100
    c = scene.cycles; c.samples = A.samples; c.use_denoising = False; c.max_bounces = 3; c.pixel_filter_type = 'BOX'; r.filter_size = 1; c.filter_width = .01 if hasattr(c, 'filter_width') else 0; scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new('w'); scene.world.use_nodes = True
def look(o, to): o.rotation_euler = (Vector(to) - o.location).to_track_quat('-Z', 'Y').to_euler()
def lamp(at, to, watts, size, col=(1, 1, 1)): d = bpy.data.lights.new('l', 'AREA'); d.energy = watts; d.size = size; d.color = col; o = bpy.data.objects.new('l', d); scene.collection.objects.link(o); o.location = at; look(o, to); return o
def shoot(name, w, h, deg, to, dist, elev=0, ortho=None, mood=False):
    a, e = math.radians(deg), math.radians(elev); turn = Matrix.Rotation(a, 3, 'Z'); to = Vector(to); cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); scene.collection.objects.link(o); scene.camera = o
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = ortho * max(w, h) / h
    else: cam.lens = 62
    o.location = to + turn @ Vector((0, -dist * math.cos(e), dist * math.sin(e))); look(o, to)
    bg = scene.world.node_tree.nodes['Background'].inputs; bg[0].default_value = (.6, .66, .8, 1); bg[1].default_value = .010 if mood else .30
    L = [lamp((.10, -.62, to.z + 1.10), (0, 0, to.z - .1), 15, .12, (1, .84, .56)), lamp((-.9, .9, to.z + .4), to, 2.2, .5, (.45, .75, .62))] if mood else [lamp(to + turn @ Vector(p), to, w_ * 1.25, s, c) for p, w_, s, c in (((-1.8, -2.4, 1.7), 95, .8, (1, .93, .82)), ((2.4, -1.6, .2), 26, 1.5, (.75, .85, 1)), ((1.4, 2.2, 1.8), 85, .8, (.85, .92, 1)))]
    r = scene.render; r.resolution_x, r.resolution_y, r.filepath = w, h, os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True)
    for x in (*L, o): bpy.data.objects.remove(x)
build = globals()[A.who]
reset(); s = build(False); tris = sum(len(p.vertices) - 2 for o in scene.objects if o.type == 'MESH' for p in o.data.polygons); tall = s['top'] + .16; mid = (0, 0, tall / 2 - .07)
for name, deg in (('front', 0), ('side', 90), ('back', 180)): shoot(name, 240, 480, deg, mid, 6, ortho=tall)
shoot('face', 290, 400, s['face'][2], Vector(s['face'][0]) - Vector((0, 0, .06)), s['face'][1] * 1.3, s['face'][3]); shoot('detail', 230, 400, s['detail'][2], Vector(s['detail'][0]) - Vector((0, 0, .06)), s['detail'][1] * 1.4, s['detail'][3]); shoot('mood', 330, 400, -10, s['mood'], s['away'] * 1.05, 1, mood=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, A.who + '.blend'), compress=True)
json.dump(dict(tris=tris, height=round(s['top'], 2)), open(os.path.join(OUT, 'info.json'), 'w')); reset(); build(True); shoot('arms', 460, 480, 0, mid, 6, ortho=tall); print('done', A.who, tris)
