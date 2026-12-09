"""
Builds the game pieces of ซิ่งกู้ภัย! in Blender and exports apps/web/public/games/rally/kit.glb, which
apps/web/app/(play)/rally/_game/world3d.ts loads by name: the rescue boat with its two rescuers, two
grandmas, life rings, the item crate, buoys, junk, the anchor, the ramps (plus the fallen log and the
fallen shop sign), dike and weir slices, chevrons and the boost pad.

In Blender 5, through the Blender MCP:
  import runpy; runpy.run_path(r'<repo>/scripts/rally-kit.py', init_globals={'REPO': r'<repo>'}, run_name='__main__')
It rebuilds the scene "rally_kit" (pieces laid out in a row to look at) and writes the .glb.

Each piece is modelled here with X to the right, Y forward and Z up, its origin where the game puts
it, and is turned round before export so it comes out in the game's axes (x left, y up, z forward).
Objects are named kit_<piece>. Parts painted TEAM (pure magenta) are repainted in the team's colour by the game. Ramps, dikes and
the weir are slices the game lines up across the lane, so stripes and flags keep their size.
"""

import importlib
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

REPO = globals().get('REPO') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXPORT = globals().get('EXPORT', True)
sys.path.insert(0, os.path.join(REPO, 'scripts'))
sys.dont_write_bytecode = True  # no __pycache__ next to the scripts
import rally_geo  # noqa: E402

importlib.reload(rally_geo)
from rally_geo import Geo, kit_material  # noqa: E402

OUT = os.path.join(REPO, 'apps', 'web', 'public', 'games', 'rally', 'kit.glb')
PI = math.pi

TEAM = '#ff00ff'
DARK = '#1d1b18'
SKIN = '#f1c9a5'
WHITE = '#f4f4f4'
RED = '#e8402b'
YELLOW = '#f6d14a'
ORANGE = '#ff7a1a'
STEEL = '#3a3f45'


def wedge(g, w, length, h, c, x=0.0, y=0.0, z=0.0):
    """A ramp shape w wide: flat at y, rising to h at y + length, with a vertical back."""
    p = [(x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y + length, z + h), (x - w / 2, y + length, z + h)]
    p += [(x - w / 2, y + length, z), (x + w / 2, y + length, z)]
    v = [g.bm.verts.new(q) for q in p]
    for f in ((0, 1, 2, 3), (3, 2, 5, 4), (0, 4, 5, 1), (0, 3, 4), (1, 5, 2)):
        g.bm.faces.new([v[i] for i in f])
    g._paint(v, c)


def on_slope(g, sx, sy, sz, x, u, ang, z0, c, lift=0.0):
    """A box lying on a slope that rises at `ang` from (y=0, z=z0): u metres up it, lifted off it."""
    y = u * math.cos(ang) - lift * math.sin(ang)
    z = z0 + u * math.sin(ang) + lift * math.cos(ang)
    g.box(sx, sy, sz, x, y, z, c, r=(ang, 0, 0))


# ── People ─────────────────────────────────────────────────────────────────────────────────────


def rescuer(g, x, y, z, pose):
    """A rescuer on the deck at (x, y, z), facing +Y: helmet, orange vest, team shirt."""
    for lx in (-0.12, 0.12):
        g.box(0.18, 0.2, 0.55, x + lx, y, z + 0.28, '#2d3a55')
        g.box(0.2, 0.3, 0.12, x + lx, y + 0.04, z + 0.06, DARK)
    g.box(0.5, 0.32, 0.6, x, y, z + 0.85, TEAM)
    g.box(0.56, 0.38, 0.42, x, y, z + 0.88, ORANGE)
    g.box(0.57, 0.39, 0.06, x, y, z + 0.94, WHITE)
    g.box(0.57, 0.39, 0.06, x, y, z + 0.8, WHITE)
    g.ball(0.21, x, y, z + 1.36, SKIN)
    g.ball(0.25, x, y - 0.02, z + 1.44, WHITE if pose == 'wheel' else TEAM, s=(1, 1.05, 0.72))
    g.box(0.34, 0.14, 0.04, x, y + 0.2, z + 1.4, DARK)
    sh = z + 1.08
    if pose == 'wheel':
        for sx in (-1, 1):
            hand = (x + sx * 0.16, y + 0.42, z + 0.92)
            g.beam((x + sx * 0.3, y, sh), hand, 0.13, TEAM)
            g.ball(0.07, *hand, SKIN, sub=0)
    else:
        down = (x - 0.36, y + 0.05, z + 0.62)
        g.beam((x - 0.3, y, sh), down, 0.13, TEAM)
        g.ball(0.07, *down, SKIN, sub=0)
        up = (x + 0.52, y + 0.12, z + 1.55)
        g.beam((x + 0.3, y, sh), up, 0.13, TEAM)
        g.ball(0.07, *up, SKIN, sub=0)
        g.torus(0.26, 0.07, (RED, WHITE, RED, WHITE), x + 0.6, y + 0.14, z + 1.72, r=(PI / 2, 0, 0.4), seg=12, n=4)


