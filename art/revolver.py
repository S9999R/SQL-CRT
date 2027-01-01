"""Turns the free police revolver into the gun of the gun game: our own pixel metal and wood, brass in the drum, and lamp light baked into one small texture.

Source: "Low Poly Guns Pack" by Quaternius, CC0, opengameart.org/content/low-poly-guns-pack (Revolver_2, here art/sources/police-revolver.obj)
Run:  python art/revolver.py --out prototype/assets [--look DIR]    then: node art/pack.mjs prototype/assets/gun.glb
Needs `bpy`. Writes gun.png and gun.glb with the parts body, drum, hammer and trigger, each turning round its own pin. The drum is at 0, the muzzle 20 cm ahead (+Y here, -Z in the game). --look also writes pictures of it.
"""
import bpy, bmesh, math, argparse, os, numpy as np
from mathutils import Vector, Matrix
A = argparse.ArgumentParser(); A.add_argument('--out', required=True); A.add_argument('--look'); A = A.parse_args(); HERE = os.path.dirname(os.path.abspath(__file__)); LONG, MUZZLE, AXIS = .30, .1988, -.0227
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; bpy.ops.wm.obj_import(filepath=os.path.join(HERE, 'sources/police-revolver.obj')); o = bpy.context.selected_objects[0]; o.name = o.data.name = 'gun'
o.data.transform(o.matrix_world); o.matrix_world = Matrix(); P = np.array([v.co for v in o.data.vertices]); lo, hi = P.min(0), P.max(0); long, thin = int(np.argmax(hi - lo)), int(np.argmin(hi - lo)); up = 3 - long - thin; R = np.zeros((3, 3)); R[1, long] = R[2, up] = R[0, thin] = 1
W = (P - (lo + hi) / 2) @ R.T / (hi - lo)[long]; tall = lambda s: np.ptp(W[W[:, 1] * s > .3, 2])
if tall(1) > tall(-1): R[1] *= -1; W[:, 1] *= -1                                                   # the grip is the tall end
if W[W[:, 1] > .3, 2].mean() < W[W[:, 1] < -.3, 2].mean(): R[2] *= -1                             # and it hangs down
if np.linalg.det(R) < 0: R[0] *= -1
o.data.transform(Matrix.Translation((0, MUZZLE - LONG / 2, AXIS)) @ Matrix.Scale(LONG / (hi - lo)[long], 4) @ Matrix(R.tolist()).to_4x4() @ Matrix.Translation(-Vector((lo + hi) / 2)))

def pixel(name, c, cell=(.0030, .0220, .0030), spread=(.78, 1.16)):      # pixels drawn out along the barrel, like brushed steel
    m = bpy.data.materials.new(name); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; g, s, w, r, x = (N.new('ShaderNode' + n) for n in ('NewGeometry', 'VectorMath', 'TexWhiteNoise', 'MapRange', 'VectorMath'))
    s.operation, x.operation = 'SNAP', 'SCALE'; s.inputs[1].default_value = cell; r.inputs[3].default_value, r.inputs[4].default_value = spread; x.inputs[0].default_value = c
    for a, b in ((g.outputs['Position'], s.inputs[0]), (s.outputs[0], w.inputs[0]), (w.outputs[0], r.inputs[0]), (r.outputs[0], x.inputs['Scale']), (x.outputs[0], N['Principled BSDF'].inputs['Base Color'])): K.new(a, b)
    N['Principled BSDF'].inputs['Roughness'].default_value = .6; return m
KIT = dict(DarkWood=pixel('wood', (.26, .10, .04), (.0028, .007, .0028)), LightMetal=pixel('light', (.36, .37, .39)), Metal=pixel('metal', (.145, .155, .175)), Grey=pixel('dark', (.085, .09, .10)))
for s in o.material_slots: s.material = KIT[s.material.name.split('.')[0]]
for m in (pixel('brass', (.62, .40, .13)), pixel('bore', (.006, .006, .007))): o.data.materials.append(m)
b = bmesh.new(); b.from_mesh(o.data); part = b.faces.layers.int.new('part')      # 0 body, 1 drum, 2 hammer, 3 trigger: these move in the game
for f in b.faces: c = f.calc_center_median(); f[part] = (1 if c.y > -.012 else 2) if f.material_index == list(KIT).index('LightMetal') else 3 if f.material_index == list(KIT).index('Grey') and c.y > -.016 else 0
for f in b.faces:                                                                                 # the inside of the barrel is black
    c = f.calc_center_median()
    if c.y > .05 and math.hypot(c.x, c.z - .0281) < .0066 and f.normal.x * c.x + f.normal.z * (c.z - .0281) <= 1e-5 and abs(f.normal.y) < .5: f.material_index = 5
