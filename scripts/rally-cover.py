"""
Renders the covers of ซิ่งกู้ภัย! from the game's own Blender models: the game's cover (a rescue boat
drifting past the temple, the thrower's ring flying to a grandma on a roof, a rival boat behind) and
one for each course (the flooded village from above; the burning rubber plantation with a rescue
pickup). Needs the scenes rally_flood (scripts/rally-map.py) and rally_kit (scripts/rally-kit.py).

In Blender 5, through the Blender MCP:
  import runpy; runpy.run_path(r'<repo>/scripts/rally-cover.py', init_globals={'REPO': r'<repo>', 'SHOT': 'main'}, run_name='__main__')
SHOT is main, flood or fire; writes apps/web/public/games/rally/cover-<shot>.jpg (OUT overrides the folder).
"""

import importlib
import json
import math
import os
import random
import sys

import bpy
from mathutils import Euler

REPO = globals().get('REPO') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT = globals().get('SHOT', 'main')
RES = globals().get('RES', (1600, 900))
OUT = globals().get('OUT') or os.path.join(REPO, 'apps', 'web', 'public', 'games', 'rally')
sys.path.insert(0, os.path.join(REPO, 'scripts'))
sys.dont_write_bytecode = True
import rally_geo  # noqa: E402

importlib.reload(rally_geo)
from rally_geo import Geo, kit_material, lin  # noqa: E402

TR = json.load(open(os.path.join(REPO, 'scripts', 'rally', 'flood-track.json'), encoding='utf-8'))
GRAN_TURN = globals().get('GRAN_TURN', -0.75)
TEAMS = {'red': '#d8432b', 'blue': '#2f7fd0', 'green': '#3fa34d', 'orange': '#e89b2d'}


def B(x, z, y=0.0):
    """A game point (x, y up, z) in Blender coordinates."""
    return (x, -z, y)


def along(s, lat=0.0):
    """The game point s metres down the course, lat metres to the right, and the heading there."""
    i = max(0, min(len(TR['x']) - 1, round(s / TR['step'])))
    h = TR['h'][i]
    # Right of the heading in the game's axes (x is to the left).
    return TR['x'][i] - math.cos(h) * lat, TR['z'][i] + math.sin(h) * lat, h