def boat(g):
    """A rescue RIB, 4.4 m: white hull, team-colour tubes and canopy, console, outboard, flag, crew."""
    st = []
    for y, hw, top, bot in (
        (-2.2, 0.95, 0.62, -0.1),
        (-1.0, 0.97, 0.62, -0.12),
        (0.4, 0.95, 0.64, -0.1),
        (1.4, 0.72, 0.72, 0.05),
        (2.0, 0.38, 0.82, 0.3),
        (2.35, 0.08, 0.86, 0.62),
    ):
        st.append(
            (
                y,
                [
                    (-hw, top),
                    (-hw * 0.98, top - 0.25),
                    (-hw * 0.62, bot + 0.12),
                    (0, bot),
                    (hw * 0.62, bot + 0.12),
                    (hw * 0.98, top - 0.25),
                    (hw, top),
                ],
            )
        )
    g.loft(st, '#f4f1e8')
    # The inflatable tube, round the stern sides and the bow, with a dark rubbing strip.
    half = [(0.98, -2.45, 0.58), (0.98, -1.0, 0.58), (0.98, 0.6, 0.6), (0.88, 1.35, 0.64), (0.58, 1.9, 0.7)]
    path = half + [(0.0, 2.2, 0.74)] + [(-x, y, z) for x, y, z in reversed(half)]
    g.tube(path, 0.3, TEAM, n=8)
    ctr = Vector((0, 0.4, 0))
    strip = []
    for p in path:
        p = Vector(p)
        out = Vector((p.x, max(0.0, p.y - ctr.y) if abs(p.x) < 0.95 else 0.0, 0)).normalized()
        strip.append(p + out * 0.29)
    g.tube(strip, 0.045, DARK, n=4)
    for sx in (-0.98, 0.98):
        g.cyl(0.3, 0.16, 0.22, sx, -2.56, 0.58, DARK, n=8, r=(-PI / 2, 0, 0))
    g.box(1.5, 3.9, 0.1, 0, -0.25, 0.6, '#4a4f55')
    # Benches along both sides behind the console, where rescued grandmas sit.
    for sx in (-0.55, 0.55):
        g.box(0.5, 1.6, 0.1, sx, -1.1, 0.7, '#8a5a3a')
        g.box(0.08, 1.6, 0.06, sx - 0.2, -1.1, 0.68, '#6b4a2e')
    # Console with windscreen, wheel, searchlight and a life ring on its side.
    g.box(0.8, 0.6, 0.75, 0, 0.55, 0.98, '#e9e6df')
    g.box(0.84, 0.64, 0.08, 0, 0.55, 1.37, STEEL)
    g.box(0.86, 0.05, 0.45, 0, 0.84, 1.6, '#9fd3ea', r=(0.35, 0, 0))
    g.cyl(0.17, 0.17, 0.05, 0, 0.26, 1.36, DARK, n=8, r=(PI / 2 - 0.6, 0, 0))
    g.cyl(0.1, 0.12, 0.18, 0.26, 0.72, 1.5, '#d8d8d8', n=6, r=(PI / 2, 0, 0))
    g.cyl(0.1, 0.1, 0.02, 0.26, 0.82, 1.5, '#fff6c8', n=6, r=(PI / 2, 0, 0))
    g.torus(0.22, 0.08, ('#ff6b2c', WHITE, '#ff6b2c', WHITE), -0.44, 0.55, 0.98, r=(0, PI / 2, 0), seg=12, n=4)
    # T-top with a team-colour canopy; the game puts the blinking siren lights on the bar.
    for sx in (-0.38, 0.38):
        g.cyl(0.04, 0.04, 1.0, sx, 0.55, 1.85, '#c8c8c8', n=4)
    g.box(1.0, 0.8, 0.06, 0, 0.55, 2.28, TEAM)
    g.box(0.95, 0.3, 0.1, 0, 0.55, 2.36, STEEL)
    # A coil of rope on the bow.
    g.torus(0.18, 0.05, ('#d9c08a',), 0, 1.45, 0.7, seg=8, n=4)
    # Outboard motor.
    g.box(0.4, 0.15, 0.3, 0, -2.22, 0.72, DARK)
    g.box(0.55, 0.62, 0.65, 0, -2.4, 1.05, '#2b2f33')
    g.box(0.57, 0.64, 0.14, 0, -2.4, 1.25, TEAM)
    g.box(0.5, 0.56, 0.1, 0, -2.4, 1.42, STEEL)
    g.box(0.16, 0.18, 0.8, 0, -2.55, 0.4, '#2b2f33')
    # Team flag at the stern.
    g.cyl(0.03, 0.03, 1.8, 0.78, -2.0, 1.45, '#d8d8d8', n=4)
    g.box(0.03, 0.75, 0.45, 0.78, -2.4, 2.1, TEAM)
    rescuer(g, 0, -0.12, 0.62, 'wheel')
    rescuer(g, -0.35, -1.95, 0.62, 'rope')


