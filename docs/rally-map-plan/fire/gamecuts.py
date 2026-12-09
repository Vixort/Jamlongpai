"""Where each planned shortcut leaves and rejoins the road, in the form maps.ts wants:
[s0, s1, side, ...]: the game's cut runs straight from side*(half-3) at s0 to the same at s1."""
import math

import route

pts, marks, total, bad = route.build()
Y, ks, g = route.heights(total, marks)


def local(x, z, s_lo, s_hi):
    best = min(pts[s_lo // 2:s_hi // 2 + 1], key=lambda p: (p[1] - x) ** 2 + (p[2] - z) ** 2)
    h = best[3]
    dx, dz = x - best[1], z - best[2]
    return best[0] + dx * math.sin(h) + dz * math.cos(h), -dx * math.cos(h) + dz * math.sin(h), best[5]


def at(s, lat):
    p = pts[s // 2]
    return p[1] - math.cos(p[3]) * lat, p[2] + math.sin(p[3]) * lat


for m0, m1, name, hard, why in route.CUTS:
    a, b = route.pos(m0, marks), route.pos(m1, marks)
    (x0, z0), (x1, z1) = at(a, 0), at(b, 0)
    out = []
    for k in range(101):
        u = k / 100
        s, lat, half = local(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, a - 10, b + 10)
        out.append((u, s, lat, half))
    off = [o for o in out if abs(o[2]) > o[3] - 3]
    if not off:
        print(name, 'never leaves the road')
        continue
    side = 1 if off[0][2] > 0 else -1
    s0, s1 = round(off[0][1]), round(off[-1][1])
    # The game's straight line between the bank points, and how far it gets from the road.
    (gx0, gz0), (gx1, gz1) = at(s0, side * (pts[s0 // 2][5] - 3)), at(s1, side * (pts[s1 // 2][5] - 3))
    L = math.hypot(gx1 - gx0, gz1 - gz0)
    print(f'{name}: [{s0}, {s1}, {side}] length {L:.0f} m vs {s1 - s0} m of road, ground {Y[s0 // 2]:.1f} -> {Y[s1 // 2]:.1f} ({100 * (Y[s1 // 2] - Y[s0 // 2]) / L:+.0f}%)')
