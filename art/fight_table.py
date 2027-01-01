"""Designs the boss fight in Blender: Jake on a chair, a round black table with a green top, and a revolver between you.

Run:  python art/fight_table.py --out DIR [--samples N] [--only hero,jake,...]
      python art/fight_table.py --out prototype/assets --export --samples 192      for the game, without the gun: that comes from revolver.py
Jake, the materials and the shape helpers come straight from build_scene.py, so he is the same man as in the game.
"""
import sys, os, argparse
ap = argparse.ArgumentParser(); ap.add_argument('--out', required=True); ap.add_argument('--samples', type=int, default=48); ap.add_argument('--only', default=''); ap.add_argument('--export', action='store_true', help='bake the light and write fight.glb and its textures for the game, no pictures'); B = ap.parse_args()
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_scene.py')).read(); mark = '# ---------------------------------------------------------------- '
part = lambda a, b: src[src.index(mark + a) if a else 0:src.index(mark + b)]
sys.argv = ['build_scene.py', '--out', B.out]; exec(part('', 'room') + part('the man', 'lights'))
OUT = os.path.abspath(B.out); os.makedirs(OUT, exist_ok=True); DOWN = .37; FLOOR = DOWN      # he keeps his own height; the floor comes up to meet his chair
bpy.context.view_layer.update(); undo = place.inverted()
for o, w in man: o.data.transform(undo)                                  # back to the origin, facing -Y
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for b in arm.data.edit_bones: b.transform(undo)
bpy.ops.object.mode_set(mode='OBJECT')

M.update(green=mat('green', (.050, .150, .070), rough=1, dirt=.5, scale=5, bump=.25, bumpscale=240), lacquer=mat('lacquer', (.020, .019, .019), rough=.48, dirt=.4, scale=6), brass=mat('brass', (.42, .29, .10), rough=.42, dirt=.6, scale=22),
         gunmetal=mat('gunmetal', (.105, .110, .120), rough=.36, dirt=.6, scale=30), worn=mat('worn', (.30, .30, .30), rough=.42, dirt=.5, scale=45), grip=mat('grip', (.20, .085, .040), rough=.5, dirt=.6, scale=14, stretch=(9, 2, 9)), oak=mat('oak', (.115, .062, .034), rough=.6, dirt=.55, scale=6, stretch=(9, 9, 1)),
         mark=mat('mark', (.45, .03, .02), dirt=.3), ground=mat('ground', (.075, .070, .062), rough=.9, dirt=.55, scale=3), bulb=mat('bulb', (1, 1, 1)))
for k in ('gunmetal', 'worn', 'brass'): M[k].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .65
M['green'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
for k in ('bulb',): b = M[k].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .78, .48, 1); b.inputs['Emission Strength'].default_value = 14

# ---- his legs, bent over the chair
for o, w in man[:]:
    if o.name.split('.')[0] in ('leg', 'boot', 'heel'): man.remove((o, w)); groups[G].remove(o); bpy.data.objects.remove(o)
for sx in (-1, 1):
    leg = [((.080, .070, .930), .080), ((.088, .000, .925), .094), ((.112, -.180, .920), .086), ((.135, -.350, .918), .076), ((.142, -.415, .895), .070), ((.146, -.435, .820), .066), ((.150, -.420, .690), .062), ((.154, -.400, .520), .058), ((.156, -.395, .420), .064)]
    add(tube([(sx * q[0], q[1], q[2]) for q, _ in leg], [r for _, r in leg], 'leg', 'pants', G, 10, 1.05, up=Vector((1, 0, 0))), fix('hips'))
    toe = lambda a, b, d: a * (1 - .62 * max(0, -b / (d / 2)) ** 2.2)
    add(loft([[(sx * .160 + toe(a, b, d), -.455 + o + b, FLOOR + z + lift * max(0, -b / (d / 2)) ** 2) for a, b in rrect(w, d, .034, 2)] for w, d, o, z, lift in ((.088, .285, 0, .006, .004), (.094, .300, 0, .032, .004), (.084, .225, .030, .056, -.004), (.070, .110, .062, .088, 0))], 'boot', 'black', G), fix('hips'))