def grandma(outfit):
    """A grandma, feet at the origin, facing +Y, waving an orange cloth with both arms up."""
    sarong, blouse, belt = (('#7a5aa6', '#f6dbe8', '#e8a03a'), ('#2f7a6a', '#f4ecd8', YELLOW))[outfit]

    def build(g):
        g.cyl(0.34, 0.26, 0.62, 0, 0, 0.31, sarong, n=7)
        g.cyl(0.345, 0.33, 0.07, 0, 0, 0.12, belt, n=7)
        g.cyl(0.27, 0.27, 0.08, 0, 0, 0.6, belt, n=7)
        g.cyl(0.27, 0.21, 0.46, 0, 0, 0.86, blouse, n=7)
        g.ball(0.2, 0, 0, 1.27, SKIN)
        g.ball(0.21, 0, -0.02, 1.35, '#ececec', s=(1, 1, 0.62))
        g.ball(0.11, 0, -0.18, 1.4, '#e2e2e2', sub=0)
        g.box(0.3, 0.04, 0.06, 0, 0.19, 1.28, '#2a2a2a')
        for sx in (-1, 1):
            hand = (sx * 0.42, 0.02, 1.42)
            g.beam((sx * 0.2, 0, 1.02), hand, 0.09, blouse)
            g.ball(0.06, *hand, SKIN, sub=0)
        g.box(0.32, 0.03, 0.28, -0.5, 0.05, 1.58, '#ff5a1f', r=(0, 0.3, 0))

    return build


# ── Things on the water ────────────────────────────────────────────────────────────────────────


def ring(big):
    def build(g):
        g.torus(0.75, 0.2, ((YELLOW if big else RED), WHITE) * 2, r=(PI / 2, 0, 0), seg=16, n=6)

    return build


