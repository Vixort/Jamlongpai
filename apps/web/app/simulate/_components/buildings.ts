import * as THREE from 'three';
import type { CityData } from '../_lib/model';

// Procedural Bangkok buildings: each OSM footprint gets a style (shophouse row, house, condo,
// glass tower, temple…) and is built from simple rules — a ground floor band, upper floors,
// and a flat, hipped or tiered Thai roof. Textures are painted on canvases at runtime.
//
// City coords are metres (x east, y north); three coords are (x, height, -y).

type Pt = [number, number];
type Building = CityData['buildings'][number];

export type Style = 'generic' | 'shophouse' | 'house' | 'condo' | 'glass' | 'civic' | 'industry' | 'temple';

const MATS = [
  'generic',
  'shopGround',
  'shopUpper',
  'house',
  'condo',
  'glass',
  'industry',
  'templeWall',
  'tile',
  'roofFlat',
  'plain',
] as const;
type Mat = (typeof MATS)[number];

/** Metres covered by one texture cell (bay × storey); every texture is an 8 × 8 grid, except the 8 × 1 shop front. */
const CELL_M: Record<Mat, { u: number; v: number; rows: number }> = {
  generic: { u: 4, v: 3.2, rows: 8 },
  shopGround: { u: 4, v: 3.6, rows: 1 },
  shopUpper: { u: 4, v: 3.2, rows: 8 },
  house: { u: 4, v: 3, rows: 8 },
  condo: { u: 4, v: 3, rows: 8 },
  glass: { u: 3, v: 3.6, rows: 8 },
  industry: { u: 4, v: 4, rows: 8 },
  templeWall: { u: 4, v: 4, rows: 8 },
  tile: { u: 1, v: 1, rows: 8 },
  roofFlat: { u: 2, v: 2, rows: 8 },
  plain: { u: 1, v: 1, rows: 8 },
};

const GROUND_FLOOR = 3.6;

// ---------------------------------------------------------------------------------------------
// Style choice

function rand(i: number, salt = 0) {
  return ((((i + 1) * 2654435761) ^ (salt * 40503)) >>> 0) / 4294967296;
}

/** Minimum-area bounding rectangle: centre, long-axis unit vector, length and width. */
export function orientedBox(p: Pt[]) {
  let best = { area: Infinity, cx: 0, cy: 0, ux: 1, uy: 0, L: 0, W: 0 };
  for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i] as Pt;
    const [bx, by] = p[(i + 1) % p.length] as Pt;
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1e-6) continue;
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    let u0 = Infinity;
    let u1 = -Infinity;
    let v0 = Infinity;
    let v1 = -Infinity;
    for (const [x, y] of p) {
      const u = x * ux + y * uy;
      const v = -x * uy + y * ux;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < best.area) {
      const cu = (u0 + u1) / 2;
      const cv = (v0 + v1) / 2;
      const long = u1 - u0 >= v1 - v0;
      best = {
        area,
        cx: cu * ux - cv * uy,
        cy: cu * uy + cv * ux,
        ux: long ? ux : -uy,
        uy: long ? uy : ux,
        L: Math.max(u1 - u0, v1 - v0),
        W: Math.min(u1 - u0, v1 - v0),
      };
    }
  }
  return best;
}

function polygonArea(p: Pt[]) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i] as Pt;
    const [x2, y2] = p[(i + 1) % p.length] as Pt;
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

export function styleOf(b: Building, i: number): Style {
  const box = orientedBox(b.p);
  const area = Math.abs(polygonArea(b.p));
  const r = rand(i, 1);
  switch (b.u) {
    case 'temple':
      return 'temple';
    case 'home':
      return b.h <= 10 ? 'house' : b.h >= 24 ? 'condo' : 'shophouse';
    case 'shop':
      return b.h > 18 || area > 2500 ? 'glass' : 'shophouse';
    case 'office':
      return b.h >= 18 ? 'glass' : 'generic';
    case 'civic':
      return 'civic';
    case 'industry':
      return 'industry';
  }
  if (b.h >= 30) return r < 0.6 ? 'condo' : 'glass';
  if (area > 3000 && b.h < 14) return r < 0.5 ? 'industry' : 'glass';
  // Bangkok's untagged low-rise is mostly shophouse rows: long, narrow-fronted blocks.
  if (b.h >= 6 && b.h <= 20 && (box.L / Math.max(1, box.W) > 1.8 || box.W <= 14)) return 'shophouse';
  if (b.h < 8 && area < 350) return 'house';
  return b.h < 16 && r < 0.5 ? 'shophouse' : 'generic';
}

