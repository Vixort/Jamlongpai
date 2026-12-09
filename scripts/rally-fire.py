"""
Builds the scenery of the land course of ซิ่งกู้ภัย! (ไฟลามสวนยาง) in Blender and exports
apps/web/public/games/rally/fire.glb, which apps/web/app/(play)/rally/_game/world3d.ts loads: hilly
ground, the red-dirt road with its shoulders, the shortcuts, a timber trestle high over the rubber
rows, the creek and its bridge, rubber trees in rows, the burning ridge, the village at the start, the
smokehouse yard and the temple on its hill. Pads, item boxes, grandmas, pickups, arches and signs with
text are drawn by the game; flames and smoke that move are the game's too.

Needs the course from the game first (from the repository root):
  pnpm tsx apps/web/scripts/rally-track.mts fire > scripts/rally/fire-track.json
then in Blender 5 (Blender MCP):
  import runpy; runpy.run_path(r'<repo>/scripts/rally-fire.py', init_globals={'REPO': r'<repo>'}, run_name='__main__')

Coordinates: the game's (x, y up, z) is Blender's (x, -z, y); a model faces +x (towards the road).
"""

import importlib
import json
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import kdtree

REPO = globals().get('REPO') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXPORT = globals().get('EXPORT', True)
sys.path.insert(0, os.path.join(REPO, 'scripts'))
sys.dont_write_bytecode = True
import rally_geo  # noqa: E402

importlib.reload(rally_geo)
from rally_geo import Geo, kit_material, lin  # noqa: E402

T = json.load(open(os.path.join(REPO, 'scripts', 'rally', 'fire-track.json'), encoding='utf-8'))
OUT = os.path.join(REPO, 'apps', 'web', 'public', 'games', 'rally', 'fire.glb')
PI = math.pi
R = random.Random(20261209)
X, Z, H, HALF, Y, ZONE, DECOR = T['x'], T['z'], T['h'], T['half'], T['y'], T['zone'], T['decor']
N = len(X)
LEN = T['length']
SHOULDER = 3.0
# The trestle and the creek bridge: the road is a deck in the air there, not on the ground.
TRESTLE = (1560, 1740)
BRIDGE = (1940, 1980)


def idx(s):
    return max(0, min(N - 1, round(s / 2)))


def at(s, lat=0.0):
    i = idx(s)
    h = H[i]
    return X[i] - math.cos(h) * lat, Z[i] + math.sin(h) * lat, h


def gw(x, z, y=0.0):
    return (x, -z, y)


def decor(s):
    return DECOR[ZONE[idx(s)]]