def crate(g):
    """The item crate: yellow, a dark frame on every edge and a red '?' on each side and on top."""
    s = 1.3
    g.box(s, s, s, 0, 0, 0, YELLOW)
    e = 0.12
    for a in (-1, 1):
        for b in (-1, 1):
            g.box(s + 0.02, e, e, 0, a * s / 2, b * s / 2, '#b8741a')
            g.box(e, s + 0.02, e, a * s / 2, 0, b * s / 2, '#b8741a')
            g.box(e, e, s + 0.02, a * s / 2, b * s / 2, 0, '#b8741a')
    px = 0.17
    mark = ['###', '..#', '.#.', '...', '.#.']
    for k in range(5):
        m = Matrix.Rotation(k * PI / 2, 4, 'Z') if k < 4 else Matrix.Rotation(PI / 2, 4, 'X')
        for row, line in enumerate(mark):
            for col, ch in enumerate(line):
                if ch != '#':
                    continue
                # Seen from outside the face, its right is −x.
                p = m @ Vector((-(col - 1) * px, s / 2 + 0.015, (2 - row) * px))
                q = m.to_euler()
                g.box(px, 0.04, px, p.x, p.y, p.z, RED, r=(q.x, q.y, q.z))


def buoy(color):
    def build(g):
        g.cyl(0.3, 0.34, 0.4, 0, 0, 0, color, n=8)
        g.cyl(0.35, 0.35, 0.14, 0, 0, 0.26, '#f4ecd8', n=8)
        g.cyl(0.3, 0.0, 0.4, 0, 0, 0.53, color, n=8)

    return build


def junk_log(g):
    g.cyl(0.4, 0.4, 3, 0, 0, 0, '#7a5230', n=7, r=(0, PI / 2, 0))
    for sx in (-1.5, 1.5):
        g.cyl(0.41, 0.41, 0.06, sx, 0, 0, '#c79a5a', n=7, r=(0, PI / 2, 0))
    g.beam((0.4, 0, 0.3), (0.9, 0.3, 0.95), 0.16, '#6e4a2c')
    g.beam((-0.6, 0, 0.3), (-0.9, -0.5, 0.7), 0.12, '#6e4a2c')
    g.ball(0.42, 0.95, 0.3, 1.05, '#4f8545', sub=0)
    g.ball(0.3, -0.95, -0.55, 0.8, '#5aa845', sub=0)


def junk_crate(g):
    g.box(1.4, 1.4, 1.0, 0, 0, 0, '#b98a4a')
    for z in (0.3, -0.2):
        g.box(1.46, 1.46, 0.14, 0, 0, z, '#7a5a30')
    g.cyl(0.35, 0.35, 0.9, -0.95, 0.4, -0.1, '#2f6fb0', n=8, r=(PI / 2, 0, 0.4))
    g.cyl(0.36, 0.36, 0.06, -0.95, 0.4, -0.1, '#24578a', n=8, r=(PI / 2, 0, 0.4))


def junk_car(g):
    """The roof of a drowned car poking out of the water."""
    g.box(1.8, 2.6, 0.45, 0, 0, 0, '#c8432b')
    g.box(1.6, 1.5, 0.4, 0, -0.1, 0.4, '#c8432b')
    g.box(1.64, 1.54, 0.28, 0, -0.1, 0.38, '#2a333b')
    g.box(1.0, 1.1, 0.06, 0, -0.1, 0.64, STEEL)
    for sx in (-0.5, 0.5):
        g.box(0.08, 1.0, 0.06, sx, -0.1, 0.7, '#9aa0a6')
        g.box(0.4, 0.05, 0.14, sx, 1.31, 0.05, '#fff6c8')
    for sx in (-0.86, 0.86):
        g.box(0.14, 0.1, 0.1, sx * 1.07, 0.6, 0.3, '#c8432b')


def anchor(g):
    g.box(0.18, 0.18, 1.6, 0, 0, 0.2, STEEL)
    g.box(0.9, 0.14, 0.14, 0, 0, 0.75, STEEL)
    g.torus(0.2, 0.06, (STEEL,), 0, 0, 1.15, r=(PI / 2, 0, 0), seg=8, n=4)
    arc = [(0.65 * math.cos(a), 0, -0.1 - 0.65 * math.sin(a)) for a in (i * PI / 8 for i in range(9))]
    g.tube(arc, 0.1, '#4a5058', n=5)
    for sx in (-0.65, 0.65):
        g.cyl(0.16, 0.0, 0.35, sx, 0, 0.07, '#4a5058', n=4)


