"""
Draft of the second ซิ่งกู้ภัย! course, ไฟลามสวนยาง: a rescue pickup on dirt roads through a burning
rubber plantation, with real hills. Checks the plan (bend radius, legs apart, slopes, which crests
throw a pickup into the air) and draws it: python route.py → route.json + route.svg (top view and
height profile). Same segment form as maps.ts: (length m, turn ° right+, zone, half?, mark?).

Heights are knots (mark, height m, crest radius m): straight grades between knots, joined by a
vertical curve of that radius like a real road. A pickup leaves the ground on a crest when
v² / R > g, so a crest of radius R throws it at v = √(g·R) and above.
"""

import json
import math

G = 9.8
MAXSPD, BOOST = 25, 33
HALF = {'start': 13, 'rows': 10, 'climb': 9, 'ridge': 10, 'descent': 10, 'creek': 7, 'yard': 8, 'finish': 13}
ZONE_TH = {
    'start': 'หมู่บ้านต้นทาง',
    'rows': 'สวนยางเนินลูกคลื่น',
    'climb': 'ทางขึ้นเขาคดเคี้ยว',
    'ridge': 'สันเขาแนวไฟ',
    'descent': 'ทางลงเขาชัน',
    'creek': 'ลำห้วยและสะพานไม้',
    'yard': 'ลานโรงรมยาง',
    'finish': 'จุดอพยพบนเนินวัด',
}
SEGS = [
    (70, 0, 'start', 13, 'go'), (50, 0, 'start'),
    # Rubber rows: rolling hills, then an S the brave cut straight through between the trees.
    (40, -30, 'rows'), (60, 0, 'rows', 10, 'r0'), (40, 30, 'rows'), (80, 0, 'rows', 10, 'r1'),
    (50, -80, 'rows', 10, 's1'), (70, 160, 'rows'), (50, -80, 'rows', 10, 's2'), (60, 0, 'rows', 10, 'r2'), (60, -90, 'rows'),
    # Switchbacks up the hill.
    (70, 0, 'climb', 9, 'c0'), (70, 180, 'climb', 9, 'pin1'), (100, 0, 'climb', 9, 'c1'),
    (70, -180, 'climb', 9, 'pin2'), (130, 0, 'climb', 9, 'c2'), (50, -90, 'climb'),
    # West along the burning ridge; its S hides a smoky cut through the fire.
    (80, 0, 'ridge', 10, 'top'), (60, -80, 'ridge', 10, 'f0'), (80, 160, 'ridge'), (60, -80, 'ridge', 10, 'f1'),
    (60, 0, 'ridge'), (60, -90, 'ridge'),
    # Down: a steep drop, a wooden trestle high over the rubber rows, a crest.
    (60, 0, 'descent', 10, 'drop'), (90, 0, 'descent', 8, 'trestle'), (60, 0, 'descent'), (60, -45, 'descent'),
    (50, 0, 'descent', 10, 'kick'), (50, 0, 'descent', 10, 'land'),
    # The road swings round to the bridge; a ramp jumps the ravine straight.
    (50, 110, 'creek', 8, 'ravine'), (40, 0, 'creek', 6, 'bridge'), (70, -155, 'creek', 8),
    # The smokehouse yard; one shed you can drive straight through.
    (30, 0, 'yard'), (18, 90, 'yard', 8, 'sq1'), (26, 0, 'yard'), (18, -90, 'yard', 8, 'sq2'), (40, 0, 'yard'),
    (18, -90, 'yard', 8, 'sq3'), (26, 0, 'yard'), (18, 90, 'yard', 8, 'sq4'), (40, 0, 'yard'),
    (60, -30, 'finish', 12, 'up'), (60, 0, 'finish', 13, 'finish'), (70, 0, 'finish', 13),
]
# (mark or s, height, crest/sag radius; None for the default 160 m that no pickup takes off from).
KNOTS = [
    ('go', 0, None), ('r0', 0, None), ((30, 'r0'), 4, 38), ('r1', 0, 60), ((40, 'r1'), 4.5, 36), ('s1', 0, 60),
    ('r2', 0, None), ((30, 'r2'), 4, 32), ('c0', 0, 60), ('c1', 10, None), ('c2', 22, None), ((130, 'c2'), 33, None),
    ('top', 34, 80), ('f1', 32, None), ('drop', 30, 60), ('trestle', 22, 80), ((90, 'trestle'), 17, None),
    ('kick', 8, None), ((40, 'kick'), 9, 26), ('ravine', 3, 40), ('sq1', 3, None), ('up', 3, None),
    ('finish', 8, None), ((70, 'finish'), 8, None),
]
# Landmarks for the map: (mark or s, label).
NOTES = [
    ('go', 'สตาร์ต'), ('pin1', 'หักศอก 1'), ('pin2', 'หักศอก 2'), ('top', 'ยอดเขา 34 ม.'),
    ('drop', 'ทางดิ่งชัน'), ((45, 'trestle'), 'สะพานไม้สูงข้ามสวนยาง'), ('bridge', 'สะพานข้ามห้วย'),
    ('sq1', 'ลานโรงรมยาง'), ('finish', 'เส้นชัย · วัดบนเนิน'),
]
# Shortcuts: (from, to, name, difficulty 1-3, what makes it hard). Each is a straight run.
CUTS = [
    ('s1', (40, 's2'), 'A ลัดแถวยาง', 2, 'ซิกแซกหลบต้นยาง'),
    ((70, 'c1'), (30, 'c2'), 'B ไต่ผาดิน', 3, 'ชัน ต้องใช้ไนโตร'),
    ('f0', (60, 'f1'), 'C ฝ่าดงไฟ', 3, 'ควันบัง ต้นไม้ไฟไหม้ล้ม'),
    ((40, 'land'), (100, 'bridge'), 'D บินข้ามหุบ', 3, 'ไนโตรแล้วกระโดด พลาดตกห้วย'),
    ('sq1', (18, 'sq4'), 'E ทะลุโรงรม', 2, 'ลอดโรงรมแคบ เสาเยอะ'),
]
# Grandmas waiting by the road (s, side), rows of item boxes (s) and boost pads (s, lateral).
GRANNIES = [(110, 1), (300, -1), (720, 1), (1010, -1), (1260, 1), (1480, -1), (1720, 1), (2150, -1)]
BOXES = [230, 600, 980, 1420, 1860, 2250]
PADS = [(480, 0), (1150, -4), (1560, 3), (2300, 0)]
LABEL_NUDGE = {'B': (40, 26), 'D': (-150, 30)}


