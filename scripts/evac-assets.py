#!/usr/bin/env python3
"""
Draws the art for ศูนย์อพยพป่วน! into apps/web/public/games/evac/:

  room.webp          the whole hall, 1600 x 900 world units: a school gym turned shelter, with the
                     two queue lanes, the counters, the court floor and the wall
  shelf.webp         the shared shelf (back), and shelf-front.webp, the box fronts drawn over the items
  water-0/1.webp     the water tap, plug-0/1.webp the charging table, pack-0/1.webp the packing table,
                     one for each team's colour

Things that move or change (people, supplies, rain on the windows, the numbers) are drawn by the
game on the canvas. Where each picture sits is kept in step with SPRITE in
apps/web/app/(play)/evac/_game/draw.ts: change one, change the other.

Run from the repository root:  python3 scripts/evac-assets.py   (needs Pillow with raqm for Thai)
"""

import math
import os
import random

from PIL import Image, ImageDraw, ImageFont

OUT = 2  # pixels per world unit in the files
SS = 2  # drawn this much bigger and then shrunk, for smooth edges
K = OUT * SS

INK = (29, 27, 24)
CREAM = (251, 248, 242)
ORANGE = (239, 125, 34)
BLUE = (31, 111, 178)
TEAM = [ORANGE, BLUE]
TEAM_INK = [INK, (255, 255, 255)]
TEAM_NAME = ['ทีมส้ม', 'ทีมน้ำเงิน']
YELLOW = (242, 194, 48)
RED = (200, 67, 43)
GREEN = (62, 207, 142)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(ROOT, 'apps', 'web', 'public', 'games', 'evac')

FONT_DIRS = ['/usr/share/fonts/noto', '/usr/share/fonts/truetype/noto', '/usr/share/fonts/opentype/noto']
_fonts = {}


def font(size, weight='Black'):
    key = (round(size), weight)
    if key not in _fonts:
        for d in FONT_DIRS:
            path = os.path.join(d, f'NotoSansThaiLooped-{weight}.ttf')
            if os.path.exists(path):
                _fonts[key] = ImageFont.truetype(path, round(size))
                break
        else:
            raise SystemExit('Noto Sans Thai Looped not found: install fonts-noto (or noto-fonts) first')
    return _fonts[key]


def shade(c, f):
    """A colour made lighter (f > 1) or darker (f < 1)."""
    if f >= 1:
        return tuple(round(v + (255 - v) * (f - 1)) for v in c[:3])
    return tuple(round(v * f) for v in c[:3])


def rgba(c, a):
    return (*c[:3], a)