// ---------------------------------------------------------------------------------------------
// Colours

const PALETTE: Record<Style, string[]> = {
  shophouse: ['#F1E6CF', '#EED9A8', '#E9C3A7', '#CFE3D6', '#CADDEA', '#E4E0D8', '#F2D1B8', '#D8D0E6'],
  house: ['#F4EEE2', '#F1E2BF', '#E7D6C3', '#DCE6DA'],
  condo: ['#F2F1EC', '#E6E3DA', '#DCD7CC', '#E9E4D6'],
  glass: ['#C8DCE6', '#BFD3D8', '#D2DDE3'],
  generic: ['#E5DED0', '#D9D3C6', '#E8E1CF', '#CCD5D0', '#DCCFC0'],
  civic: ['#F0E9D2', '#EDE6DA', '#F2DFC0'],
  industry: ['#BFC4C6', '#AEB6B8', '#C9C3B6'],
  temple: ['#F7F4EC'],
};
const HOUSE_ROOFS = ['#B4573A', '#9C4A34', '#5F6468', '#3F6E73', '#7A4A35', '#A8653F'];
const FLAT_ROOFS = ['#A9A79F', '#9FA09B', '#B3AFA5', '#8E9894', '#7FA0A3'];

function pickColor(list: string[], r: number, out: THREE.Color) {
  return out.set(list[Math.floor(r * list.length) % list.length] as string);
}

// ---------------------------------------------------------------------------------------------
// Geometry

type V = { p: THREE.Vector3; u: number; v: number; c: THREE.Color };

class Batches {
  data = new Map<Mat, { pos: number[]; nor: number[]; uv: number[]; col: number[] }>();
  private n = new THREE.Vector3();
  private e = new THREE.Vector3();

  /** Adds a triangle, flipped if needed so its normal points along `out`. */
  tri(mat: Mat, a: V, b: V, c: V, out: THREE.Vector3) {
    const n = this.n.subVectors(b.p, a.p).cross(this.e.subVectors(c.p, a.p));
    if (n.lengthSq() < 1e-8) return;
    n.normalize();
    const flip = n.dot(out) < 0;
    if (flip) n.negate();
    const d = this.data.get(mat) ?? { pos: [], nor: [], uv: [], col: [] };
    this.data.set(mat, d);
    for (const v of flip ? [a, c, b] : [a, b, c]) {
      d.pos.push(v.p.x, v.p.y, v.p.z);
      d.nor.push(n.x, n.y, n.z);
      d.uv.push(v.u, v.v);
      d.col.push(v.c.r, v.c.g, v.c.b);
    }
  }