def build():
    pts, marks = [], {}
    x = z = h = 0.0
    s = 0
    bad = []
    for sg in SEGS:
        L, t, zn = sg[0], sg[1], sg[2]
        half = sg[3] if len(sg) > 3 else HALF[zn]
        if len(sg) > 4:
            marks[sg[4]] = s
        if t:
            R = L / math.radians(abs(t))
            if R < half + 3:
                bad.append((s, zn, round(R, 1), half))
        n = round(L / 2)
        dh = -t * math.pi / 180 / n
        for _ in range(n):
            pts.append([s, x, z, h, zn, half])
            h += dh
            x += math.sin(h) * 2
            z += math.cos(h) * 2
            s += 2
    pts.append([s, x, z, h, SEGS[-1][2], HALF[SEGS[-1][2]]])
    return pts, marks, s, bad


def pos(m, marks):
    if isinstance(m, int):
        return m
    return marks[m[1]] + m[0] if isinstance(m, tuple) else marks[m]


def heights(total, marks):
    """Height every 2 m: grades between knots, rounded at each knot by a vertical curve."""
    ks = [(pos(m, marks), y, r or 160) for m, y, r in KNOTS]
    ks.sort()
    grade = [(ks[i + 1][1] - ks[i][1]) / (ks[i + 1][0] - ks[i][0]) for i in range(len(ks) - 1)]
    Y = []
    for s in range(0, total + 1, 2):
        i = max(0, min(len(ks) - 2, next((k for k in range(len(ks) - 1) if s < ks[k + 1][0]), len(ks) - 2)))
        y = ks[i][1] + grade[i] * (s - ks[i][0])
        # Round the corners at the knots either side, if s is inside their curve.
        for k in (i, i + 1):
            if 0 < k < len(ks) - 1:
                g0, g1 = grade[k - 1], grade[k]
                lc = ks[k][2] * abs(g1 - g0)
                d = s - (ks[k][0] - lc / 2)
                if 0 <= d <= lc and lc > 0:
                    y = ks[k][1] - g0 * lc / 2 + g0 * d + (g1 - g0) * d * d / (2 * lc)
        Y.append(y)
    return Y, ks, grade