def scene():
    scn = bpy.data.scenes.get('rally_cover') or bpy.data.scenes.new('rally_cover')
    for o in list(scn.collection.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(scn.collection.children):
        scn.collection.children.unlink(c)
    return scn


def link_map(scn):
    """The flooded village, shared with rally_flood (not copied)."""
    col = bpy.data.collections.get('cover_map')
    if not col:
        col = bpy.data.collections.new('cover_map')
        for o in bpy.data.scenes['rally_flood'].collection.objects:
            col.objects.link(o)
    scn.collection.children.link(col)


def obj(scn, name, mesh, loc, rot=(0, 0, 0), scale=1.0):
    o = bpy.data.objects.new(name, mesh)
    o.location = loc
    o.rotation_euler = Euler(rot)
    o.scale = (scale, scale, scale)
    scn.collection.objects.link(o)
    return o


def painted(name, color):
    """A copy of a kit mesh with its pure magenta (team) parts in `color`."""
    key = f'{name}_{color}'
    if key in bpy.data.meshes:
        return bpy.data.meshes[key]
    m = bpy.data.objects['kit_' + name].data.copy()
    m.name = key
    c = lin(color)
    for d in m.color_attributes['Col'].data:
        r, g, b, _ = d.color
        if r > 0.95 and g < 0.05 and b > 0.95:
            d.color = c
    return m


def kit(name):
    return bpy.data.objects['kit_' + name].data


def boat(scn, s, lat, color, drift=0.0, lean=0.0, y=0.0, grannies=2):
    """A rescue boat on the course; drift turns the hull off its heading, lean tips it into the slide."""
    x, z, h = along(s, lat)
    o = obj(scn, f'cover_boat_{color}', painted('boat', color), B(x, z, y), (0, -lean, h + drift))
    for k in range(grannies):
        g = obj(scn, f'cover_deckgran{k}', kit(f'grandma{k % 2}'), (0, 0, 0))
        g.parent = o
        g.location = (0.55 if k % 2 else -0.55, -0.6 - 0.62 * (k // 2), 0.05)
        g.rotation_euler = (0, 0, math.pi)
    return o, (x, z, h)


def water(scn, color='#3d7c83'):
    me = bpy.data.meshes.new('cover_water')
    me.from_pydata([(-4000, -4000, 0), (4000, -4000, 0), (4000, 4000, 0), (-4000, 4000, 0)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.get('cover_water') or bpy.data.materials.new('cover_water')
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = lin(color)
    p.inputs['Roughness'].default_value = 0.32
    me.materials.append(m)
    obj(scn, 'cover_water', me, (0, 0, -0.02))


def spray(scn, at, ang, n, length, up, seed, size=(0.05, 0.17), flat=False, color='#f4fbff'):
    """Water thrown from `at` (Blender) towards heading `ang` (radians about Z): an arc of droplets,
    or with `flat` a trail of foam patches lying on the water."""
    r = random.Random(seed)
    g = Geo()
    for _ in range(n):
        t = r.random() ** 0.8
        d = length * t
        side = r.gauss(0, 0.25 + 0.45 * t)
        x = at[0] + math.cos(ang) * d - math.sin(ang) * side
        y = at[1] + math.sin(ang) * d + math.cos(ang) * side
        if flat:
            g.ball(r.uniform(*size), x, y, 0.02, color, s=(1.4, 1.0, 0.12), sub=1)
        else:
            z = at[2] + up * math.sin(math.pi * min(1, t * 1.15)) * r.uniform(0.6, 1.1)
            g.ball(r.uniform(*size) * (1.2 - t * 0.5), x, y, max(0.05, z), color, sub=1)
    me = bpy.data.meshes.new('cover_spray')
    g.bm.to_mesh(me)
    g.bm.free()
    me.materials.append(kit_material())
    return obj(scn, 'cover_spray', me, (0, 0, 0))


def skyline(scn, name, center, dist, width, yaw):
    """One strip of the rendered skyline on an upright card facing `center`."""
    path = os.path.join(REPO, 'apps', 'web', 'public', 'games', 'rally', f'skyline-{name}.png')
    img = bpy.data.images.load(path, check_existing=True)
    h = width * img.size[1] / img.size[0]
    me = bpy.data.meshes.new('cover_sky_' + name)
    me.from_pydata([(-width / 2, 0, 0), (width / 2, 0, 0), (width / 2, 0, h), (-width / 2, 0, h)], [], [(0, 1, 2, 3)])
    me.uv_layers.new().data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    m = bpy.data.materials.get('cover_sky_' + name) or bpy.data.materials.new('cover_sky_' + name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    em = nt.nodes.new('ShaderNodeEmission')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mix = nt.nodes.new('ShaderNodeMixShader')
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    haze = nt.nodes.new('ShaderNodeMix')
    haze.data_type = 'RGBA'
    haze.inputs['Factor'].default_value = 0.45 if name == 'far' else 0.3
    haze.inputs['B'].default_value = (0.62, 0.8, 0.95, 1)
    nt.links.new(tex.outputs['Color'], haze.inputs['A'])
    nt.links.new(haze.outputs['Result'], em.inputs['Color'])
    nt.links.new(tex.outputs['Alpha'], mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    me.materials.append(m)
    cx, cy = center
    loc = (cx + math.sin(yaw) * dist, cy + math.cos(yaw) * dist, -2)
    obj(scn, 'cover_sky_' + name, me, loc, (0, 0, -yaw + math.pi))


def light(scn, sun_dir=(math.radians(66), 0, math.radians(-60)), energy=4.2, sky=(0.62, 0.8, 0.95), warm='#fff0d6'):
    s = bpy.data.lights.get('cover_sun') or bpy.data.lights.new('cover_sun', 'SUN')
    s.energy = energy
    s.color = lin(warm)[:3]
    s.angle = math.radians(3)
    obj(scn, 'cover_sun', s, (0, 0, 50), sun_dir)
    w = bpy.data.worlds.get('cover_world') or bpy.data.worlds.new('cover_world')
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (*sky, 1)
    bg.inputs[1].default_value = 1.0
    scn.world = w


def camera(scn, loc, look, lens=32):
    c = bpy.data.cameras.get('cover_cam') or bpy.data.cameras.new('cover_cam')
    c.lens = lens
    c.clip_end = 3000
    o = obj(scn, 'cover_cam', c, loc)
    d = [look[i] - loc[i] for i in range(3)]
    o.rotation_euler = (math.atan2(math.hypot(d[0], d[1]), -d[2]), 0, math.atan2(d[1], d[0]) - math.pi / 2)
    scn.camera = o


def render(scn, name):
    rd = scn.render
    engines = [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    rd.engine = next(e for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE') if e in engines)
    rd.resolution_x, rd.resolution_y = RES
    rd.resolution_percentage = 100
    rd.film_transparent = False
    rd.image_settings.file_format = 'JPEG'
    rd.image_settings.quality = 86
    scn.view_settings.view_transform = 'Standard'
    scn.view_settings.look = 'None'
    try:
        scn.eevee.use_raytracing = True
    except AttributeError:
        pass
    rd.filepath = os.path.join(OUT, f'cover-{name}.jpg')
    bpy.ops.render.render(write_still=True, scene=scn.name)
    return rd.filepath


def shot_main():
    scn = scene()
    link_map(scn)
    water(scn)
    light(scn)
    hero, (x, z, h) = boat(scn, 168, -2.0, TEAMS['red'], drift=0.55, lean=0.12)
    boat(scn, 152, 4.0, TEAMS['blue'], drift=-0.25, lean=-0.08)
    hx, hy, _ = B(x, z)
    cx, cy, _ = B(*along(181, -3.5)[:2])
    # A grandma waving from the temple wall on the left of the picture, the ring on its way to her.
    a = math.atan2(hx - cx, hy - cy) + GRAN_TURN
    tx, ty, tz = cx + math.sin(a) * 15, cy + math.cos(a) * 15, 1.95
    obj(scn, 'cover_gran', kit('grandma1'), (tx, ty, tz), (0, 0, -a), 1.25)
    k = 0.5
    obj(scn, 'cover_ring', kit('ring'), (hx + (tx - hx) * k, hy + (ty - hy) * k, 2.4 + math.sin(math.pi * k) * 2.2), (1.3, 0.2, 0.6), 1.2)
    # Spray off the sliding stern, thrown out to the side it swings, and a foam trail behind.
    fx, fy = math.sin(h), -math.cos(h)
    sx, sy, _ = B(x - math.sin(h) * 2.4, z - math.cos(h) * 2.4)
    out = math.atan2(fy, fx) + math.pi * 0.62
    spray(scn, (sx, sy, 0.4), out, 420, 7.5, 3.4, 1)
    spray(scn, (sx, sy, 0.0), math.atan2(-fy, -fx), 300, 16, 0, 2, size=(0.25, 0.6), flat=True, color='#e8f6fb')
    look = (hx + (tx - hx) * 0.3, hy + (ty - hy) * 0.3, 2.7)
    camera(scn, (cx, cy, 1.5), look, lens=22)
    yaw = math.atan2(look[0] - cx, look[1] - cy)
    skyline(scn, 'far', (cx, cy), 1100, 2000, yaw)
    skyline(scn, 'near', (cx, cy), 700, 1100, yaw + 0.15)
    return scn


def shot_flood():
    """The floating market from above the boats, a pack of four racing through it."""
    scn = scene()
    link_map(scn)
    water(scn)
    light(scn, sun_dir=(math.radians(55), 0, math.radians(-20)))
    pack = [(1012, -2.5, 'red', 0.45), (1004, 3.0, 'blue', -0.35), (996, -0.5, 'green', 0.2), (988, 4.0, 'orange', -0.1)]
    for k, (s_, lat, team, dr) in enumerate(pack):
        _, (x, z, h) = boat(scn, s_, lat, TEAMS[team], drift=dr, lean=dr * 0.2)
        fx, fy = math.sin(h), -math.cos(h)
        sx, sy, _ = B(x - math.sin(h) * 2.4, z - math.cos(h) * 2.4)
        if abs(dr) > 0.3:
            spray(scn, (sx, sy, 0.4), math.atan2(fy, fx) + math.copysign(math.pi * 0.62, dr), 260, 6, 3, 10 + k)
        spray(scn, (sx, sy, 0.0), math.atan2(-fy, -fx), 220, 14, 0, 20 + k, size=(0.25, 0.55), flat=True, color='#e8f6fb')
    lx, lz, h = along(1000)
    bx, by, _ = B(lx, lz)
    cx, cy, _ = B(*along(972, 1)[:2])
    look = (bx + math.sin(h) * 30, by - math.cos(h) * 30, 0)
    camera(scn, (cx, cy, 13), look, lens=24)
    yaw = math.atan2(look[0] - cx, look[1] - cy)
    skyline(scn, 'far', (cx, cy), 1400, 1500, yaw)
    skyline(scn, 'near', (cx, cy), 1000, 800, yaw + 0.1)
    return scn


def mesh_of(scn, name, g, material):
    me = bpy.data.meshes.new(name)
    g.bm.to_mesh(me)
    g.bm.free()
    me.materials.append(material)
    return obj(scn, name, me, (0, 0, 0))


def glow_material():
    """Vertex colours that shine: flames and embers."""
    m = bpy.data.materials.get('cover_glow') or bpy.data.materials.new('cover_glow')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Col'
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = 6
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(attr.outputs[0], em.inputs['Color'])
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m


def pickup(g, color):
    """A rescue pickup facing +Y: cab, open bed with a light bar, chunky wheels."""
    dark, glass, white = '#1d1b18', '#5f7c8c', '#f4f1ea'
    g.box(2.1, 5.2, 0.7, 0, 0, 0.75, color)
    g.box(2.0, 2.0, 1.0, 0, 0.9, 1.55, color)
    g.box(1.9, 0.08, 0.7, 0, 1.92, 1.6, glass)
    g.box(2.02, 1.4, 0.55, 0, 1.0, 1.65, glass)
    g.box(2.0, 1.9, 0.3, 0, 2.55, 1.15, color)
    g.box(2.1, 0.25, 0.35, 0, 2.7, 0.55, white)
    for sx in (-0.7, 0.7):
        g.box(0.4, 0.06, 0.18, sx, 2.66, 0.95, '#fff6c8')
    g.box(1.2, 0.3, 0.18, 0, 1.0, 2.14, dark)
    g.box(0.5, 0.28, 0.16, -0.3, 1.0, 2.3, '#ff3b30')
    g.box(0.5, 0.28, 0.16, 0.3, 1.0, 2.3, '#2f7bff')
    # The bed: sides and a tailgate.
    for sx in (-1.0, 1.0):
        g.box(0.12, 2.9, 0.55, sx, -1.15, 1.35, color)
    g.box(2.1, 0.12, 0.55, 0, -2.6, 1.35, color)
    g.box(2.1, 0.2, 0.12, 0, -2.7, 0.9, white)
    for sx in (-1.0, 1.0):
        for sy in (-1.65, 1.6):
            g.cyl(0.48, 0.48, 0.42, sx * 1.02, sy, 0.48, dark, n=10, r=(0, math.pi / 2, 0))
            g.cyl(0.24, 0.24, 0.44, sx * 1.03, sy, 0.48, '#b9bec2', n=8, r=(0, math.pi / 2, 0))


def rubber_tree(g, fl, r, x, y, burning):
    tilt = r.uniform(-0.06, 0.06)
    h = r.uniform(7, 10)
    g.cyl(0.22, 0.16, h, x, y, h / 2, '#8d8373', n=6, r=(tilt, 0, 0))
    g.box(0.05, 0.3, 0.9, x, y - 0.2, 1.3, '#efe6d0')
    for _ in range(4):
        c = r.choice(['#5e3a1c', '#3b2a1a']) if burning else r.choice(['#3f6f3a', '#4c7f40', '#36603a'])
        g.ball(r.uniform(1.6, 2.4), x + r.uniform(-1.2, 1.2), y + r.uniform(-1.2, 1.2), h + r.uniform(-0.8, 0.8), c, s=(1.2, 1.2, 0.75))
    if burning:
        for _ in range(5):
            fl.cyl(r.uniform(0.5, 0.9), 0.05, r.uniform(1.4, 2.6), x + r.uniform(-1.3, 1.3), y + r.uniform(-1.3, 1.3), h + r.uniform(0.2, 1.4), r.choice(['#ffb02e', '#ff6a1f', '#ffd54a']), n=5)


def shot_fire():
    """The coming course: a rescue pickup tearing down a dirt track through a burning rubber plantation."""
    scn = scene()
    r = random.Random(4)
    ground = Geo()
    ground.box(600, 600, 1, 0, 0, -0.5, '#9a6f45')
    ground.box(9, 600, 0.06, 0, 0, 0.0, '#b8875a')
    for _ in range(260):
        ground.ball(r.uniform(0.3, 0.9), r.uniform(-40, 40), r.uniform(-60, 200), 0, r.choice(['#7c5a36', '#8f6b44', '#6f7a3a']), s=(1.4, 1.4, 0.3))
    mesh_of(scn, 'cover_ground', ground, kit_material())
    trees = Geo()
    flames = Geo()
    for row in range(-6, 7):
        if row in (0,):
            continue
        for k in range(14):
            x = row * 7 + r.uniform(-0.4, 0.4)
            y = -20 + k * 7 + r.uniform(-0.4, 0.4)
            if abs(x) < 6:
                continue
            rubber_tree(trees, flames, r, x, y, burning=(x > 0 and y > 12) or (x < -20 and y > 40))
    # Ground fire along the right side and smoke rolling over the track ahead.
    for _ in range(110):
        flames.cyl(r.uniform(0.5, 1.2), 0.04, r.uniform(1.2, 3.2), r.uniform(6, 45), r.uniform(10, 90), 0.8, r.choice(['#ffb02e', '#ff6a1f', '#ffd54a']), n=5)
    for _ in range(140):
        flames.ball(r.uniform(0.06, 0.14), r.uniform(-10, 30), r.uniform(0, 60), r.uniform(1, 14), r.choice(['#ffb02e', '#ffd54a']), sub=1)
    mesh_of(scn, 'cover_trees', trees, kit_material())
    mesh_of(scn, 'cover_flames', flames, glow_material())
    smoke = Geo()
    for _ in range(90):
        x = r.uniform(-10, 60)
        y = r.uniform(30, 140)
        smoke.ball(r.uniform(4, 9), x, y, r.uniform(8, 30), r.choice(['#7d746e', '#968a82', '#5f5752', '#b0a296']), s=(1.3, 1.3, 0.9), sub=2)
    mesh_of(scn, 'cover_smoke', smoke, kit_material())
    truck = Geo()
    pickup(truck, TEAMS['orange'])
    t = mesh_of(scn, 'cover_truck', truck, kit_material())
    t.location = (0.4, 4, 0)
    t.rotation_euler = (0.02, 0.03, math.pi - math.radians(14))
    for k, (dx, dy) in enumerate(((-0.5, -1.5), (0.45, -0.8))):
        g = obj(scn, f'cover_bedgran{k}', kit(f'grandma{k}'), (dx, dy, 1.0), (0, 0, math.pi))
        g.parent = t
    dust = Geo()
    for _ in range(160):
        d = r.random() ** 0.6
        dust.ball(r.uniform(0.4, 1.4) * (0.5 + d), r.uniform(-2.5, 2.5) * (0.5 + d), 4 + 3 + d * 18, r.uniform(0.3, 2.5) * (0.4 + d), r.choice(['#c19a6b', '#b08a5e', '#d2b48c']), sub=1)
    dd = mesh_of(scn, 'cover_dust', dust, kit_material())
    dd.location = (0.4, 4, 0)
    dd.location.y -= 4
    light(scn, sun_dir=(math.radians(76), 0, math.radians(150)), energy=3.0, sky=(0.95, 0.62, 0.38), warm='#ffb36b')
    camera(scn, (-3.4, -5.0, 1.1), (0.8, 14, 3.6), lens=22)
    return scn


if __name__ == '__main__':
    s = {'main': shot_main, 'flood': shot_flood, 'fire': shot_fire}[SHOT]()
    print(render(s, SHOT))