for o, _ in man:
    if o.name.split('.')[0] in ('leg', 'boot'): o.vertex_groups.new(name='hips').add(range(len(o.data.vertices)), 1, 'REPLACE')
for o, _ in man:
    if o.name.split('.')[0] in ('jacket', 'zip', 'pocket'):              # the hem lies back over the seat instead of going through his legs
        for v in o.data.vertices:
            t = ss(1.06, .88, v.co.z)
            if v.co.y < 0: v.co.y = lerp(v.co.y, v.co.y * .25 + .02, t); v.co.x *= 1 + .16 * t
    m = o.modifiers.new('Armature', 'ARMATURE'); m.object = arm

# ---- pose him: every bone gets a new head and a turn, both in room axes
rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}; head = {b.name: b.head_local.copy() for b in arm.data.bones}; tail = {b.name: b.tail_local.copy() for b in arm.data.bones}
def basis(x, y, z): return Matrix((x, y, z)).transposed()
def pose(lean=.10, nod=.06, hands=None, yaw=0):
    D = {}
    def put(n, R, at): D[n] = Matrix.Translation(at) @ R.to_4x4() @ Matrix.Translation(-head[n])
    X = lambda a: Matrix.Rotation(a, 3, 'X'); put('hips', X(0), head['hips']); put('spine', X(lean * .5), D['hips'] @ head['spine']); put('chest', X(lean), D['spine'] @ head['chest']); put('head', Matrix.Rotation(yaw, 3, 'Z') @ X(nod), D['chest'] @ head['head'])
    for s, sx in (('L', 1), ('R', -1)):
        wrist, fingers, palm, *side = hands[s]; C3 = D['chest'].to_3x3(); S = D['chest'] @ head['upper.' + s]; E0, W0 = head['fore.' + s], head['hand.' + s]; l1, l2 = (E0 - head['upper.' + s]).length, (W0 - E0).length
        if side: wrist, fingers, palm = D['chest'] @ Vector(wrist), C3 @ Vector(fingers), C3 @ Vector(palm)      # on his own body: given for his upright chest, with the side the elbow goes to
        way = Vector(wrist) - S; far = min(way.length, l1 + l2 - .004); way.normalize(); bow = C3 @ Vector(side[0]) if side else Vector((sx * .34, .30, -.80)); bow = (bow - way * bow.dot(way)).normalized(); c = (l1 * l1 + far * far - l2 * l2) / (2 * l1 * far); E = S + way * l1 * c + bow * l1 * math.sqrt(1 - c * c); W1 = S + way * far
        put('upper.' + s, (E0 - head['upper.' + s]).rotation_difference(E - S).to_matrix(), S)
        d0 = (W0 - E0).normalized(); d0 = (d0 + Vector((0, .10, -.35))).normalized(); f0 = Vector((0, -1, 0)); f0 = (f0 - d0 * f0.dot(d0)).normalized(); i0 = d0.cross(f0).normalized(); i0 = i0 if i0.x * sx < 0 else -i0
        d1 = Vector(fingers).normalized(); i1 = Vector(palm); i1 = (i1 - d1 * i1.dot(d1)).normalized(); f1 = (d1.cross(i1)) if (d0.cross(i0)).dot(f0) > 0 else -(d1.cross(i1)); R = basis(d1, f1, i1) @ basis(d0, f0, i0).inverted()
        F = (W0 - E0).rotation_difference(W1 - E).to_matrix(); q = (F.inverted() @ R).to_quaternion(); ax = (W0 - E0).normalized(); tw = 2 * math.atan2(Vector((q.x, q.y, q.z)).dot(ax), q.w); tw = (tw + math.pi) % (2 * math.pi) - math.pi
        put('fore.' + s, F @ Matrix.Rotation(tw * .8, 3, ax), E); put('hand.' + s, R, W1)
    for n in bones: arm.pose.bones[n].matrix = D[n] @ rest[n]; bpy.context.view_layer.update()
    return D
TOP, TC, TR = FLOOR + .745, Vector((0, -.86, 0)), .66                       # table top height, middle, radius
HANDS = {'L': ((.205, -.400, TOP + .046), (-.42, -.90, -.05), (0, 0, -1)), 'R': ((-.190, -.425, TOP + .046), (.50, -.86, -.05), (0, 0, -1))}
pose(hands=HANDS)