def paint(new, k, p):
    for f in {f for v in new['verts'] for f in v.link_faces}: f.material_index = k; f[part] = p
paint(bmesh.ops.create_circle(b, cap_ends=True, segments=8, radius=.0058, matrix=Matrix.Translation((0, .1890, .0281)) @ Matrix.Rotation(-math.pi / 2, 4, 'X')), 5, 0)
for i in range(6):                                                                                # a brass case in every chamber
    a = math.radians(90 + 60 * i); paint(bmesh.ops.create_cone(b, cap_ends=True, segments=8, radius1=.0064, radius2=.0064, depth=.008, matrix=Matrix.Translation((.0155 * math.cos(a), -.0080, .0084 + .0155 * math.sin(a))) @ Matrix.Rotation(math.pi / 2, 4, 'X')), 4, 1)
AWAY = {1: Vector((0, 0, .14)), 2: Vector((0, -.14, 0))}                                         # drum and hammer turn, so they are lit outside the frame: no shadow stays on them
for k, d in AWAY.items(): bmesh.ops.translate(b, vec=d, verts=list({v for f in b.faces if f[part] == k for v in f.verts}))
b.to_mesh(o.data); b.free()

# ---- bake: it moves in the game, so it gets soft light on both sides
def light(at, e, c, size=.5): l = bpy.data.lights.new('l', 'AREA'); l.energy, l.color, l.size = e, c, size; q = bpy.data.objects.new('l', l); sc.collection.objects.link(q); q.location = at; q.rotation_euler = (-Vector(at)).to_track_quat('-Z', 'Y').to_euler()
light((.9, .1, .5), 6, (1, .80, .55)); light((-.9, .1, .5), 6, (1, .80, .55)); light((0, .3, -1), 2, (.7, 1, .75))
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background'].inputs; bg[0].default_value = (.5, .6, .8, 1); bg[1].default_value = .10
sc.render.engine = 'CYCLES'; sc.cycles.samples = 192; sc.view_settings.view_transform = 'Standard'; sc.render.bake.use_pass_glossy = False; sc.render.bake.margin = 4
while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
o.data.uv_layers.new(name='bake'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.shade_flat()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.006); bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('gun', 256, 256)
for s in o.material_slots: n = s.material.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = img; n.active = t
bpy.ops.object.bake(type='COMBINED'); img.filepath_raw = os.path.join(A.out, 'gun.png'); img.file_format = 'PNG'; img.save()
o.data.materials.clear(); o.data.materials.append(bpy.data.materials.new('gun'))
for k, (name, pivot) in enumerate((('body', (0, 0, 0)), ('drum', (0, 0, .0084)), ('hammer', (0, -.030, .008)), ('trigger', (0, -.004, -.0235)))):
    q = o.copy(); q.data = o.data.copy(); q.name = q.data.name = name; sc.collection.objects.link(q); b = bmesh.new(); b.from_mesh(q.data); l = b.faces.layers.int['part']; bmesh.ops.delete(b, geom=[f for f in b.faces if f[l] != k], context='FACES'); print(name, len(b.faces)); b.to_mesh(q.data); b.free(); q.data.transform(Matrix.Translation(-Vector(pivot) - AWAY.get(k, Vector()))); q.location = pivot; q.select_set(True)
o.select_set(False); bpy.ops.export_scene.gltf(filepath=os.path.join(A.out, 'gun.glb'), export_format='GLB', use_selection=True, export_image_format='NONE', export_normals=False)
if A.look:
    o.hide_render = True
    m = bpy.data.materials.new('look'); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; t = N.new('ShaderNodeTexImage'); t.image = img; t.interpolation = 'Closest'; e = N.new('ShaderNodeEmission'); K.new(t.outputs[0], e.inputs[0]); K.new(e.outputs[0], N['Material Output'].inputs[0]); [q.data.materials.__setitem__(0, m) for q in sc.objects if q.type == 'MESH']
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.clip_start = .01; sc.cycles.samples = 16; sc.render.resolution_x, sc.render.resolution_y = 480, 300
    for n, at, to, fov in (('side', (.42, .05, 0), (0, .05, -.02), 48), ('aim', (-.09, -.24, .10), (-.01, .06, -.005), 50), ('front', (.02, .42, .06), (0, .05, 0), 36)): cam.location = at; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = math.radians(fov); sc.render.filepath = os.path.join(A.look, f'gun-{n}.png'); bpy.ops.render.render(write_still=True)
print('gun', sum(len(f.vertices) - 2 for f in o.data.polygons), 'triangles')