# ── Ramps and course pieces ────────────────────────────────────────────────────────────────────

RAMP_L, RAMP_H = 5.0, 1.2
RAMP_A = math.atan2(RAMP_H, RAMP_L)


def ramp_deck(g):
    """A 1.4 m slice of the yellow floating ramp: 5 long, 1.2 high at the lip, a black lip block."""
    wedge(g, 1.4, RAMP_L, RAMP_H, YELLOW)
    g.box(0.7, 0.5, 0.04, -0.35, RAMP_L - 0.25, RAMP_H + 0.02, DARK)
    on_slope(g, 0.06, 4.9, 0.02, 0.69, 2.55, RAMP_A, 0, '#c9a830', lift=0.01)


def ramp_side(g):
    """The edge of a ramp: a black and yellow rail up the slope over a blue float."""
    seg = math.hypot(RAMP_L, RAMP_H) / 5
    for i in range(5):
        on_slope(g, 0.22, seg, 0.25, 0, (i + 0.5) * seg, RAMP_A, 0.0, DARK if i % 2 else YELLOW, lift=0.12)
    g.cyl(0.45, 0.45, 4.4, 0, 2.5, 0.05, '#2f6fb0', n=8, r=(PI / 2, 0, 0))
    g.cyl(0.46, 0.46, 0.08, 0, 0.5, 0.05, '#24578a', n=8, r=(PI / 2, 0, 0))
    g.cyl(0.46, 0.46, 0.08, 0, 4.5, 0.05, '#24578a', n=8, r=(PI / 2, 0, 0))


LOG_L, LOG_H = 6.0, 1.5


def log(g):
    """ขอนไม้ล้ม: a big fallen trunk 6 m long, roots in the water, its broken top end the lip."""
    a = math.atan2(LOG_H - 0.1, LOG_L)
    # The top of the trunk runs from 0.1 m up to LOG_H at the lip; its centre line is 0.5 m below that.
    path = [(0, y, 0.1 + y * math.tan(a) - 0.5) for y in (-0.4, 0.0, 3.0, LOG_L)]
    g.tube(path, 0.62, '#6b4a2e', n=9)
    # A flattened, lighter top where the hull rides up it, and moss.
    for k in range(4):
        on_slope(g, 0.7, 1.5, 0.08, 0, 0.75 + k * 1.5, a, 0.1, '#a07a4a' if k % 2 else '#94703f', lift=0.18)
    for u, x in ((1.6, -0.45), (3.9, 0.42), (5.0, -0.4)):
        on_slope(g, 0.4, 0.7, 0.14, x, u, a, 0.1, '#5f8f3a', lift=0.12)
    # The splintered top end.
    top = Vector(path[-1])
    for k in range(6):
        ang = k * PI / 3
        p = top + Vector((math.cos(ang) * 0.38, 0.05, math.sin(ang) * 0.38))
        g.cyl(0.14, 0.0, 0.5, p.x, p.y + 0.2, p.z, '#c9a26b', n=4, r=(-PI / 2, 0, 0))
    # Root plate at the low end, roots spreading out.
    g.cyl(1.0, 1.0, 0.3, 0, -0.55, 0.0, '#4a2f1c', n=8, r=(PI / 2, 0, 0))
    for k in range(7):
        ang = k * 2 * PI / 7 + 0.3
        g.beam((0, -0.6, 0), (math.cos(ang) * 1.6, -0.9, math.sin(ang) * 1.3), 0.16, '#4a2f1c')
    # Branch stubs.
    for u, sx in ((2.2, 1), (3.4, -1), (4.6, 1)):
        p = (0, u * math.cos(a), 0.1 + u * math.sin(a) - 0.5)
        g.beam(p, (sx * 1.15, p[1] + 0.5, p[2] + 0.5), 0.16, '#6b4a2e')


SIGN_W, SIGN_L, SIGN_H = 4.5, 5.5, 1.5