# ---- things: each one is a list of objects so it can be shown alone
def group(name, make): before = set(scene.objects); make(); T[name] = [o for o in scene.objects if o not in before]
T = {'jake': [o for o, _ in man]}
ring = lambda r, z, n=40, c=TC: [(c.x + r * math.cos(2 * math.pi * i / n), c.y + r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
def table():
    loft([ring(r, TOP + z) for r, z in ((TR - .10, -.050), (TR - .012, -.050), (TR, -.036), (TR, -.004), (TR - .010, .010), (TR - .040, .012), (TR - .050, .004), (TR - .052, -.004))], 'rim', 'lacquer', 'fight', smooth=30)
    loft([ring(r, TOP + z) for r, z in ((TR - .051, -.010), (TR - .051, .001))], 'felt', 'green', 'fight', smooth=20)
    for r in (TR - .054, .240): loft([ring(r - .0022, TOP + .001), ring(r - .0022, TOP + .0032), ring(r + .0022, TOP + .0032), ring(r + .0022, TOP + .001)], 'inlay', 'brass', 'fight', (False, False), smooth=20)
    for i in range(12): a = 2 * math.pi * (i + .5) / 12; box('stud', (TC.x + (TR + .001) * math.cos(a), TC.y + (TR + .001) * math.sin(a), TOP - .020), (.016, .016, .016), 'brass', 'fight', .004, rot=('Z', a))
    loft([ring(r, FLOOR + z, 12) for r, z in ((.050, .690), (.115, .690), (.110, .655), (.060, .620), (.046, .540), (.052, .330), (.075, .250), (.060, .170), (.085, .120), (.085, .080))], 'column', 'lacquer', 'fight', smooth=40)
    for i in range(4):
        a = math.pi / 4 + math.pi / 2 * i; u = Vector((math.cos(a), math.sin(a), 0)); at = lambda r, z: TC + u * r + Vector((0, 0, FLOOR + z))
        tube([at(.05, .150), at(.16, .125), at(.27, .060), at(.36, .028)], [.036, .032, .026, .024], 'foot', 'lacquer', 'fight', 8)
def chair(y, turn):
    def make():
        X = Matrix.Translation((0, y, FLOOR)) @ Matrix.Rotation(turn, 4, 'Z'); before = set(scene.objects)     # the back is on +Y
        box('seat', (0, 0, .450), (.44, .43, .040), 'oak', 'fight', .010); box('cushion', (0, -.005, .474), (.38, .37, .022), 'leather', 'fight', .010)
        for sx in (-1, 1):
            box('legF', (sx * .185, -.180, .215), (.040, .040, .430), 'oak', 'fight', .005, taper=1.2); tube([(sx * .185, .205, 0), (sx * .185, .190, .440), (sx * .185, .215, .75), (sx * .185, .270, 1.03)], [.021, .023, .021, .018], 'legB', 'oak', 'fight', 6); box('side', (sx * .185, 0, .20), (.020, .36, .026), 'oak', 'fight', .003)
        for z, yy, h in ((1.00, .262, .085), (.84, .232, .050), (.70, .211, .050)): box('slat', (0, yy, z), (.38, .018, h), 'oak', 'fight', .005)
        box('bar', (0, -.180, .15), (.35, .020, .026), 'oak', 'fight', .003)
        for o in scene.objects:
            if o not in before: o.data.transform(X)
    return make
GUN = Matrix.Identity(4)
def revolver():
    """Our own six-shot revolver, 27 cm. Local axes: +Y to the muzzle, +Z up, the grip hangs down at the back."""
    before = set(scene.objects); cyl = lambda y0, y1, r0, r1, z, n, name, m, x=0: loft([[(x + r * math.cos(2 * math.pi * (i + .5) / n), y, z + r * math.sin(2 * math.pi * (i + .5) / n)) for i in range(n)] for y, r in ((y0, r0), (y1, r1))], name, m, 'fight', smooth=40)
    side = lambda pts, w, name, m, bev=.003: slab(pts, w, name, m, bev)
    def slab(pts, w, name, m, bev):
        bm = bmesh.new(); a = [bm.verts.new((-w / 2, y, z)) for y, z in pts]; c = [bm.verts.new((w / 2, y, z)) for y, z in pts]; n = len(pts); bm.faces.new(a); bm.faces.new(c[::-1]); [bm.faces.new((a[i], c[i], c[(i + 1) % n], a[(i + 1) % n])) for i in range(n)]
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=1, affect='EDGES')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return finish(bm, name, m, 'fight', smooth=30, recalc=False, flip=bm.calc_volume(signed=True) < 0)
    cyl(.034, .176, .0105, .0098, .020, 8, 'barrel', 'gunmetal'); cyl(.176, .1775, .0056, .0056, .020, 8, 'bore', 'void'); cyl(.030, .044, .0145, .0145, .020, 8, 'collarG', 'brass'); cyl(.166, .176, .0125, .0125, .020, 8, 'crown', 'worn')
    side([(.034, .028), (.172, .028), (.172, .034), (.034, .036)], .007, 'rib', 'gunmetal', .001); side([(.158, .033), (.172, .033), (.170, .046), (.166, .046)], .004, 'sight', 'worn', .0007)
    tube([(0, .040, .004), (0, .120, .004)], .0052, 'rod', 'worn', 'fight', 6, up=Vector((0, 0, 1))); box('lug', (0, .122, .008), (.010, .012, .016), 'gunmetal', 'fight', .002)
    # the cylinder: six chambers with a groove between each, and one red mark
    N = 36; R = lambda i: .0218 - .0042 * max(0, math.cos(6 * 2 * math.pi * i / N)) ** 6
    loft([[(R(i) * k * math.sin(2 * math.pi * i / N), y, .010 + R(i) * k * math.cos(2 * math.pi * i / N)) for i in range(N)] for y, k in ((-.018, .93), (-.016, 1), (.026, 1), (.029, .93))], 'drum', 'worn', 'fight', smooth=35)
    for i in range(6): a = math.radians(30 + 60 * i); cyl(.0285, .0300, .0052, .0052, .010 + .0145 * math.cos(a), 8, 'chamber', 'void', .0145 * math.sin(a)); cyl(-.0200, -.0178, .0060, .0060, .010 + .0145 * math.cos(a), 8, 'case', 'brass', .0145 * math.sin(a))
    box('dot', (0.0205, .006, .0165), (.004, .010, .008), 'mark', 'fight', .001)
    side([(.036, .031), (.036, .039), (-.030, .040), (-.046, .030), (-.050, .004), (-.040, -.018), (.036, -.020), (.036, -.0125), (-.022, -.0125), (-.024, .033)], .017, 'frame', 'gunmetal', .0015)
    tube([(0, .022, -.018), (0, .020, -.036), (0, .004, -.044), (0, -.018, -.040), (0, -.029, -.030), (0, -.037, -.016)], .0030, 'guard', 'gunmetal', 'fight', 6, up=Vector((1, 0, 0))); tube([(0, .000, -.018), (0, .003, -.027), (0, .000, -.036)], [.0036, .0030, .0022], 'trigger', 'worn', 'fight', 6, up=Vector((1, 0, 0)))
    side([(-.036, .030), (-.048, .034), (-.062, .046), (-.066, .042), (-.054, .024), (-.044, .018)], .007, 'hammer', 'worn', .001)
    side([(-.026, -.012), (-.052, .010), (-.064, -.006), (-.076, -.040), (-.090, -.078), (-.086, -.092), (-.058, -.096), (-.050, -.086), (-.047, -.056), (-.036, -.032)], .0125, 'spine', 'gunmetal', .002)
    side([(-.030, -.016), (-.052, .002), (-.061, -.010), (-.073, -.042), (-.086, -.078), (-.082, -.088), (-.060, -.091), (-.053, -.084), (-.050, -.056), (-.040, -.034)], .027, 'gripW', 'grip', .0055)
    for z, y in ((-.030, -.052), (-.074, -.068)): cyl2 = tube([(-.0146, y, z), (.0146, y, z)], .0034, 'screw', 'brass', 'fight', 6)
    for o in scene.objects:
        if o not in before: o.data.transform(GUN)
def lamp_():
    c = Vector((TC.x, TC.y - .04, 0)); Z = FLOOR + 2.16; loft([ring(r, Z + z, 20, c) for r, z in ((.190, -.075), (.060, .055), (.030, .085), (.026, .085), (.055, .048), (.183, -.075))], 'shade', 'lacquer', 'fight', (False, False), smooth=30); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=.030); bm.transform(Matrix.Translation((c.x, c.y, Z - .020))); finish(bm, 'bulb', 'bulb', 'fight'); tube([(c.x, c.y, Z + .08), (c.x, c.y, Z + 1.4)], .005, 'cord', 'dark', 'fight', 6)