  quad(mat: Mat, a: V, b: V, c: V, d: V, out: THREE.Vector3) {
    this.tri(mat, a, b, c, out);
    this.tri(mat, a, c, d, out);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    let verts = 0;
    for (const d of this.data.values()) verts += d.pos.length / 3;
    const pos = new Float32Array(verts * 3);
    const nor = new Float32Array(verts * 3);
    const uv = new Float32Array(verts * 2);
    const col = new Float32Array(verts * 3);
    let at = 0;
    MATS.forEach((m, mi) => {
      const d = this.data.get(m);
      if (!d) return;
      const n = d.pos.length / 3;
      // Typed-array copies: spreading ~10⁶ numbers into push() overflows the call stack.
      pos.set(d.pos, at * 3);
      nor.set(d.nor, at * 3);
      uv.set(d.uv, at * 2);
      col.set(d.col, at * 3);
      g.addGroup(at, n, mi);
      at += n;
    });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

const v3 = (x: number, y: number, h: number) => new THREE.Vector3(x, h, -y);
const UP = new THREE.Vector3(0, 1, 0);

/** Walls of footprint `p` between heights y0 and y1, textured with `mat` from height `base`. */
function walls(
  out: Batches,
  mat: Mat,
  p: Pt[],
  ccw: boolean,
  y0: number,
  y1: number,
  base: number,
  color: THREE.Color,
  shade: (y: number) => number,
) {
  const cell = CELL_M[mat];
  const tu = cell.u * 8;
  const tv = cell.v * cell.rows;
  const normal = new THREE.Vector3();
  const c0 = color.clone().multiplyScalar(shade(y0));
  const c1 = color.clone().multiplyScalar(shade(y1));
  let run = 0;
  for (let i = 0; i < p.length; i++) {
    const [ax, ay] = p[i] as Pt;
    const [bx, by] = p[(i + 1) % p.length] as Pt;
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1e-3) continue;
    const ox = ccw ? by - ay : ay - by;
    const oy = ccw ? ax - bx : bx - ax;
    normal.set(ox, 0, -oy).normalize();
    // Snap each wall to whole bays so windows never get cut in half at corners.
    const bays = Math.max(1, Math.round(len / cell.u));
    const u0 = run / tu;
    const u1 = (run + bays * cell.u) / tu;
    run += bays * cell.u;
    const v0 = (y0 - base) / tv;
    const v1 = (y1 - base) / tv;
    out.quad(
      mat,
      { p: v3(ax, ay, y0), u: u0, v: v0, c: c0 },
      { p: v3(bx, by, y0), u: u1, v: v0, c: c0 },
      { p: v3(bx, by, y1), u: u1, v: v1, c: c1 },
      { p: v3(ax, ay, y1), u: u0, v: v1, c: c1 },
      normal,
    );
  }
}

/** Flat roof (or a cap under a pitched roof) at height y. */
function flatRoof(out: Batches, mat: Mat, p: Pt[], y: number, color: THREE.Color) {
  const cell = CELL_M[mat];
  const contour = p.map(([x, yy]) => new THREE.Vector2(x, yy));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const v = (q: number): V => {
      const [x, yy] = p[q] as Pt;
      return { p: v3(x, yy, y), u: x / (cell.u * 8), v: yy / (cell.v * 8), c: color };
    };
    out.tri(mat, v(i as number), v(j as number), v(k as number), UP);
  }
}

type Box = ReturnType<typeof orientedBox>;

/**
 * Hipped roof over the oriented box (expanded by `over`), or a gable when `gable` is set.
 * Returns the ridge height.
 */
function pitchedRoof(
  out: Batches,
  box: Box,
  eave: number,
  pitch: number,
  over: number,
  color: THREE.Color,
  gable: boolean,
  gableColor: THREE.Color,
  length = box.L,
) {
  const { cx, cy, ux, uy } = box;
  const hl = length / 2 + over;
  const hw = box.W / 2 + over;
  const rise = hw * Math.tan(pitch);
  const ridge = eave + rise;
  const inset = gable ? 0 : Math.min(hw, hl);
  const at = (a: number, b: number) => [cx + ux * a - uy * b, cy + uy * a + ux * b] as Pt;
  const slope = 1 / Math.sin(pitch);
  const P = (a: number, b: number, h: number): V => {
    const [x, y] = at(a, b);
    // Tile rows run parallel to the eaves: u along the ridge, v down the slope.
    return { p: v3(x, y, h), u: a / 8, v: ((ridge - h) * slope) / 8, c: color };
  };
  const Pe = (a: number, b: number, h: number): V => {
    const [x, y] = at(a, b);
    return { p: v3(x, y, h), u: b / 8, v: ((ridge - h) * slope) / 8, c: color };
  };
  const r0 = -hl + inset;
  const r1 = hl - inset;
  const side = (s: number) => {
    const [ox, oy] = [-uy * s, ux * s];
    const n = new THREE.Vector3(ox, 1 / Math.tan(pitch), -oy).normalize();
    out.quad('tile', P(-hl, s * hw, eave), P(hl, s * hw, eave), P(r1, 0, ridge), P(r0, 0, ridge), n);
  };
  side(1);
  side(-1);
  for (const s of [-1, 1]) {
    const n = new THREE.Vector3(ux * s, 0, -uy * s);
    if (gable) {
      // Triangular gable end, flush with the roof edge.
      const g = (b: number, h: number): V => {
        const [x, y] = at(s * hl, b);
        return { p: v3(x, y, h), u: 0, v: 0, c: gableColor };
      };
      out.tri('plain', g(-hw, eave), g(hw, eave), g(0, ridge), n);
    } else {
      n.y = 1 / Math.tan(pitch);
      out.tri('tile', Pe(s * hl, -hw, eave), Pe(s * hl, hw, eave), Pe(s * (hl - inset), 0, ridge), n.normalize());
    }
  }
  return ridge;
}

