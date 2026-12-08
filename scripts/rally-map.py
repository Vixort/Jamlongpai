"""
Builds the scenery of a ซิ่งกู้ภัย! course in Blender and exports apps/web/public/games/rally/<map>.glb,
which apps/web/app/(play)/rally/_game/world3d.ts loads. Only things that never move or count are here:
houses, trees, walls, the gate, the tunnel, bridges, the evacuation centre. The water, buoys, ramps,
pads, item boxes, grandmas, boats, arches and signs with text are drawn by the game.

1. After changing the course in maps.ts, from the repository root:
     pnpm tsx apps/web/scripts/rally-track.mts flood > scripts/rally/flood-track.json
2. In Blender 5: open this file in the Text Editor and Run Script, or through the Blender MCP:
     exec(open(r'<repo>/scripts/rally-map.py', encoding='utf-8').read(), {'REPO': r'<repo>'})
   It rebuilds the scene "rally_<map>" and writes the .glb (pass EXPORT=False to only build).

Coordinates: the game's (x, y up, z forward) is Blender's (x, -z, y), and a turn by `rot` about the
game's up axis is the same turn about Blender's Z. Models face +X (towards the lane) with their
length along Y. Colours are vertex colours on one material, as the game draws them.
"""

import importlib
import json
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector, kdtree

REPO = globals().get('REPO') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, 'scripts'))
sys.dont_write_bytecode = True  # no __pycache__ next to the scripts
import rally_geo  # noqa: E402

importlib.reload(rally_geo)
from rally_geo import Geo, kit_material, lin  # noqa: E402

MAP = globals().get('MAP') or 'flood'
EXPORT = globals().get('EXPORT', True)
with open(os.path.join(REPO, 'scripts', 'rally', f'{MAP}-track.json'), encoding='utf-8') as f:
    T = json.load(f)
OUT = os.path.join(REPO, 'apps', 'web', 'public', 'games', 'rally', f'{MAP}.glb')

X, Z, H, HALF, ZONE, DECOR = T['x'], T['z'], T['h'], T['half'], T['zone'], T['decor']
STEP, LEN, N = T['step'], T['length'], len(T['x'])
PI = math.pi
R = random.Random(20261208)

# ── The course ─────────────────────────────────────────────────────────────────────────────────


def idx(s):
    return max(0, min(N - 1, round(s / STEP)))


def half(s):
    return HALF[idx(s)]


def decor(s):
    return DECOR[ZONE[idx(s)]]


def at(s, lat=0.0):
    """(x, z, heading) of the point `lat` metres right of the centre line at distance s, as track.ts."""
    f = max(0.0, min(LEN, s)) / STEP
    i = max(0, min(N - 1, int(f)))
    j = min(N - 1, i + 1)
    k = f - i
    x = X[i] + (X[j] - X[i]) * k
    z = Z[i] + (Z[j] - Z[i]) * k
    h = H[i] + (H[j] - H[i]) * min(1.0, max(0.0, k))
    return x - math.cos(h) * lat, z + math.sin(h) * lat, h


ZR = {}
for i, zn in enumerate(ZONE):
    d = DECOR[zn]
    a, b = ZR.get(d, (i * STEP, i * STEP))
    ZR[d] = (min(a, i * STEP), max(b, i * STEP))

KD = kdtree.KDTree(N)
for i in range(N):
    KD.insert((X[i], Z[i], 0.0), i)
KD.balance()
MAXH = max(HALF)


def clear(x, z, r, gap=1.0):
    """Whether something of radius r at (x, z) stays out of every part of the lane."""
    return all(d >= HALF[i] + r + gap for _, i, d in KD.find_range((x, z, 0.0), MAXH + r + gap + 1.5))


CELL = 1.5
OCC = set()


def take(x, z, r):
    """Claims the ground under a thing of radius r, unless something already stands there."""
    r = max(0.3, r - 0.4)
    cs = [
        (i, j)
        for i in range(math.floor((x - r) / CELL), math.floor((x + r) / CELL) + 1)
        for j in range(math.floor((z - r) / CELL), math.floor((z + r) / CELL) + 1)
    ]
    if any(c in OCC for c in cs):
        return False
    OCC.update(cs)
    return True


def free(x, z, r, gap=1.0):
    return clear(x, z, r, gap) and take(x, z, r)


def hairpin_centre(s0, length, turn, toward_apex=0.0):
    """The centre of a 180° bend that starts at s0, moved `toward_apex` metres into the bend."""
    rad = length / PI
    side = 1 if turn > 0 else -1
    cx, cz, _ = at(s0, side * rad)
    ax, az, _ = at(s0 + length / 2, 0)
    d = math.hypot(ax - cx, az - cz) or 1
    return cx + (ax - cx) / d * toward_apex, cz + (az - cz) / d * toward_apex


# ── Geometry ───────────────────────────────────────────────────────────────────────────────────


def gw(x, z, y=0.0):
    """A game point (x, y, z) in Blender coordinates."""
    return (x, -z, y)


# ── Scene ──────────────────────────────────────────────────────────────────────────────────────