def floor_(): loft([ring(2.6, FLOOR - .02, 40, Vector((0, -.5, 0))), ring(2.6, FLOOR, 40, Vector((0, -.5, 0)))], 'ground', 'ground', 'fight', smooth=0)
def lying(angle): return Matrix.Translation(TC + Vector((0, 0, TOP + .0245))) @ Matrix.Rotation(math.radians(angle), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'Y') @ Matrix.Scale(1.12, 4) @ Matrix.Translation((0, -.045, -.010))      # on its side; 0 points at Jake, 180 at you
group('table', table); group('seat', chair(.075, 0)); group('yours', chair(-1.72, math.pi)); GUN = lying(158); group('gun', revolver); group('lamp', lamp_); group('floor', floor_)

# ---- pictures
def light(kind, loc, at, energy, col, **k):
    d = bpy.data.lights.new('l', kind); d.energy = energy; d.color = col; [setattr(d, a, b) for a, b in k.items()]; o = bpy.data.objects.new('l', d); scene.collection.objects.link(o); aim(o, loc, at); return o
def aim(o, pos, at): o.location = pos; o.rotation_euler = (Vector(at) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.sensor_fit = 'VERTICAL'; cam.data.clip_start = .01
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background'].inputs
cy = scene.cycles; cy.samples = B.samples; cy.max_bounces = 4; cy.use_denoising = False; cy.pixel_filter_type = 'BOX'; cy.filter_width = .01; scene.view_settings.view_transform = 'Standard'; scene.render.film_transparent = True; scene.render.image_settings.color_mode = 'RGBA'; scene.render.threads_mode = 'FIXED'; scene.render.threads = 4
def table_light():
    bg[0].default_value = (.5, .6, .8, 1); bg[1].default_value = .004; c = Vector((TC.x, TC.y - .04, FLOOR + 2.12))
    return [light('SPOT', c, (c.x, c.y, 0), 74, (1, .78, .50), spot_size=math.radians(128), spot_blend=.5, shadow_soft_size=.04), light('SPOT', (-.28, -1.55, 1.42), (0, -.05, 1.66), 5.5, (1, .88, .70), spot_size=math.radians(26), spot_blend=.8, shadow_soft_size=.10), light('SPOT', (0, -1.0, TOP + .25), (0, 0, 1.52), 1.6, (.84, 1, .78), spot_size=math.radians(70), spot_blend=1, shadow_soft_size=.15), light('SPOT', (.75, .95, 2.05), (.05, 0, 1.55), 26, (.60, .72, 1), spot_size=math.radians(50), spot_blend=.6, shadow_soft_size=.08)]
def hands_light(man):
    '''His hands turn over in the game, so they get soft light from all sides, painted over the first picture.'''
    o = man.copy(); o.data = man.data.copy(); scene.collection.objects.link(o); o.modifiers.clear(); bm = bmesh.new(); bm.from_mesh(o.data); la = bm.faces.layers.int['hand']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if not f[la]], context='FACES'); bm.to_mesh(o.data); bm.free()
    size = bpy.data.images['man'].size[0]; img = bpy.data.images.new('hands', size, size); bg[0].default_value = (1, .84, .66, 1); bg[1].default_value = .34
    for sl in o.material_slots: nt = sl.material.node_tree; nt.nodes['BAKE'].image = img
    for x in scene.objects: x.hide_render = x is not o
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='COMBINED')
    import numpy as np; a, b = (np.array(bpy.data.images[n].pixels[:]).reshape(-1, 4) for n in ('man', 'hands')); on = b[:, :3].sum(1) > .004; a[on] = b[on]; a[:, 3] = 1; im = bpy.data.images['man']; im.pixels[:] = a.ravel().tolist(); im.save(); bpy.data.objects.remove(o)
    for x in scene.objects: x.hide_render = False
    print('hands', int(on.sum()), flush=True)