def sign(g):
    """ป้ายร้านล้ม: a big shop sign blown down flat into the water, its face the ramp."""
    a = math.atan2(SIGN_H, SIGN_L)
    L = math.hypot(SIGN_L, SIGN_H)
    on_slope(g, SIGN_W, L, 0.2, 0, L / 2, a, 0, '#c8322a', lift=-0.1)
    # White border and the shop's lettering: yellow blocks and a round logo, readable as a sign.
    for x in (-SIGN_W / 2 + 0.1, SIGN_W / 2 - 0.1):
        on_slope(g, 0.2, L, 0.04, x, L / 2, a, 0, WHITE, lift=0.02)
    for u in (0.1, L - 0.1):
        on_slope(g, SIGN_W, 0.2, 0.04, 0, u, a, 0, WHITE, lift=0.02)
    for x, u, w, l in ((-0.9, 1.1, 1.8, 0.5), (0.7, 1.1, 0.9, 0.5), (-0.4, 2.1, 2.8, 0.7), (-0.6, 3.3, 1.6, 0.5)):
        on_slope(g, w, l, 0.04, x, u, a, 0, YELLOW, lift=0.03)
    on_slope(g, 0.9, 0.9, 0.04, 1.3, 3.8, a, 0, WHITE, lift=0.03)
    on_slope(g, 0.5, 0.5, 0.04, 1.3, 3.8, a, 0, '#2f7fd0', lift=0.05)
    # Bulbs along both long edges.
    for x in (-SIGN_W / 2 + 0.1, SIGN_W / 2 - 0.1):
        for k in range(9):
            u = 0.3 + k * (L - 0.6) / 8
            g.ball(0.07, x, u * math.cos(a), u * math.sin(a) + 0.07, '#fff3a6', sub=0)
    # The steel frame underneath and the two legs it broke off, sticking out of the water.
    for x in (-1.6, 1.6):
        on_slope(g, 0.14, L, 0.14, x, L / 2, a, 0, '#6e7378', lift=-0.27)
        g.beam((x, SIGN_L - 0.2, SIGN_H - 0.3), (x * 1.1, SIGN_L + 0.6, -0.4), 0.16, '#6e7378')
    for u in (1.0, 3.0, 5.0):
        on_slope(g, SIGN_W - 0.4, 0.12, 0.12, 0, u, a, 0, '#6e7378', lift=-0.27)


def dike(flag):
    """A 3 m slice of คันนา: earth bank 6.8 long and 1.2 high, grass on top, a flag on a pole."""

    def build(g):
        wedge(g, 3, 2.6, 1.1, '#8a6a43')
        g.box(3, 1.6, 0.9, 0, 3.4, 0.45, '#8a6a43')
        g.box(3, 1.6, 0.35, 0, 3.4, 1.0, '#7aa84a')
        v = [g.bm.verts.new(q) for q in ((-1.5, 4.2, 0), (1.5, 4.2, 0), (1.5, 4.2, 1.1), (-1.5, 4.2, 1.1))]
        v += [g.bm.verts.new(q) for q in ((-1.5, 6.8, 0), (1.5, 6.8, 0))]
        for f in ((3, 2, 5, 4), (0, 4, 5, 1), (0, 3, 4), (1, 5, 2)):
            g.bm.faces.new([v[i] for i in f])
        g._paint(v, '#7a5c39')
        for x, y in ((-1.1, 3.0), (-0.2, 3.6), (0.7, 3.1), (1.2, 3.7)):
            g.cyl(0.2, 0.0, 0.7, x, y, 1.5, '#9cc04f', n=4)
        g.cyl(0.04, 0.04, 1.8, 0, 3.8, 1.9, '#6b4a2b', n=4)
        g.box(0.7, 0.04, 0.45, 0.36, 3.8, 2.55, RED if flag else '#ffffff')

    return build


WEIR_L, WEIR_H = 8.0, 2.2