class Pic:
    """A picture drawn in world units, `K` pixels each."""

    def __init__(self, w, h, bg=(0, 0, 0, 0)):
        self.w, self.h = w, h
        self.im = Image.new('RGBA', (round(w * K), round(h * K)), bg)
        self.d = ImageDraw.Draw(self.im)

    def layer(self):
        return Pic(self.w, self.h)

    def put(self, other):
        self.im.alpha_composite(other.im)

    def _box(self, x, y, w, h):
        return [x * K, y * K, (x + w) * K, (y + h) * K]

    def rect(self, x, y, w, h, fill=None, line=INK, lw=3, r=0):
        self.d.rounded_rectangle(
            self._box(x, y, w, h),
            radius=r * K,
            fill=fill,
            outline=line if lw else None,
            width=round(lw * K) if lw else 0,
        )

    def ell(self, cx, cy, rx, ry, fill=None, line=INK, lw=3):
        self.d.ellipse(
            [(cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K],
            fill=fill,
            outline=line if lw else None,
            width=round(lw * K) if lw else 0,
        )

    def poly(self, pts, fill=None, line=INK, lw=3):
        self.d.polygon([(x * K, y * K) for x, y in pts], fill=fill, outline=line if lw else None,
                       width=round(lw * K) if lw else 0)

    def line(self, pts, fill=INK, lw=3):
        self.d.line([(x * K, y * K) for x, y in pts], fill=fill, width=max(1, round(lw * K)), joint='curve')

    def arc(self, cx, cy, r, a0, a1, fill=INK, lw=3):
        self.d.arc([(cx - r) * K, (cy - r) * K, (cx + r) * K, (cy + r) * K], a0, a1, fill=fill,
                   width=round(lw * K))

    def text(self, x, y, s, size, fill=INK, weight='Black', anchor='mm', stroke=0, stroke_fill=INK):
        self.d.text((x * K, y * K), s, font=font(size * K, weight), fill=fill, anchor=anchor,
                    stroke_width=round(stroke * K), stroke_fill=stroke_fill)

    def save(self, name):
        im = self.im.resize((round(self.w * OUT), round(self.h * OUT)), Image.LANCZOS)
        path = os.path.join(DEST, name)
        im.save(path, 'WEBP', quality=86, method=6)
        print(f'{name:18} {im.width}x{im.height}  {os.path.getsize(path) // 1024} KB')


# ——— the hall ———

W, H = 1600, 900
FLOOR_Y = 214
COURT = (282, 1318)  # the gym floor between the two counters
QUEUE_Y = [330, 500, 670, 830]
WINDOWS = [(60, 30, 180, 100), (1360, 30, 180, 100)]


def wall(p, rnd):
    p.rect(0, 0, W, 142, fill=(239, 228, 204), lw=0)
    for x in range(0, W, 80):
        p.rect(x, 0, 2, 140, fill=(226, 212, 184), lw=0)
    # The green dado that school halls have, as beadboard.
    p.rect(0, 140, W, 58, fill=(127, 165, 143), lw=0)
    for x in range(0, W, 24):
        p.rect(x, 142, 1.5, 54, fill=(110, 147, 126), lw=0)
    p.rect(0, 138, W, 5, fill=(92, 70, 48), lw=0)
    p.rect(0, 136, W, 2, fill=INK, lw=0)
    # Skirting board.
    p.rect(0, 196, W, 18, fill=(92, 70, 48), lw=0)
    p.rect(0, 196, W, 4, fill=INK, lw=0)
    p.rect(0, 210, W, 4, fill=INK, lw=0)

    # Windows over the queues; the game draws the rain on the glass.
    for x, y, w, h in WINDOWS:
        p.rect(x - 8, y - 8, w + 16, h + 16, fill=(138, 106, 61), r=8)
        p.rect(x, y, w, h, fill=(67, 83, 103), r=4, lw=3)
        p.rect(x + w / 2 - 3, y, 6, h, fill=(138, 106, 61), lw=2)
        p.rect(x, y + h / 2 - 3, w, 6, fill=(138, 106, 61), lw=2)
        p.rect(x - 14, y + h + 6, w + 28, 10, fill=(172, 136, 84), r=3)
        glare = p.layer()
        glare.poly([(x + 14, y + h - 6), (x + 40, y + 6), (x + 56, y + 6), (x + 30, y + h - 6)],
                   fill=(255, 255, 255, 34), lw=0)
        p.put(glare)

    # Bunting along the top of the wall; the middle stays plain, as the big screen's clock sits there.
    colours = [RED, YELLOW, GREEN, BLUE, ORANGE, (181, 83, 122)]
    for x0, x1 in ((262, 596), (1004, 1338)):
        pts = [(x0 + (x1 - x0) * i / 40, 6 + 20 * math.sin(math.pi * i / 40)) for i in range(41)]
        p.line(pts, fill=(90, 70, 50), lw=2)
        n = 11
        for i in range(n):
            t = (i + 0.5) / n
            cx = x0 + (x1 - x0) * t
            cy = 6 + 20 * math.sin(math.pi * t)
            p.poly([(cx - 11, cy), (cx + 11, cy), (cx, cy + 22)], fill=colours[i % len(colours)], lw=2)

    # A notice board and a clock on the left; a first-aid box and the exit sign on the right.
    p.rect(398, 36, 56, 50, fill=(196, 150, 100), r=4)
    p.rect(402, 40, 48, 42, fill=(214, 172, 120), lw=0)
    for dx, dy, c in [(4, 3, CREAM), (24, 8, (255, 236, 140)), (8, 22, (255, 205, 210))]:
        p.rect(402 + dx, 40 + dy, 20, 16, fill=c, lw=1.5)
        for j in range(3):
            p.rect(405 + dx, 45 + dy + j * 3.5, 13 - j * 3, 1.2, fill=(120, 110, 100), lw=0)
        p.ell(412 + dx, 41 + dy, 2, 2, fill=RED, lw=1)
    p.rect(1146, 36, 56, 50, fill=CREAM, r=8)
    p.rect(1168, 44, 12, 34, fill=RED, lw=0)
    p.rect(1157, 55, 34, 12, fill=RED, lw=0)
    p.ell(562, 60, 24, 24, fill=CREAM, lw=3)
    for i in range(12):
        a = i * math.pi / 6
        p.line([(562 + 19 * math.sin(a), 60 - 19 * math.cos(a)), (562 + 22 * math.sin(a), 60 - 22 * math.cos(a))],
               lw=1.5)
    p.line([(562, 60), (562, 46)], lw=2.5)
    p.line([(562, 60), (572, 64)], lw=2.5)
    p.rect(1006, 44, 64, 32, fill=(30, 140, 80), r=4)
    p.text(1038, 61, 'ทางออก', 14, fill=CREAM)

    # The signs over each queue.
    for team, x in ((0, 18), (1, 1368)):
        p.rect(x, 150, 214, 38, fill=TEAM[team], r=8)
        p.text(x + 107, 170, f'คิวรับของ {TEAM_NAME[team]}', 17, fill=TEAM_INK[team])


def lanes(p, rnd):
    for x0 in (0, 1350):
        p.rect(x0, FLOOR_Y, 250, H - FLOOR_Y, fill=(206, 199, 184), lw=0)
        for gx in range(x0, x0 + 250, 62):
            p.rect(gx, FLOOR_Y, 1.5, H - FLOOR_Y, fill=(186, 178, 162), lw=0)
        for gy in range(FLOOR_Y, H, 62):
            p.rect(x0, gy, 250, 1.5, fill=(186, 178, 162), lw=0)
        for _ in range(1400):
            x = x0 + rnd.random() * 250
            y = FLOOR_Y + rnd.random() * (H - FLOOR_Y)
            r = 0.5 + rnd.random() * 1.1
            p.ell(x, y, r, r, fill=shade((206, 199, 184), 0.85 if rnd.random() < 0.6 else 1.15), lw=0)
    # Where each person in the queue stands.
    for team, fx in ((0, 46), (1, W - 46)):
        for y in QUEUE_Y:
            p.ell(fx, y + 34, 38, 12, fill=(242, 194, 48), lw=2.5)
            for dx in (-9, 9):
                p.ell(fx + dx, y + 34, 5, 7, fill=shade(YELLOW, 0.75), lw=0)
    # Door mats where people come in.
    for x in (8, 1360):
        p.rect(x, 872, 232, 40, fill=(110, 84, 60), r=6)
        for i in range(10):
            p.rect(x + 10 + i * 22, 878, 10, 30, fill=(96, 72, 50), lw=0)


def court(p, rnd):
    x0, x1 = COURT
    woods = [(222, 178, 122), (214, 168, 112), (229, 187, 132), (207, 160, 104), (218, 173, 118)]
    row = 18
    y = FLOOR_Y
    while y < H:
        x = x0 - rnd.random() * 200
        while x < x1:
            ln = 110 + rnd.random() * 170
            col = rnd.choice(woods)
            p.rect(x, y, ln, row, fill=col, lw=0)
            for _ in range(2):
                gy = y + 3 + rnd.random() * (row - 6)
                gx = x + rnd.random() * ln * 0.3
                p.line([(gx, gy), (gx + ln * (0.3 + rnd.random() * 0.5), gy + rnd.random() * 2 - 1)],
                       fill=shade(col, 0.93), lw=0.8)
            p.rect(x, y, 1.2, row, fill=(160, 116, 70), lw=0)
            x += ln
        p.rect(x0, y, x1 - x0, 1.2, fill=(170, 126, 80), lw=0)
        y += row
    # Each team's half, faintly in its colour.
    tint = p.layer()
    tint.rect(x0, FLOOR_Y, 800 - x0, H - FLOOR_Y, fill=rgba(ORANGE, 22), lw=0)
    tint.rect(800, FLOOR_Y, x1 - 800, H - FLOOR_Y, fill=rgba(BLUE, 22), lw=0)
    # Court lines.
    line = rgba(CREAM, 210)
    tint.rect(300, 236, 1000, 640, fill=None, line=line, lw=4)
    tint.ell(800, 560, 104, 104, fill=None, line=line, lw=4)
    tint.ell(800, 560, 30, 30, fill=rgba(YELLOW, 120), line=line, lw=4)
    # The shelter's name painted in the centre circle.
    tint.text(800, 504, 'ศูนย์พักพิง', 22, fill=rgba(CREAM, 215))
    tint.text(800, 618, 'ชั่วคราว', 22, fill=rgba(CREAM, 215))
    for team, cx in ((0, 300), (1, 1300)):
        tint.rect(cx - 0 if team == 0 else cx - 170, 478, 170, 164, fill=rgba(TEAM[team], 46), line=line, lw=4)
        a0, a1 = (-62, 62) if team == 0 else (118, 242)
        tint.arc(cx, 560, 318, a0, a1, fill=line, lw=4)
    p.put(tint)
    # The tape down the middle that splits the hall.
    for yy in range(FLOOR_Y, H, 48):
        p.rect(796, yy, 8, 24, fill=YELLOW, lw=0)
        p.rect(796, yy + 24, 8, 24, fill=INK, lw=0)
    # Each side's drop-off strip in front of its counter.
    for team, sx in ((0, 282), (1, 1278)):
        strip = p.layer()
        strip.rect(sx, 226, 40, 650, fill=rgba(TEAM[team], 70), lw=0)
        for k in range(-40, 700, 26):
            yy = 226 + k
            strip.poly([(sx, yy), (sx + 40, yy - 40), (sx + 40, yy - 28), (sx, yy + 12)], fill=rgba(TEAM[team], 120),
                       lw=0)
        p.put(strip)
        edge = sx + 40 if team == 0 else sx
        for yy in range(226, 876, 20):
            p.rect(edge - 2, yy, 4, 10, fill=TEAM[team] if team == 1 else shade(ORANGE, 0.8), lw=0)
        for yy in (330, 600, 830):
            tag = Pic(110, 26)
            tag.rect(1, 1, 108, 24, fill=CREAM, r=8, lw=2)
            tag.text(55, 14, 'ส่งถุงที่นี่', 14, fill=INK)
            rot = tag.im.rotate(90 if team == 0 else -90, expand=True, resample=Image.BICUBIC)
            p.im.alpha_composite(rot, (round((sx + 7) * K), round((yy - 55) * K)))


def counters(p):
    for team, x in ((0, 250), (1, 1318)):
        shadow = p.layer()
        shadow.rect(x + (6 if team == 0 else -6), 236, 32, 640, fill=(0, 0, 0, 40), lw=0, r=8)
        p.put(shadow)
        p.rect(x, 226, 32, 646, fill=shade(TEAM[team], 0.85), r=8)
        p.rect(x + 4, 230, 24, 638, fill=TEAM[team], lw=0, r=6)
        for yy in range(262, 860, 64):
            p.rect(x + 8, yy, 16, 3, fill=shade(TEAM[team], 1.25), lw=0)


def floor_shadow(p):
    s = p.layer()
    for i in range(16):
        s.rect(0, FLOOR_Y + i, W, 1.1, fill=(0, 0, 0, round(70 * (1 - i / 16))), lw=0)
    p.put(s)


def room():
    rnd = random.Random(11)
    p = Pic(W, H, (0, 0, 0, 255))
    wall(p, rnd)
    court(p, rnd)
    lanes(p, rnd)
    counters(p)
    floor_shadow(p)
    p.save('room.webp')


# ——— the shelf ———

SHELF_X, SHELF_W = 595, 410
SHELF_N = 5
SHELF_COL = (SHELF_W - 20) / SHELF_N
SHELF_BOX = (SHELF_X - 6, 84, SHELF_W + 12, 142)  # where shelf.webp sits in the world


def shelf():
    bx, by, bw, bh = SHELF_BOX
    back = Pic(bw, bh)
    front = Pic(bw, bh)
    steel = (91, 110, 130)
    # Back panel, top and the uprights.
    shadow = back.layer()
    shadow.rect(10, bh - 12, bw - 20, 12, fill=(0, 0, 0, 50), lw=0, r=6)
    back.put(shadow)
    back.rect(6, 8, bw - 12, 116, fill=shade(steel, 1.35), r=6)
    back.rect(0, 0, bw, 14, fill=steel, r=4)
    for i in range(SHELF_N + 1):
        x = 6 + 10 + i * SHELF_COL - (5 if i else 0)
        back.rect(min(max(x, 6), bw - 16), 12, 10, 112, fill=steel, lw=2.5)
    # Inside each cubby: the open box's back flap.
    for i in range(SHELF_N):
        cx = 16 + (i + 0.5) * SHELF_COL
        back.poly([(cx - 30, 70), (cx - 26, 36), (cx + 26, 36), (cx + 30, 70)], fill=(214, 172, 120), lw=2.5)
        back.rect(cx - 30, 66, 60, 10, fill=(180, 136, 86), lw=0)
    back.save('shelf.webp')

    # In front of the things: the box fronts, the bottom plank and the feet.
    for i in range(SHELF_N):
        cx = 16 + (i + 0.5) * SHELF_COL
        front.poly([(cx - 33, 74), (cx + 33, 74), (cx + 30, 112), (cx - 30, 112)], fill=(205, 160, 106), lw=3)
        front.rect(cx - 33, 72, 66, 7, fill=(226, 184, 128), lw=2.5)
        # The label the game writes the name on.
        front.rect(cx - 26, 86, 52, 18, fill=CREAM, r=4, lw=2)
    front.rect(0, 110, bw, 14, fill=steel, r=4)
    for x in (8, bw - 22):
        front.rect(x, 122, 14, 18, fill=shade(steel, 0.7), r=3, lw=2.5)
    front.save('shelf-front.webp')


# ——— each team's tables ———

SPRITE = {  # side, top, bottom: how far each picture reaches past its table's rectangle
    'water': (10, 70, 14),
    'plug': (10, 60, 14),
    'pack': (10, 20, 16),
}
SIZES = {'water': (120, 100), 'plug': (100, 90), 'pack': (170, 110)}


def frame(kind):
    side, top, bottom = SPRITE[kind]
    w, h = SIZES[kind]
    p = Pic(w + side * 2, h + top + bottom)
    sh = p.layer()
    sh.ell(side + w / 2, top + h + 2, w / 2 + 6, 12, fill=(0, 0, 0, 55), lw=0)
    p.put(sh)
    return p, side, top, w, h


def tag(p, x, y, team, text, size=13):
    """A strip in the team's colour with the table's name on it."""
    f = font(size * K, 'Black')
    tw = f.getlength(text) / K + 22
    p.rect(x - tw / 2, y - 11, tw, 22, fill=TEAM[team], r=6, lw=2.5)
    p.text(x, y + 1, text, size, fill=TEAM_INK[team])


def water(team):
    p, sx, sy, w, h = frame('water')
    cx = sx + w / 2
    # Cabinet.
    p.rect(sx, sy + 26, w, h - 26, fill=(226, 236, 244), r=10)
    p.rect(sx + 8, sy + h - 30, w - 16, 22, fill=(204, 220, 232), r=6, lw=2)
    # Drip tray where the bottle stands.
    p.rect(cx - 36, sy + 70, 72, 12, fill=(150, 160, 170), r=4, lw=2.5)
    for i in range(6):
        p.rect(cx - 30 + i * 11, sy + 73, 6, 6, fill=(110, 120, 130), lw=0)
    # The dispenser head with its two taps.
    p.rect(cx - 34, sy + 4, 68, 30, fill=CREAM, r=6)
    for dx, col in ((-14, (70, 130, 200)), (14, RED)):
        p.rect(cx + dx - 6, sy + 32, 12, 12, fill=col, r=3, lw=2.5)
        p.rect(cx + dx - 2, sy + 42, 4, 8, fill=(140, 140, 140), lw=1.5)
    # The big jug on top, upside down.
    jug = (141, 187, 224)
    p.rect(cx - 6, sy - 4, 12, 10, fill=(70, 130, 200), lw=2.5)
    p.rect(cx - 28, sy - 66, 56, 62, fill=jug, r=16)
    p.rect(cx - 28, sy - 44, 56, 6, fill=shade(jug, 0.85), lw=0)
    p.rect(cx - 28, sy - 26, 56, 6, fill=shade(jug, 0.85), lw=0)
    glare = p.layer()
    glare.rect(cx - 20, sy - 60, 8, 46, fill=(255, 255, 255, 110), r=4, lw=0)
    p.put(glare)
    tag(p, cx, sy + h - 19, team, 'จุดกรอกน้ำ')
    p.save(f'water-{team}.webp')


def plug(team):
    p, sx, sy, w, h = frame('plug')
    cx = sx + w / 2
    wood = (196, 150, 100)
    # Legs and the table.
    for x in (sx + 6, sx + w - 16):
        p.rect(x, sy + h - 26, 10, 30, fill=(90, 70, 50), lw=2.5)
    p.rect(sx, sy + 20, w, h - 44, fill=wood, r=8)
    p.rect(sx, sy + h - 30, w, 18, fill=shade(wood, 0.8), r=6)
    # A sign on a post: this is where things charge.
    p.rect(cx - 3, sy - 22, 6, 46, fill=(110, 110, 110), lw=2)
    p.rect(cx - 30, sy - 56, 60, 36, fill=YELLOW, r=6)
    p.poly([(cx + 4, sy - 52), (cx - 10, sy - 36), (cx, sy - 36), (cx - 6, sy - 24), (cx + 10, sy - 42),
            (cx, sy - 42)], fill=INK, lw=1)
    # The power strip and its cables.
    p.rect(sx + 8, sy + 24, w - 16, 12, fill=CREAM, r=4, lw=2.5)
    for i in range(4):
        p.rect(sx + 16 + i * 19, sy + 27, 8, 6, fill=INK, r=2, lw=0)
    p.line([(sx + 4, sy + 30), (sx - 6, sy + 40), (sx - 2, sy + 60)], fill=INK, lw=3)
    p.line([(sx + 40, sy + 36), (sx + 34, sy + 50), (sx + 48, sy + 56)], fill=(60, 60, 60), lw=2.5)
    tag(p, cx, sy + h - 21, team, 'จุดชาร์จ')
    p.save(f'plug-{team}.webp')


def pack(team):
    p, sx, sy, w, h = frame('pack')
    cx = sx + w / 2
    # Folding legs.
    for x in (sx + 10, sx + w - 22):
        p.rect(x, sy + h - 24, 12, 34, fill=(70, 74, 80), r=3, lw=2.5)
    # The top, with a cloth in the team's colour hanging over the front.
    top = (233, 217, 184)
    p.rect(sx, sy, w, h - 30, fill=top, r=10)
    for i in range(1, 6):
        p.rect(sx + 4, sy + i * 13, w - 8, 1.4, fill=shade(top, 0.92), lw=0)
    p.rect(sx - 2, sy + h - 36, w + 4, 30, fill=TEAM[team], r=6)
    for i in range(9):
        p.rect(sx + 6 + i * 19, sy + h - 32, 9, 22, fill=shade(TEAM[team], 1.12), lw=0)
    p.rect(sx - 2, sy + h - 36, w + 4, 30, fill=None, r=6)
    # A paper on the table showing the bag's list.
    p.rect(sx + w - 40, sy + 8, 30, 38, fill=CREAM, r=3, lw=2)
    for i in range(4):
        p.rect(sx + w - 35, sy + 15 + i * 7, 18, 2, fill=(120, 110, 100), lw=0)
    tag(p, cx, sy + h - 21, team, 'โต๊ะแพ็กถุง', 14)
    p.save(f'pack-{team}.webp')


if __name__ == '__main__':
    os.makedirs(DEST, exist_ok=True)
    room()
    shelf()
    for t in (0, 1):
        water(t)
        plug(t)
        pack(t)