def export():
    [bpy.data.objects.remove(o) for k in ('gun', 'yours') for o in T.pop(k)]      # the gun of the game comes from revolver.py
    for k in ('gunmetal', 'worn', 'brass'): M[k].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0
    def join(objs):
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); return bpy.context.view_layer.objects.active
    def bake(o, name, size):
        o.name = name
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='bake'); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
        img = bpy.data.images.new(name, size, size)
        for sl in o.material_slots: nt = sl.material.node_tree; nd = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); nd.name = 'BAKE'; nd.image = img; nt.nodes.active = nd
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.bake(type='COMBINED'); img.filepath_raw = f'{OUT}/fight_{name}.png'; img.file_format = 'PNG'; img.save(); print('baked', name, len(o.data.polygons), flush=True); return o
    cy.use_denoising = True; bk = scene.render.bake; bk.use_pass_glossy = False; bk.use_pass_transmission = False; bk.margin = 6; L = table_light(); arms = [o for o in T['jake'] if o.name.split('.')[0] in ('sleeve', 'cuff', 'palm', 'finger', 'thumb')]
    for o in arms: o.hide_render = True                                  # his hands move, so they leave no shadow on the cloth
    out = [bake(join(T['table'] + T['seat'] + T['lamp']), 'set', 1024), bake(join(T['floor']), 'ground', 256)]
    for o in arms: o.hide_render = False
    for o in T['jake']:
        for d in o.data.attributes.new('hand', 'INT', 'FACE').data: d.value = o.name.split('.')[0] in ('cuff', 'palm', 'finger', 'thumb')
    bg[1].default_value = .025; out.append(bake(join(T['jake']), 'man', 768)); [bpy.data.objects.remove(o) for o in L]
    hands_light(out[-1])
    # the game's code expects Jake to be turned by -20 degrees, so the whole scene is
    for b in arm.pose.bones: b.matrix_basis = Matrix.Identity(4)
    turn = Matrix.Rotation(math.radians(-20), 4, 'Z'); [o.data.transform(turn) for o in out[:3]]
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); [b.transform(turn) for b in arm.data.edit_bones]; bpy.ops.object.mode_set(mode='OBJECT')
    for o in out: name = o.name; o.data.materials.clear(); o.data.materials.append(bpy.data.materials.new('fight_' + name))
    out[2].parent = arm; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in out + [arm]]; bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/fight.glb', export_format='GLB', use_selection=True, export_image_format='NONE', export_animations=False, export_yup=True); print('done', os.path.getsize(f'{OUT}/fight.glb')); sys.exit()
