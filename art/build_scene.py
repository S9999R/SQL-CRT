"""Builds the SQL-CRT room in Blender, bakes its lighting and exports it for the browser.

Run:  python art/build_scene.py --out prototype/assets [--samples 256] [--preview shot.png]
Needs the `bpy` module (pip install bpy). Units are metres, Z is up, the player looks along +Y.

Each group gets two baked textures, one per light source (hanging lamp, CRT glow), so the page can
flicker or flash either light without re-baking.
"""
import bpy, bmesh, math, random, sys, os, argparse
from mathutils import Vector, Matrix

ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True)
ap.add_argument('--samples', type=int, default=256)
ap.add_argument('--scale', type=float, default=1.0, help='texture size multiplier')
ap.add_argument('--only', default='', help='comma list of groups to bake; the model is always exported')
ap.add_argument('--preview', help='render a Cycles still instead of baking')
ap.add_argument('--look', choices=('office', 'cowboy'), default='cowboy', help="Jake's clothes")
ap.add_argument('--mask', choices=('dark', 'pale'), default='dark', help='mask colour for the cowboy look')
ap.add_argument('--portrait', help='folder for design pictures of Jake (front, side, back, mask, room) instead of baking')
A = ap.parse_args()
OUT = os.path.abspath(A.out)
random.seed(6)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
groups = {}                                   # bake group -> list of objects