SCENE_NAME = f'rally_{MAP}'
old = bpy.data.scenes.get(SCENE_NAME)
if old:
    for o in list(old.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.scenes.remove(old)
for me in [m for m in bpy.data.meshes if m.name.startswith('rf_') and m.users == 0]:
    bpy.data.meshes.remove(me)
SCENE = bpy.data.scenes.new(SCENE_NAME)
bpy.context.window.scene = SCENE
KIT = kit_material()
ROOT = bpy.data.objects.new(f'rally_{MAP}', None)
SCENE.collection.objects.link(ROOT)


def link(o, parent=ROOT):
    SCENE.collection.objects.link(o)
    o.parent = parent
    return o


def to_mesh(g, name):
    bmesh.ops.recalc_face_normals(g.bm, faces=g.bm.faces)
    me = bpy.data.meshes.new(f'rf_{name}')
    g.bm.to_mesh(me)
    g.bm.free()
    me.materials.append(KIT)
    if me.color_attributes:
        me.color_attributes.active_color = me.color_attributes[0]
    return me


PROTO = {}


def put(name, build, x, z, rot=0.0, s=1.0, y=0.0, sz=None, sx=None):
    """Places a copy of model `name` (made by build(g) the first time) at game point (x, z)."""
    if name not in PROTO:
        g = Geo()
        build(g)
        PROTO[name] = (to_mesh(g, name), link(bpy.data.objects.new(f'I_{name}', None)))
    me, holder = PROTO[name]
    o = link(bpy.data.objects.new(name, me), holder)
    o.location = gw(x, z, y)
    o.rotation_euler = (0.0, 0.0, rot)
    o.scale = (sx or s, s, sz or s)
    return o


STATIC = {}


def static(zone):
    """World-space geometry that is not repeated (wires, ropes), one mesh per zone."""
    if zone not in STATIC:
        STATIC[zone] = Geo()
    return STATIC[zone]


def face(h, side):
    """The turn that makes a model's front (+x) face the lane from the given bank."""
    return h + (PI if side < 0 else 0.0)


# ── Palettes ───────────────────────────────────────────────────────────────────────────────────

STILT = [('#a8744a', '#9e2a17', '#4a2f1c'), ('#c9925e', '#6b4a2e', '#3a2a1e'), ('#8c5a3a', '#2f6a9e', '#2a1d14')]
SHOP = [
    ('#e9d8b4', '#c8432b', '#cfc4a8'),
    ('#cfe0d8', '#2f6fb0', '#b4c4bc'),
    ('#f0c9b0', '#3f8a4a', '#d4ad96'),
    ('#f2e6a0', '#8a4fb0', '#d0c48a'),
]
FLAT = [('#d8d2c4', '#e8e2d4', '#9aa0a6'), ('#e3cfa8', '#f4ecd8', '#a8a090'), ('#c7d3d8', '#eef2f4', '#8e979c')]
TEMPLE = [('#3f7a4a', '#b8322a', '#e0b13a'), ('#d9772b', '#b8322a', '#e0b13a')]
GOLD = '#e0b13a'
WOOD = '#6b4a2e'
DARK_WOOD = '#4a2f1c'
LEAF = ['#4f9a3f', '#3f8a3a', '#5aa845', '#2f7a3a']

# ── Models ─────────────────────────────────────────────────────────────────────────────────────


def stilt_house(p):
    wall, roof, trim = p

    def b(g):
        for x in (-2.2, 2.2):
            for y in (-2.5, 2.5):
                g.cyl(0.15, 0.17, 3.2, x, y, 0.1, '#5a3d26', n=4)
        g.box(5.8, 6.8, 0.25, 0.2, 0, 1.75, WOOD)
        g.box(4.6, 5.6, 2.2, 0, 0, 2.95, wall)
        g.box(0.05, 5.6, 0.05, 2.32, 0, 2.35, trim)
        for y in (-1.6, 1.6):
            g.box(0.08, 1.0, 0.95, 2.34, y, 3.0, '#2a1d14')
            g.box(0.1, 0.5, 1.0, 2.38, y - 0.75, 3.0, trim)
            g.box(0.1, 0.5, 1.0, 2.38, y + 0.75, 3.0, trim)
        g.box(0.08, 0.95, 1.7, 2.34, 0, 2.75, '#3a2a1e')
        g.box(0.08, 6.6, 0.5, 3.0, 0, 2.1, trim)
        g.cyl(0.36, 0.28, 0.7, 2.6, 2.7, 2.2, '#8a4b26', n=6)
        g.ball(0.35, 2.6, -2.8, 2.15, '#4f9a3f', s=(1, 1, 0.8), sub=1)
        g.prism(6.4, 7.6, 2.6, 0, 0, 3.95, roof)
        g.box(0.18, 7.8, 0.18, 0, 0, 6.6, trim)
        for y in (-3.85, 3.85):
            g.cyl(0.05, 0.12, 0.8, 0, y, 6.9, trim, n=4, r=(y / 12, 0, 0))

    return b


def shophouse(p):
    wall, accent, trim = p

    def b(g):
        g.box(5.0, 5.6, 7.4, 0, 0, 2.5, wall)
        g.box(0.06, 4.4, 2.6, 2.53, 0, 0.3, '#8a9096')
        for z in (0.2, 0.7, 1.2):
            g.box(0.05, 4.4, 0.08, 2.57, 0, z, '#6f757b')
        g.box(0.25, 5.0, 0.85, 2.65, 0, 2.2, accent)
        g.box(0.06, 3.4, 0.38, 2.8, 0, 2.2, '#f4ecd8')
        g.box(1.1, 4.8, 0.16, 3.05, 0, 3.0, '#d9d4c8')
        g.box(0.08, 4.8, 0.6, 3.56, 0, 3.4, '#4a5058')
        for y in (-1.25, 1.25):
            g.box(0.1, 1.3, 1.4, 2.52, y, 4.4, trim)
            g.box(0.1, 1.1, 1.2, 2.56, y, 4.4, '#3b5566')
            g.box(0.5, 1.2, 0.08, 2.75, y, 5.15, accent, r=(0, -0.35, 0))
        g.box(5.2, 5.8, 0.4, 0, 0, 6.3, trim)
        g.cyl(0.6, 0.6, 1.1, -1.2, -1.3, 7.05, '#3c7fc1', n=8)
        g.box(0.5, 0.4, 0.6, 2.75, 2.1, 5.0, '#e6e6e6')
        g.cyl(0.03, 0.03, 1.8, -1.6, 1.6, 7.3, '#9aa0a6', n=4)

    return b


def flat_house(p):
    """The roof a grandma waits on: its top is exactly at ROOF_Y (2.8 m), as track.ts expects."""
    wall, roof, trim = p
    top = T['roofY']

    def b(g):
        g.box(6, 7, top + 1.1, 0, 0, (top - 1.1) / 2, wall)
        g.box(6.08, 7.08, 0.5, 0, 0, 0.3, '#8b7a5a')
        g.box(6.4, 7.4, 0.14, 0, 0, top - 0.07, trim)
        for y in (-3.62, 3.62):
            g.box(6.4, 0.16, 0.5, 0, y, top + 0.25, roof)
        g.box(0.16, 7.4, 0.5, -3.12, 0, top + 0.25, roof)
        for y in (-2.8, 2.8):
            g.box(0.16, 1.8, 0.5, 3.12, y, top + 0.25, roof)
        for y in (-1.9, 1.9):
            g.box(0.1, 1.3, 1.1, 3.01, y, 1.4, '#f4ecd8')
            g.box(0.1, 1.1, 0.9, 3.04, y, 1.4, '#2f3e4a')
        g.box(0.1, 1.0, 1.7, 3.02, 0, 0.45, '#6b4a2e')
        g.box(0.9, 1.6, 0.12, 3.4, 0, 1.55, roof, r=(0, 0.25, 0))
        g.cyl(0.05, 0.05, 2.6, 2.7, -3.1, top + 1.3, '#d0d0d0', n=4)
        g.box(0.04, 1.1, 0.7, 2.7, -2.5, top + 2.2, '#ff5a1f')
        g.cyl(0.55, 0.55, 1.0, -2.2, 2.4, top + 0.5, '#2f6fb0', n=8)
        g.box(0.8, 1.6, 0.1, -2.3, -1.6, top + 0.05, '#f4f4f4')

    return b


def temple_hall(p, big=False):
    upper, roof, gold = p
    k = 1.5 if big else 1.0

    def b(g):
        g.box(8 * k, 12 * k, 1.6, 0, 0, -0.2, '#e8e2d4')
        g.box(6 * k, 9 * k, 3.4 * k, 0, 0, 0.6 + 1.7 * k, '#f6f1e4')
        for y in (-3, 0, 3):
            g.box(0.1, 0.8 * k, 1.8 * k, 3 * k + 0.02, y * k, 0.6 + 1.6 * k, gold)
            g.box(0.12, 0.55 * k, 1.5 * k, 3 * k + 0.05, y * k, 0.6 + 1.6 * k, '#7a1f18')
        for y in (-4.4, -1.5, 1.5, 4.4):
            g.cyl(0.24 * k, 0.26 * k, 3.6 * k, 3.6 * k, y * k, 0.6 + 1.8 * k, '#ffffff', n=6)
        e = 0.6 + 3.4 * k
        g.prism(9 * k, 12.4 * k, 1.8 * k, 0, 0, e, roof)
        g.prism(7 * k, 10 * k, 3.0 * k, 0, 0, e + 1.2 * k, upper)
        g.box(0.25, 10.2 * k, 0.25, 0, 0, e + 4.25 * k, gold)
        for y in (-5.0 * k, 5.0 * k):
            g.cyl(0.08, 0.3, 1.4 * k, 0, y * 1.02, e + 4.7 * k, gold, n=4, r=(0.5 if y > 0 else -0.5, 0, 0))
        for sx in (-1, 1):
            g.box(0.2, 12.4 * k, 0.2, sx * 4.5 * k, 0, e + 0.05, gold)

    return b


def chedi(g):
    """A golden bell-shaped chedi about 19 m tall on a stepped white base."""
    for i, (w, z) in enumerate(((10, 0.0), (8.4, 1.0), (6.8, 2.0))):
        g.box(w, w, 1.0, 0, 0, z, '#f4efe2' if i % 2 == 0 else '#e8e0cc')
    g.cyl(3.3, 3.0, 1.0, 0, 0, 3.0, GOLD, n=12)
    g.cyl(3.0, 2.8, 0.6, 0, 0, 3.8, '#f4efe2', n=12)
    g.ball(3.2, 0, 0, 6.0, GOLD, s=(1, 1, 1.05), sub=2)
    g.box(2.0, 2.0, 1.2, 0, 0, 9.0, GOLD)
    for i in range(7):
        g.cyl(1.1 - i * 0.12, 1.0 - i * 0.12, 0.55, 0, 0, 10.0 + i * 0.6, GOLD if i % 2 == 0 else '#d49a2a', n=10)
    g.cyl(0.4, 0.02, 4.5, 0, 0, 16.0, GOLD, n=8)
    g.ball(0.35, 0, 0, 14.1, '#f7d96a', sub=1)


def kaeo_wall(g):
    """A 4 m length of temple wall: white, with a red tiled cap and a lotus post."""
    g.box(0.45, 4.0, 1.9, 0, 0, 0.45, '#f4efe2')
    g.prism(0.8, 4.05, 0.35, 0, 0, 1.4, '#b8322a')
    g.box(0.7, 0.7, 2.3, 0, -2.0, 0.65, '#f4efe2')
    g.cyl(0.32, 0.05, 0.6, 0, -2.0, 2.1, GOLD, n=6)
    g.box(0.04, 3.0, 0.12, 0.24, 0.0, 1.0, GOLD)


def temple_gate(w):
    """ซุ้มประตูวัด: two tall pillars either side of the lane and a Thai roof high above it."""

    def b(g):
        for sx in (-1, 1):
            x = sx * (w + 1.0)
            g.box(1.8, 1.8, 10, x, 0, 4.2, '#f4efe2')
            g.box(2.2, 2.2, 0.5, x, 0, 9.3, GOLD)
            g.box(2.0, 2.0, 0.6, x, 0, -0.6, '#d8d0bc')
            g.cyl(0.5, 0.05, 1.6, x, 0, 10.3, GOLD, n=6)
            for y in (-1.3, 1.3):
                g.box(1.6, 0.5, 2.6, x + sx * 1.2, y, 0.6, '#e8e0cc')
        span = 2 * w + 4.4
        g.box(span, 1.6, 1.2, 0, 0, 9.0, '#f4efe2')
        g.box(span, 1.7, 0.25, 0, 0, 8.3, GOLD)
        # The roof runs across the lane, its gables facing the boats.
        g.prism(3.6, span + 1.0, 1.6, 0, 0, 9.6, '#b8322a', rz=PI / 2)
        g.prism(2.6, span - 3.0, 2.2, 0, 0, 10.6, '#3f7a4a', rz=PI / 2)
        g.box(span - 2.8, 0.25, 0.25, 0, 0, 12.85, GOLD)
        for x in (-(span - 3) / 2, (span - 3) / 2):
            g.cyl(0.08, 0.35, 1.6, x, 0, 13.3, GOLD, n=4, r=(0, -0.6 if x > 0 else 0.6, 0))
        g.box(4.0, 0.4, 1.4, 0, 0, 7.3, '#7a1f18')
        g.box(3.4, 0.45, 0.9, 0, 0, 7.3, GOLD)

    return b


def cloister_pillar(g):
    g.box(0.7, 0.7, 3.4, 0, 0, 1.0, '#f4efe2')
    g.box(0.9, 0.9, 0.3, 0, 0, 2.75, GOLD)


def cloister_post(g):
    """A post standing in the walk: as thick as the game's 0.25 m radius, gold-capped to stand out."""
    g.box(0.5, 0.5, 3.4, 0, 0, 1.0, '#f4efe2')
    g.box(0.62, 0.62, 0.35, 0, 0, 1.2, '#d8432b')
    g.box(0.66, 0.66, 0.3, 0, 0, 2.75, GOLD)


def cloister_roof(g):
    """3 m of the low covered walk that shortcut A runs through."""
    g.box(5.6, 3.1, 0.3, 0, 0, 3.05, '#e8e0cc')
    g.prism(6.4, 3.1, 1.3, 0, 0, 3.2, '#b8322a')
    g.box(0.15, 3.1, 0.2, 0, 0, 4.5, GOLD)


def palm(g):
    pts = [(0, 0, -0.6), (0.4, 0, 3.0), (1.2, 0, 6.2), (2.0, 0, 8.4)]
    for a, b in zip(pts, pts[1:]):
        g.beam(a, b, 0.34, '#8a6a44')
    top = Vector(pts[-1])
    for k in range(6):
        ang = k / 6 * 2 * PI
        tip = top + Vector((math.cos(ang) * 3.2, math.sin(ang) * 3.2, -1.0 - (k % 2) * 0.5))
        g.beam(top + Vector((0, 0, 0.2)), tip, 0.9, LEAF[k % 3], hgt=0.08)
    g.box(0.6, 0.6, 0.6, top.x, 0, top.z - 0.3, '#7a5a2a')


def banana(g):
    g.cyl(0.22, 0.18, 2.4, 0, 0, 0.6, '#7fa04a', n=6)
    for k in range(6):
        ang = k / 6 * 2 * PI
        a = Vector((0, 0, 1.8))
        b = Vector((math.cos(ang) * 1.9, math.sin(ang) * 1.9, 2.9 - (k % 2) * 0.6))
        g.beam(a, b, 0.9, LEAF[(k + 2) % 4], hgt=0.06)


def round_tree(g):
    g.cyl(0.25, 0.32, 3.0, 0, 0, 0.9, '#6b4a2e', n=5)
    g.ball(2.0, 0, 0, 3.8, LEAF[1], s=(1, 1, 0.85))
    g.ball(1.4, 0.8, 0.6, 4.8, LEAF[2])
    g.ball(1.2, -0.9, -0.5, 4.5, LEAF[0])


def rain_tree(g):
    """ต้นยางใหญ่ in the flooded forest: wide trunk, buttress roots, a high flat crown and vines."""
    g.cyl(0.9, 0.7, 10, 0, 0, 3.6, '#6a5640', n=7)
    for k in range(5):
        ang = k / 5 * 2 * PI + 0.3
        g.beam((math.cos(ang) * 2.2, math.sin(ang) * 2.2, -0.4), (0, 0, 3.2), 0.4, '#5a4836', hgt=1.0)
    for k, (dx, dy, dz, rr) in enumerate(((0, 0, 10.5, 5.0), (3.4, 1.2, 9.8, 3.4), (-3.0, -1.8, 10.0, 3.6), (0.6, -3.4, 11.2, 3.0))):
        g.ball(rr, dx, dy, dz, LEAF[(k + 1) % 4], s=(1, 1, 0.45), sub=1)
    for k in range(3):
        ang = k / 3 * 2 * PI + 0.4
        x, y = math.cos(ang) * 3.6, math.sin(ang) * 3.6
        g.box(0.12, 0.12, 4.5 - k, x, y, 7.6 + k / 2, '#4d7a32')


def lane_tree(g):
    """A tree standing in the lane. Its trunk is TREE_R (1.1 m) round, as the game knocks boats off it."""
    g.cyl(1.25, 0.9, 11, 0, 0, 4.0, '#6a5640', n=8)
    for k in range(4):
        ang = k / 4 * 2 * PI + 0.6
        g.beam((math.cos(ang) * 1.9, math.sin(ang) * 1.9, -0.5), (0, 0, 2.2), 0.35, '#5a4836', hgt=0.8)
    g.ball(4.2, 0, 0, 11.0, LEAF[3], s=(1, 1, 0.5))
    g.ball(3.0, 2.2, 1.0, 12.2, LEAF[1], s=(1, 1, 0.5))
    g.cyl(1.3, 1.3, 0.25, 0, 0, 0.6, '#f0d040', n=8)
    for k in range(3):
        g.box(0.1, 0.1, 3.5, math.cos(k * 2.1) * 3.0, math.sin(k * 2.1) * 3.0, 7.8, '#4d7a32')


def hyacinth(g):
    for k in range(3):
        a = k * 2.1
        g.ball(0.6, math.cos(a) * 0.7, math.sin(a) * 0.7, 0.05, LEAF[k % 3], s=(1, 1, 0.35), sub=1)
    g.ball(0.18, 0.2, 0.1, 0.35, '#9a6ad8', sub=1)


def rice_patch(g):
    """A 10 m paddy: rows of rice tufts standing in the water, an earth bund on two sides."""
    g.box(10, 0.8, 0.5, 0, -5, 0.05, '#8b6a42')
    g.box(0.8, 10, 0.5, -5, 0, 0.05, '#8b6a42')
    for i in range(3):
        for j in range(3):
            g.cyl(0.45, 0.0, 1.1, -2.6 + i * 2.9, -2.6 + j * 2.9, 0.4, '#7fbf4a' if (i + j) % 3 else '#a8cf5a', n=4)


def stall(c):
    def b(g):
        for x in (-1.3, 1.3):
            for y in (-2, 2):
                g.cyl(0.08, 0.08, 3.4, x, y, 0.9, WOOD, n=4)
        g.box(3, 4.6, 0.2, 0, 0, 0.7, '#8a6a44')
        g.box(0.9, 4.2, 0.6, 0.9, 0, 1.1, '#a8743f')
        for i, gc in enumerate(('#e8a03a', '#d8432b', '#6aa84f')):
            g.box(0.7, 1.0, 0.25, 0.9, -1.4 + i * 1.4, 1.5, '#c79a5a')
            g.ball(0.4, 0.9, -1.4 + i * 1.4, 1.65, gc, s=(1, 1.2, 0.45))
        for i in range(3):
            g.box(3.6, 1.6, 0.08, 0.3, -1.6 + i * 1.6, 2.6, '#f4ecd8' if i % 2 else c, r=(0, 0.22, 0))
        g.box(0.08, 4.8, 0.35, 2.08, 0, 2.2, c)

    return b


def sampan(g):
    """เรือแม่ค้า: a wooden boat with baskets of fruit and a seller in a straw hat."""
    g.box(1.3, 5.2, 0.5, 0, 0, 0.15, '#7a5232')
    for y in (-2.9, 2.9):
        g.cyl(0.65, 0.1, 1.2, 0, y, 0.25, '#7a5232', n=4, r=(PI / 2 if y > 0 else -PI / 2, 0, PI / 4))
    for i, c in enumerate(('#f0a030', '#d8432b', '#6aa84f')):
        g.cyl(0.38, 0.3, 0.32, 0, -1.4 + i * 0.95, 0.55, '#c79a5a', n=7)
        g.ball(0.3, 0, -1.4 + i * 0.95, 0.75, c, s=(1, 1, 0.6))
    g.box(0.5, 0.45, 0.6, 0, 1.6, 0.7, '#2f5f9a')
    g.ball(0.22, 0, 1.6, 1.2, '#f1c9a5')
    g.cyl(0.65, 0.05, 0.35, 0, 1.6, 1.45, '#e8c77a', n=8)


def lantern(g):
    g.ball(0.35, 0, 0, 0, '#d8432b', s=(1, 1, 1.2), sub=1)
    g.cyl(0.2, 0.2, 0.1, 0, 0, 0.42, GOLD, n=6)
    g.cyl(0.2, 0.2, 0.1, 0, 0, -0.42, GOLD, n=6)
    g.box(0.04, 0.04, 0.35, 0, 0, -0.65, '#f6d14a')


def pole(g):
    g.cyl(0.18, 0.14, 8.2, 0, 0, 3.0, '#b9bcc0', n=5)
    g.box(2.2, 0.15, 0.15, 0, 0, 6.6, '#7a7f84')
    g.cyl(0.4, 0.4, 0.9, 0.35, 0, 5.4, '#6c7378', n=6)


def scarecrow(g):
    g.box(0.1, 0.1, 2.6, 0, 0, 0.9, WOOD)
    g.box(0.1, 1.8, 0.1, 0, 0, 1.6, WOOD)
    g.box(0.35, 1.2, 0.8, 0, 0, 1.4, '#c8432b')
    g.ball(0.25, 0, 0, 2.2, '#e8d8a0')
    g.cyl(0.6, 0.05, 0.35, 0, 0, 2.5, '#d8b870', n=8)


def field_hut(g):
    """เถียงนา: a little hut on stilts out in the fields."""
    for x in (-1.3, 1.3):
        for y in (-1.5, 1.5):
            g.cyl(0.1, 0.1, 2.6, x, y, 0.6, WOOD, n=4)
    g.box(3.0, 3.4, 0.2, 0, 0, 1.6, '#8a6a44')
    g.box(0.1, 3.4, 0.5, -1.45, 0, 1.95, '#8a6a44')
    for x in (-1.3, 1.3):
        for y in (-1.5, 1.5):
            g.cyl(0.08, 0.08, 1.8, x, y, 2.6, WOOD, n=4)
    g.prism(4.0, 4.2, 1.5, 0, 0, 3.4, '#c8a55a')


def windmill_tower(g):
    """กังหันวิดน้ำ: a wooden tower; its blades are a separate model that the game spins."""
    for x in (-1.4, 1.4):
        for y in (-1.4, 1.4):
            g.beam((x, y, -0.5), (x * 0.35, y * 0.35, 9.0), 0.28, '#7a5a3a')
    for z, w in ((2.5, 2.3), (5.5, 1.6)):
        g.box(w * 2, 0.15, 0.15, 0, -w, z, '#7a5a3a')
        g.box(w * 2, 0.15, 0.15, 0, w, z, '#7a5a3a')
        g.box(0.15, w * 2, 0.15, -w, 0, z, '#7a5a3a')
        g.box(0.15, w * 2, 0.15, w, 0, z, '#7a5a3a')
    g.box(1.4, 2.6, 0.9, 0, 0.3, 9.2, '#8a3a2a')
    g.box(0.1, 2.0, 1.2, 0, 2.3, 9.4, '#f4ecd8')
    g.box(2.4, 2.4, 0.3, 0, 0, 0.0, '#8b6a42')


def windmill_blades(g):
    """Six sails round the hub in the x-z plane; the game turns them about the model's own axis."""
    g.cyl(0.35, 0.35, 0.6, 0, 0, 0, '#5a3d26', n=8, r=(PI / 2, 0, 0))
    for k in range(6):
        a = k / 6 * 2 * PI
        tip = (math.cos(a) * 4.6, 0, math.sin(a) * 4.6)
        g.beam((0, 0, 0), tip, 0.12, '#5a3d26')
        mx, mz = math.cos(a) * 2.9, math.sin(a) * 2.9
        g.box(0.9, 0.05, 2.9, mx, -0.05, mz, '#f4ecd8' if k % 2 else '#e85a3a', r=(0, -a + PI / 2, 0))


def sala(g):
    """ศาลาท่าน้ำ: an open Thai pavilion on the pier."""
    g.box(5.4, 6.4, 0.3, 0, 0, 0.75, '#8a6a44')
    for x in (-2.2, 2.2):
        for y in (-2.7, 0, 2.7):
            g.cyl(0.15, 0.15, 3.2, x, y, 2.4, '#f4efe2', n=6)
    g.box(0.1, 6.0, 0.5, -2.3, 0, 1.15, '#8a6a44')
    g.prism(6.6, 7.6, 1.7, 0, 0, 4.0, '#b8322a')
    g.prism(4.4, 6.0, 1.5, 0, 0, 5.1, '#3f7a4a')
    g.box(0.2, 6.2, 0.2, 0, 0, 6.65, GOLD)
    for y in (-3.05, 3.05):
        g.cyl(0.05, 0.25, 1.0, 0, y, 7.0, GOLD, n=4, r=(0.5 if y > 0 else -0.5, 0, 0))


def pier(g):
    """4 m of wooden walkway on piles along the start."""
    g.box(3.0, 4.1, 0.2, 0, 0, 0.75, '#8a6a44')
    for x in (-1.3, 1.3):
        for y in (-1.8, 1.8):
            g.cyl(0.12, 0.12, 2.0, x, y, -0.1, '#5a3d26', n=5)
    g.box(0.08, 4.1, 0.08, 1.45, 0, 1.6, '#5a3d26')
    g.box(0.1, 0.1, 0.9, 1.45, -1.9, 1.2, '#5a3d26')


def longtail(g):
    """เรือหางยาว moored at the pier, with a garland on the bow."""
    g.box(1.2, 6.0, 0.45, 0, 0, 0.1, '#3f6aa0')
    g.box(1.25, 6.0, 0.12, 0, 0, 0.36, '#f4ecd8')
    g.cyl(0.6, 0.05, 1.6, 0, 3.6, 0.35, '#3f6aa0', n=4, r=(-PI / 2 + 0.25, 0, PI / 4))
    g.ball(0.18, 0, 4.2, 0.9, '#f0a030', sub=1)
    g.box(0.5, 0.8, 0.5, 0, -2.7, 0.6, '#5b636b')
    g.beam((0, -3.0, 0.7), (0, -5.5, -0.1), 0.08, '#9aa0a6')


def tunnel_piece(w):
    """2.4 m of the tunnel walls, with the kerb and the wall lamps."""

    def b(g):
        for sx in (-1, 1):
            g.box(0.8, 2.4, 8.6, sx * (w + 0.4), 0, 3.0, '#5d646b')
            g.box(0.3, 2.4, 0.5, sx * (w - 0.05), 0, 0.3, '#ffd24a')
            g.box(0.06, 0.9, 0.35, sx * (w - 0.02), 0, 4.6, '#ffb347')

    return b


def xway_deck(w, ceiling):
    """2.4 m of the expressway deck (and, over the tunnel, its low ceiling with a lamp). Named roof_*
    so the game hides it when the camera is up above it."""

    def b(g):
        if ceiling:
            g.box(2 * w + 1.6, 2.4, 0.8, 0, 0, 7.6, '#3a3f45')
            g.box(1.2, 0.9, 0.12, 0, 0, 7.15, '#ffc061')
        g.box(2 * w + 9, 2.4, 1.0, 0, 0, 10.4, '#9aa3ab')
        g.box(2 * w + 9, 2.4, 0.08, 0, 0, 10.94, '#4a5058')
        g.box(1.4, 2.4, 0.02, 0, 0, 10.99, '#f4f4f4')
        for sx in (-1, 1):
            g.box(0.4, 2.4, 1.0, sx * (w + 4.3), 0, 11.4, '#c8cdd2')

    return b


def tunnel_portal(w):
    def b(g):
        for sx in (-1, 1):
            g.box(3.2, 1.2, 11.4, sx * (w + 1.8), 0, 4.6, '#8b939b')
        g.box(2 * w + 7, 1.2, 2.6, 0, 0, 9.6, '#8b939b')
        g.box(2 * w + 7.2, 1.3, 0.5, 0, 0, 8.2, '#ffd24a')
        for i in range(-3, 4):
            g.box(0.7, 1.32, 0.5, i * 1.6, 0, 8.2, '#2a2a2a')

    return b


def expressway_pillar(g):
    g.box(2.0, 2.0, 10.5, 0, 0, 4.6, '#a8b0b8')
    g.box(5.0, 2.4, 1.0, 0, 0, 9.6, '#a8b0b8')


def car(c):
    def b(g):
        g.box(1.8, 4.2, 0.8, 0, 0, 0.6, c)
        g.box(1.6, 2.2, 0.6, 0, -0.2, 1.3, '#2f3e4a')
        g.box(1.62, 2.0, 0.6, 0, -0.2, 1.3, c)
        for x in (-0.8, 0.8):
            for y in (-1.3, 1.3):
                g.cyl(0.35, 0.35, 0.25, x, y, 0.35, '#222222', n=8, r=(0, PI / 2, 0))

    return b


def embankment(g):
    """4 m of the concrete flood wall along the weir stretch."""
    g.box(1.2, 4.05, 2.0, 0.2, 0, 0.2, '#b9c1c8')
    g.box(1.3, 4.05, 0.25, 0.2, 0, 1.3, '#8b939b')
    g.box(0.06, 4.0, 0.12, -0.42, 0, -0.2, '#6b5a40')


def bridge(w):
    def b(g):
        span = 2 * w + 4
        g.box(span, 5, 0.8, 0, 0, 6.0, '#b9c1c8')
        g.box(span, 5.2, 0.3, 0, 0, 5.5, '#8b939b')
        g.box(span, 0.4, 0.4, 0, -2.6, 6.2, '#e0b13a')
        for y in (-2.45, 2.45):
            g.box(span, 0.14, 0.12, 0, y, 7.3, '#e8e8e8')
            x = -w - 2
            while x <= w + 2:
                g.box(0.12, 0.12, 0.9, x, y, 6.85, '#e8e8e8')
                x += 1.6
        for sx in (-1, 1):
            g.box(1.4, 4, 7.5, sx * w, 0, 2.3, '#8b939b')
            g.cyl(0.08, 0.08, 3, sx * (w - 2), 2.3, 7.9, '#5b636b', n=5)
            g.box(0.5, 0.35, 0.25, sx * (w - 2), 2.3, 9.4, '#fff3b0')
            g.box(8, 5, 1.2, sx * (w + 6), 0, 5.8, '#b9c1c8')

    return b


def evac_hill(g):
    """The hill past the line with the evacuation centre: a school hall, tents and a flag."""
    g.ball(30, 0, 0, -4.5, '#6aa84f', s=(1, 1, 0.3), sub=2)
    g.ball(22, 0, 0, -2.0, '#7cb85a', s=(1, 1, 0.3), sub=2)
    g.box(26, 8, 6, 0, 8, 6.0, '#f4ecd8')
    g.box(26.4, 8.4, 0.4, 0, 8, 9.2, '#c8432b')
    g.prism(9, 26.8, 2.6, 0, 8, 9.4, '#c8432b', rz=PI / 2)
    for i in range(-5, 6):
        g.box(1.2, 0.1, 1.6, i * 2.2, 3.95, 5.8, '#3b5566')
    g.box(3, 0.1, 2.6, 0, 3.95, 4.3, '#6b4a2e')
    for i, (tx, ty) in enumerate(((-9, -6), (-3, -8), (3, -8), (9, -6))):
        c = '#2f6fb0' if i % 2 else '#f4f4f4'
        g.box(4, 4, 1.6, tx, ty, 3.9, c)
        g.prism(4.4, 4.4, 1.8, tx, ty, 4.7, c)
        g.box(0.1, 1.0, 1.0, tx + 2.05, ty, 3.9, '#c8432b')
    g.cyl(0.08, 0.08, 9, 14, -4, 7.5, '#d0d0d0', n=5)
    for k, c in enumerate(('#c8432b', '#f4f4f4', '#2f3e8a', '#f4f4f4', '#c8432b')):
        g.box(0.05, 2.2, 0.24 if k != 2 else 0.48, 14, -5.15, 11.4 - k * 0.3 - (0.12 if k > 2 else 0), c)


def bush(g):
    g.ball(1.1, 0, 0, 0.3, LEAF[0], s=(1, 1, 0.7))
    g.ball(0.8, 0.7, 0.4, 0.5, LEAF[2], s=(1, 1, 0.7))


def chevron_board(g):
    """Yellow-and-black arrow board on the outside of a sharp corner (arrow pointing along +y)."""
    g.box(0.1, 0.1, 2.2, 0, -1.2, 0.5, '#5b636b')
    g.box(0.1, 0.1, 2.2, 0, 1.2, 0.5, '#5b636b')
    g.box(0.12, 3.2, 1.1, 0, 0, 1.9, '#f6d14a')
    for y in (-0.9, 0.1, 1.1):
        g.box(0.14, 0.35, 0.7, 0.01, y - 0.2, 2.07, '#1d1b18', r=(-0.7, 0, 0))
        g.box(0.14, 0.35, 0.7, 0.01, y - 0.2, 1.73, '#1d1b18', r=(0.7, 0, 0))


# ── Helpers for things along the lane ──────────────────────────────────────────────────────────


def along(name, build, s0, s1, every, lat_of, rot_of=None, y=0.0, scale_of=None):
    """Places one model every `every` metres from s0 to s1 at lat_of(s), turned with the lane."""
    s = s0
    while s <= s1:
        lat = lat_of(s)
        if lat is not None:
            x, z, h = at(s, lat)
            sx = scale_of(s) if scale_of else None
            put(name, build, x, z, rot_of(h) if rot_of else h, y=y, sx=sx)
        s += every


def sag_rope(g, a, b, sag, w, c, parts=4):
    pts = []
    for k in range(parts + 1):
        f = k / parts
        pts.append(Vector(a).lerp(Vector(b), f) - Vector((0, 0, math.sin(PI * f) * sag)))
    for p, q in zip(pts, pts[1:]):
        g.beam(p, q, w, c)
    return pts


def across(s, y, sag, zone, c='#3a3a3a', extra=2.0):
    """A rope over the lane at s, from bank to bank, y high in the middle less the sag."""
    w = half(s) + extra
    ax, az, _ = at(s, -w)
    bx, bz, _ = at(s, w)
    return sag_rope(static(zone), gw(ax, az, y), gw(bx, bz, y), sag, 0.05, c, parts=8)


def bank_row(s0, s1, side, off, gap, pick, depth=6.0, every=None, jitter=0.0):
    """A row of buildings facing the lane, `off` metres past the bank (to their centre)."""
    s = s0
    while s < s1:
        lat = side * (half(s) + off + R.uniform(0, jitter))
        x, z, h = at(s, lat)
        if free(x, z, depth / 2, gap):
            name, build = pick()
            put(name, build, x, z, face(h, side))
        s += every or R.uniform(6.0, 9.0)


def scatter(s0, s1, side, lat0, lat1, n, pick, r=2.0, gap=1.5, y=0.0, size=(0.8, 1.3)):
    for _ in range(n):
        s = R.uniform(s0, s1)
        lat = side * (half(s) + R.uniform(lat0, lat1))
        x, z, _ = at(s, lat)
        if free(x, z, r, gap):
            name, build = pick()
            put(name, build, x, z, R.uniform(0, 2 * PI), s=R.uniform(*size), y=y)


def p_tree():
    k = R.random()
    return ('palm', palm) if k < 0.4 else ('banana', banana) if k < 0.7 else ('round_tree', round_tree)


def p_stilt():
    i = R.randrange(len(STILT))
    return f'stilt{i}', stilt_house(STILT[i])


def p_shop():
    i = R.randrange(len(SHOP))
    return f'shop{i}', shophouse(SHOP[i])


def p_flat():
    i = R.randrange(len(FLAT))
    return f'flat{i}', flat_house(FLAT[i])


def p_temple():
    i = R.randrange(len(TEMPLE))
    return f'temple{i}', temple_hall(TEMPLE[i])


def p_stall():
    c = R.choice(('#d8432b', '#2f7fd0', '#3fa34d', '#e89b2d'))
    return f'stall_{c[1:]}', stall(c)


def p_village():
    k = R.random()
    return p_stilt() if k < 0.55 else p_flat() if k < 0.8 else p_tree()


# ── 0. Grandma roofs first, so nothing else takes their place ──────────────────────────────────

for rf in T['roofs']:
    x, z, h = rf['at']
    take(x, z, 3.6)
    i = R.randrange(len(FLAT))
    put(f'flat{i}', flat_house(FLAT[i]), x, z, face(h, rf['side']))

# ── 1. ท่าน้ำ: the start ────────────────────────────────────────────────────────────────────────

a, b = ZR['pier']
for side in (-1, 1):
    along('pier', pier, 4, b + 6, 4, lambda s, side=side: side * (half(s) + 2.0))
    s = 0.0
    while s < b:
        x, z, h = at(s, side * (half(s) + 2.0))
        take(x, z, 2.0)
        s += 3
    for s in (20, 62, 104):
        x, z, h = at(s, side * (half(s) + 6.6))
        if free(x, z, 3.5, 0.5):
            put('sala', sala, x, z, face(h, side))
    for s in (38, 84, 130):
        x, z, h = at(s, side * (half(s) + 0.4))
        put('longtail', longtail, x, z, h + R.uniform(-0.1, 0.1))
    bank_row(a + 8, b, side, 13, 1.0, p_stilt, every=11)
    scatter(a, b, side, 7, 26, 30, p_tree)
FLAGS = ('#d8432b', '#f6d14a', '#2f7fd0', '#3fa34d', '#f4f4f4')
for s in (30, 70, 112):
    pts = across(s, 7.5, 1.2, 'pier', c='#f4ecd8', extra=4)
    for k, p in enumerate(pts[1:-1]):
        # Flags hang across the lane, facing the boats coming up.
        static('pier').box(0.05, 0.9, 0.7, p.x, p.y, p.z - 0.4, FLAGS[k % 5], r=(0, 0, at(s)[2] + PI / 2))

# ── 2. ลานวัด: the gate, the walls, the chedi in the hairpin, shortcut A through the cloister ──

a, b = ZR['temple']
gate_s = a + 6
x, z, h = at(gate_s, 0)
put('temple_gate', temple_gate(half(gate_s)), x, z, h)
for side in (-1, 1):
    take(*at(gate_s, side * (half(gate_s) + 1))[:2], 2.0)

A0, A1 = 238, 340
WALL_GAPS = [(A0 - 3.5, A0 + 3.5, 1), (A1 - 3.5, A1 + 3.5, 1)]
for side in (-1, 1):

    def wall_lat(s, side=side):
        if any(g0 <= s <= g1 and gs == side for g0, g1, gs in WALL_GAPS):
            return None
        return side * (half(s) + 0.6)

    along('kaeo_wall', kaeo_wall, gate_s + 4, b - 2, 4, wall_lat)
    s = gate_s + 4
    while s < b:
        lat = wall_lat(s)
        if lat is not None:
            take(*at(s, lat)[:2], 0.6)
        s += 2

# The cloister: a covered walk straight across the hairpin, pillars staggered left and right.
ax_, az_, _ = at(A0, half(A0) + 0.6)
bx_, bz_, _ = at(A1, half(A1) + 0.6)
L = math.hypot(bx_ - ax_, bz_ - az_)
rot = math.atan2(bx_ - ax_, bz_ - az_)
k = 0
d = 1.5
while d < L - 1.0:
    f = d / L
    cx, cz = ax_ + (bx_ - ax_) * f, az_ + (bz_ - az_) * f
    put('cloister_roof', cloister_roof, cx, cz, rot)
    for side in (-1, 1):
        put('cloister_pillar', cloister_pillar, cx - math.cos(rot) * side * 2.5, cz + math.sin(rot) * side * 2.5, rot)
    take(cx, cz, 3.0)
    d += 3.0
    k += 1

# The staggered posts to weave round stand where the game has them.
for p in T['posts']:
    put('cloister_post', cloister_post, p['x'], p['z'], rot)

pin1 = (256, 66, 180)
cx, cz = hairpin_centre(*pin1, toward_apex=5)
put('chedi', chedi, cx, cz, 0)
take(cx, cz, 6)
for side in (-1, 1):
    bank_row(gate_s + 10, b, side, 9, 1.5, p_temple, depth=10, every=16)
    scatter(a, b, side, 4, 30, 45, lambda: ('round_tree', round_tree) if R.random() < 0.6 else ('palm', palm))
for s, side, off in ((200, -1, 30), (380, 1, 34)):
    x, z, h = at(s, side * (half(s) + off))
    if free(x, z, 8, 2):
        put('ubosot', temple_hall(TEMPLE[0], big=True), x, z, face(h, side))
for s, side, off in ((170, 1, 24), (300, -1, 40), (420, -1, 28)):
    x, z, h = at(s, side * (half(s) + off))
    if free(x, z, 5, 2):
        put('chedi', chedi, x, z, 0, s=0.6)

# ── 3. ซอยแคบ: shophouses wall to wall, washing across the lane, arrow boards at the corners ──

a, b = ZR['village']
for side in (-1, 1):
    bank_row(a, b + 4, side, 3.2, 0.3, p_shop, depth=5.2, every=5.6)
    bank_row(a, b, side, 11, 0.5, lambda: p_shop() if R.random() < 0.6 else p_stilt(), depth=5.6, every=6.5)
    scatter(a, b, side, 16, 30, 25, p_tree)
for s in range(int(a) + 22, int(b) - 10, 26):
    pts = across(s, 6.4, 0.6, 'village', extra=3)
    for k, p in enumerate(pts[1:-1]):
        if R.random() < 0.7:
            static('village').box(
                0.05, 0.45, 0.55, p.x, p.y, p.z - 0.3, R.choice(('#e85a3a', '#f4f4f4', '#3f7fd0', '#f6d14a', '#9a6ad8')),
                r=(0, 0, at(s)[2] + PI / 2),
            )
s = 0.0
for ln, turn, zi, *rest in T['segs']:
    if DECOR[zi] in ('village', 'tunnel') and abs(turn) >= 80:
        side = 1 if turn < 0 else -1  # the outside of the bend
        for u in (0.3, 0.75):
            x, z, h = at(s + ln * u, side * (half(s + ln * u) + 1.4))
            put('chevron', chevron_board, x, z, face(h, side))
    s += ln

# ── 4. ตลาดน้ำ: stalls and umbrellas, lanterns over the water, the market hall in the hairpin ──

a, b = ZR['market']
C0, C1 = 1090, 1184
# Shortcut C: tall stilt houses over a hidden passage across the hairpin, one seller's boat at the door.
ax_, az_, _ = at(C0, -(half(C0) + 0.6))
bx_, bz_, _ = at(C1, -(half(C1) + 0.6))
L = math.hypot(bx_ - ax_, bz_ - az_)
rot = math.atan2(bx_ - ax_, bz_ - az_)
d = 2.0
while d < L - 1:
    f = d / L
    cx, cz = ax_ + (bx_ - ax_) * f, az_ + (bz_ - az_) * f
    for side in (-1, 1):
        put('pile', lambda g: g.cyl(0.14, 0.16, 4.4, 0, 0, 0.8, '#5a3d26', n=5), cx - math.cos(rot) * side * 2.6,
            cz + math.sin(rot) * side * 2.6, 0)
    if int(d) % 9 < 3:
        put('stilt_floor', lambda g: (g.box(6.4, 3.1, 0.25, 0, 0, 3.0, WOOD), g.box(5.8, 3.0, 2.0, 0, 0, 4.1, '#a8744a'),
                                      g.prism(7.0, 3.1, 1.8, 0, 0, 5.1, '#9e2a17')), cx, cz, rot)
    take(cx, cz, 3.2)
    d += 3.0
x, z, h = at(C0 - 6, -(half(C0 - 6) + 1.0))
put('sampan', sampan, x, z, h)

pin2 = (1102, 70, -180)
cx, cz = hairpin_centre(*pin2, toward_apex=5)
_, _, hh = at(pin2[0] + 35)


def market_hall(g):
    for x in (-5.5, 0, 5.5):
        for y in (-4, 0, 4):
            g.cyl(0.2, 0.2, 5.0, x, y, 1.8, '#f4efe2', n=6)
    g.box(12.4, 9.4, 0.3, 0, 0, 0.6, '#8a6a44')
    g.prism(13.6, 10.6, 2.8, 0, 0, 4.2, '#c8432b', rz=PI / 2)
    g.box(13.8, 0.3, 0.3, 0, 0, 7.0, GOLD)
    for i in range(-2, 3):
        g.box(1.6, 3.0, 0.8, i * 2.4, -1.5, 1.2, '#a8743f')
        g.ball(0.5, i * 2.4, -1.5, 1.7, ('#e8a03a', '#d8432b', '#6aa84f', '#f6d14a', '#8a5a2b')[i + 2], s=(1.4, 2, 0.5))


put('market_hall', market_hall, cx, cz, hh)
take(cx, cz, 7)

for side in (-1, 1):
    bank_row(a, b, side, 2.8, 0.4, p_stall, depth=4.2, every=5.2)
    bank_row(a, b, side, 9, 0.8, lambda: p_stilt() if R.random() < 0.7 else p_shop(), depth=6.5, every=8)
    scatter(a, b, side, 14, 32, 35, p_tree)
    s = a + 6
    while s < b:
        x, z, h = at(s, side * (half(s) + 0.6))
        if R.random() < 0.45 and clear(x, z, 0.8, 0.2):
            put('sampan', sampan, x, z, h + R.uniform(-0.3, 0.3))
        elif R.random() < 0.5:
            put('hyacinth', hyacinth, x, z, R.uniform(0, 6.28), s=R.uniform(0.8, 1.4))
        s += R.uniform(7, 12)
for s in range(int(a) + 10, int(b), 22):
    pts = across(s, 6.2, 0.8, 'market', c='#2a2a2a', extra=3)
    for p in pts[1:-1]:
        put('lantern', lantern, p.x, -p.y, 0, y=p.z - 0.55)


# ── 5. ป่าน้ำท่วม: big trees on both banks, trees in the lane, vines ───────────────────────────

# The expressway runs on past both tunnel portals: keep its footprint clear of the forest's trees.
XA, XB = ZR['tunnel'][0] - 24, ZR['tunnel'][1] + 36
s = XA
while s <= XB:
    for side in (-1, 1):
        take(*at(s, side * (half(s) + 2.5))[:2], 2.6)
    s += 2

a, b = ZR['forest']
for tr in T['trees']:
    x, z, h = tr['at']
    put('lane_tree', lane_tree, x, z, R.uniform(0, 6.28))
for side in (-1, 1):
    scatter(a - 10, b + 10, side, 3.5, 9, 40, lambda: ('rain_tree', rain_tree), r=2.6, gap=0.5, size=(0.8, 1.2))
    scatter(a - 10, b + 10, side, 9, 34, 50, lambda: ('rain_tree', rain_tree), r=3.0, gap=1, size=(0.8, 1.3))
    scatter(a, b, side, 0.4, 2.0, 18, lambda: ('hyacinth', hyacinth), r=0.9, gap=-1.2, size=(0.8, 1.6))
    scatter(a, b, side, 2, 6, 12, lambda: ('bush', bush), r=1.2, gap=0.2)

# ── 6. อุโมงค์: walls, ceiling and lamps under the expressway, portals at both ends ─────────────

a, b = ZR['tunnel']
t0, t1 = a + 2, b - 4
s = t0
while s <= t1:
    x, z, h = at(s, 0)
    put('tunnel', tunnel_piece(8.0), x, z, h, sx=(half(s) + 0.4) / 8.4)
    put('roof_tunnel', xway_deck(8.0, True), x, z, h, sx=(half(s) + 0.4) / 8.4)
    bend = abs(H[min(N - 1, idx(s) + 1)] - H[idx(s)]) > 0.01
    s += 0.8 if bend else 2.0
s = t0
while s <= t1:
    for side in (-1, 1):
        take(*at(s, side * (half(s) + 2))[:2], 2.5)
    s += 2
for s, flip in ((t0 - 0.6, 0), (t1 + 0.6, PI)):
    x, z, h = at(s, 0)
    put('portal', tunnel_portal(8.0), x, z, h + flip, sx=(half(s) + 0.4) / 8.4)
for s0, s1 in ((XA, t0 - 1.2), (t1 + 1.2, XB)):
    s = s0
    while s <= s1:
        x, z, h = at(s, 0)
        put('roof_xway', xway_deck(8.0, False), x, z, h, sx=(half(s) + 0.4) / 8.4)
        s += 2.0
    for s in range(int(s0) + 4, int(s1), 12):
        for side in (-1, 1):
            x, z, h = at(s, side * (half(s) + 2.6))
            put('xway_pillar', expressway_pillar, x, z, h)
for k, s in enumerate(range(int(XA) + 4, int(XB) - 4, 9)):
    x, z, h = at(s, (-2.5 if k % 2 else 2.5) * 1.6)
    put(f'roof_car{k % 4}', car(('#c8432b', '#f4f4f4', '#2f6fb0', '#e8c547')[k % 4]), x, z, h + (0 if k % 2 else PI), y=10.95)
for side in (-1, 1):
    scatter(a - 20, b + 20, side, 6, 24, 24, lambda: ('round_tree', round_tree) if R.random() < 0.5 else p_flat(), r=3.5)

# ── 7. ทุ่งนา: paddies to the horizon, the windmill in the hairpin, huts and scarecrows ────────

a, b = ZR['fields']
pin3 = (1864, 70, 180)
cx, cz = hairpin_centre(*pin3, toward_apex=2)
put('windmill_tower', windmill_tower, cx, cz, at(pin3[0])[2])
take(cx, cz, 3)
spins = [(cx, cz, at(pin3[0])[2])]
for s, side, off in ((1720, -1, 26), (2010, 1, 24)):
    x, z, h = at(s, side * (half(s) + off))
    if free(x, z, 3, 2):
        put('windmill_tower', windmill_tower, x, z, h)
        spins.append((x, z, h))
for i, (x, z, h) in enumerate(spins):
    g = Geo()
    windmill_blades(g)
    o = link(bpy.data.objects.new(f'spin_{i}', to_mesh(g, f'blades{i}')))
    o.location = gw(x - math.sin(h) * 1.6, z - math.cos(h) * 1.6, 9.4)
    o.rotation_euler = (0, 0, h)
xs = [X[i] for i in range(N) if a <= i * STEP <= b]
zs = [Z[i] for i in range(N) if a <= i * STEP <= b]
gx = min(xs) - 60
while gx < max(xs) + 60:
    gz = min(zs) - 60
    while gz < max(zs) + 60:
        _, near, dist = KD.find((gx, gz, 0))
        if dist < HALF[near] + 45 and decor(near * STEP) == 'fields' and clear(gx, gz, 7.2, 1.0) and take(gx, gz, 4.0):
            put('rice', rice_patch, gx, gz, 0)
        gz += 10
    gx += 10
for side in (-1, 1):
    scatter(a, b, side, 3, 20, 10, lambda: ('field_hut', field_hut), r=2.5)
    scatter(a, b, side, 1.5, 8, 8, lambda: ('scarecrow', scarecrow), r=0.8, gap=0.3)
    scatter(a, b, side, 0.5, 2.5, 14, lambda: ('hyacinth', hyacinth), r=0.9, gap=-1.2, size=(0.8, 1.5))
    scatter(a, b, side, 40, 70, 25, p_tree, r=2)
    bank_row(a + 30, b - 30, side, 40, 1, p_stilt, every=45, jitter=20)

# ── 8. ฝายน้ำล้น: concrete walls, the bridge, the evacuation centre on the hill ─────────────────

a, b = ZR['bridge']
for br in T['bridges']:
    x, z, h = br['at']
    put('bridge', bridge(br['half'] + 4), x, z, h)
    for side in (-1, 1):
        take(*at(br['s'], side * (br['half'] + 6))[:2], 5)
for side in (-1, 1):
    along('embankment', embankment, a + 4, LEN, 4, lambda s, side=side: side * (half(s) + 0.7), rot_of=lambda h, side=side: face(h, side))
    s = a
    while s < LEN:
        take(*at(s, side * (half(s) + 0.7))[:2], 0.8)
        s += 2
    scatter(a, LEN, side, 3, 30, 40, p_tree)
    bank_row(a, LEN - 30, side, 14, 1, lambda: p_shop() if R.random() < 0.4 else p_flat(), depth=6.5, every=10)
x, z, h = at(LEN, 0)
x, z = x + math.sin(h) * 26, z + math.cos(h) * 26
put('evac_hill', evac_hill, x, z, h + PI)

# ── Everywhere: power lines, background houses, trees ──────────────────────────────────────────

prev = None
s = 30.0
while s < LEN - 30:
    d = decor(s)
    if d in ('village', 'market', 'bridge', 'pier'):
        lat = -(half(s) + 3.2)
        x, z, h = at(s, lat)
        if clear(x, z, 0.5, 0.2):
            put('pole', pole, x, z, h)
            tips = [Vector(gw(*at(s, lat + o)[:2], 6.75)) for o in (-0.9, 0.9)]
            if prev and (tips[0] - prev[0]).length < 40:
                for p, q in zip(prev, tips):
                    sag_rope(static(d), p, q, 0.9, 0.05, '#2a2a2a', parts=4)
            prev = tips
        else:
            prev = None
    else:
        prev = None
    s += 26
for side in (-1, 1):
    s = 10.0
    while s < LEN - 10:
        d = decor(s)
        if d not in ('fields', 'tunnel', 'forest'):
            lat = side * (half(s) + R.uniform(22, 45))
            x, z, h = at(s, lat)
            if free(x, z, 3.5, 6):
                name, build = p_village() if d != 'temple' else p_temple()
                put(name, build, x, z, face(h, side) + R.uniform(-0.3, 0.3))
        s += R.uniform(10, 16)
    scatter(0, LEN, side, 30, 70, 90, p_tree, r=2.0, gap=6)
for s, side in ((600, 1), (1000, -1), (1400, 1), (2000, -1)):
    x, z, h = at(s, side * (half(s) + 70))
    if free(x, z, 6, 10):
        put('chedi', chedi, x, z, 0, s=0.8)

for zone, g in STATIC.items():
    o = link(bpy.data.objects.new(f'S_{zone}', to_mesh(g, f'static_{zone}')))

# ── Report and export ──────────────────────────────────────────────────────────────────────────

tris = 0
for name, (me, holder) in PROTO.items():
    me.calc_loop_triangles()
    tris += len(me.loop_triangles) * len(holder.children)
for o in SCENE.objects:
    if o.type == 'MESH' and not o.parent.name.startswith('I_'):
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
print(f'{MAP}: {len(PROTO)} models, {sum(len(h.children) for _, h in PROTO.values())} placed, {tris} triangles')

if EXPORT:
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        export_format='GLB',
        use_active_scene=True,
        export_gpu_instances=True,
        export_vertex_color='ACTIVE',
        export_normals=False,
        export_texcoords=False,
        export_materials='EXPORT',
        export_cameras=False,
        export_lights=False,
        export_yup=True,
    )
    print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