def shot(name, w, h, pos, at, fov, show=None, dark=False):
    if B.only and name not in B.only.split(','): return
    for k, objs in T.items():
        for o in objs: o.hide_render = bool(show) and k not in show
    aim(cam, pos, at); cam.data.angle = math.radians(fov); scene.render.resolution_x, scene.render.resolution_y = w, h; at = Vector(at); size = (Vector(pos) - at).length * math.tan(math.radians(fov / 2))
    if dark: L = table_light()
    else: bg[0].default_value = (.6, .66, .8, 1); bg[1].default_value = .35; f = (at - Vector(pos)).normalized(); r = f.cross(Vector((0, 0, 1))).normalized(); u = r.cross(f); d = size * 3.2; L = [light('AREA', at + (-f * .9 - r * .8 + u * .8) * d, at, 34 * d * d, (1, .94, .85), size=d * .35), light('AREA', at + (-f * .6 + r * 1.0) * d, at, 7 * d * d, (.8, .88, 1), size=d * .6), light('AREA', at + (f * .8 + r * .4 + u * .9) * d, at, 26 * d * d, (.85, .92, 1), size=d * .4)]
    scene.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True); [bpy.data.objects.remove(o) for o in L]; print('done', name, flush=True)
if B.export: export()
tris = lambda k: sum(len(p.vertices) - 2 for o in T[k] for p in o.data.polygons)
EYE = (0, -1.80, FLOOR + 1.27)
shot('hero', 640, 400, EYE, (0, -.45, 1.33), 47, ('jake', 'table', 'seat', 'gun', 'floor'), True)
shot('wide', 426, 280, (2.05, -2.25, 2.15), (0, -.72, 1.13), 45, None, True)
shot('at_you', 210, 210, (TC.x, TC.y - .001, TOP + 1.3), TC + Vector((0, 0, TOP)), 28, ('table', 'gun'))
for k, yaw in (('jake_front', 0), ('jake_side', 62), ('jake_back', 180)):
    v = Matrix.Rotation(math.radians(yaw), 3, 'Z') @ Vector((0, -5, .35)); shot(k, 230, 300, Vector((0, -.10, 1.12)) + v, (0, -.10, 1.12), 20.5, ('jake', 'seat'))