# ---------------------------------------------------------------- materials
def mat(name, col, rough=.8, dirt=.35, scale=6, stretch=(1, 1, 1), bump=0, bumpscale=20, col2=None):
    """Flat colour broken up by world-space noise, so nothing looks like clean plastic."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    pos = n.new('ShaderNodeNewGeometry')
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    l.new(pos.outputs['Position'], mp.inputs['Vector'])
    ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = scale; ns.inputs['Detail'].default_value = 6
    l.new(mp.outputs[0], ns.inputs['Vector'])
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .68
    d = col2 or tuple(c * (1 - dirt) for c in col)
    r.color_ramp.elements[0].color = (*d, 1); r.color_ramp.elements[1].color = (*col, 1)
    l.new(ns.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color'])
    if bump:
        n2 = n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = bumpscale
        l.new(mp.outputs[0], n2.inputs['Vector'])
        bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02
        l.new(n2.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    return m

def wall_mat():
    m = mat('wall', (.33, .33, .28), dirt=.45, scale=2.2, bump=.25, bumpscale=30)
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    ramp = next(x for x in n if x.type == 'VALTORGB'); geo = next(x for x in n if x.type == 'NEW_GEOMETRY')
    sep = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Position'], sep.inputs[0])
    lt = n.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = 1.12; l.new(sep.outputs[2], lt.inputs[0])
    mul = n.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'
    l.new(lt.outputs[0], mul.inputs['Factor']); l.new(ramp.outputs[0], mul.inputs[6]); mul.inputs[7].default_value = (.30, .46, .40, 1)
    l.new(mul.outputs[2], b.inputs['Base Color'])
    return m

def floor_mat():
    m = mat('floor', (.20, .19, .17), dirt=.5, scale=3)
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    ramp = next(x for x in n if x.type == 'VALTORGB'); geo = next(x for x in n if x.type == 'NEW_GEOMETRY')
    ch = n.new('ShaderNodeTexBrick'); ch.offset = 0; ch.inputs['Scale'].default_value = 1
    ch.inputs['Brick Width'].default_value = .3; ch.inputs['Row Height'].default_value = .3; ch.inputs['Mortar Size'].default_value = .006
    ch.inputs['Color1'].default_value = (1, 1, 1, 1); ch.inputs['Color2'].default_value = (.62, .64, .6, 1); ch.inputs['Mortar'].default_value = (.15, .15, .15, 1)
    l.new(geo.outputs['Position'], ch.inputs['Vector'])
    mul = n.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1
    l.new(ramp.outputs[0], mul.inputs[6]); l.new(ch.outputs[0], mul.inputs[7]); l.new(mul.outputs[2], b.inputs['Base Color'])
    return m

M = dict(
    wall=wall_mat(), floor=floor_mat(),
    ceil=mat('ceil', (.20, .20, .18), scale=2), steel=mat('steel', (.20, .23, .22), dirt=.5, scale=9),
    rust=mat('rust', (.26, .22, .18), dirt=.6, scale=8, col2=(.13, .06, .03)),
    door=mat('door', (.22, .27, .25), dirt=.5, scale=5, col2=(.10, .08, .06)),
    paper=mat('paper', (.52, .42, .16), dirt=.35, scale=2.5), carpet=mat('carpet', (.24, .19, .10), dirt=.45, scale=14),
    dark=mat('dark', (.018, .018, .018)), black=mat('black', (.05, .05, .05)),
    wood=mat('wood', (.36, .20, .10), dirt=.5, scale=7, stretch=(.5, 9, 9)),
    beige=mat('beige', (.62, .56, .42), dirt=.22, scale=7), beige2=mat('beige2', (.48, .43, .32), dirt=.25, scale=7),
    pad=mat('pad', (.07, .09, .15), dirt=.3), led=mat('led', (.05, .5, .1)),
    shirt=mat('shirt', (.60, .60, .55), dirt=.16, scale=5, bump=.9, bumpscale=11, stretch=(1.6, 1.6, .7)),
    trousers=mat('trousers', (.055, .058, .07), dirt=.3, bump=.7, bumpscale=9, stretch=(2, 2, .6)),
    tie=mat('tie', (.20, .025, .025), dirt=.3), leather=mat('leather', (.035, .022, .016)),
    tee=mat('tee', (.23, .23, .235), dirt=.25, scale=6, bump=.7, bumpscale=12, stretch=(1.6, 1.6, .7)),
    jacket=mat('jacket', (.030, .029, .030), rough=.48, dirt=.45, scale=12, bump=.5, bumpscale=10, stretch=(1.5, 1.5, .8)),
    pants=mat('pants', (.020, .020, .024), dirt=.3, bump=.7, bumpscale=9, stretch=(2, 2, .6)), felt=mat('felt', (.022, .021, .021), rough=.95, dirt=.4, scale=14),
    mask=mat('mask', (.50, .47, .40) if A.mask == 'pale' else (.17, .17, .175), rough=.6, dirt=.45, scale=13), void=mat('void', (.001, .001, .001), rough=1),
    skin=mat('skin', (.56, .37, .27), dirt=.10, scale=9), hair=mat('hair', (.050, .034, .024), dirt=.6, scale=16, stretch=(3, 3, .5)),
)

# ---------------------------------------------------------------- geometry helpers
def finish(bm, name, material, group, smooth=35, flip=False, recalc=True):
    if recalc: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if flip: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    me.materials.append(M[material])
    if smooth:
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth))
    groups.setdefault(group, []).append(o)
    return o

def box(name, c, s, material, group, bevel=.004, rot=None, taper=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if taper and v.co.z > 0 else 1
        v.co = Vector((v.co.x * s[0] * k, v.co.y * s[1] * k, v.co.z * s[2]))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', profile=.7)
    if rot: bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(rot[1], 3, rot[0]))
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    return finish(bm, name, material, group, smooth=30)

def loft(rings, name, material, group, caps=(True, True), smooth=50, flip=False):
    """Skin a list of equal-length closed point rings."""
    bm = bmesh.new(); vr = [[bm.verts.new(p) for p in r] for r in rings]; n = len(vr[0])
    for a, b in zip(vr, vr[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if caps[0]: bm.faces.new(vr[0][::-1])
    if caps[1]: bm.faces.new(vr[-1])
    return finish(bm, name, material, group, smooth=smooth, flip=flip)

def rrect(w, h, r, k=3):
    pts = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(k + 1):
            a = math.radians(a0 + 90 * i / k)
            pts.append((cx * (w / 2 - r) + r * math.cos(a), cy * (h / 2 - r) + r * math.sin(a)))
    return pts

def ell(c, rx, ry, n=14, e=2.0, ax=None, ay=None):
    """Super-ellipse ring round c, in the plane of ax/ay (default horizontal)."""
    c = Vector(c); ax = ax or Vector((1, 0, 0)); ay = ay or Vector((0, 1, 0)); out = []
    for i in range(n):
        a = 2 * math.pi * i / n; ca, sa = math.cos(a), math.sin(a)
        out.append(c + ax * rx * math.copysign(abs(ca) ** (2 / e), ca) + ay * ry * math.copysign(abs(sa) ** (2 / e), sa))
    return out

def tube(path, radii, name, material, group, n=10, flat=1.0, up=Vector((0, 1, 0)), caps=(True, True), e=2.0):
    """Loft round a poly-line; radii is a number or one per point."""
    P = [Vector(p) for p in path]; R = radii if isinstance(radii, (list, tuple)) else [radii] * len(P); rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        ax = t.cross(up); ax = ax.normalized() if ax.length > 1e-4 else Vector((1, 0, 0)); ay = ax.cross(t).normalized()
        rings.append(ell(p, R[i], R[i] * flat, n, e, ax, ay))
    return loft(rings, name, material, group, caps)

def smooth_path(pts, k=6):
    P = [Vector(p) for p in pts]; out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(k):
            t = j / k
            out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]

# ---------------------------------------------------------------- room
X0, X1, Y0, Y1, H = -1.75, 1.75, -1.75, 1.8, 2.55
def quad(name, pts, material, div=6):
    bm = bmesh.new(); bm.faces.new([bm.verts.new(p) for p in pts])
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=div, use_grid_fill=True)
    return finish(bm, name, material, 'room', smooth=0, recalc=False)
quad('floor', [(X0, Y0, 0), (X1, Y0, 0), (X1, Y1, 0), (X0, Y1, 0)], 'floor')
quad('ceil', [(X0, Y1, H), (X1, Y1, H), (X1, Y0, H), (X0, Y0, H)], 'ceil')
quad('wallB', [(X0, Y1, 0), (X1, Y1, 0), (X1, Y1, H), (X0, Y1, H)], 'wall')
quad('wallL', [(X0, Y0, 0), (X0, Y1, 0), (X0, Y1, H), (X0, Y0, H)], 'wall')
quad('wallR', [(X1, Y1, 0), (X1, Y0, 0), (X1, Y0, H), (X1, Y1, H)], 'wall')
box('stripe', (0, Y1 - .003, 1.12), (X1 - X0, .008, .03), 'black', 'room', 0)
box('stripeL', (X0 + .003, 0, 1.12), (.008, Y1 - Y0, .03), 'black', 'room', 0)
box('skirtB', (0, Y1 - .01, .05), (X1 - X0, .02, .10), 'black', 'room')
box('skirtL', (X0 + .01, 0, .05), (.02, Y1 - Y0, .10), 'black', 'room')
# the way in: a steel door behind the chair, and the yellow hallway outside it
DW, DH, TH, HW, HL, HH = .45, 2.08, .12, .72, 2.3, 2.32        # door half-width/height, wall thickness, hallway half-width/length/height
def panel(name, x0, x1, z0, z1, y, inward, material):
    q = [(x1, y, z0), (x0, y, z0), (x0, y, z1), (x1, y, z1)]
    quad(name, q if inward else q[::-1], material, 3)
YO = Y0 - TH; YE = YO - HL
for x0, x1, z0, z1 in ((X0, -DW, 0, H), (DW, X1, 0, H), (-DW, DW, DH, H)): panel('wallF', x0, x1, z0, z1, Y0, True, 'wall')
for x0, x1, z0, z1 in ((-HW, -DW, 0, HH), (DW, HW, 0, HH), (-DW, DW, DH, HH)): panel('hallF', x0, x1, z0, z1, YO, False, 'paper')
quad('hallL', [(-HW, YE, 0), (-HW, YO, 0), (-HW, YO, HH), (-HW, YE, HH)], 'paper', 4)
quad('hallR', [(HW, YO, 0), (HW, YE, 0), (HW, YE, HH), (HW, YO, HH)], 'paper', 4)
quad('hallB', [(-HW, YE, 0), (HW, YE, 0), (HW, YE, HH), (-HW, YE, HH)][::-1], 'paper', 2)
quad('hallFl', [(-HW, YE, 0), (HW, YE, 0), (HW, YO + .13, 0), (-HW, YO + .13, 0)], 'carpet', 4)
quad('hallC', [(-HW, YO, HH), (HW, YO, HH), (HW, YE, HH), (-HW, YE, HH)], 'ceil', 3)
for sx in (-1, 1):
    box('skirtH', (sx * (HW - .01), YO - HL / 2, .05), (.02, HL, .10), 'beige2', 'room')
    box('skirtF', (sx * (DW + X1) / 2 + sx * .03, Y0 + .01, .05), (X1 - DW - .06, .02, .10), 'black', 'room')
    box('stripeF', (sx * (DW + X1) / 2 + sx * .03, Y0 + .003, 1.12), (X1 - DW - .06, .008, .03), 'black', 'room', 0)
    box('jamb', (sx * (DW + .02), Y0 - TH / 2, DH / 2), (.06, TH + .05, DH), 'steel', 'room', .006)
box('lintel', (0, Y0 - TH / 2, DH + .02), (2 * DW + .10, TH + .05, .06), 'steel', 'room', .006)
box('tube', (0, YO - 1.35, HH - .03), (.12, 1.0, .05), 'beige', 'room')
DY = Y0 - .03; n0 = len(groups['room'])               # everything from here swings with the door
box('leaf', (0, DY, DH / 2 - .01), (2 * DW - .02, .045, DH - .03), 'door', 'room', .006)
for f in (-1, 1):
    for z in (.55, 1.48): box('panel', (0, DY + f * .025, z), (.62, .012, .66), 'door', 'room', .006)
    box('plate', (.36, DY + f * .026, 1.02), (.06, .012, .18), 'steel', 'room')
    tube([(.36, DY + f * .03, 1.04), (.36, DY + f * .075, 1.04), (.25, DY + f * .075, 1.04)], .011, 'handle', 'steel', 'room', 8, up=Vector((0, 0, 1)))
door_parts = groups['room'][n0:]; HINGE = Matrix.Translation((-DW + .01, DY + .0225, 0))
# pipes and vent, back wall
for x, r in ((-1.42, .045), (-1.27, .028)):
    tube([(x, Y1 - .09, 0), (x, Y1 - .09, H)], r, 'pipe', 'rust', 'room', 10)
    for z in (.5, 1.6, 2.3): tube([(x, Y1 - .09, z), (x, Y1 - .09, z + .05)], r * 1.35, 'joint', 'steel', 'room', 10)
box('vent', (-.62, Y1 - .012, 2.18), (.46, .03, .26), 'steel', 'room')
for i in range(6): box('slat', (-.62, Y1 - .032, 2.09 + i * .036), (.40, .014, .012), 'dark', 'room', 0, rot=('X', .5))
box('socket', (.42, Y1 - .012, .34), (.13, .03, .09), 'beige2', 'room')

# ---------------------------------------------------------------- hanging lamp
LX, LY, LZ = .22, .45, 2.12
tube([(LX, LY, H), (LX, LY, LZ + .12)], .006, 'cord', 'dark', 'room', 6)
loft([ell((LX, LY, z), r, r, 16) for z, r in ((LZ + .13, .028), (LZ + .08, .04), (LZ + .055, .075), (LZ - .045, .19), (LZ - .05, .19), (LZ + .045, .07))], 'shade', 'steel', 'room', (True, False))

# ---------------------------------------------------------------- desk and chair
DZ = .74
box('top', (0, .62, DZ - .018), (1.56, .80, .036), 'wood', 'desk', .006)
box('drawers', (-.55, .64, .37), (.40, .68, .68), 'steel', 'desk', .008)
for i, z in enumerate((.58, .38, .16)):
    box('drawer', (-.55, .292, z), (.36, .02, .17 if i < 2 else .22), 'steel', 'desk', .006)
    box('pull', (-.55, .275, z + .02), (.12, .02, .015), 'black', 'desk')
for y in (.28, .96): box('leg', (.72, y, .36), (.045, .045, .72), 'steel', 'desk')
box('modesty', (.1, .97, .45), (1.2, .015, .42), 'steel', 'desk')
CX, CY = 0, -.72
box('seat', (CX, CY, .46), (.46, .44, .06), 'black', 'desk', .02)
box('back', (CX, CY - .22, .78), (.42, .05, .36), 'black', 'desk', .02)
box('spine', (CX, CY - .22, .52), (.05, .03, .30), 'steel', 'desk')
for sx in (-1, 1):
    for sy in (-1, 1): tube([(CX + sx * .17, CY + sy * .16, .44), (CX + sx * .22, CY + sy * .21, 0)], .014, 'cleg', 'steel', 'desk', 8)

# ---------------------------------------------------------------- computer
PX, FY = 0, .50                              # monitor centre, front of the glass bezel
G = 'computer'
box('case', (PX, FY + .22, DZ + .062), (.46, .42, .115), 'beige', G, .006)
f = FY + .010 - .002
box('bay', (PX + .12, f, DZ + .085), (.16, .008, .042), 'beige2', G, .002)
box('bayslot', (PX + .12, f - .004, DZ + .088), (.135, .004, .004), 'dark', G, 0)
box('lever', (PX + .185, f - .006, DZ + .076), (.012, .010, .012), 'dark', G, .001)
box('floppy', (PX + .12, f, DZ + .038), (.11, .008, .028), 'beige2', G, .002)
box('floppyslot', (PX + .12, f - .004, DZ + .042), (.094, .004, .004), 'dark', G, 0)
for i in range(9): box('grille', (PX - .19 + i * .013, f, DZ + .062), (.005, .006, .07), 'dark', G, 0)
box('power', (PX - .035, f - .002, DZ + .055), (.022, .012, .022), 'beige2', G, .003)
box('led1', (PX - .035, f, DZ + .088), (.010, .006, .005), 'led', G, 0)
MZ = DZ + .12
loft([ell((PX, FY + .19, z), r, r, 20) for z, r in ((MZ, .13), (MZ + .018, .125), (MZ + .022, .075), (MZ + .045, .085))], 'foot', 'beige', G)
SW, SH, SZ = .325, .244, MZ + .245              # visible glass and its centre height
def cr(w, h, r, y, dz=0): return [(PX + a, FY + y, SZ + dz + b) for a, b in rrect(w, h, r, 4)]
loft([cr(SW, SH, .022, .030), cr(SW + .016, SH + .016, .024, .003), cr(.420, .372, .022, 0, -.018), cr(.436, .390, .026, .010, -.018),
      cr(.436, .390, .026, .100, -.018), cr(.412, .366, .026, .108, -.018), cr(.405, .358, .026, .19, -.018), cr(.29, .26, .03, .36, -.01), cr(.26, .23, .03, .40, -.01)],
     'shell', 'beige', G, (False, True), smooth=28)
sh = groups[G][-1].data; sh.materials.append(M['black'])           # dark mask between glass and case
for p in sh.polygons:
    if all(sh.vertices[i].co.y > FY + .002 and abs(sh.vertices[i].co.x - PX) < .1745 and abs(sh.vertices[i].co.z - SZ) < .133 for i in p.vertices): p.material_index = 1
for i in range(9): box('slot', (PX, FY + .13 + i * .008, SZ + .165 - .0002 * i), (.26, .0035, .012), 'dark', G, 0)
bz = SZ - .018 - .195 + .024
box('btn', (PX + .165, FY - .002, bz), (.022, .010, .014), 'beige2', G, .002)
box('led2', (PX + .138, FY, bz), (.007, .005, .005), 'led', G, 0)
for i in range(3): tube([(PX + .06 + i * .024, FY + .004, bz), (PX + .06 + i * .024, FY - .007, bz)], .0065, 'knob', 'beige2', G, 10, up=Vector((0, 0, 1)))
box('badge', (PX - .15, FY, bz), (.052, .005, .012), 'black', G, 0)
# mouse, pad, cables
MX, MY = .405, .345
box('padm', (MX, MY + .01, DZ + .002), (.22, .19, .004), 'pad', G, 0)
loft([[(MX + a * k, MY + b * k2 + o, DZ + .004 + z) for a, b in rrect(.062, .104, .026, 4)] for k, k2, o, z in ((.94, .96, 0, 0), (1, 1, 0, .006), (1, 1, 0, .016), (.94, .93, .001, .026), (.72, .72, -.004, .034), (.35, .36, -.008, .037))],
     'mouse', 'beige', G, smooth=60)
from mathutils.bvhtree import BVHTree
me = groups[G][-1].data; skin_ = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
def on_mouse(x, y): return skin_.ray_cast(Vector((MX + x, MY + y, DZ + .1)), Vector((0, 0, -1)))[0]
tube([on_mouse(0, .008 + i * .0052) for i in range(8)], .0011, 'mgap', 'dark', G, 5, up=Vector((0, 0, 1)))       # button split
tube([on_mouse(-.028 + i * .008, .008) for i in range(8)], .0011, 'mline', 'dark', G, 5, up=Vector((0, 0, 1)))
tube(smooth_path([(MX, MY + .05, DZ + .012), (MX + .01, MY + .13, DZ + .006), (MX - .03, .60, DZ + .006), (MX - .09, .78, DZ + .006), (MX - .2, .95, DZ + .006)]), .0028, 'mcable', 'black', G, 6, up=Vector((0, 0, 1)))
tube(smooth_path([(PX - .12, .40, DZ + .012), (PX - .20, .46, DZ + .006), (PX - .285, .52, DZ + .006), (PX - .29, .75, DZ + .006), (PX - .2, .96, DZ + .006)]), .0032, 'kcable', 'beige2', G, 6, up=Vector((0, 0, 1)))
tube(smooth_path([(PX + .1, FY + .42, SZ - .05), (PX + .16, FY + .47, DZ + .1), (.2, 1.06, .6), (.36, 1.4, .06), (.42, Y1 - .05, .34)]), .005, 'power', 'black', G, 6, up=Vector((1, 0, 0)))

# the glass: exported on its own, the page draws the terminal on it
bm = bmesh.new(); NX, NZ = 20, 16; uvl = bm.loops.layers.uv.new('bake'); V = {}
for j in range(NZ + 1):
    for i in range(NX + 1):
        u, v = i / NX, j / NZ; a, b = u * 2 - 1, v * 2 - 1
        V[i, j] = bm.verts.new((PX + a * SW / 2 * 1.01, FY + .030 - .018 * (1 - (a * a + b * b) / 2), SZ + b * SH / 2 * 1.01))
for j in range(NZ):
    for i in range(NX):
        fc = bm.faces.new([V[i, j], V[i + 1, j], V[i + 1, j + 1], V[i, j + 1]])
        for lp, (p, q) in zip(fc.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): lp[uvl].uv = (p / NX, q / NZ)
        fc.smooth = True
glass = finish(bm, 'Screen', 'dark', 'glass', smooth=0, recalc=False)

# ---------------------------------------------------------------- keyboard
KX, KY, TILT, U = PX, .315, math.radians(6), .01905
KR = Matrix.Translation((KX, KY, DZ + .017)) @ Matrix.Rotation(TILT, 4, 'X')
bm = bmesh.new(); prof = [(-.092, -.012), (-.092, .001), (-.084, .004), (.084, .004), (.094, .010), (.094, -.022), (-.088, -.0165)]
W2 = 23.4 * U / 2
L_ = [[bm.verts.new((s * W2, y, z)) for y, z in prof] for s in (-1, 1)]
for i in range(len(prof)): j = (i + 1) % len(prof); bm.faces.new((L_[0][i], L_[0][j], L_[1][j], L_[1][i]))
bm.faces.new(L_[0][::-1]); bm.faces.new(L_[1]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.002, segments=1, affect='EDGES'); bm.transform(KR)
finish(bm, 'kbcase', 'beige', 'keyboard', smooth=30)
def L(s): return [(k, k, 1) for k in s.split()]
rows = [  # y (in key units from the top), [(code, label, width) or number = gap]
 (0, [('Escape', 'Esc', 1), 1] + [('F%d' % i, 'F%d' % i, 1) for i in range(1, 5)] + [.5] + [('F%d' % i, 'F%d' % i, 1) for i in range(5, 9)] + [.5] + [('F%d' % i, 'F%d' % i, 1) for i in range(9, 13)] + [.25, ('PrintScreen', 'Prt', 1), ('ScrollLock', 'Scr', 1), ('Pause', 'Brk', 1)]),
 (1.4, [('Backquote', '`', 1)] + [('Digit%s' % c, c, 1) for c in '1234567890'] + [('Minus', '-', 1), ('Equal', '=', 1), ('Backspace', '<-', 2), .25, ('Insert', 'Ins', 1), ('Home', 'Hom', 1), ('PageUp', 'PgU', 1), .25, ('NumLock', 'Num', 1), ('NumpadDivide', '/', 1), ('NumpadMultiply', '*', 1), ('NumpadSubtract', '-', 1)]),
 (2.4, [('Tab', 'Tab', 1.5)] + [('Key' + c, c, 1) for c in 'QWERTYUIOP'] + [('BracketLeft', '[', 1), ('BracketRight', ']', 1), ('Backslash', '\\', 1.5), .25, ('Delete', 'Del', 1), ('End', 'End', 1), ('PageDown', 'PgD', 1), .25, ('Numpad7', '7', 1), ('Numpad8', '8', 1), ('Numpad9', '9', 1), ('NumpadAdd', '+', 1, 2)]),
 (3.4, [('CapsLock', 'Caps', 1.75)] + [('Key' + c, c, 1) for c in 'ASDFGHJKL'] + [('Semicolon', ';', 1), ('Quote', "'", 1), ('Enter', 'Enter', 2.25), 3.5, ('Numpad4', '4', 1), ('Numpad5', '5', 1), ('Numpad6', '6', 1)]),
 (4.4, [('ShiftLeft', 'Shift', 2.25)] + [('Key' + c, c, 1) for c in 'ZXCVBNM'] + [('Comma', ',', 1), ('Period', '.', 1), ('Slash', '/', 1), ('ShiftRight', 'Shift', 2.75), 1.25, ('ArrowUp', '^', 1), 1.25, ('Numpad1', '1', 1), ('Numpad2', '2', 1), ('Numpad3', '3', 1), ('NumpadEnter', 'Ent', 1, 2)]),
 (5.4, [('ControlLeft', 'Ctrl', 1.5), 1, ('AltLeft', 'Alt', 1.5), ('Space', '', 7), ('AltRight', 'Alt', 1.5), 1, ('ControlRight', 'Ctrl', 1.5), .25, ('ArrowLeft', '<', 1), ('ArrowDown', 'v', 1), ('ArrowRight', '>', 1), .25, ('Numpad0', '0', 2), ('NumpadDecimal', '.', 1)]),
]
keys = []; alpha = lambda c: c.startswith(('Key', 'Digit', 'Numpad')) and len(c) < 8 or c in ('Space', 'Minus', 'Equal', 'Comma', 'Period', 'Slash', 'Semicolon', 'Quote', 'Backquote', 'BracketLeft', 'BracketRight', 'Backslash')
for ry, items in rows:
    x = 0
    for it in items:
        if not isinstance(it, tuple): x += it; continue
        code, label, w = it[:3]; hgt = it[3] if len(it) > 3 else 1
        cx, cy = (x + w / 2 - 11.25) * U, (3.2 - ry - hgt / 2) * U; x += w
        bw, bd = w * U - .0012, hgt * U - .0012
        rings = [[(a + ox, b + oy, z) for a, b in rrect(bw - ins, bd - ins, .0022, 1)] for ins, ox, oy, z in ((0, 0, 0, -.002), (.0004, 0, 0, .001), (.0058, 0, .0008, .0098), (.0075, 0, .0008, .0102))]
        loc = KR @ Matrix.Translation((cx, cy, .0065))
        o = loft([[loc @ Vector(p) for p in r] for r in rings], 'Key_' + code, 'beige' if alpha(code) else 'beige2', 'keyboard', (False, True), smooth=30)
        keys.append((o, code, loc @ Vector((0, 0, .0103)), label, loc))
        if label:      # printed legend, sits on the cap and is joined to it
            cu = bpy.data.curves.new('t', 'FONT'); cu.body = label; cu.size = .0088 if len(label) == 1 else .0050; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 1; cu.offset = .00025
            t = bpy.data.objects.new('t', cu); scene.collection.objects.link(t); bpy.context.view_layer.update()
            me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t)
            me.transform(loc @ Matrix.Translation((0, .0008, .01035))); me.materials.clear(); me.materials.append(M['dark'])
            t = bpy.data.objects.new('Key_%s_t' % code, me); scene.collection.objects.link(t); groups['keyboard'].append(t); keys.append((t, code, None, None, loc))

# ---------------------------------------------------------------- the man (faces -Y, feet at the origin, then placed)
G = 'man'; man = []                                  # (object, weight function)
def add(o, w): man.append((o, w)); return o
def lerp(a, b, t): return a + (b - a) * t
def ss(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def w_torso(p):
    s = ss(1.0, 1.16, p.z); c = ss(1.16, 1.34, p.z)
    return {'hips': 1 - s, 'spine': s * (1 - c), 'chest': s * c}
def fix(b): return lambda p: {b: 1}
def w_neck(p): t = ss(1.51, 1.585, p.z); return {'chest': 1 - t, 'head': t}
torso = [(.84, .150, .105, .012), (.90, .168, .118, .010), (.97, .166, .114, .006), (1.02, .160, .108, .004), (1.05, .168, .116, 0), (1.12, .170, .117, -.002), (1.22, .178, .121, -.004),
         (1.32, .193, .127, -.004), (1.39, .200, .124, 0), (1.435, .196, .114, .006), (1.468, .172, .100, .010), (1.495, .130, .086, .013), (1.515, .092, .074, .014), (1.525, .072, .068, .012)]
add(loft([ell((0, y, z), a, b, 20, 2.5) for z, a, b, y in torso[4:]], 'shirt', 'shirt', G, (True, True)), w_torso)
add(loft([ell((0, y, z), a, b, 20, 2.5) for z, a, b, y in torso[:4]] + [ell((0, 0, 1.045), .163, .111, 20, 2.5)], 'pelvis', 'trousers', G), fix('hips'))
add(loft([ell((0, 0, z), a, b, 20, 2.5) for z, a, b in ((1.018, .1665, .1145), (1.022, .170, .118), (1.050, .172, .120), (1.054, .1665, .1145))], 'belt', 'leather', G), fix('hips'))
add(box('buckle', (0, -.121, 1.036), (.045, .012, .034), 'steel', G, .003), fix('hips'))
for sx in (-1, 1):
    leg = [((.088, .012, .92), .098), ((.094, .008, .80), .092), ((.100, .002, .62), .078), ((.104, -.002, .50), .070), ((.108, .010, .32), .066), ((.112, .016, .12), .062), ((.112, .012, .045), .066)]
    add(tube([(sx * p[0], p[1], p[2]) for p, r in leg], [r for p, r in leg], 'leg', 'trousers', G, 12, 1.12), fix('hips'))
    add(loft([[(sx * .115 + a, -.045 + o + b, z) for a, b in rrect(w, d, .036, 3)] for w, d, o, z in ((.094, .285, 0, 0), (.098, .29, 0, .018), (.092, .27, .004, .05), (.074, .15, .052, .085), (.066, .10, .066, .10))], 'shoe', 'leather', G), fix('hips'))
    # arm: shoulder, elbow, wrist
    S_, E_, W_ = Vector((sx * .188, .008, 1.432)), Vector((sx * .252, .022, 1.150)), Vector((sx * .272, -.055, .905))
    side = 'L' if sx > 0 else 'R'
    def w_arm(p, side=side, E_=E_, W_=W_, S_=S_):
        ch = 1 - ss(.0, .075, abs(p.x) - .125); e = ss(E_.z + .045, E_.z - .045, p.z) if False else 1 - ss(E_.z - .045, E_.z + .045, p.z); h = 1 - ss(W_.z - .014, W_.z + .014, p.z)
        u = 1 - ch
        return {'chest': ch, 'upper.' + side: u * (1 - e), 'fore.' + side: u * e * (1 - h), 'hand.' + side: u * e * h}
    path = [S_ + Vector((-sx * .085, 0, -.004)), S_ + Vector((-sx * .042, 0, -.006)), S_.lerp(E_, .09) + Vector((-sx * .008, 0, -.004)), S_.lerp(E_, .3), S_.lerp(E_, .55), S_.lerp(E_, .82), E_, E_.lerp(W_, .18), E_.lerp(W_, .45), E_.lerp(W_, .75), E_.lerp(W_, .9)]
    add(tube(path, [.036, .052, .060, .062, .059, .054, .053, .053, .050, .043, .041], 'sleeve', 'shirt', G, 12), w_arm)
    add(tube([E_.lerp(W_, .885), E_.lerp(W_, .895), E_.lerp(W_, 1.03), E_.lerp(W_, 1.04)], [.036, .044, .042, .034], 'cuff', 'shirt', G, 12, .85), w_arm)
    # hand: palm + fingers, hanging, relaxed curl
    d = (W_ - E_).normalized(); d = (d + Vector((0, .10, -.35))).normalized(); fw = Vector((0, -1, 0)); fw = (fw - d * fw.dot(d)).normalized(); out = d.cross(fw).normalized()   # fw: thumb side
    inn = out if out.x * sx < 0 else -out             # toward the thigh
    def hring(c, a, b): return ell(c, a, b, 10, 2.8, fw, inn)
    add(loft([hring(W_ + d * t, a, b) for t, a, b in ((-.01, .026, .020), (.02, .028, .019), (.05, .040, .017), (.085, .043, .015), (.100, .040, .012))], 'palm', 'skin', G), fix('hand.' + side))
    for i, ln in enumerate((.072, .080, .075, .060)):
        b0 = W_ + d * (.092 - .004 * abs(i - 1)) + fw * (.031 - i * .0205)
        p1 = b0 + (d + inn * .22).normalized() * ln * .45; p2 = p1 + (d + inn * .75).normalized() * ln * .32; p3 = p2 + (d + inn * 1.2).normalized() * ln * .25
        add(tube([b0, p1, p2, p3], [.0105, .0098, .0090, .0066], 'finger', 'skin', G, 7, up=fw), fix('hand.' + side))
    t0 = W_ + d * .028 + fw * .026
    add(tube([t0, t0 + (d + fw * .9 + inn * .3).normalized() * .034, t0 + (d + fw * .9 + inn * .3).normalized() * .034 + (d + fw * .2 + inn * .35).normalized() * .034], [.0135, .0118, .0080], 'thumb', 'skin', G, 8, up=inn), fix('hand.' + side))
# neck and head: a blank face, only a jaw and a skull
add(loft([ell((0, y, z), r, r * 1.04, 14) for z, r, y in ((1.49, .064, .014), (1.53, .058, .012), (1.575, .055, .010), (1.62, .056, .012))], 'neck', 'skin', G), w_neck)
HR = [(1.566, .020, .022, -.052), (1.572, .036, .038, -.044), (1.590, .052, .062, -.026), (1.620, .065, .084, -.011), (1.655, .0725, .0945, -.003), (1.700, .0775, .0990, .001), (1.740, .0780, .0985, .004), (1.775, .0705, .0890, .007), (1.800, .0520, .0670, .009), (1.814, .0260, .0340, .010), (1.818, .004, .005, .010)]
add(loft([ell((0, y, z), a, b, 22, 2.15) for z, a, b, y in HR], 'head', 'skin', G, smooth=80), fix('head'))
HEADK = 1.07
def skull(th, z, off):                               # th: 0 = face, +90 = his left
    for (z0, a0, b0, y0), (z1, a1, b1, y1) in zip(HR, HR[1:]):
        if z <= z1 or z1 == HR[-1][0]:
            t = max(0, min(1, (z - z0) / (z1 - z0))); a, b, y = lerp(a0, a1, t), lerp(b0, b1, t), lerp(y0, y1, t); break
    s, c = math.sin(th), math.cos(th); up = ss(1.76, 1.815, z)
    return Vector((s * (a + off * (1 - up * .3)), y - c * (b + off * (1 - up * .3)), z + off * up))
def hairline(th):
    a = abs(math.degrees(math.atan2(math.sin(th), math.cos(th))))
    return lerp(1.757, 1.735, ss(0, 48, a)) if a < 48 else lerp(1.735, 1.622, ss(48, 74, a)) if a < 74 else lerp(1.622, 1.575, ss(95, 150, a))
N = 40; rings = []
for k, (t, off) in enumerate(((0, .003), (.02, .012), (.14, .019), (.32, .023), (.52, .024), (.72, .022), (.88, .017), (1, .012))):
    ring = []
    for i in range(N):
        th = 2 * math.pi * i / N; lo = hairline(th); z = lerp(lo, 1.816, t); jit = (.004 if i % 2 else -.003) * (1 - t)
        ring.append(skull(th, z, off + jit) + Vector((0, 0, -jit * 1.6 if k < 2 else 0)))
    rings.append(ring)
add(loft(rings, 'hair', 'hair', G, (False, True), smooth=40), fix('head'))
def lock(th0, z0, th1, z1, w, lift, tip=.0025):      # one clump of hair lying over the skull
    P = []; R = []
    for i in range(6):
        t = i / 5; P.append(skull(math.radians(lerp(th0, th1, t)), lerp(z0, z1, t ** 1.35), lerp(.020, lift, t) + .008 * math.sin(t * math.pi))); R.append(lerp(w, tip, t ** 2.2))
    add(tube(P, R, 'lock', 'hair', G, 6, .55, up=Vector((0, -.4, 1))), fix('head'))
for a in ((-34, 1.806, -48, 1.722, .017, .013), (-26, 1.808, -24, 1.722, .018, .016), (-22, 1.808, -2, 1.728, .019, .018), (-20, 1.808, 18, 1.730, .018, .018), (-16, 1.809, 36, 1.728, .018, .016), (-10, 1.810, 54, 1.706, .018, .013),
          (30, 1.806, 70, 1.655, .018, .013), (-50, 1.80, -72, 1.650, .018, .012), (60, 1.80, 90, 1.612, .020, .014), (-70, 1.80, -92, 1.610, .020, .014), (95, 1.795, 112, 1.588, .021, .014), (-100, 1.795, -114, 1.588, .021, .014),
          (130, 1.79, 138, 1.560, .022, .014), (-130, 1.79, -140, 1.562, .022, .014), (160, 1.79, 162, 1.550, .023, .015), (-162, 1.79, -168, 1.548, .023, .015), (0, 1.812, 160, 1.72, .018, .026), (-10, 1.812, -150, 1.73, .018, .026)): lock(*a)
# collar and tie
for sx in (-1, 1):                                   # a folded strip round the neck, longest at the points
    rings = []
    for th, r, z in ((9, .080, 1.527), (22, .106, 1.494), (36, .122, 1.466), (58, .117, 1.490), (88, .110, 1.508), (125, .092, 1.528), (178, .086, 1.532)):
        t = math.radians(th); dx, dy = sx * math.sin(t), -math.cos(t); at = lambda r, z: (dx * r, .012 + dy * r, z)
        rings.append([at(.060, 1.552), at(.068, 1.554), at(r + .006, z), at(r - .002, z - .003)])
    add(loft(rings, 'collar', 'shirt', G, smooth=30), fix('chest'))
add(loft([ell((0, y, z), a, b, 20, 2.1) for z, a, b, y in ((1.505, .078, .076, .012), (1.548, .066, .064, .012), (1.549, .058, .057, .012))], 'band', 'shirt', G, (False, False)), fix('chest'))
add(loft([[(a, y + b, z) for a, b in rrect(w, .016, .004, 1)] for z, w, y in ((1.528, .034, -.072), (1.512, .038, -.080), (1.488, .024, -.090))], 'knot', 'tie', G), fix('chest'))
add(loft([[(a, y + b, z) for a, b in rrect(w, .009, .003, 1)] for z, w, y in ((1.490, .026, -.090), (1.44, .040, -.114), (1.36, .054, -.131), (1.26, .064, -.134), (1.16, .072, -.130), (1.095, .076, -.128), (1.05, .006, -.128))], 'tie', 'tie', G), w_torso)

# the cowboy look: black jacket over a grey t-shirt, black trousers, black hat, and a mask with two eye holes and no mouth
def cowboy():
    gone = ('pelvis', 'leg', 'shoe', 'hair', 'lock', 'collar', 'band', 'knot', 'tie')
    for o, w in man[:]:
        n = o.name.split('.')[0]
        if n in gone: man.remove((o, w)); groups[G].remove(o); bpy.data.objects.remove(o); continue
        new = dict(shirt='tee', sleeve='jacket', cuff='jacket', belt='black').get(n)
        if new: o.data.materials[0] = M[new]
        if n in ('sleeve', 'cuff'):
            for v, d in [(v, v.normal.copy()) for v in o.data.vertices]: v.co += d * .006
    # legs that part at 0.46 of his height, boot-cut over pointed boots with a heel
    add(loft([ell((0, .010, z), a, b, 16, 2.3) for z, a, b in ((.815, .010, .030), (.84, .040, .052), (.875, .090, .070), (.915, .140, .086), (.955, .164, .106), (1.03, .163, .111))], 'pelvis', 'pants', G, smooth=80), fix('hips'))
    for sx in (-1, 1):
        leg = [((.080, .010, .99), .080), ((.084, .010, .93), .092), ((.088, .009, .86), .089), ((.095, .006, .78), .083), ((.101, .001, .62), .073), ((.104, -.003, .50), .066), ((.108, .008, .32), .061), ((.112, .016, .14), .061), ((.112, .012, .035), .070)]
        add(tube([(sx * q[0], q[1], q[2]) for q, _ in leg], [k for _, k in leg], 'leg', 'pants', G, 10, 1.10), fix('hips'))
        toe = lambda a, b, d: a * (1 - .62 * max(0, -b / (d / 2)) ** 2.2)
        add(loft([[(sx * .114 + toe(a, b, d), -.050 + o + b, z + lift * max(0, -b / (d / 2)) ** 2) for a, b in rrect(w, d, .034, 2)] for w, d, o, z, lift in ((.088, .285, 0, .020, .004), (.094, .300, 0, .032, .004), (.084, .225, .030, .056, -.004), (.070, .110, .062, .088, 0))], 'boot', 'black', G), fix('hips'))
        add(box('heel', (sx * .114, .058, .012), (.070, .066, .024), 'black', G, .003), fix('hips'))
    def body(th, z, off):                            # th: 0 = front, +90 = his left
        for (z0, a0, b0, y0), (z1, a1, b1, y1) in zip(torso, torso[1:]):
            if z <= z1: break
        t = max(0, min(1, (z - z0) / (z1 - z0))); s, c = math.sin(th), math.cos(th); f = lambda x: math.copysign(abs(x) ** .8, x)
        return Vector(((lerp(a0, a1, t) + off) * f(s), lerp(y0, y1, t) - (lerp(b0, b1, t) + off) * f(c), z))
    # jacket: a thick open shell, hanging a little loose at the hem
    J = [(.875, .036, 27), (.885, .040, 27), (.93, .036, 26), (1.02, .032, 24), (1.12, .028, 21), (1.22, .024, 18), (1.32, .020, 17), (1.40, .017, 18), (1.45, .015, 21), (1.48, .014, 26), (1.505, .012, 34)]
    def at(z, k):
        for p, q in zip(J, J[1:]):
            if z <= q[0]: break
        return lerp(p[k], q[k], max(0, min(1, (z - p[0]) / (q[0] - p[0]))))
    def strip(z, a0, a1, hi, lo, n):                 # closed ring: out along the surface, back underneath
        A_ = [math.radians(lerp(a0, a1, i / n)) for i in range(n + 1)]
        return [body(a, z, hi) for a in A_] + [body(a, z, lo) for a in reversed(A_)]
    add(loft([strip(z, g, 360 - g, off, off - .012, 18) for z, off, g in J], 'jacket', 'jacket', G), w_torso)
    for sx in (-1, 1):
        L = [(1.19, 1), (1.25, 6), (1.32, 13), (1.39, 21), (1.425, 25), (1.432, 14), (1.47, 13)]
        add(loft([strip(z, sx * (at(z, 2) - 1), sx * (at(z, 2) + w), at(z, 1) + .010, at(z, 1) - .002, 3) for z, w in L], 'lapel', 'jacket', G, smooth=30), w_torso)
        add(tube([body(math.radians(sx * at(z, 2)), z, at(z, 1) - .003) for z in (.885, .95, 1.03, 1.11, 1.19)], .0028, 'zip', 'steel', G, 6), w_torso)
        add(loft([strip(z, sx * a, sx * (a + 7), at(z, 1) + .004, at(z, 1) - .004, 3) for z, a in ((.945, 50), (1.00, 44), (1.05, 39))], 'pocket', 'jacket', G, smooth=20), w_torso)
        rings = []
        for th, r, z in ((30, .128, 1.452), (46, .132, 1.468), (70, .128, 1.486), (100, .124, 1.496), (140, .120, 1.500), (180, .118, 1.500)):
            t = math.radians(th); q = lambda r, z: (sx * math.sin(t) * r, .014 - math.cos(t) * r, z)
            rings.append([q(.080, 1.556), q(.090, 1.560), q(r + .008, z), q(r - .004, z - .005)])
        add(loft(rings, 'collarJ', 'jacket', G, smooth=30), fix('chest'))
    add(loft([ell((0, y, z), a, b, 20, 2.1) for z, a, b, y in ((1.500, .092, .080, .012), (1.522, .080, .074, .012), (1.530, .070, .067, .012), (1.526, .060, .058, .012))], 'neckline', 'tee', G, (False, False)), fix('chest'))
    # hair that shows below the hat
    N = 28; rings = []
    for t, off in ((0, .003), (.03, .010), (.25, .015), (.6, .015), (1, .010)):
        rings.append([skull(2 * math.pi * i / N, lerp(hairline(2 * math.pi * i / N), 1.768, t), off + (.003 if i % 2 else -.003) * (1 - t)) + Vector((0, 0, (-.012 if i % 2 else .004) * (1 - t) * (t < .1) * (1 + math.sin(i * 2.3) * .5))) for i in range(N)])
    add(loft(rings, 'hair', 'hair', G, (False, True), smooth=40), fix('head'))
    # mask: a hard shell with a brow, a nose and two holes; behind the holes there is only black
    eye = lambda sx: (sx * 24, 1.694)
    def face(a, z, off):
        g = lambda da, dz, wa, wz: math.exp(-((a - da) / wa) ** 2 - ((z - dz) / wz) ** 2)
        off += .013 * g(0, 1.664, 7, .020) + .005 * g(0, 1.690, 5, .022) + .005 * g(0, 1.722, 40, .010) + .004 * (g(38, 1.655, 14, .018) + g(-38, 1.655, 14, .018)) - .004 * (g(24, 1.694, 11, .013) + g(-24, 1.694, 11, .013)) + .003 * g(0, 1.592, 22, .014)
        return skull(math.radians(a), z, off)
    def shell(name, material, hi, lo, z0, z1, wide, nz, na):
        rings = []
        for i in range(nz + 1):
            z = lerp(z0, z1, i / nz); W = wide * (.62 + .38 * ss(z0, z0 + .055, z)); ang = [lerp(-W, W, k / na) for k in range(na + 1)]
            rings.append([face(a, z, hi) for a in ang] + [face(a, z, lo) for a in reversed(ang)])
        return add(loft(rings, name, material, G, smooth=60), fix('head'))
    m = shell('mask', 'mask', .017, .011, 1.574, 1.746, 78, 16, 20)
    for sx in (-1, 1):
        a, z = eye(sx); c = face(a, z, .012); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=1)
        for v in bm.verts: v.co = Vector((v.co.x * .0205, v.co.y * .030, v.co.z * .0140))
        bm.transform(Matrix.Translation(c) @ Matrix.Rotation(math.radians(a * .8), 4, 'Z') @ Matrix.Rotation(math.radians(sx * -8), 4, 'Y'))
        cut = finish(bm, 'cut', 'void', 'cutters'); md = m.modifiers.new('eye', 'BOOLEAN'); md.object = cut; md.operation = 'DIFFERENCE'; md.solver = 'EXACT'
        bpy.context.view_layer.objects.active = m; bpy.ops.object.modifier_apply(modifier='eye'); bpy.data.objects.remove(cut)
    groups.pop('cutters')
    for sx in (-1, 1):
        add(loft([[skull(math.radians(sx * a), z, o) for a, o in ((3, .0055), (14, .006), (26, .006), (38, .006), (50, .0055), (50, .001), (3, .001))] for z in (1.664, 1.680, 1.694, 1.708, 1.726)], 'eyes', 'void', G), fix('head'))
    add(loft([[skull(math.radians(a), z, o) for z, o in ((1.690, .016), (1.704, .016), (1.704, .0225), (1.690, .0225))] for a in range(72, 289, 12)], 'strap', 'black', G, smooth=60), fix('head'))
    # hat: pinched crown and a brim that rises at the sides and dips in front
    H0 = Matrix.Translation((0, .004, 1.762)) @ Matrix.Rotation(math.radians(5), 4, 'X') @ Matrix.Rotation(math.radians(-4), 4, 'Y'); N = 24
    def hat(name, rows, material='felt', **k): return add(loft([[H0 @ Vector(f(2 * math.pi * i / N)) for i in range(N)] for f in rows], name, material, G, **k), fix('head'))
    def crown(t, k=1, grow=0):
        def f(th):
            d = abs(math.degrees(math.atan2(math.sin(th), math.cos(th)))); p = 1 - .17 * t * math.exp(-((d - 42) / 20) ** 2)
            x, y = (lerp(.103, .086, t) * p + grow) * k * math.sin(th), -(lerp(.126, .112, t) * p + grow) * k * math.cos(th)
            z = .128 * t + (.010 * math.cos(th) * t if k == 1 else .010 * math.cos(th) * k + .012 * (1 - k) - .034 * math.exp(-(x / .030) ** 2) * min(1, (1 - k) * 3.5))
            return x, y, z
        return f
    def brim(t, dz):
        def f(th):
            s2 = math.sin(th) ** 2
            return lerp(.100, .186, t) * math.sin(th) * (1 - .10 * t * t * s2), -lerp(.123, .215, t) * math.cos(th), dz + .062 * s2 * t ** 2.2 - .020 * (1 - s2) * t ** 1.5
        return f
    hat('crown', [crown(t) for t in (0, .2, .45, .7, .88, .97)] + [crown(1, k) for k in (.95, .82, .62, .40, .18, .03)], smooth=60)
    hat('brim', [brim(t, 0) for t in (0, .25, .5, .75, .93, 1)] + [brim(t, .006) for t in (1, .93, .75, .5, .25, 0)], caps=(False, False), smooth=60)
    hat('hatband', [crown(.05, 1, .001), crown(.06, 1, .004), crown(.21, 1, .004), crown(.22, 1, .001)], 'black', caps=(False, False), smooth=30)
if A.look == 'cowboy': cowboy()

bones = {'hips': (None, (0, 0, .92), (0, 0, 1.05)), 'spine': ('hips', (0, 0, 1.05), (0, 0, 1.22)), 'chest': ('spine', (0, 0, 1.22), (0, 0, 1.50)), 'head': ('chest', (0, .01, 1.555), (0, .01, 1.80))}
for s, sx in (('L', 1), ('R', -1)):
    bones['upper.' + s] = ('chest', (sx * .188, .008, 1.432), (sx * .252, .022, 1.150)); bones['fore.' + s] = ('upper.' + s, (sx * .252, .022, 1.150), (sx * .272, -.055, .905)); bones['hand.' + s] = ('fore.' + s, (sx * .272, -.055, .905), (sx * .28, -.06, .80))
place = Matrix.Translation((.86, 1.03, 0)) @ Matrix.Rotation(math.radians(-20), 4, 'Z')
for o, w in man:
    if o.name.split('.')[0] in ('head', 'hair', 'lock', 'mask', 'eyes', 'strap'):
        for v in o.data.vertices: v.co = Vector((v.co.x * HEADK, v.co.y * HEADK, 1.572 + (v.co.z - 1.572) * HEADK))
    acc = {}
    for v in o.data.vertices:
        for b, x in w(v.co).items():
            if x > .001: acc.setdefault(b, []).append((v.index, x))
    for b, lst in acc.items():
        g = o.vertex_groups.new(name=b)
        for i, x in lst: g.add([i], x, 'REPLACE')
    o.data.transform(place)
arm = bpy.data.objects.new('Rig', bpy.data.armatures.new('Rig')); scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for n_, (par, h, t) in bones.items():
    b = arm.data.edit_bones.new(n_); b.head = place @ Vector(h); b.tail = place @ Vector(t)
    if par: b.parent = arm.data.edit_bones[par]
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- lights
def light(name, kind, loc, energy, col, **k):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = col
    for a, b in k.items(): setattr(d, a, b)
    o = bpy.data.objects.new(name, d); o.location = loc; scene.collection.objects.link(o); return o
lamp = [light('lamp', 'POINT', (LX, LY, LZ - .005), 17, (1, .74, .44), shadow_soft_size=.035),
        light('hall', 'AREA', (0, YO - 1.35, HH - .07), 9, (1, .86, .50), shape='RECTANGLE', size=.12, size_y=1.0)]
crt = [light('crt', 'AREA', (PX, FY + .008, SZ), 5, (.42, 1, .60), shape='RECTANGLE', size=SW * .96, size_y=SH * .96)]
crt[0].rotation_euler = (math.radians(90), 0, 0)      # area lights shine down -Z; this aims it at the player
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.35, .5, .7, 1); bg.inputs[1].default_value = 0
glass.visible_shadow = True

# ---------------------------------------------------------------- join groups
def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
codes = sorted({k[1] for k in keys})
for o, code, *_ in keys:
    at = o.data.attributes.new('key', 'INT', 'FACE')
    for d in at.data: d.value = codes.index(code) + 1
at = None
for o in door_parts:
    for d in o.data.attributes.new('key', 'INT', 'FACE').data: d.value = 1
joined = {}
for g, size in (('room', 1024), ('desk', 768), ('computer', 1024), ('keyboard', 1024), ('man', 768)):
    select(groups[g]); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = g
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='bake'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    joined[g] = (o, int(size * A.scale)); print(g, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons), flush=True)

cy = scene.cycles; cy.samples = A.samples; cy.max_bounces = 6; cy.sample_clamp_indirect = .8; cy.use_denoising = True
if A.preview:
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
    cam.location = (0, -3.6, 1.6); cam.rotation_euler = (math.radians(86), 0, 0); cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(50)
    scene.render.resolution_x, scene.render.resolution_y = 960, 540; cy.use_denoising = True
    scene.view_settings.view_transform = 'Standard'; scene.render.filepath = os.path.abspath(A.preview); bpy.ops.render.render(write_still=True); sys.exit()

if A.portrait:
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.sensor_fit = 'VERTICAL'
    scene.view_settings.view_transform = 'Standard'
    def aim(o, pos, at): o.location = pos; o.rotation_euler = (Vector(at) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    def shot(name, pos, at, fov, w, h):
        aim(cam, pos, at); cam.data.angle = math.radians(fov); scene.render.resolution_x, scene.render.resolution_y = w, h
        scene.render.filepath = os.path.abspath(f'{A.portrait}/{name}.png'); bpy.ops.render.render(write_still=True)
    shot('room', (.06, -.72, 1.34), (.40, .6, 1.17), 53, 960, 540)
    for o in scene.objects: o.hide_render = o.type != 'CAMERA' and o is not joined['man'][0]     # then alone, in plain studio light
    bg.inputs[0].default_value = (.13, .135, .15, 1); bg.inputs[1].default_value = .55
    for name, yaw in (('front', 0), ('side', 50), ('back', 180), ('mask', 14)):
        turn = lambda x, y, z: place @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Vector((x, y, z))
        ls = [light('key', 'AREA', (0, 0, 0), 62, (1, .95, .88), size=1.0), light('rim', 'AREA', (0, 0, 0), 110, (.8, .9, 1), size=.8), light('fill', 'AREA', (0, 0, 0), 14, (1, 1, 1), size=2)]
        for o, pos in zip(ls, ((-1.6, -2.0, 2.5), (1.5, 1.7, 2.5), (1.9, -2.2, 1.2))): aim(o, turn(*pos), turn(0, 0, 1.2))
        shot(name, turn(0, -5.0, 1.15), turn(0, 0, .99), 25, 540, 960) if name != 'mask' else shot(name, turn(0, -1.6, 1.66), turn(0, 0, 1.70), 20, 720, 720)
        for o in ls: bpy.data.objects.remove(o)
    sys.exit()

# ---------------------------------------------------------------- bake one texture per light
bk = scene.render.bake; bk.use_pass_glossy = False; bk.use_pass_transmission = False; bk.use_pass_emit = True; bk.margin = 6
fill = light('fill', 'POINT', (.45, -.10, 1.25), 1.6, (1, .80, .55), shadow_soft_size=.25)      # light bouncing off the desk: his hat would hide the eye holes without it
for pas, on, off, amb in (('lamp', lamp, crt, .012), ('crt', crt, lamp, 0)):
    for x in on: x.hide_render = False
    for x in off: x.hide_render = True
    bg.inputs[1].default_value = amb
    for g, (o, size) in joined.items():
        if A.only and g not in A.only.split(','): continue
        fill.hide_render = not (g == 'man' and pas == 'lamp' and A.look == 'cowboy')
        img = bpy.data.images.new(f'{g}_{pas}', size, size)
        for s in o.material_slots:
            nt = s.material.node_tree; nd = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); nd.name = 'BAKE'; nd.image = img; nt.nodes.active = nd
        select([o]); bpy.ops.object.bake(type='COMBINED')
        img.filepath_raw = f'{OUT}/{g}_{pas}.png'; img.file_format = 'PNG'; img.save(); print('baked', g, pas, flush=True)

# ---------------------------------------------------------------- split the keys back out, rig the man, export
for g, (o, _) in joined.items():
    o.data.materials.clear(); o.data.materials.append(bpy.data.materials.new(g))
kb = joined['keyboard'][0]; export = [glass]
caps = {code: loc for _, code, top, _, loc in keys if top is not None}
def split(src, tag, origin, name):                   # lift the faces with this tag into an object of their own
    c = src.copy(); c.data = src.data.copy(); scene.collection.objects.link(c)
    bm = bmesh.new(); bm.from_mesh(c.data); la = bm.faces.layers.int['key']
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[la] != tag], context='FACES'); bm.transform(origin.inverted()); bm.to_mesh(c.data); bm.free()
    c.matrix_world = origin; c.name = name; export.append(c)
for i, code in enumerate(codes): split(kb, i + 1, caps[code], 'Key_' + code)
split(joined['room'][0], 1, HINGE, 'Door')
for src in (kb, joined['room'][0]):
    bm = bmesh.new(); bm.from_mesh(src.data); la = bm.faces.layers.int['key']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[la]], context='FACES'); bm.to_mesh(src.data); bm.free()
m = joined['man'][0]; m.parent = arm; md = m.modifiers.new('Armature', 'ARMATURE'); md.object = arm
export += [o for o, _ in joined.values()] + [arm]
select(export)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/room.glb', export_format='GLB', use_selection=True, export_image_format='NONE', export_animations=False, export_yup=True)
print('done', os.path.getsize(f'{OUT}/room.glb'))
