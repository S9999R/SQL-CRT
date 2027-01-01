"""Turns the free .44 Magnum round into the bullet of the gun game: own pixel textures, a red tip (live) and a blue tip (blank).

Source: "CC0 Flat Ammunition" by Pichuliru, CC0, opengameart.org/content/cc0-flat-ammunition (art/sources/44-magnum.glb)
Run:  python art/bullet.py --out prototype/assets   then: node art/pack.mjs prototype/assets/bullet.glb
Needs `bpy`. Writes bullet.png and bullet.glb with the parts case, live and blank. The rim is at 0 and the nose points up.
"""
import bpy, math, argparse, os, numpy as np
from mathutils import Matrix
A = argparse.ArgumentParser(); A.add_argument('--out', required=True); A = A.parse_args(); HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, 'sources/44-magnum.glb'))
src = next(o for o in bpy.data.objects if o.type == 'MESH'); src.data.transform(src.matrix_world); v = np.array([p.co for p in src.data.vertices]); c = (v.max(0) + v.min(0)) / 2; src.data.transform(Matrix.Translation((-c[0], -c[1], -v[:, 2].min()))); H = float(np.ptp(v[:, 2])); NOSE = .75 * H

def texture(name, colour, case):                  # across: light and dark strips, like metal under one lamp. Up: dark at the rim, two grooves
    h, w = 30, 20; r = np.random.default_rng(3); u = np.arange(w) / w; z = np.arange(h) / h; k = np.repeat((.74 + .22 * np.cos(u * math.tau * 3) + .10 * np.cos(u * math.tau * 7))[None], h, 0)
    if case: k *= (np.where(z < .07, .7, 1) * np.where((z > .07) & (z < .11), .45, 1) * np.where((z > .66) & (z < .70), .62, 1) * np.where(z < .3, .82 + .6 * z, 1))[:, None]
    else: k *= np.where(z > .93, .75, 1)[:, None]
    k *= (1 + .12 * (r.random((h, w)) - .5)) * (1 - .40 * (r.random((h, w)) > .985)); a = np.ones((h, w, 4)); a[..., :3] = np.round((k[..., None] * colour).clip(0, 1) * 13) / 13
    return a

def part(n, name, keep):
    o = src.copy(); o.data = src.data.copy(); o.name = o.data.name = name; o.parent = None; o.matrix_world = Matrix(); bpy.context.scene.collection.objects.link(o); uv = o.data.uv_layers.active.data
    for f in o.data.polygons:
        a = [math.atan2(o.data.vertices[o.data.loops[l].vertex_index].co.y, o.data.vertices[o.data.loops[l].vertex_index].co.x) / math.tau % 1 for l in f.loop_indices]; a = [x + (max(a) - x > .5) for x in a]      # no strip runs backwards over the seam
        for l, x in zip(f.loop_indices, a): uv[l].uv = ((n + .02 + .96 * min(x, 1)) / 3, min(.99, o.data.vertices[o.data.loops[l].vertex_index].co.z / H))
        f.select = not keep(f.center.z)
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[f for f in b.faces if f.select], context='FACES'); b.to_mesh(o.data)
    o.data.materials.clear()

part(0, 'case', lambda z: z <= NOSE); part(1, 'live', lambda z: z > NOSE); part(2, 'blank', lambda z: z > NOSE)
skin = np.hstack([texture('case', (1, .74, .30), True), texture('live', (1.15, .20, .14), False), texture('blank', (.24, .52, 1.2), False)]); i = bpy.data.images.new('skin', skin.shape[1], skin.shape[0]); i.pixels = skin.ravel().tolist(); i.filepath_raw = os.path.join(A.out, 'bullet.png'); i.file_format = 'PNG'; i.save()
bpy.data.objects.remove(src); bpy.ops.export_scene.gltf(filepath=os.path.join(A.out, 'bullet.glb'), export_format='GLB', export_normals=False)