shot('jake_face', 230, 300, (.10, -1.9, 1.62), (0, -.06, 1.58), 18, ('jake',)); shot('hands', 320, 200, (0, -1.45, TOP + .62), (0, -.42, TOP + .02), 24, ('jake', 'table'))
shot('table', 426, 300, (.9, -3.1, 1.95), (0, TC.y, FLOOR + .42), 24, ('table',)); shot('chair', 200, 300, (1.5, -2.6, 1.7), (0, .075, FLOOR + .52), 24, ('seat',)); shot('top', 300, 300, TC + Vector((0, -.001, TOP + 2.4)), TC + Vector((0, 0, TOP)), 28, ('table',))
# arms crossed the way most men do it: the left forearm above the right one, the left hand resting on the right arm, the right hand tucked under the left arm, and a finger of air between the arms and the jacket
CROSSED = {'L': ((-.049, -.238, 1.277), (-.441, .092, -.033), (-.459, .871, .104), (1.08, -1.13, -.97)), 'R': ((.048, -.184, 1.178), (.235, .082, .043), (.636, 1.595, .412), (-.62, -.70, -1.22))}; scenery = ('jake', 'table', 'seat', 'gun', 'floor')
if not B.only or 'enter' in B.only:                                       # how the fight starts: he waits, he sees you, he puts his hands on the table
    pose(-.20, .02, CROSSED, -.95); shot('enter1', 426, 266, EYE, (0, -.45, 1.33), 47, scenery, True); pose(-.20, .10, CROSSED); shot('enter2', 426, 266, EYE, (0, -.45, 1.33), 47, scenery, True); pose(.12, .06, HANDS); shot('enter3', 426, 266, EYE, (0, -.45, 1.33), 47, scenery, True)
    pose(-.20, .02, CROSSED, -.95); shot('enter_front', 320, 266, (0, -5.1, 1.47), (0, -.10, 1.36), 14.5, ('jake', 'seat')); v = Matrix.Rotation(math.radians(-58), 3, 'Z') @ Vector((0, -5, .35)); shot('enter_side', 320, 266, Vector((0, -.05, 1.12)) + v, (0, -.05, 1.12), 20.5, ('jake', 'seat')); pose(hands=HANDS)
def regun(m):
    global GUN
    for o in T['gun']: bpy.data.objects.remove(o)
    GUN = m; group('gun', revolver)
if not B.only or any(k.startswith(('gun', 'at_him')) for k in B.only.split(',')):
    regun(lying(-14)); shot('at_him', 210, 210, (TC.x, TC.y - .001, TOP + 1.3), TC + Vector((0, 0, TOP)), 28, ('table', 'gun'))
    regun(Matrix.Identity(4)); only = ('gun',)
    shot('gun_side', 640, 340, (1.2, .048, -.018), (0, .048, -.022), 8.2, only); shot('gun_left', 426, 280, (-1.0, .55, .30), (0, .045, -.018), 11, only); shot('gun_front', 200, 280, (.34, 1.1, .16), (.012, .03, -.018), 11.5, only); shot('gun_top', 426, 160, (.001, .048, 1.2), (0, .048, 0), 4.6, only)
open(os.path.join(OUT, 'info.json'), 'w').write(__import__('json').dumps({k: tris(k) for k in T}))
if not B.only:
    regun(lying(158)); [setattr(o, 'hide_render', False) for v in T.values() for o in v]; aim(cam, EYE, (0, -.45, 1.33)); cam.data.angle = math.radians(47); table_light(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'fight.blend'), compress=True)