export interface RoofItem {
  m: THREE.Matrix4;
  c: THREE.Color;
}

export function buildBuildings(city: CityData) {
  const out = new Batches();
  const clutter: RoofItem[] = [];
  const color = new THREE.Color();
  const roofColor = new THREE.Color();
  const tmp = new THREE.Color();
  const white = new THREE.Color('#FFFFFF');
  const gold = new THREE.Color('#D9A93A');

  city.buildings.forEach((b, i) => {
    const p = b.p;
    if (p.length < 3) return;
    const style = styleOf(b, i);
    const area = polygonArea(p);
    const ccw = area > 0;
    const box = orientedBox(p);
    const rectangular = Math.abs(area) / Math.max(1, box.L * box.W) > 0.82 && p.length <= 10;
    pickColor(PALETTE[style], rand(i, 2), color).multiplyScalar(0.94 + rand(i, 3) * 0.1);
    const h = Math.max(3, b.h);
    // Darker near the street, a cheap stand-in for ambient occlusion.
    const shade = (y: number) => 0.62 + 0.38 * Math.min(1, y / Math.max(4, Math.min(h, 14)));

    if (style === 'temple' && rectangular) {
      const eave = Math.max(4, h * 0.42);
      walls(out, 'templeWall', p, ccw, 0, eave, 0, color, shade);
      flatRoof(out, 'plain', p, eave, color);
      // Two overlapping tiers: a green-edged lower roof and a steeper orange upper roof.
      const lower = roofColor.set('#2F7A5A');
      pitchedRoof(out, box, eave, 0.9, 1.2, lower, true, gold);
      const upper = tmp.set('#D0602F');
      pitchedRoof(out, box, eave + 1.6, 0.95, 0.4, upper, true, gold, box.L * 0.72);
      return;
    }

    if (style === 'house' && rectangular && box.W > 4) {
      const pitch = 0.5;
      const eave = Math.max(3, Math.min(h, 8) - box.W * 0.25);
      walls(out, 'house', p, ccw, 0, eave, 0, color, shade);
      flatRoof(out, 'plain', p, eave, color);
      pickColor(HOUSE_ROOFS, rand(i, 4), roofColor);
      pitchedRoof(out, box, eave, pitch, 0.7, roofColor, false, roofColor);
      return;
    }

    if (style === 'shophouse' && h > GROUND_FLOOR + 1) {
      // Shop front: lighter so the sign boards keep their colours.
      tmp.copy(color).lerp(white, 0.55);
      walls(out, 'shopGround', p, ccw, 0, GROUND_FLOOR, 0, tmp, () => 1);
      walls(out, 'shopUpper', p, ccw, GROUND_FLOOR, h, GROUND_FLOOR, color, shade);
    } else {
      const mat: Mat =
        style === 'condo'
          ? 'condo'
          : style === 'glass'
            ? 'glass'
            : style === 'industry'
              ? 'industry'
              : style === 'house'
                ? 'house'
                : style === 'temple'
                  ? 'templeWall'
                  : 'generic';
      walls(out, mat, p, ccw, 0, h, 0, color, shade);
    }
    pickColor(FLAT_ROOFS, rand(i, 5), roofColor);
    flatRoof(out, 'roofFlat', p, h, roofColor);

    // Rooftop clutter: water tanks, AC units and lift rooms.
    if (Math.abs(area) < 40) return;
    const count = style === 'shophouse' ? Math.min(6, Math.round(box.L / 8)) : h > 25 ? 3 : 1;
    for (let k = 0; k < count; k++) {
      const a = (rand(i, 10 + k) - 0.5) * box.L * 0.8;
      const c = (rand(i, 30 + k) - 0.5) * box.W * 0.7;
      const x = box.cx + box.ux * a - box.uy * c;
      const y = box.cy + box.uy * a + box.ux * c;
      const tower = h > 25 && k === 0;
      const sx = tower ? Math.min(8, box.W * 0.4) : 1.2 + rand(i, 50 + k) * 1.4;
      const sz = tower ? Math.min(6, box.W * 0.3) : 1.2 + rand(i, 70 + k) * 1.2;
      const sy = tower ? 4 : 1 + rand(i, 90 + k) * 1.4;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(x, h + sy / 2, -y),
        new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(box.uy, box.ux)),
        new THREE.Vector3(sx, sy, sz),
      );
      const tank = !tower && rand(i, 110 + k) < 0.4;
      clutter.push({
        m,
        c: new THREE.Color(tower ? '#CFCBC2' : tank ? (rand(i, 120 + k) < 0.5 ? '#3E78B5' : '#D8D4C8') : '#B9BCBC'),
      });
    }
  });

  return { geometry: out.geometry(), clutter };
}