def weir_seg(g):
    """A 2.4 m slice of ฝายน้ำล้น: concrete slope 8 long, 2.2 high, warning blocks, water pouring off."""
    wedge(g, 2.4, WEIR_L, WEIR_H, '#b9bcb6')
    a = math.atan2(WEIR_H, WEIR_L)
    for i in range(4):
        on_slope(g, 2.4, 0.5, 0.06, 0, 1.5 + i * 1.95, a, 0, '#9ea19b', lift=0.01)
    g.box(0.6, 0.5, 0.18, -0.9, WEIR_L - 0.2, WEIR_H + 0.05, DARK)
    g.box(0.6, 0.5, 0.18, 0.3, WEIR_L - 0.2, WEIR_H + 0.05, YELLOW)
    g.box(2.4, 0.3, 2.0, 0, WEIR_L + 0.15, 1.0, '#dff1f7')
    for x, z in ((-0.6, 0.6), (0.7, 0.85)):
        g.ball(0.7, x, WEIR_L + 0.6, z, '#f4fbff', s=(1.2, 0.8, 1.4), sub=0)


def weir_wall(g):
    """The concrete wall at each end of the weir, with a red marker post."""
    g.box(1.6, 9, 3.6, 0, 4.2, 1.3, '#a4a7a1')
    g.box(1.7, 9.1, 0.15, 0, 4.2, 3.15, '#8e918b')
    g.box(0.5, 0.5, 1.4, 0, 7.8, 3.8, RED)
    g.box(0.52, 0.52, 0.2, 0, 7.8, 4.0, WHITE)


def chevron(g):
    """A yellow arrow on the water, pointing forward, ahead of a ramp."""
    g.box(2.4, 0.6, 0.05, -0.85, 0, 0, YELLOW, r=(0, 0, 0.7))
    g.box(2.4, 0.6, 0.05, 0.85, 0, 0, YELLOW, r=(0, 0, -0.7))


def pad(g):
    """The frame of a boost pad; the game streams arrows over it."""
    g.box(3.6, 5.4, 0.06, 0, 0, 0, '#173a7a')
    for sx in (-1.8, 1.8):
        g.box(0.25, 5.4, 0.1, sx, 0, 0.02, '#ffd23f')
        for y in (-2.4, 2.4):
            g.cyl(0.22, 0.22, 0.2, sx, y, 0.06, '#e8402b', n=6)


def pickup(g):
    """The rescue pickup for the land course, 5.4 m, nose to +y like the boat: team-colour body, a
    cab, an open bed with the benches where rescued grandmas sit, chunky wheels, a crew member with
    the rope in the bed. Seats in the game sit 0.45 m higher on land, on the bed floor at 1.1."""
    glass = '#5f7c8c'
    g.box(2.1, 5.2, 0.62, 0, 0, 0.78, TEAM)
    g.box(2.14, 5.3, 0.14, 0, 0, 0.5, DARK)
    # Cab, bonnet, windscreen and side windows.
    g.box(2.0, 1.9, 1.0, 0, 0.9, 1.6, TEAM)
    g.box(1.9, 0.08, 0.68, 0, 1.86, 1.62, glass)
    g.box(2.02, 1.4, 0.52, 0, 0.95, 1.66, glass)
    g.box(2.0, 1.8, 0.3, 0, 2.55, 1.2, TEAM)
    g.box(2.1, 0.25, 0.35, 0, 2.68, 0.62, WHITE)
    g.box(1.2, 0.08, 0.26, 0, 2.82, 0.75, DARK)
    for sx in (-0.72, 0.72):
        g.box(0.42, 0.06, 0.2, sx, 2.8, 1.0, '#fff6c8')
    # Roof bar under the game's sirens, and a searchlight.
    g.box(1.5, 0.3, 0.14, 0, 0.55, 2.17, STEEL)
    g.cyl(0.12, 0.14, 0.18, 0.62, 1.2, 2.2, '#d8d8d8', n=6, r=(PI / 2, 0, 0))
    # The bed: floor, sides, tailgate with a white stripe, benches along the sides.
    g.box(2.0, 2.9, 0.08, 0, -1.15, 1.1, '#4a4f55')
    for sx in (-1.0, 1.0):
        g.box(0.12, 2.9, 0.55, sx, -1.15, 1.37, TEAM)
        g.box(0.14, 2.9, 0.06, sx, -1.15, 1.66, WHITE)
    g.box(2.1, 0.12, 0.55, 0, -2.6, 1.37, TEAM)
    g.box(2.1, 0.14, 0.12, 0, -2.66, 1.0, WHITE)
    for sx in (-0.55, 0.55):
        g.box(0.5, 1.7, 0.1, sx, -1.15, 1.18, '#8a5a3a')
    for sx in (-0.75, 0.75):
        g.box(0.3, 0.06, 0.14, sx, -2.68, 0.85, '#e8402b')
    # Wheels with hubs and arches.
    for sx in (-1.0, 1.0):
        for sy in (-1.7, 1.65):
            g.cyl(0.5, 0.5, 0.42, sx * 1.02, sy, 0.5, DARK, n=10, r=(0, PI / 2, 0))
            g.cyl(0.25, 0.25, 0.44, sx * 1.03, sy, 0.5, '#b9bec2', n=8, r=(0, PI / 2, 0))
            g.box(0.2, 1.2, 0.12, sx * 1.08, sy, 1.06, DARK)
    # A life ring on the tailgate, a flag at the back, and the crew.
    g.torus(0.24, 0.08, ('#ff6b2c', WHITE, '#ff6b2c', WHITE), 0.55, -2.72, 1.3, r=(PI / 2, 0, 0), seg=12, n=4)
    g.cyl(0.03, 0.03, 1.8, 0.92, -2.45, 2.0, '#d8d8d8', n=4)
    g.box(0.03, 0.75, 0.45, 0.92, -2.85, 2.65, TEAM)
    rescuer(g, -0.5, -2.2, 1.12, 'rope')