def main():
    pts, marks, total, bad = build()
    Y, ks, grade = heights(total, marks)
    for p, y in zip(pts, Y):
        p.append(round(y, 2))
    # Legs apart: the closest two lanes that are not neighbours along the course.
    md, where = 1e9, None
    for i in range(0, len(pts), 3):
        for j in range(i + 40, len(pts), 3):
            gap = math.hypot(pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]) - pts[i][5] - pts[j][5]
            if abs(pts[i][6] - pts[j][6]) >= 7:
                continue
            if gap < md:
                md, where = gap, (pts[i][0], pts[j][0])
    steep = max(abs(g) for g in grade)
    # Crests: where a pickup leaves the ground, and at what speed.
    crests = []
    for k in range(1, len(ks) - 1):
        if grade[k] < grade[k - 1] - 0.02:
            v = math.sqrt(G * ks[k][2])
            crests.append({'s': ks[k][0], 'y': ks[k][1], 'R': ks[k][2], 'v': round(v, 1),
                           'flies': 'always' if v < MAXSPD * 0.8 else 'top speed' if v < MAXSPD else 'boost' if v < BOOST else 'never'})
    zb = {}
    for p in pts:
        zb.setdefault(p[4], [p[0], p[0]])[1] = p[0]
    rep = {
        'total': total, 'finish': marks['finish'], 'bad_radius': bad, 'closest_legs_m': round(md, 1), 'at': where,
        'steepest_grade_pct': round(steep * 100, 1), 'climb_m': round(max(Y) - min(Y), 1), 'crests': crests,
        'zones': {k: v for k, v in zb.items()}, 'marks': marks,
    }
    print(json.dumps({k: v for k, v in rep.items() if k != 'marks'}, ensure_ascii=False, indent=1))
    for m0, m1, name, hard, why in CUTS:
        a, b = pos(m0, marks), pos(m1, marks)
        pa, pb = pts[a // 2], pts[b // 2]
        L = math.hypot(pa[1] - pb[1], pa[2] - pb[2])
        print(f'{name}: {L:.0f} m instead of {b - a} m road (saves {b - a - L:.0f} m), height {pb[6] - pa[6]:+.1f} m = {100 * (pb[6] - pa[6]) / L:+.0f}%')
    draw(pts, marks, total)
    assert not bad, 'bend too tight'
    assert md > 8, 'legs too close'
    assert steep < 0.16, 'too steep'
    json.dump({'pts': pts, **rep}, open('route.json', 'w', encoding='utf-8'), ensure_ascii=False)


COL = {'start': '#7aa6c2', 'rows': '#5f9a4a', 'climb': '#c9a227', 'ridge': '#e0662b', 'descent': '#b5643a',
       'creek': '#4f8fb8', 'yard': '#8a7a66', 'finish': '#d6b85a'}
ROAD = '#c99a62'


def draw(pts, marks, total):
    """A detailed plan: height as contour bands, rubber trees, fire and smoke, the creek, buildings,
    the trestle, shortcuts and jumps; under it the height profile."""
    import random

    rnd = random.Random(7)
    W, pad = 1200, 70
    xs = [p[2] for p in pts]
    ys = [-p[1] for p in pts]
    minx, maxx, miny, maxy = min(xs) - pad, max(xs) + pad, min(ys) - pad, max(ys) + pad
    sc = (W - 40) / (maxx - minx)
    H1 = (maxy - miny) * sc + 20

    def PX(x, z):
        return 20 + (z - minx) * sc, 10 + (-x - miny) * sc

    def P(i):
        return PX(pts[i][1], pts[i][2])

    def at(m, lat=0.0):
        p = pts[min(len(pts) - 1, pos(m, marks) // 2)]
        return p[1] - math.cos(p[3]) * lat, p[2] + math.sin(p[3]) * lat

    # A grid of road samples for "how far from the road, and how high is the ground here".
    cell = 20
    grid = {}
    for p in pts[::2]:
        grid.setdefault((int(p[1] // cell), int(p[2] // cell)), []).append(p)

    def near(x, z, r=60):
        best, hs, ws = 1e9, 0.0, 0.0
        k = int(r // cell) + 1
        gx, gz = int(x // cell), int(z // cell)
        for a in range(gx - k, gx + k + 1):
            for b in range(gz - k, gz + k + 1):
                for p in grid.get((a, b), ()):
                    d = math.hypot(p[1] - x, p[2] - z)
                    best = min(best, d - p[5])
                    w = 1 / (d * d + 400)
                    hs += p[6] * w
                    ws += w
        return best, (hs / ws if ws else None)

    out = []
    # Ground: height bands like a contour map, a hill rising round the climb and ridge.
    hx, hz = at('c2', 0)
    step = 14
    for gy in range(0, int(H1), step):
        for gx in range(0, W, step):
            z = (gx + step / 2 - 20) / sc + minx
            x = -((gy + step / 2 - 10) / sc + miny)
            d, h = near(x, z, 160)
            hill = 36 * math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (2 * 170**2))
            h = hill if h is None else max(h * 0.8 + hill * 0.2 if d < 120 else hill, 0)
            band = int(h // 4)
            g = 150 + band * 9
            col = f'rgb({min(235, 120 + band * 10)},{min(225, g)},{min(170, 95 + band * 6)})'
            out.append(f'<rect x="{gx}" y="{gy}" width="{step + 0.5}" height="{step + 0.5}" fill="{col}"/>')
    # The creek: across the map through the bridge, square to the road there.
    bx, bz = at((20, 'bridge'))
    bh = pts[pos((20, 'bridge'), marks) // 2][3]
    def creek(turn):
        a = bh + turn
        cs = []
        for k in range(-40, 41):
            t = k * 12
            wob = 14 * math.sin(k * 0.35) + 6 * math.sin(k * 0.9)
            cs.append((bx - math.cos(a) * t + math.sin(a) * wob, bz + math.sin(a) * t + math.cos(a) * wob, abs(t)))
        return cs

    def crossings(cs):
        return sum(1 for x, z, t in cs if t > 30 and near(x, z, 30)[0] < 6)

    best = min((math.radians(d) for d in range(-50, 51, 5)), key=lambda a: crossings(creek(a)))
    cpts = [PX(x, z) for x, z, _ in creek(best)]
    culverts = [(x, z) for x, z, t in creek(best) if t > 30 and near(x, z, 30)[0] < 6]
    print('creek crosses other roads at', crossings(creek(best)), 'samples')
    path = ' '.join(f'{a:.1f},{b:.1f}' for a, b in cpts)
    out.append(f'<polyline points="{path}" fill="none" stroke="#7a5a3a" stroke-width="{26 * sc + 8:.1f}" opacity=".35" stroke-linecap="round"/>')
    out.append(f'<polyline points="{path}" fill="none" stroke="#4f9fd0" stroke-width="{12 * sc:.1f}" stroke-linecap="round" stroke-linejoin="round"/>')
    # Trees: rubber in rows away from the road; burnt and burning along the ridge.
    fire_s = (marks['top'], marks['drop'])
    for gx in range(0, W, 11):
        for gy in range(0, int(H1), 15):
            px_, py_ = gx + (gy // 15 % 2) * 5.5, gy
            z = (px_ - 20) / sc + minx
            x = -((py_ - 10) / sc + miny)
            d, _ = near(x, z, 60)
            if d < 7 or d > 55 or rnd.random() < 0.12:
                continue
            # Which part of the course is this tree beside?
            best = min(pts[::4], key=lambda p: (p[1] - x) ** 2 + (p[2] - z) ** 2)
            zn = best[4]
            if zn in ('start', 'yard', 'finish', 'creek'):
                continue
            burning = fire_s[0] - 40 <= best[0] <= fire_s[1] + 40
            if burning:
                out.append(f'<circle cx="{px_:.1f}" cy="{py_:.1f}" r="3.2" fill="#3b2a1e"/>')
                if rnd.random() < 0.45:
                    fx, fy = px_ + rnd.uniform(-2, 2), py_ - 2
                    out.append(f'<path d="M{fx - 4:.1f},{fy + 3:.1f} Q{fx:.1f},{fy - 11:.1f} {fx + 4:.1f},{fy + 3:.1f} Z" fill="#ff7a1a"/>'
                               f'<path d="M{fx - 2:.1f},{fy + 3:.1f} Q{fx:.1f},{fy - 5:.1f} {fx + 2:.1f},{fy + 3:.1f} Z" fill="#ffd54a"/>')
            else:
                out.append(f'<circle cx="{px_:.1f}" cy="{py_:.1f}" r="3.6" fill="#3f7a3a"/><circle cx="{px_ - 1:.1f}" cy="{py_ - 1:.1f}" r="1.8" fill="#5c9a4c"/>')
    # Buildings: the village at the start, sheds and sheet racks in the yard, the temple at the finish.
    def box(x, z, w, l, ang, fill, roof=None):
        cx, cy = PX(x, z)
        deg = -math.degrees(ang)
        out.append(f'<g transform="translate({cx:.1f},{cy:.1f}) rotate({deg:.1f})"><rect x="{-l * sc / 2:.1f}" y="{-w * sc / 2:.1f}" width="{l * sc:.1f}" height="{w * sc:.1f}" fill="{fill}" stroke="#4a3a2a" stroke-width="1"/>'
                   + (f'<line x1="{-l * sc / 2:.1f}" y1="0" x2="{l * sc / 2:.1f}" y2="0" stroke="{roof}" stroke-width="2"/>' if roof else '') + '</g>')

    for s in range(10, 160, 22):
        for side in (-1, 1):
            p = pts[s // 2]
            x, z = at(s, side * (p[5] + 9))
            box(x, z, 10, 14, p[3], rnd.choice(['#e8d2a8', '#f4ecd8', '#d9c0a0']), rnd.choice(['#9e2a17', '#2f6a9e', '#8a5a2b']))
    for s in range(marks['sq1'] - 20, marks['up'] + 10, 26):
        p = pts[s // 2]
        for side in (-1, 1):
            x, z = at(s, side * (p[5] + 10))
            box(x, z, 12, 20, p[3], '#a98f6e', '#6b5a48')
    # The drive-through shed over shortcut E.
    tx, tz = at((80, 'finish'))
    cx, cy = PX(tx, tz)
    out.append(f'<g transform="translate({cx:.1f},{cy - 30:.1f})"><rect x="-16" y="-6" width="32" height="18" fill="#f3e3c3" stroke="#6b4a2b"/>'
               '<polygon points="-20,-6 0,-20 20,-6" fill="#c0392b"/><polygon points="-6,-20 0,-30 6,-20" fill="#e6b422"/></g>')
    # Smoke drifting off the fire.
    sx0, sz0 = at((40, 'f0'), 40)
    for k in range(26):
        cx, cy = PX(sx0 + rnd.uniform(-90, 90), sz0 + rnd.uniform(-90, 60))
        out.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{rnd.uniform(14, 34):.1f}" fill="#6d625b" opacity=".18"/>')
    # The road: a dark edge, the dirt, then a thin zone stripe down the middle.
    def road(i0, i1, width, col, extra='', cap='round'):
        path = ' '.join(f'{P(i)[0]:.1f},{P(i)[1]:.1f}' for i in range(i0, i1))
        out.append(f'<polyline points="{path}" fill="none" stroke="{col}" stroke-width="{width:.1f}" stroke-linejoin="round" stroke-linecap="{cap}" {extra}/>')

    tr0, tr1 = marks['trestle'] // 2, (marks['trestle'] + 90) // 2
    segs_ = [(0, tr0), (tr1, len(pts))]
    for a, b in segs_:
        road(a, b, 2 * 10 * sc + 5, '#5b4128')
    for a, b in segs_:
        road(a, b, 2 * 10 * sc, ROAD)
    i = 0
    while i < len(pts) - 1:
        j = i
        while j < len(pts) - 1 and pts[j][4] == pts[i][4]:
            j += 1
        if not (tr0 <= i < tr1):
            road(i, min(j + 1, len(pts)), 3, COL[pts[i][4]], 'opacity=".9"')
        i = j
    # The trestle: a wooden bridge drawn over everything under it, with its shadow.
    road(tr0 - 2, tr1 + 2, 2 * 8 * sc + 9, '#2b1d12', 'opacity=".35" transform="translate(5,7)"')
    road(tr0 - 2, tr1 + 2, 2 * 8 * sc + 4, '#4a2f1a')
    road(tr0 - 2, tr1 + 2, 2 * 8 * sc, '#a0703f')
    road(tr0 - 2, tr1 + 2, 2 * 8 * sc - 2, '#7a5230', 'stroke-dasharray="1.5 4"', 'butt')
    # The creek bridge.
    bi = pos('bridge', marks) // 2
    road(bi, bi + 21, 2 * 6 * sc + 4, '#4a2f1a')
    road(bi, bi + 21, 2 * 6 * sc, '#b07f4c', 'stroke-dasharray="1.5 3"', 'butt')
    # Small plank bridges where the creek runs under another road.
    for x, z in culverts:
        p = min(pts, key=lambda q: (q[1] - x) ** 2 + (q[2] - z) ** 2)
        box(p[1], p[2], 2 * p[5] + 3, 10, p[3], '#b07f4c')
    # Shortcuts.
    for m0, m1, name, hard, why in CUTS:
        a, b = at(m0), at(m1)
        A, B = PX(*a), PX(*b)
        colr = ['#3fa34d', '#e8a317', '#d8432b'][hard - 1]
        dash = '2 7' if name.startswith('D') else '9 6'
        out.append(f'<line x1="{A[0]:.1f}" y1="{A[1]:.1f}" x2="{B[0]:.1f}" y2="{B[1]:.1f}" stroke="#1d1d1d" stroke-width="8" stroke-linecap="round" opacity=".55"/>')
        out.append(f'<line x1="{A[0]:.1f}" y1="{A[1]:.1f}" x2="{B[0]:.1f}" y2="{B[1]:.1f}" stroke="{colr}" stroke-width="5" stroke-dasharray="{dash}" stroke-linecap="round"/>')
        mx, my = (A[0] + B[0]) / 2, (A[1] + B[1]) / 2
        ln = math.hypot(B[0] - A[0], B[1] - A[1]) or 1
        mx, my = mx + (A[1] - B[1]) / ln * 26 - 30, my + (B[0] - A[0]) / ln * 26
        nx, ny = LABEL_NUDGE.get(name[0], (0, 0))
        mx, my = mx + nx, my + ny
        out.append(f'<text x="{mx + 10:.0f}" y="{my - 4:.0f}" class="c" fill="{colr}">{name} {"★" * hard}</text>')
        out.append(f'<text x="{mx + 10:.0f}" y="{my + 10:.0f}" class="s2">{why}</text>')
    # Jumps on crests that throw a pickup.
    for m, y, r in KNOTS:
        if r and r < 45:
            p = pts[pos(m, marks) // 2]
            cx, cy = P(pos(m, marks) // 2)
            out.append(f'<g transform="translate({cx:.1f},{cy:.1f}) rotate({-math.degrees(p[3]) + 90:.1f})"><path d="M-6,5 L0,-7 L6,5 Z" fill="#fff" stroke="#222" stroke-width="1.5"/></g>')
    # Item boxes across the road, boost pads, grandmas waiting.
    for s_ in BOXES:
        p = pts[s_ // 2]
        for lat in (-p[5] * 0.6, 0, p[5] * 0.6):
            cx, cy = PX(*at(s_, lat))
            out.append(f'<rect x="{cx - 4:.1f}" y="{cy - 4:.1f}" width="8" height="8" rx="1.5" fill="#f6d14a" stroke="#6b4a2b"/>')
    for s_, lat in PADS:
        p = pts[s_ // 2]
        cx, cy = PX(*at(s_, lat))
        out.append(f'<g transform="translate({cx:.1f},{cy:.1f}) rotate({-math.degrees(p[3]):.1f})"><rect x="-9" y="-6" width="18" height="12" rx="2" fill="#29b6f6" stroke="#0d47a1"/><path d="M-5,-4 L1,0 L-5,4 M0,-4 L6,0 L0,4" stroke="#fff" stroke-width="1.8" fill="none"/></g>')
    for s_, side in GRANNIES:
        p = pts[s_ // 2]
        cx, cy = PX(*at(s_, side * (p[5] + 7)))
        out.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="8" fill="#fff" stroke="#7a5aa6" stroke-width="2"/><text x="{cx:.1f}" y="{cy + 4:.1f}" text-anchor="middle" font-size="11">👵</text>')
    # Landmarks.
    for m, label in NOTES:
        cx, cy = P(min(len(pts) - 1, pos(m, marks) // 2))
        out.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="5" fill="#fff" stroke="#222" stroke-width="2"/>')
        out.append(f'<text x="{cx + 9:.0f}" y="{cy - 8:.0f}" class="t">{label}</text>')
    for m in ('go', 'finish'):
        cx, cy = P(pos(m, marks) // 2)
        out.append(f'<g transform="translate({cx - 9:.1f},{cy - 30:.1f})"><line x1="0" y1="0" x2="0" y2="26" stroke="#222" stroke-width="2"/>'
                   '<rect x="0" y="0" width="16" height="10" fill="#fff" stroke="#222"/><rect x="0" y="0" width="4" height="5" fill="#222"/><rect x="8" y="0" width="4" height="5" fill="#222"/>'
                   '<rect x="4" y="5" width="4" height="5" fill="#222"/><rect x="12" y="5" width="4" height="5" fill="#222"/></g>')
    # Legend and compass.
    out.append(f'<g transform="translate({-(W - 250) + 24},{H1 - 225:.0f})">')
    lg = [('#3fa34d', 'ทางลัดง่าย ★'), ('#e8a317', 'ทางลัดกลาง ★★'), ('#d8432b', 'ทางลัดยาก ★★★')]
    out.append(f'<rect x="{W - 250}" y="14" width="232" height="186" rx="10" fill="#fffaf0" opacity=".92" stroke="#6b4a2b"/>')
    out.append(f'<text x="{W - 236}" y="36" class="t">ไฟลามสวนยาง · {marks["finish"] / 1000:.2f} กม.</text>')
    for k, (c, t) in enumerate(lg):
        y = 56 + k * 18
        out.append(f'<line x1="{W - 236}" y1="{y - 4}" x2="{W - 206}" y2="{y - 4}" stroke="{c}" stroke-width="5" stroke-dasharray="9 6"/><text x="{W - 198}" y="{y}" class="s">{t}</text>')
    out.append(f'<path d="M{W - 236},{110} l8,-12 l8,12 z" fill="#fff" stroke="#222"/><text x="{W - 214}" y="{110}" class="s">เนินลอย (รถเหิน)</text>')
    out.append(f'<rect x="{W - 236}" y="120" width="24" height="9" fill="#a0703f" stroke="#4a2f1a"/><text x="{W - 206}" y="{129}" class="s">สะพานไม้</text>')
    out.append(f'<rect x="{W - 232}" y="138" width="9" height="9" rx="1.5" fill="#f6d14a" stroke="#6b4a2b"/><text x="{W - 206}" y="147" class="s">กล่องไอเทม</text>')
    out.append(f'<rect x="{W - 236}" y="155" width="18" height="11" rx="2" fill="#29b6f6" stroke="#0d47a1"/><text x="{W - 206}" y="165" class="s">แผ่นบูสต์</text>')
    out.append(f'<text x="{W - 236}" y="186" font-size="13">👵</text><text x="{W - 206}" y="185" class="s">คุณยายรอช่วย</text>')
    out.append('</g>')
    out.append('<g transform="translate(46,46)"><circle r="20" fill="#fffaf0" opacity=".9" stroke="#6b4a2b"/><path d="M0,-15 L6,4 L0,0 L-6,4 Z" fill="#d8432b"/><text y="16" text-anchor="middle" class="s">N</text></g>')
    # Height profile.
    H2, top = 230, H1 + 26
    PW = W - 90
    Ymin, Ymax = min(p[6] for p in pts), max(p[6] for p in pts)

    def py(y):
        return top + H2 - 26 - (y - Ymin) / (Ymax - Ymin) * (H2 - 70)

    def px(s):
        return 64 + s / total * PW

    out.append(f'<rect x="0" y="{H1 + 10:.0f}" width="{W}" height="{H2 + 30}" fill="#f7efdc"/>')
    k = 0
    for zn in COL:
        zs = [p for p in pts if p[4] == zn]
        if zs:
            out.append(f'<rect x="{px(zs[0][0]):.1f}" y="{top}" width="{px(zs[-1][0]) - px(zs[0][0]):.1f}" height="{H2 - 26}" fill="{COL[zn]}" opacity=".2"/>')
            out.append(f'<text x="{px(zs[0][0]) + 3:.1f}" y="{top + 14 + (k % 2) * 14}" class="s">{ZONE_TH[zn]}</text>')
            k += 1
    prof = ' '.join(f'{px(p[0]):.1f},{py(p[6]):.1f}' for p in pts)
    out.append(f'<polyline points="{px(0):.1f},{py(Ymin):.1f} {prof} {px(total):.1f},{py(Ymin):.1f}" fill="#c9a77a" stroke="#6b4a2b" stroke-width="2"/>')
    for m, y, r in KNOTS:
        if r and r < 45:
            s = pos(m, marks)
            out.append(f'<path d="M{px(s) - 6:.1f},{py(y) - 6:.1f} l6,-10 l6,10 z" fill="#fff" stroke="#222"/>')
    for m0, m1, name, hard, why in CUTS:
        a, b = pos(m0, marks), pos(m1, marks)
        colr = ['#3fa34d', '#e8a317', '#d8432b'][hard - 1]
        y = top + H2 - 18
        out.append(f'<line x1="{px(a):.1f}" y1="{y}" x2="{px(b):.1f}" y2="{y}" stroke="{colr}" stroke-width="5"/><text x="{px(a):.1f}" y="{y + 14}" class="s">{name.split()[0]}</text>')
    for y in range(0, int(Ymax) + 1, 10):
        out.append(f'<text x="56" y="{py(y) + 4:.1f}" class="s" text-anchor="end">{y} ม.</text>')
    for s in range(0, total, 500):
        out.append(f'<text x="{px(s):.1f}" y="{top - 4}" class="s" text-anchor="middle">{s} ม.</text>')
    Ht = top + H2 + 14
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {Ht:.0f}" width="{W}" height="{Ht:.0f}" font-family="Sarabun, Tahoma, sans-serif">'
           '<style>.t{font-size:14px;font-weight:700;fill:#222;paint-order:stroke;stroke:#fff;stroke-width:3.5px}'
           '.c{font-size:14px;font-weight:800;paint-order:stroke;stroke:#fff;stroke-width:4px}'
           '.s2{font-size:11px;fill:#222;paint-order:stroke;stroke:#fff;stroke-width:3px}.s{font-size:12px;fill:#333}</style>'
           + ''.join(out) + '</svg>')
    open('route.svg', 'w', encoding='utf-8').write(svg)
    return Ht


if __name__ == '__main__':
    main()