// ---------------------------------------------------------------------------------------------
// Textures

type Paint = (ctx: CanvasRenderingContext2D, glow: CanvasRenderingContext2D, rnd: () => number, cell: number) => void;

function canvas(w: number, h: number, fill: string) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, w, h);
  return [cv, ctx] as const;
}

function toTexture(cv: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Paints an 8 × rows grid of cells; canvas y runs down, so row 0 (ground level) is drawn at the bottom. */
function paint(rows: number, painter: Paint, wall = '#FFFFFF') {
  const cell = 64;
  const [cv, ctx] = canvas(8 * cell, rows * cell, wall);
  const [gcv, glow] = canvas(8 * cell, rows * cell, '#000000');
  let seed = 7 + rows * 13 + painter.length;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  painter(ctx, glow, rnd, cell);
  return { map: toTexture(cv), glow: toTexture(gcv) };
}

const LIT = ['#FFC774', '#FFE2A8', '#FFD08A'];

function windowCell(
  ctx: CanvasRenderingContext2D,
  glow: CanvasRenderingContext2D,
  rnd: () => number,
  x: number,
  y: number,
  w: number,
  h: number,
  glass: string,
  litChance: number,
) {
  ctx.fillStyle = glass;
  ctx.fillRect(x, y, w, h);
  if (rnd() < litChance) {
    glow.fillStyle = LIT[Math.floor(rnd() * LIT.length)] as string;
    glow.fillRect(x, y, w, h);
  }
}

const painters: Partial<Record<Mat, () => { map: THREE.Texture; glow: THREE.Texture }>> = {
  generic: () =>
    paint(8, (ctx, glow, rnd, c) => {
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < 8; k++) {
          const x = k * c;
          const y = r * c;
          ctx.fillStyle = '#D9D5CE';
          ctx.fillRect(x, y + c - 5, c, 5);
          windowCell(ctx, glow, rnd, x + 13, y + 15, c - 26, c - 28, rnd() > 0.5 ? '#4E6478' : '#5B7187', 0.25);
          ctx.fillStyle = '#EDEAE4';
          ctx.fillRect(x + 11, y + c - 13, c - 22, 3);
        }
    }),
  // Thai shophouse fronts: roller shutters, open shops and colourful sign boards.
  shopGround: () =>
    paint(1, (ctx, glow, rnd, c) => {
      const signs = ['#C8352B', '#1F5FA8', '#E9B12D', '#2E8B57', '#D9662B', '#7A3E9D', '#F2F0EA'];
      for (let k = 0; k < 8; k++) {
        const x = k * c;
        // Sign band along the top of the bay.
        ctx.fillStyle = signs[Math.floor(rnd() * signs.length)] as string;
        ctx.fillRect(x + 2, 4, c - 4, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(x + 10, 9, (c - 20) * (0.4 + rnd() * 0.5), 4);
        if (rnd() < 0.55) {
          // Rolled-down shutter.
          ctx.fillStyle = '#B9BCBE';
          ctx.fillRect(x + 4, 20, c - 8, c - 20);
          ctx.fillStyle = '#9EA2A5';
          for (let s = 22; s < c; s += 4) ctx.fillRect(x + 4, s, c - 8, 1);
        } else {
          // Open shop: dark interior, warm light.
          ctx.fillStyle = '#3B3530';
          ctx.fillRect(x + 4, 20, c - 8, c - 20);
          glow.fillStyle = LIT[Math.floor(rnd() * LIT.length)] as string;
          glow.fillRect(x + 6, 22, c - 12, c - 24);
          ctx.fillStyle = '#7C6A55';
          ctx.fillRect(x + 8, c - 14, c - 16, 10);
        }
        ctx.fillStyle = '#D8D3CB';
        ctx.fillRect(x, 18, 2, c);
      }
    }),
  shopUpper: () =>
    paint(8, (ctx, glow, rnd, c) => {
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < 8; k++) {
          const x = k * c;
          const y = r * c;
          // Party wall between units, floor ledge.
          ctx.fillStyle = '#D6D0C6';
          ctx.fillRect(x, y, 3, c);
          ctx.fillRect(x, y + c - 6, c, 6);
          windowCell(ctx, glow, rnd, x + 9, y + 12, c - 18, c - 26, '#56687A', 0.22);
          // Steel window grille.
          ctx.fillStyle = 'rgba(70,70,70,0.65)';
          for (let g = x + 13; g < x + c - 9; g += 6) ctx.fillRect(g, y + 12, 1, c - 26);
          ctx.fillRect(x + 9, y + 24, c - 18, 1);
          // The odd air-conditioner box.
          if (rnd() < 0.3) {
            ctx.fillStyle = '#ECECEA';
            ctx.fillRect(x + c - 20, y + c - 22, 14, 10);
          }
        }
    }),
  house: () =>
    paint(8, (ctx, glow, rnd, c) => {
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < 8; k++) {
          const x = k * c;
          const y = r * c;
          if (rnd() < 0.6) {
            windowCell(ctx, glow, rnd, x + 18, y + 18, c - 36, c - 32, '#5A6B76', 0.3);
            ctx.fillStyle = '#8B6A4E';
            ctx.fillRect(x + 12, y + 18, 5, c - 32);
            ctx.fillRect(x + c - 17, y + 18, 5, c - 32);
          }
        }
    }),
  condo: () =>
    paint(8, (ctx, glow, rnd, c) => {
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < 8; k++) {
          const x = k * c;
          const y = r * c;
          // Full-height glass doors behind a balcony slab and railing.
          windowCell(ctx, glow, rnd, x + 4, y + 6, c - 8, c - 20, rnd() > 0.5 ? '#5E7A90' : '#6C879B', 0.25);
          ctx.fillStyle = '#F4F3EF';
          ctx.fillRect(x, y + c - 14, c, 8);
          ctx.fillStyle = 'rgba(80,90,100,0.55)';
          ctx.fillRect(x, y + c - 24, c, 2);
          for (let g = x + 2; g < x + c; g += 5) ctx.fillRect(g, y + c - 24, 1, 10);
          ctx.fillStyle = '#E3E0D8';
          ctx.fillRect(x, y, 3, c);
        }
    }),
  glass: () =>
    paint(8, (ctx, glow, rnd, c) => {
      // Curtain wall: one smooth sky-reflection gradient, thin mullions, spandrel bands at each floor.
      const g = ctx.createLinearGradient(0, 0, 8 * c, 8 * c);
      g.addColorStop(0, '#7FA6BE');
      g.addColorStop(0.5, '#5E86A0');
      g.addColorStop(1, '#86AEC2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 8 * c, 8 * c);
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < 8; k++) {
          const x = k * c;
          const y = r * c;
          ctx.fillStyle = `rgba(255,255,255,${rnd() * 0.06})`;
          ctx.fillRect(x, y, c, c);
          if (rnd() < 0.12) {
            glow.fillStyle = 'rgba(255,214,150,0.55)';
            glow.fillRect(x + 3, y + 3, c - 6, c - 14);
          }
          ctx.fillStyle = '#4C6475';
          ctx.fillRect(x, y + c - 9, c, 9);
          ctx.fillStyle = '#B9C4CA';
          ctx.fillRect(x, y, 2, c);
          ctx.fillRect(x + c / 2, y, 1, c - 9);
        }
    }),
  industry: () =>
    paint(8, (ctx, _glow, rnd, c) => {
      for (let x = 0; x < 8 * c; x += 6) {
        ctx.fillStyle = rnd() > 0.5 ? '#E6E6E4' : '#D2D4D3';
        ctx.fillRect(x, 0, 3, 8 * c);
      }
      for (let r = 0; r < 8; r += 2) {
        ctx.fillStyle = '#9EA4A6';
        ctx.fillRect(0, r * c + c - 4, 8 * c, 4);
      }
    }),
  templeWall: () =>
    paint(8, (ctx, glow, rnd, c) => {
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < 8; k++) {
          const x = k * c;
          const y = r * c;
          if (r === 7) {
            // Base plinth.
            ctx.fillStyle = '#E2DCCD';
            ctx.fillRect(x, y + c - 12, c, 12);
          }
          // Tall red shutters with gold frames.
          ctx.fillStyle = '#C9A13B';
          ctx.fillRect(x + 18, y + 8, c - 36, c - 14);
          windowCell(ctx, glow, rnd, x + 21, y + 11, c - 42, c - 20, '#A3322A', 0.15);
        }
    }),
  tile: () =>
    paint(
      8,
      (ctx, _glow, rnd, c) => {
        for (let y = 0; y < 8 * c; y += 8) {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(0, y + 6, 8 * c, 2);
          for (let x = (y / 8) % 2 ? 0 : 6; x < 8 * c; x += 12) {
            ctx.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.08})`;
            ctx.fillRect(x, y, 1, 6);
          }
        }
      },
      '#F0F0F0',
    ),
  roofFlat: () =>
    paint(
      8,
      (ctx, _glow, rnd) => {
        for (let i = 0; i < 260; i++) {
          ctx.fillStyle = `rgba(${rnd() > 0.5 ? '0,0,0' : '255,255,255'},${0.04 + rnd() * 0.07})`;
          ctx.beginPath();
          ctx.ellipse(rnd() * 512, rnd() * 512, 4 + rnd() * 30, 3 + rnd() * 16, rnd() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      '#ECECEC',
    ),
};

/** One material per facade kind, in the same order as the geometry's groups. */
export function buildingMaterials(glowStrength: number) {
  return MATS.map((m) => {
    const t = painters[m]?.();
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: t?.map ?? null,
      emissiveMap: t?.glow ?? null,
      emissive: t ? new THREE.Color('#FFFFFF') : new THREE.Color('#000000'),
      emissiveIntensity: t ? glowStrength : 0,
      roughness: m === 'glass' ? 0.35 : m === 'tile' ? 0.7 : 0.85,
      metalness: m === 'glass' ? 0.2 : 0,
    });
  });
}