PIECES = {
    'boat': boat,
    'pickup': pickup,
    'grandma0': grandma(0),
    'grandma1': grandma(1),
    'ring': ring(False),
    'ring_big': ring(True),
    'crate': crate,
    'buoy0': buoy('#e8402b'),
    'buoy1': buoy('#f39a1e'),
    'junk0': junk_log,
    'junk1': junk_crate,
    'junk2': junk_car,
    'anchor': anchor,
    'ramp_deck': ramp_deck,
    'ramp_side': ramp_side,
    'log': log,
    'sign': sign,
    'dike0': dike(True),
    'dike1': dike(False),
    'weir': weir_seg,
    'weir_wall': weir_wall,
    'chevron': chevron,
    'pad': pad,
}

# ── Scene and export ───────────────────────────────────────────────────────────────────────────

old = bpy.data.scenes.get('rally_kit')
if old:
    for o in list(old.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.scenes.remove(old)
for me in [m for m in bpy.data.meshes if m.name.startswith('rk_') and m.users == 0]:
    bpy.data.meshes.remove(me)
SCENE = bpy.data.scenes.new('rally_kit')
bpy.context.window.scene = SCENE
KIT = kit_material()
TURN = Matrix.Rotation(PI, 4, 'Z')

report = []
x = 0.0
for name, build in PIECES.items():
    g = Geo()
    build(g)
    bmesh.ops.recalc_face_normals(g.bm, faces=g.bm.faces)
    me = bpy.data.meshes.new(f'rk_{name}')
    g.bm.to_mesh(me)
    g.bm.free()
    me.transform(TURN)
    me.materials.append(KIT)
    me.color_attributes.active_color = me.color_attributes[0]
    # Object names are shared by every scene in the file (the map has its own 'chevron's): prefix them.
    o = bpy.data.objects.new(f'kit_{name}', me)
    SCENE.collection.objects.link(o)
    w = max(v.co.x for v in me.vertices) - min(v.co.x for v in me.vertices)
    o.location = (x + w / 2, 0, 0)
    x += w + 1.5
    me.calc_loop_triangles()
    report.append(f'{name} {len(me.loop_triangles)}')
print('kit:', ', '.join(report))

if EXPORT:
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        export_format='GLB',
        use_active_scene=True,
        export_vertex_color='ACTIVE',
        export_normals=False,
        export_texcoords=False,
        export_materials='EXPORT',
        export_cameras=False,
        export_lights=False,
        export_yup=True,
    )
    print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
