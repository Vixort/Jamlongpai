"""
Renders the fake city around ซิ่งกู้ภัย!: two strips of skyline with see-through backgrounds,
apps/web/public/games/rally/skyline-far.png (towers, cranes) and skyline-near.png (shophouses, a
temple, a water tower, palms, an expressway). world3d.ts wraps them round the horizon in front of
the mountains, so the flooded village sits in a big town without modelling one.

In Blender 5, through the Blender MCP:
  import runpy; runpy.run_path(r'<repo>/scripts/rally-skyline.py', init_globals={'REPO': r'<repo>'}, run_name='__main__')
It rebuilds the scene "rally_skyline" and writes both PNGs. Nothing crosses the left or right edge,
so each strip repeats round the ring without a seam.
"""

import importlib
import math
import os
import random
import sys

import bpy

REPO = globals().get('REPO') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, 'scripts'))
sys.dont_write_bytecode = True
import rally_geo  # noqa: E402

importlib.reload(rally_geo)
from rally_geo import Geo, kit_material  # noqa: E402

OUT = os.path.join(REPO, 'apps', 'web', 'public', 'games', 'rally')
PX = 2048
# Window panes catch the sky, lighter than the walls.
PANE = '#cfe3ee'


def windows(g, x0, x1, z0, z1, y, c=PANE, dx=2.4, dz=3.2, w=1.3, h=1.7, r=None, skip=0.0):
    """A grid of panes on the front face (y) of a wall from x0..x1, z0..z1."""
    nx = max(1, int((x1 - x0) // dx))
    nz = max(1, int((z1 - z0) // dz))
    ox = x0 + ((x1 - x0) - (nx - 1) * dx) / 2
    for i in range(nx):
        for k in range(nz):
            if r and r.random() < skip:
                continue
            g.box(w, 0.3, h, ox + i * dx, y, z0 + dz * 0.6 + k * dz, c)


def tower(g, r, x, w, h, col, crown=None):
    d = w * 0.8
    g.box(w, d, h, x, 0, h / 2, col)
    windows(g, x - w / 2 + 1, x + w / 2 - 1, 2, h - 3, -d / 2 - 0.1, r=r, skip=0.04)
    if crown == 'step':
        g.box(w * 0.7, d * 0.7, h * 0.12, x, 0, h + h * 0.06, col)
        g.box(w * 0.4, d * 0.4, h * 0.08, x, 0, h * 1.16, col)
    elif crown == 'spire':
        g.box(w * 0.6, d * 0.6, 4, x, 0, h + 2, col)
        g.cyl(0.6, 0.1, h * 0.35, x, 0, h + 4 + h * 0.175, '#d9dee2', n=6)
    elif crown == 'slant':
        g.prism(w, d, w * 0.6, x, 0, h, col)
    elif crown == 'helipad':
        g.box(w * 0.9, d * 0.9, 1.2, x, 0, h + 0.6, '#9aa5ad')
        g.cyl(0.3, 0.3, 6, x + w * 0.3, 0, h + 3, '#e2554a', n=4)


def crane(g, x, h, jib, c='#f0b43a'):
    g.box(1.6, 1.6, h, x, 0, h / 2, c)
    g.box(jib, 1.2, 1.2, x + jib * 0.3, 0, h + 0.6, c)
    g.box(4, 2, 2.4, x - jib * 0.18, 0, h - 0.6, '#7b8790')
    g.cyl(0.5, 0.1, 6, x, 0, h + 4, c, n=4)
    g.beam((x + jib * 0.75, 0, h), (x + jib * 0.75, 0, h - 18), 0.15, '#4d5860')


def far_city():
    r = random.Random(11)
    g = Geo()
    W, H = 480, 92
    cols = ['#8ea8bc', '#9fb4c4', '#7f9bb1', '#b1c2cf', '#93a2b5', '#a7b9b9']
    x = 8
    while x < W - 14:
        w = r.uniform(9, 18)
        h = r.uniform(24, 70) if r.random() < 0.8 else r.uniform(70, 82)
        tower(g, r, x + w / 2, w, h, r.choice(cols), r.choice([None, 'step', 'spire', 'slant', 'helipad', None]))
        x += w + r.uniform(1.5, 7)
    # A low skirt of blocks in front, so the towers do not just stand on the water.
    x = 3
    while x < W - 8:
        w = r.uniform(7, 15)
        h = r.uniform(8, 18)
        g.box(w, 6, h, x + w / 2, -9, h / 2, r.choice(['#a5b7c5', '#b8c7d1', '#98abbc']))
        windows(g, x + 1, x + w - 1, 1, h - 2, -12.2, c='#d7e5ee', dx=2.2, dz=3.0, w=1.1, h=1.2)
        x += w + r.uniform(0.5, 3)
    for cx, ch, cj in ((70, 78, 34), (250, 84, 40), (402, 72, 30)):
        crane(g, cx, ch, cj)
    return g, W, H


def shophouses(g, r, x0, n, pal):
    x = x0
    for _ in range(n):
        w = 4.2
        h = r.choice([10.5, 13.5, 13.5, 16.5])
        c = r.choice(pal)
        g.box(w, 9, h, x + w / 2, 0, h / 2, c)
        g.box(w + 0.2, 9.4, 0.5, x + w / 2, 0, h + 0.25, '#e9e4d8')
        for k in range(1, int(h // 3)):
            g.box(w * 0.7, 0.3, 1.5, x + w / 2, -4.6, k * 3 + 0.9, '#4a6170')
        g.box(w, 1.4, 0.3, x + w / 2, -5.2, 3.6, r.choice(['#d9523f', '#2f8f6a', '#e3a73a', '#3d6fb6']))
        if r.random() < 0.45:
            g.box(w * 0.85, 0.4, 1.6, x + w / 2, -4.9, h - 1.4, r.choice(['#f2d04b', '#e44d3b', '#f5f5f0']))
        if r.random() < 0.5:
            g.cyl(0.8, 0.8, 1.4, x + w / 2 + 0.6, 1, h + 1.2, '#c9cfd3', n=8)
        x += w
    return x


def temple(g, x):
    red, green, gold, white = '#c2412d', '#2f7d5a', '#e7b43c', '#f3efe6'
    g.box(26, 16, 1.6, x, 0, 0.8, white)
    g.box(20, 12, 7, x, 0, 4.6, white)
    for i in range(4):
        g.box(1.0, 0.3, 4.2, x - 7.5 + i * 5, -6.2, 4.2, '#7c3a28')
    for t, (sx, z, hh, c) in enumerate(((24, 8.1, 5.2, red), (18, 11.6, 5.0, green), (12, 15.0, 4.8, red))):
        g.prism(sx, 14 - t * 2, hh, x, 0, z, c)
        g.box(sx + 0.4, 14.4 - t * 2, 0.35, x, 0, z, gold)
    for s in (-1, 1):
        g.cyl(0.35, 0.05, 3.2, x + s * 6.2, 0, 21.2, gold, n=4, r=(0, s * 0.5, 0))
    g.cyl(0.25, 0.02, 3.0, x, 0, 21.5, gold, n=4)
    # A white and gold chedi beside the hall.
    cx = x + 21
    g.box(9, 9, 2.4, cx, 0, 1.2, white)
    g.box(7, 7, 2.0, cx, 0, 3.4, white)
    g.ball(4.1, cx, 0, 7.4, white, s=(1, 1, 1.05), sub=2)
    g.cyl(1.4, 1.4, 1.4, cx, 0, 11.5, white, n=12)
    g.cyl(1.3, 0.05, 11, cx, 0, 17.6, gold, n=12)


def water_tower(g, x):
    g.cyl(0.7, 0.7, 22, x, 0, 11, '#cfd4d6', n=8)
    g.cyl(1.4, 6.0, 5, x, 0, 24.5, '#e7eef1', n=16)
    g.cyl(6.0, 6.0, 1.2, x, 0, 27.6, '#3f7cb8', n=16)


def palm(g, r, x, h):
    lean = r.uniform(-0.18, 0.18)
    tx = x + math.sin(lean) * h
    g.beam((x, 0, 0), (tx, 0, h), 0.55, '#8a6a4c')
    for i in range(7):
        a = i * 2 * math.pi / 7 + r.random() * 0.3
        ex, ez = tx + math.cos(a) * 4.2, h - 1.2 + math.sin(a) * 0.8 - (1.2 if abs(math.cos(a)) > 0.5 else 0)
        g.beam((tx, 0, h), (ex, -1 - math.sin(a), ez), 0.9, r.choice(['#3f8f48', '#4fa052', '#367c41']), hgt=0.2)


def bushes(g, r, x0, x1, y=-6):
    x = x0
    while x < x1:
        s = r.uniform(2.2, 4.2)
        g.ball(s, x, y, s * 0.55, r.choice(['#3f7f45', '#4a8f4c', '#356f3f']), s=(1.2, 1, 0.8))
        x += s * r.uniform(1.0, 1.6)


def billboard(g, x, h, colors):
    g.cyl(0.6, 0.6, h, x, 0, h / 2, '#8d969b', n=6)
    g.box(14, 0.8, 6.4, x, -0.4, h + 3, '#f4f4f0')
    for i, c in enumerate(colors):
        g.box(13 / len(colors), 0.4, 5.8, x - 6.5 + 13 / len(colors) * (i + 0.5), -0.9, h + 3, c)


def pylon(g, x, h):
    c = '#9aa3a8'
    for s in (-1, 1):
        g.beam((x + s * 3.5, 0, 0), (x + s * 0.6, 0, h), 0.4, c)
    for z, w in ((h * 0.55, 6.5), (h * 0.8, 5.0), (h * 0.98, 3.8)):
        g.box(w, 0.4, 0.4, x, 0, z, c)
    for k in range(5):
        z0 = k * h / 5
        z1 = (k + 1) * h / 5
        w0 = 3.5 - 2.9 * z0 / h
        w1 = 3.5 - 2.9 * z1 / h
        g.beam((x - w0, 0, z0), (x + w1, 0, z1), 0.2, c)
        g.beam((x + w0, 0, z0), (x - w1, 0, z1), 0.2, c)


def near_city():
    r = random.Random(5)
    g = Geo()
    W, H = 360, 36
    pal = ['#efe2c4', '#d9ecd9', '#f2c9b4', '#f3e5a6', '#cfe0ef', '#e8d3e6', '#f1efe8']
    # Elevated expressway across the back of the left half.
    g.box(150, 9, 1.8, 95, 14, 11.5, '#c4c9cc')
    g.box(150, 0.6, 1.2, 95, 9.6, 12.9, '#e2e5e6')
    for px in range(28, 170, 22):
        g.box(2.4, 2.4, 10.6, px, 14, 5.3, '#aeb4b8')
    g.box(5, 2.4, 1.6, 60, 10.4, 13.6, '#d24a3a')
    g.box(4.4, 2.2, 1.5, 120, 10.4, 13.6, '#2f6fb3')
    x = shophouses(g, r, 6, 7, pal)
    palm(g, r, x + 3, 12)
    temple(g, x + 21)
    x = shophouses(g, r, x + 58, 5, pal)
    water_tower(g, x + 8)
    palm(g, r, x + 15, 13)
    palm(g, r, x + 19, 11)
    billboard(g, x + 34, 12, ['#e8473a', '#f5c842', '#2f7bd0'])
    x = shophouses(g, r, x + 46, 8, pal)
    pylon(g, x + 14, 29)
    x = shophouses(g, r, x + 26, 6, pal)
    palm(g, r, x + 4, 12)
    g.cyl(0.7, 0.25, 32, x + 14, 0, 16, '#e5574b', n=4)
    for z in (7, 14, 21, 28):
        g.box(1.6, 1.6, 1.4, x + 14, 0, z, '#f4f4f0')
    bushes(g, r, 4, W - 6)
    assert x + 20 < W, 'near strip overflows its tile'
    return g, W, H


def render(name, build):
    g, W, H = build()
    ry = int(round(PX * H / W / 8) * 8)
    H = W * ry / PX
    scn = bpy.data.scenes.get('rally_skyline') or bpy.data.scenes.new('rally_skyline')
    for o in list(scn.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    me = bpy.data.meshes.get('sky_' + name) or bpy.data.meshes.new('sky_' + name)
    g.bm.to_mesh(me)
    g.bm.free()
    me.materials.clear()
    me.materials.append(kit_material())
    ob = bpy.data.objects.new('sky_' + name, me)
    scn.collection.objects.link(ob)
    cam = bpy.data.cameras.get('sky_cam') or bpy.data.cameras.new('sky_cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = W
    co = bpy.data.objects.new('sky_cam', cam)
    co.location = (W / 2, -200, H / 2)
    co.rotation_euler = (math.pi / 2, 0, 0)
    scn.collection.objects.link(co)
    scn.camera = co
    sun = bpy.data.lights.get('sky_sun') or bpy.data.lights.new('sky_sun', 'SUN')
    sun.energy = 3.2
    so = bpy.data.objects.new('sky_sun', sun)
    so.rotation_euler = (math.radians(55), 0, math.radians(-40))
    scn.collection.objects.link(so)
    world = bpy.data.worlds.get('sky_world') or bpy.data.worlds.new('sky_world')
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (0.62, 0.74, 0.86, 1)
    bg.inputs[1].default_value = 0.9
    scn.world = world
    rd = scn.render
    engines = [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    rd.engine = next(e for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE') if e in engines)
    rd.resolution_x, rd.resolution_y, rd.resolution_percentage = PX, ry, 100
    rd.film_transparent = True
    rd.image_settings.file_format = 'PNG'
    rd.image_settings.color_mode = 'RGBA'
    rd.image_settings.compression = 100
    scn.view_settings.view_transform = 'Standard'
    rd.filepath = os.path.join(OUT, f'skyline-{name}.png')
    bpy.ops.render.render(write_still=True, scene=scn.name)
    return rd.filepath, PX, ry


if __name__ == '__main__':
    for n, b in (('far', far_city), ('near', near_city)):
        print(render(n, b))