def smooth(a, b, v):
    t = max(0.0, min(1.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def on_deck(s):
    return TRESTLE[0] <= s <= TRESTLE[1] or BRIDGE[0] <= s <= BRIDGE[1]


# ── Where the road is ─────────────────────────────────────────────────────────────────────────
# Road samples that sit on the ground (with their height and half width), plus the shortcuts.
GROUND = []
for i in range(N):
    if not on_deck(i * 2):
        GROUND.append((X[i], Z[i], Y[i], HALF[i]))
for c in T['cuts']:
    n = max(2, int(c['len'] / 2))
    for k in range(n + 1):
        u = c['len'] * k / n
        GROUND.append((c['x0'] + math.sin(c['h']) * u, c['z0'] + math.cos(c['h']) * u, c['y0'] + (c['y1'] - c['y0']) * k / n, c['half']))
KD = kdtree.KDTree(len(GROUND))
for i, (x, z, _, _) in enumerate(GROUND):
    KD.insert((x, z, 0), i)
KD.balance()
# Every road sample (decks too), for keeping trees and houses off it.
ALL = kdtree.KDTree(N)
for i in range(N):
    ALL.insert((X[i], Z[i], 0), i)
ALL.balance()


def road_near(x, z):
    """Distance to the nearest road edge (negative on the road), its height, and the sample index."""
    co, i, d = KD.find((x, z, 0))
    gx, gz, gy, gh = GROUND[i]
    return d - gh, gy


def edge_dist(x, z):
    """Distance past the edge of any road, decks included."""
    co, i, d = ALL.find((x, z, 0))
    return d - HALF[i], i


# ── The creek ─────────────────────────────────────────────────────────────────────────────────
BX, BZ, BH = at(sum(BRIDGE) / 2)


def creek_path(turn):
    a = BH + turn
    pts = []
    for k in range(-60, 61):
        t = k * 10
        wob = 14 * math.sin(k * 0.35) + 6 * math.sin(k * 0.9)
        pts.append((BX - math.cos(a) * t + math.sin(a) * wob, BZ + math.sin(a) * t + math.cos(a) * wob, abs(t)))
    return pts


def crossings(pts):
    return sum(1 for x, z, t in pts if t > 30 and edge_dist(x, z)[0] < 6)


CREEK = creek_path(min((math.radians(d) for d in range(-50, 51, 5)), key=lambda a: crossings(creek_path(a))))
CK = kdtree.KDTree(len(CREEK))
for i, (x, z, _) in enumerate(CREEK):
    CK.insert((x, z, 0), i)
CK.balance()
WATER_Y = 0.6


def creek_dist(x, z):
    return CK.find((x, z, 0))[2]


# ── The ground ────────────────────────────────────────────────────────────────────────────────
HILL = [(X[i], Z[i]) for i in range(N) if Y[i] > 25]
HX = sum(p[0] for p in HILL) / len(HILL)
HZ = sum(p[1] for p in HILL) / len(HILL)


def noise(x, z):
    return (
        math.sin(x * 0.013 + 1.3) * math.cos(z * 0.011 - 0.4) * 2.2
        + math.sin(x * 0.031 + z * 0.027) * 1.0
        + math.sin(x * 0.07 - z * 0.05 + 2.0) * 0.35
    )


def natural(x, z):
    """The land without the road cut into it: following the road's heights, a massif round the hill
    the road climbs, hills rising all round the valley, and some lumps."""
    near = KD.find_n((x, z, 0), 10)
    ws = sum(1 / (d * d + 400) for _, _, d in near)
    y = sum(GROUND[i][2] / (d * d + 400) for _, i, d in near) / ws
    dr = near[0][2]
    y += 22 * math.exp(-((x - HX) ** 2 + (z - HZ) ** 2) / (2 * 190**2)) * smooth(15, 110, dr)
    y += 34 * smooth(140, 460, dr) * (0.7 + 0.3 * math.sin(x * 0.006 + z * 0.004))
    return y + noise(x, z) * smooth(10, 60, dr)


DECK = [(X[i], Z[i], Y[i]) for i in range(N) if on_deck(i * 2)]
DK = kdtree.KDTree(len(DECK))
for i, (x, z, _) in enumerate(DECK):
    DK.insert((x, z, 0), i)
DK.balance()


def ground(x, z):
    """The land: flat just under the road and its shoulders, sloping out to the natural land, and the
    creek cut through it."""
    d, ry = road_near(x, z)
    nat = natural(x, z)
    y = ry - 0.4 if d < SHOULDER + 4 else ry - 0.4 + (nat - ry + 0.4) * smooth(SHOULDER + 4, SHOULDER + 34, d)
    # The land falls away under the decks, so the trestle stands over a valley, never in a hill.
    _, k, dd = DK.find((x, z, 0))
    if dd < 60:
        y = min(y, DECK[k][2] - 2.5 + max(0.0, dd - 8) * 0.5)
    dc = creek_dist(x, z)
    if dc < 22 and edge_dist(x, z)[0] > 2:
        bed = WATER_Y - 1.6 + 1.6 * (dc / 7) ** 2 if dc < 7 else None
        bank = WATER_Y + 0.4 + (dc - 7) * 0.45
        y = min(y, bed if bed is not None else bank)
    return y


# ── Scene ─────────────────────────────────────────────────────────────────────────────────────
SCENE_NAME = 'rally_fire'
old = bpy.data.scenes.get(SCENE_NAME)
if old:
    for o in list(old.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.scenes.remove(old)
for me in [m for m in bpy.data.meshes if m.name.startswith('ff_') and m.users == 0]:
    bpy.data.meshes.remove(me)
SCENE = bpy.data.scenes.new(SCENE_NAME)
bpy.context.window.scene = SCENE
KIT = kit_material()
ROOT = bpy.data.objects.new('rally_fire', None)
SCENE.collection.objects.link(ROOT)


def link(o, parent=ROOT):
    SCENE.collection.objects.link(o)
    o.parent = parent
    return o


def to_mesh(g, name):
    bmesh.ops.recalc_face_normals(g.bm, faces=g.bm.faces)
    me = bpy.data.meshes.new(f'ff_{name}')
    g.bm.to_mesh(me)
    g.bm.free()
    me.materials.append(KIT)
    if me.color_attributes:
        me.color_attributes.active_color = me.color_attributes[0]
    return me


def grid_mesh(name, rows, colors):
    """A mesh from rows of Blender points with a colour each, joined row to row."""
    g = Geo()
    vs = [[g.bm.verts.new(p) for p in row] for row in rows]
    for a, b, ca, cb in zip(vs, vs[1:], colors, colors[1:]):
        for k in range(len(a) - 1):
            f = g.bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
            cols = (ca[k], ca[k + 1], cb[k + 1], cb[k])
            for lp, c in zip(f.loops, cols):
                lp[g.cl] = c
    return link(bpy.data.objects.new(name, to_mesh(g, name)))


PROTO = {}


def put(name, build, x, z, rot=0.0, s=1.0, y=None, sz=None):
    """A copy of model `name` (made by build(g) the first time) standing on the ground at (x, z)."""
    if name not in PROTO:
        g = Geo()
        build(g)
        PROTO[name] = (to_mesh(g, name), link(bpy.data.objects.new(f'I_{name}', None)))
    me, holder = PROTO[name]
    o = link(bpy.data.objects.new(name, me), holder)
    o.location = gw(x, z, ground(x, z) if y is None else y)
    o.rotation_euler = (0.0, 0.0, rot)
    o.scale = (s, s, sz or s)
    return o


def face(h, side):
    return h + (PI if side < 0 else 0.0)


def tint(c, k):
    """A colour (linear RGBA) a little lighter or darker."""
    return (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), 1.0)


# ── The land ──────────────────────────────────────────────────────────────────────────────────
xs = [p[0] for p in GROUND]
zs = [p[1] for p in GROUND]
X0, X1, Z0, Z1 = min(xs) - 520, max(xs) + 520, min(zs) - 520, max(zs) + 520
STEP = 9
GRASS = [lin(c) for c in ('#6f9a3f', '#7aa648', '#5f8a38', '#86ad52')]
DIRT = lin('#a8673c')
BURNT = lin('#2e2620')
ASH = lin('#5a4d42')
FIRE_S = (1060, 1560)
fire_pts = [(X[i], Z[i]) for i in range(idx(FIRE_S[0]), idx(FIRE_S[1]))]
FK = kdtree.KDTree(len(fire_pts))
for i, (x, z) in enumerate(fire_pts):
    FK.insert((x, z, 0), i)
FK.balance()


def burnt(x, z):
    """0 to 1: how burnt the land is (the ridge and the slope it burns down)."""
    return 1 - smooth(25, 90, FK.find((x, z, 0))[2])


rows, cols = [], []
nz = int((Z1 - Z0) / STEP) + 1
nx = int((X1 - X0) / STEP) + 1
for j in range(nz):
    z = Z0 + j * STEP
    row, col = [], []
    for i in range(nx):
        x = X0 + i * STEP
        y = ground(x, z)
        d, ry = road_near(x, z)
        c = GRASS[(i * 7 + j * 3 + int(noise(x, z) * 3)) % 4]
        if d < SHOULDER + 5:
            c = DIRT
        b = burnt(x, z)
        if b > 0:
            c = tuple(c[k] + (BURNT[k] - c[k]) * b for k in range(3)) + (1.0,)
        if creek_dist(x, z) < 9:
            c = lin('#7d6a4e')
        if y > 30 and b < 0.3:
            c = tint(c, 0.85)
        row.append(gw(x, z, y))
        col.append(tint(c, 0.92 + 0.16 * R.random()))
    rows.append(row)
    cols.append(col)
grid_mesh('S_land', rows, cols)

# The creek's water, a ribbon on the level.
wrows, wcols = [], []
blue = [lin('#4f9fc4'), lin('#6bb4d4')]
for k, (x, z, _) in enumerate(CREEK):
    a = CREEK[min(k + 1, len(CREEK) - 1)]
    b = CREEK[max(k - 1, 0)]
    dx, dz = a[0] - b[0], a[1] - b[1]
    L = math.hypot(dx, dz) or 1
    nx_, nz_ = -dz / L, dx / L
    wrows.append([gw(x + nx_ * w, z + nz_ * w, WATER_Y) for w in (-6, -2, 2, 6)])
    wcols.append([blue[0], blue[1], blue[1], blue[0]])
grid_mesh('S_creek', wrows, wcols)

# ── The road ──────────────────────────────────────────────────────────────────────────────────
ROADC = {
    'village': ('#b9b2a2', '#a59e8e'),
    'rubber': ('#b4673a', '#97512c'),
    'hill': ('#b06236', '#924d2a'),
    'burning': ('#6e4632', '#4f3426'),
    'creek': ('#b4673a', '#97512c'),
    'yard': ('#aaa392', '#958e7e'),
    'temple': ('#c4bcaa', '#aea694'),
}
LATS = [-1.0, -0.62, -0.5, -0.38, 0.38, 0.5, 0.62, 1.0]


def road_rows(points):
    """Ribbon rows for road samples [(x, z, h, y, half, decor)]: shoulders, the road, tyre tracks."""
    rows, cols = [], []
    for x, z, h, y, hw, dc in points:
        base, track = (lin(c) for c in ROADC.get(dc, ROADC['rubber']))
        shoulder = lin('#7f7040') if dc not in ('village', 'yard', 'temple') else lin('#8f8878')
        row, col = [], []
        for lat, c, dy in [(-hw - SHOULDER, shoulder, -0.3)] + [(hw * u, track if abs(u) in (0.5,) else base, 0.0) for u in LATS] + [
            (hw + SHOULDER, shoulder, -0.3)
        ]:
            row.append(gw(x - math.cos(h) * lat, z + math.sin(h) * lat, y + 0.04 + dy))
            col.append(tint(c, 0.94 + 0.12 * R.random()))
        rows.append(row)
        cols.append(col)
    return rows, cols


run = []
for i in range(N):
    s = i * 2
    if on_deck(s):
        if run:
            grid_mesh(f'S_road{len(run)}', *road_rows(run))
            run = []
        continue
    run.append((X[i], Z[i], H[i], Y[i], HALF[i], DECOR[ZONE[i]]))
if run:
    grid_mesh('S_road_end', *road_rows(run))

# The shortcuts: a grassy track between the rubber rows, a rocky ramp up the cliff, ash through the
# fire, the smokehouse floor.
CUTC = ['rubber', 'hill', 'burning', 'yard']
for k, c in enumerate(T['cuts']):
    n = max(2, int(c['len'] / 2))
    pts = []
    for j in range(n + 1):
        u = c['len'] * j / n
        pts.append((c['x0'] + math.sin(c['h']) * u, c['z0'] + math.cos(c['h']) * u, c['h'], c['y0'] + (c['y1'] - c['y0']) * j / n, c['half'], CUTC[k]))
    grid_mesh(f'S_cut{k}', *road_rows(pts))

# ── Models ────────────────────────────────────────────────────────────────────────────────────
TRUNK = '#9b9182'
LEAF = ['#3f7a34', '#4d8a3c', '#35692e', '#5a9444']


def rubber_tree(lean):
    def build(g):
        g.cyl(0.2, 0.15, 7.5, 0, 0, 3.75, TRUNK, n=5, r=(0, lean, 0))
        # The tapping cut and the cup.
        g.box(0.03, 0.34, 0.8, 0.19, 0, 1.4, '#e9e1cf', r=(0.5, 0, 0))
        g.cyl(0.1, 0.12, 0.14, 0.26, 0, 1.0, '#f4f1ea', n=4)
        top = 7.2
        for a, b, c, rr in ((0.5, 0.3, top, 1.8), (-0.7, 0.5, top - 0.5, 1.5), (0.1, -0.7, top + 0.4, 1.6)):
            g.ball(rr, a + lean * top, b, c, LEAF[int(abs(a * 10)) % 4], s=(1.2, 1.2, 0.8), sub=1)

    return build


def burnt_tree(g):
    g.cyl(0.2, 0.08, 7, 0, 0, 3.5, '#2a221d', n=5, r=(0, 0.05, 0))
    for a, b, c, d in ((1.4, 0.3, 4.2, 5.8), (-1.1, -0.5, 5.0, 6.4), (0.3, 1.2, 5.6, 6.9), (-0.4, -1.0, 3.6, 4.8)):
        g.beam((0, 0, c), (a, b, d), 0.1, '#2a221d')
    g.box(0.5, 0.5, 0.25, 0.1, 0, 0.12, '#ff6a1a')


def burning_tree(g):
    burnt_tree(g)
    for a, b, c, r_, hgt, col in ((0, 0, 6.6, 1.0, 2.6, '#ff7a1a'), (0.3, 0.2, 7.2, 0.6, 2.0, '#ffd54a'), (1.1, 0.3, 5.6, 0.45, 1.4, '#ff9a2a'), (0, 0, 1.0, 0.7, 2.0, '#ff7a1a')):
        g.cyl(r_, 0.02, hgt, a, b, c + hgt / 2 - 0.3, col, n=5)


def flames(g):
    """A patch of ground fire."""
    for k in range(5):
        a = k * 1.3
        g.cyl(0.5 + 0.2 * (k % 2), 0.02, 1.2 + 0.5 * (k % 3), math.cos(a) * 1.2, math.sin(a) * 1.0, 0.6, ['#ff7a1a', '#ffb02e', '#ffd54a'][k % 3], n=5)
    g.box(3.2, 2.6, 0.08, 0, 0, 0.04, '#ff5a14')


def thai_house(wall, roof):
    def build(g):
        # A wooden house on low stilts with a porch facing the road (+x), 0.7 m up like the game's.
        for px in (-2.5, 0.0, 2.5):
            for py in (-3, 3):
                g.box(0.25, 0.25, 0.7, px, py, 0.35, '#5a3d26')
        g.box(5.6, 7, 0.18, 0, 0, 0.7, '#7a5232')
        g.box(4.0, 7, 2.6, -0.8, 0, 2.1, wall)
        g.prism(5.0, 7.6, 1.6, -0.8, 0, 3.4, roof)
        g.box(1.6, 7, 0.08, 2.0, 0, 2.6, '#8a8f94')
        for py in (-3.3, 3.3):
            g.box(0.12, 0.12, 1.9, 2.7, py, 1.6, '#5a3d26')
        g.box(0.08, 6.8, 0.08, 2.75, 0, 1.25, '#5a3d26')
        g.box(0.06, 1.0, 1.8, 1.21, -1.5, 1.8, '#3a2618')
        g.box(0.06, 1.0, 0.9, 1.21, 1.5, 2.3, '#2a3a4a')
        g.cyl(0.45, 0.45, 1.2, -2.6, 3.0, 1.3, '#3a6ea8', n=8)

    return build


def shop(g):
    g.box(6, 8, 3.2, 0, 0, 1.6, '#e8dcc0')
    g.box(0.3, 8.2, 0.9, 3.1, 0, 3.3, '#c0392b')
    g.box(2.2, 8, 0.08, 3.6, 0, 2.6, '#d94f3a')
    g.box(0.06, 6, 2.0, 3.01, 0, 1.1, '#3a2c22')
    for py in (-3.5, 3.5):
        g.box(0.1, 0.1, 2.6, 4.6, py, 1.3, '#666666')
    g.box(0.8, 0.6, 1.1, 4.2, -2, 0.55, '#2f7fd0')
    g.box(0.8, 0.6, 1.1, 4.2, -1.1, 0.55, '#e8a317')


def water_tower(g):
    for a in range(4):
        x, y = (1.2 if a % 2 else -1.2), (1.2 if a // 2 else -1.2)
        g.beam((x, y, 0), (x * 0.6, y * 0.6, 8), 0.2, '#8a8f94')
    g.cyl(1.8, 1.8, 2.2, 0, 0, 9.1, '#4aa3d8', n=10)
    g.cyl(1.9, 0.3, 0.8, 0, 0, 10.6, '#2f7fd0', n=10)


def smokehouse(g):
    """โรงรมยาง: brick, a tin roof and a chimney."""
    g.box(8, 12, 4, 0, 0, 2, '#b5583a')
    g.prism(9, 12.6, 2, 0, 0, 4, '#9aa0a6')
    g.box(1, 1, 3, -2.5, 4, 6, '#8a3e28')
    g.box(0.08, 3, 2.6, 4.01, 0, 1.3, '#3a2618')


def sheet_rack(g):
    """Bamboo racks hung with brown rubber sheets drying."""
    for py in (-3, 0, 3):
        g.box(0.12, 0.12, 2.6, 0, py, 1.3, '#c9a96e')
    g.box(0.1, 6.4, 0.1, 0, 0, 2.5, '#c9a96e')
    for k in range(9):
        g.box(0.04, 0.6, 1.4, 0, -2.8 + k * 0.7, 1.7, ['#8a5a2a', '#9e6a34', '#7a4e24'][k % 3])


def shed_roof(length):
    def build(g):
        g.box(9, length, 0.12, 0, 0, 4.6, '#9aa0a6')
        g.box(9.2, 0.15, 0.6, 0, -length / 2, 4.3, '#c0392b')
        g.box(9.2, 0.15, 0.6, 0, length / 2, 4.3, '#c0392b')

    return build


def post(g):
    g.box(0.5, 0.5, 4.6, 0, 0, 2.3, '#c9b48a')


def chevron(g):
    g.box(0.15, 3.0, 1.0, 0, 0, 1.4, '#f4f1ea')
    for k in range(3):
        g.box(0.17, 0.35, 0.8, 0, -0.9 + k * 0.9, 1.4, '#d8432b', r=(0.6, 0, 0))
    for py in (-1.2, 1.2):
        g.box(0.12, 0.12, 1.4, 0, py, 0.7, '#555555')


def ubosot(g):
    g.box(10, 18, 0.8, 0, 0, 0.4, '#e8e2d4')
    g.box(8, 16, 5, 0, 0, 3.3, '#f4efe4')
    g.prism(10, 18, 3.4, 0, 0, 5.8, '#b8322a')
    g.prism(8, 17, 2.6, 0, 0, 7.6, '#3f7a4a')
    g.box(0.3, 0.3, 1.6, 0, 8.4, 10.0, '#e0b13a')
    g.box(0.3, 0.3, 1.6, 0, -8.4, 10.0, '#e0b13a')
    for py in (-6, -2, 2, 6):
        g.box(0.6, 0.6, 5, 4.6, py, 3.3, '#f4efe4')


def chedi(g):
    g.box(6, 6, 1.2, 0, 0, 0.6, '#f0ebe0')
    g.cyl(2.6, 2.2, 1.6, 0, 0, 2.0, '#f0ebe0', n=12)
    g.ball(2.3, 0, 0, 3.6, '#f0ebe0', s=(1, 1, 0.9), sub=2)
    g.cyl(0.9, 0.05, 6, 0, 0, 8.2, '#e0b13a', n=10)


def tent(g):
    """A relief tent at the evacuation point."""
    g.box(4, 6, 0.1, 0, 0, 0.05, '#cfc6b2')
    g.prism(4.4, 6, 2.6, 0, 0, 0, '#2f6fb8')
    g.box(0.06, 1.6, 1.6, 2.15, 0, 0.8, '#f4f1ea')


# ── The trestle and the creek bridge ──────────────────────────────────────────────────────────
deck = Geo()


def deck_run(s0, s1, rail_h, bents_every, timber):
    for s in range(s0, s1, 2):
        x, z, h = at(s)
        x2, z2, _ = at(s + 2)
        y, y2 = Y[idx(s)], Y[idx(s + 2)]
        hw = HALF[idx(s)] + 0.6
        # Planks across, rails along.
        a = gw(x, z, y + 0.05)
        b = gw(x2, z2, y2 + 0.05)
        for lat in (-hw, hw):
            p = gw(x - math.cos(h) * lat, z + math.sin(h) * lat, y + rail_h)
            q = gw(x2 - math.cos(h) * lat, z2 + math.sin(h) * lat, y2 + rail_h)
            deck.beam(p, q, 0.18, '#6b4a2e')
            deck.beam((p[0], p[1], p[2] - rail_h), p, 0.14, '#6b4a2e')
        # Under the planks: two stringers.
        for lat in (-hw * 0.6, hw * 0.6):
            deck.beam(gw(x - math.cos(h) * lat, z + math.sin(h) * lat, y - 0.35), gw(x2 - math.cos(h) * lat, z2 + math.sin(h) * lat, y2 - 0.35), 0.4, '#5a3d26')
        if s % bents_every == 0:
            for lat in (-hw + 0.5, -hw * 0.3, hw * 0.3, hw - 0.5):
                px, pz = x - math.cos(h) * lat, z + math.sin(h) * lat
                if road_near(px, pz)[0] < SHOULDER + 1:
                    continue  # never a leg in the road underneath
                gy = ground(px, pz) - 0.5
                deck.beam(gw(px, pz, gy), gw(px, pz, y - 0.2), timber, '#5a3d26')
            # Cross braces down the bent.
            lx, lz = x - math.cos(h) * (hw - 0.5), z + math.sin(h) * (hw - 0.5)
            rx, rz = x + math.cos(h) * (hw - 0.5), z - math.sin(h) * (hw - 0.5)
            lo = max(ground(lx, lz), ground(rx, rz))
            if min(road_near(lx, lz)[0], road_near(rx, rz)[0], road_near(x, z)[0]) < SHOULDER + 1:
                continue
            for k in range(int((y - lo) // 4)):
                y0 = y - 1 - k * 4
                deck.beam(gw(lx, lz, y0), gw(rx, rz, y0 - 3.5), 0.12, '#6b4a2e')
                deck.beam(gw(rx, rz, y0), gw(lx, lz, y0 - 3.5), 0.12, '#6b4a2e')


def planks(s0, s1, name):
    """The deck: planks across in two tones, every metre."""
    rows, cols = [], []
    tones = [lin('#a0703f'), lin('#8a5d33')]
    for k in range(int((s1 - s0) * 1)):
        for f in (0.0, 0.85):
            s = s0 + k + f
            i = min(N - 2, int(s // 2))
            f2 = s / 2 - i
            x, z = X[i] + (X[i + 1] - X[i]) * f2, Z[i] + (Z[i + 1] - Z[i]) * f2
            h = H[i] + (H[i + 1] - H[i]) * f2
            y = Y[i] + (Y[i + 1] - Y[i]) * f2 + 0.06
            hw = HALF[i] + 0.6
            rows.append([gw(x - math.cos(h) * lat, z + math.sin(h) * lat, y) for lat in (-hw, 0, hw)])
            c = tint(tones[k % 2], 0.95 + 0.1 * R.random())
            cols.append([c, c, c])
    grid_mesh(name, rows, cols)


planks(TRESTLE[0] - 2, TRESTLE[1] + 2, 'S_trestle_deck')
planks(BRIDGE[0] - 2, BRIDGE[1] + 2, 'S_bridge_deck')
deck_run(TRESTLE[0] - 2, TRESTLE[1] + 2, 1.1, 6, 0.4)
deck_run(BRIDGE[0] - 2, BRIDGE[1] + 2, 1.0, 8, 0.35)
link(bpy.data.objects.new('S_decks', to_mesh(deck, 'decks')))

# ── Trees ─────────────────────────────────────────────────────────────────────────────────────
NO_TREE = []  # (x, z, r): houses, sheds, the temple.


def blocked(x, z, r):
    return any((x - a) ** 2 + (z - b) ** 2 < (r + c) ** 2 for a, b, c in NO_TREE)


def keep_clear(x, z, r):
    NO_TREE.append((x, z, r))


# Houses with porches where the grandmas wait, and the start village.
WALLS = [('#d9b98a', '#9e2a17'), ('#c9a27a', '#2f6a9e'), ('#e3cfa8', '#6b4a2e'), ('#b98b5e', '#3f7a4a')]
for k, r in enumerate(T['roofs']):
    x, z, h = r['at']
    put(f'house{k % 4}', thai_house(*WALLS[k % 4]), x, z, face(h, r['side']), y=r['y'] if 'y' in r else None)
    keep_clear(x, z, 7)
for s in range(8, 120, 16):
    for side in (-1, 1):
        if any(abs(r['s'] - s) < 10 and r['side'] == side for r in T['roofs']):
            continue
        x, z, h = at(s, side * (HALF[idx(s)] + SHOULDER + 6))
        if (s // 16 + (side > 0)) % 3 == 0:
            put('shop', shop, x, z, face(h, side))
        else:
            put(f'house{(s // 16) % 4}', thai_house(*WALLS[(s // 16) % 4]), x, z, face(h, side))
        keep_clear(x, z, 7)
x, z, h = at(60, -(HALF[idx(60)] + 22))
put('water_tower', water_tower, x, z)
keep_clear(x, z, 4)

# The smokehouse yard: sheds along the road, racks of sheets, a roof over the drive-through.
for s in range(2084, 2240, 22):
    for side in (-1, 1):
        x, z, h = at(s, side * (HALF[idx(s)] + SHOULDER + 7))
        if edge_dist(x, z)[0] < SHOULDER + 3:
            continue
        put('smokehouse' if (s // 22) % 2 else 'rack', smokehouse if (s // 22) % 2 else sheet_rack, x, z, face(h, side))
        keep_clear(x, z, 8)
ce = T['cuts'][3]
for p in T['posts']:
    put('post', post, p['x'], p['z'])
put('shed_roof', shed_roof(ce['len'] - 6), ce['x0'] + math.sin(ce['h']) * ce['len'] / 2, ce['z0'] + math.cos(ce['h']) * ce['len'] / 2, ce['h'] + PI / 2, y=ce['y0'])

# The temple on its hill at the finish, with the relief tents.
for s, side, name, build, sc in ((2330, -1, 'ubosot', ubosot, 1.0), (2370, 1, 'chedi', chedi, 1.0), (2300, 1, 'tent', tent, 1.0), (2320, 1, 'tent', tent, 1.0), (2395, -1, 'tent', tent, 1.0)):
    x, z, h = at(s, side * (HALF[idx(s)] + SHOULDER + (14 if name != 'tent' else 7)))
    put(name, build, x, z, face(h, side), s=sc)
    keep_clear(x, z, 12 if name != 'tent' else 5)

# Chevrons round the hairpins.
for s0, s1, side in ((700, 770, 1), (870, 940, -1), (2080, 2100, 1)):
    for s in range(s0, s1, 10):
        x, z, h = at(s, side * (HALF[idx(s)] + SHOULDER + 1.5))
        put('chevron', chevron, x, z, face(h, -side))

# The trees in the road and in the shortcuts: burning on the ridge, rubber elsewhere.
for t in T['trees'] + [{'at': (q['x'], q['z'], 0)} for q in T['cutTrees']]:
    x, z = t['at'][0], t['at'][1]
    ridge = burnt(x, z) > 0.4
    put('burning' if ridge else 'rubber0', burning_tree if ridge else rubber_tree(0.04), x, z, R.random() * PI * 2)

# Rubber in rows across the land, kept off the roads, the creek and the buildings.
ROW = 0.35
ca, sa = math.cos(ROW), math.sin(ROW)
count = 0
for j in range(-400, 400):
    for i in range(-400, 400):
        u, v = i * 5.0, j * 8.5
        x = u * ca - v * sa + (HX - 150)
        z = u * sa + v * ca + (HZ - 300)
        if not (X0 + 300 < x < X1 - 300 and Z0 + 300 < z < Z1 - 300):
            continue
        d, k = edge_dist(x, z)
        if d < SHOULDER + 3 or d > 55 or (d > 28 and R.random() < 0.5):
            continue
        dc = DECOR[ZONE[k]]
        if dc in ('village', 'yard', 'temple') or creek_dist(x, z) < 11 or blocked(x, z, 3):
            continue
        if any(abs((x - c['x0']) * -math.cos(c['h']) + (z - c['z0']) * math.sin(c['h'])) < c['half'] + 2
               and -4 < (x - c['x0']) * math.sin(c['h']) + (z - c['z0']) * math.cos(c['h']) < c['len'] + 4 for c in T['cuts']):
            continue
        b = burnt(x, z)
        if b > 0.5:
            name, build = ('burning', burning_tree) if R.random() < 0.22 else ('burnt', burnt_tree)
        else:
            lean = (j % 3 - 1) * 0.04
            name, build = f'rubber{j % 3}', rubber_tree(lean)
        put(name, build, x + R.uniform(-0.4, 0.4), z + R.uniform(-0.4, 0.4), R.random() * PI * 2, s=R.uniform(0.85, 1.1))
        count += 1
# Ground fire along the ridge beside the road and through the fire cut.
for s in range(FIRE_S[0] + 40, FIRE_S[1] - 40, 9):
    for side in (-1, 1):
        if R.random() < 0.45:
            continue
        x, z, h = at(s, side * (HALF[idx(s)] + SHOULDER + R.uniform(5, 30)))
        if edge_dist(x, z)[0] > SHOULDER + 3:
            put('flames', flames, x, z, R.random() * PI)

# ── Report and export ─────────────────────────────────────────────────────────────────────────
tris = 0
for name, (me, holder) in PROTO.items():
    me.calc_loop_triangles()
    tris += len(me.loop_triangles) * len(holder.children)
for o in SCENE.objects:
    if o.type == 'MESH' and not o.parent.name.startswith('I_'):
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
print(f'fire: {len(PROTO)} models, {sum(len(h.children) for _, h in PROTO.values())} placed ({count} trees), {tris} triangles')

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
