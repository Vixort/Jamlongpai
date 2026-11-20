import * as THREE from 'three';
import type { CityData } from '../_lib/model';

// Street furniture for the 3D city: asphalt, pavements, lane markings, zebra crossings,
// raised expressway decks on piers, and trees. Pure geometry builders, no React.
//
// City coords are metres (x east, y north); three coords are (x, height, -y).

type Pt = [number, number];
type Road = CityData['roads'][number];

/** Layer heights above the ground plane, far enough apart to avoid z-fighting at a distance. */
const Y = { green: 0.05, pavement: 0.1, canal: 0.14, asphalt: 0.2, mark: 0.3 } as const;

const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
const PAVED = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified']);
const LANE_M = 3.25;

const key = (p: Pt) => `${p[0]},${p[1]}`;

/** Collects flat triangles, with UVs taken from world x/z so overlapping pieces line up. */
class Builder {
  pos: number[] = [];

  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }

  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  disc(cx: number, cy: number, y: number, r: number, seg = 12) {
    const c = new THREE.Vector3(cx, y, -cy);
    let prev = new THREE.Vector3(cx + r, y, -cy);
    for (let i = 1; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2;
      const next = new THREE.Vector3(cx + Math.cos(t) * r, y, -(cy + Math.sin(t) * r));
      this.tri(c, prev, next);
      prev = next;
    }
  }

  geometry(uvScale = 0, flat = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    if (uvScale) {
      const uv = new Float32Array((this.pos.length / 3) * 2);
      for (let i = 0, j = 0; i < this.pos.length; i += 3, j += 2) {
        uv[j] = (this.pos[i] as number) / uvScale;
        uv[j + 1] = (this.pos[i + 2] as number) / uvScale;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    if (flat) {
      const n = new Float32Array(this.pos.length);
      for (let i = 1; i < n.length; i += 3) n[i] = 1;
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    } else g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

/** A point on segment a→b at distance `along`, pushed `side` metres to the left. */
function at(a: Pt, b: Pt, along: number, side: number, y: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const dx = (b[0] - a[0]) / len;
  const dy = (b[1] - a[1]) / len;
  const x = a[0] + dx * along - dy * side;
  const z = a[1] + dy * along + dx * side;
  return new THREE.Vector3(x, y, -z);
}

/** Strip between lateral offsets s0 and s1 along one segment, heights interpolated from ya to yb. */
function strip(bld: Builder, a: Pt, b: Pt, from: number, to: number, s0: number, s1: number, ya: number, yb: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const y0 = ya + ((yb - ya) * from) / len;
  const y1 = ya + ((yb - ya) * to) / len;
  bld.quad(at(a, b, from, s0, y0), at(a, b, to, s0, y1), at(a, b, to, s1, y1), at(a, b, from, s1, y0));
}

/** Spatial hash of junction circles, so markings stop short of crossings. */
class Junctions {
  private cells = new Map<string, { x: number; y: number; r: number }[]>();
  add(x: number, y: number, r: number) {
    const k = `${Math.floor(x / 40)},${Math.floor(y / 40)}`;
    const list = this.cells.get(k) ?? [];
    list.push({ x, y, r });
    this.cells.set(k, list);
  }
  radiusAt(x: number, y: number) {
    const cx = Math.floor(x / 40);
    const cy = Math.floor(y / 40);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const c of this.cells.get(`${cx + i},${cy + j}`) ?? []) if (Math.hypot(c.x - x, c.y - y) < c.r) return c.r;
    return 0;
  }
}

const segLen = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const wayLength = (c: Pt[]) => c.reduce((sum, p, i) => (i ? sum + segLen(c[i - 1] as Pt, p) : 0), 0);

/**
 * Deck heights for every raised way, per vertex.
 *
 * OSM tags both a 15 m expressway and a 10 m bridge over a soi canal as `bridge=yes`, so the
 * level alone is not enough:
 * - expressways (motorway) stand 6 + 5 m per layer
 * - other main roads are flyovers (7 m) only when the connected run of deck is long enough to be one
 * - everything else is a canal bridge with a gentle 1 m hump
 * Then the decks are eased down to every ground road they connect to, never steeper than a real
 * ramp (6 %, 12 % for the little hump bridges), so no deck ends in a cliff.
 */
function deckHeights(roads: Road[], touch: Map<string, { ground: number[]; raised: number[] }>) {
  // Connected runs of deck: union the raised ways that share a node.
  const parent = roads.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i] as number] as number;
    return i;
  };
  for (const t of touch.values()) for (const ri of t.raised.slice(1)) parent[find(ri)] = find(t.raised[0] as number);
  const run = new Map<number, number>();
  roads.forEach((r, i) => {
    if (r.e) run.set(find(i), (run.get(find(i)) ?? 0) + wayLength(r.c));
  });
  const target = roads.map((r, i) => {
    if (!r.e) return 0;
    if (r.k === 'motorway') return 6 + r.e * 5;
    if (MAJOR.has(r.k) && (run.get(find(i)) ?? 0) >= 150) return 7 + (r.e - 1) * 5;
    return 1;
  });

  // Per node: the lowest deck target there, or 0 where a ground road joins.
  const h = new Map<string, number>();
  const edges: { a: string; b: string; len: number; grade: number }[] = [];
  roads.forEach((r, ri) => {
    if (!r.e) return;
    const grade = (target[ri] as number) >= 5 ? 0.06 : 0.12;
    r.c.forEach((p, i) => {
      const k = key(p);
      const ground = touch.get(k)?.ground.length;
      h.set(k, ground ? 0 : Math.min(h.get(k) ?? Number.POSITIVE_INFINITY, target[ri] as number));
      if (i) edges.push({ a: key(r.c[i - 1] as Pt), b: k, len: segLen(r.c[i - 1] as Pt, p), grade });
    });
  });
  // Relax until no node is higher than a neighbour plus the allowed climb (small graphs, a few passes).
  for (let pass = 0, changed = true; changed && pass < 500; pass++) {
    changed = false;
    for (const e of edges) {
      const ha = h.get(e.a) as number;
      const hb = h.get(e.b) as number;
      const climb = e.len * e.grade;
      if (hb > ha + climb + 1e-3) {
        h.set(e.b, ha + climb);
        changed = true;
      } else if (ha > hb + climb + 1e-3) {
        h.set(e.a, hb + climb);
        changed = true;
      }
    }
  }
  return roads.map((r) => r.c.map((p) => (r.e ? (h.get(key(p)) as number) : 0)));
}

/** Split raised ways into pieces of at most `step` metres, so ramps and plateaus can bend in height. */
function densify(r: Road, step = 15): { road: Road; original: boolean[] } {
  if (!r.e) return { road: r, original: r.c.map(() => true) };
  const c: Pt[] = [r.c[0] as Pt];
  const original = [true];
  for (let i = 1; i < r.c.length; i++) {
    const a = r.c[i - 1] as Pt;
    const b = r.c[i] as Pt;
    const n = Math.ceil(segLen(a, b) / step);
    for (let j = 1; j < n; j++) {
      c.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]);
      original.push(false);
    }
    c.push(b);
    original.push(true);
  }
  return { road: { ...r, c }, original };
}

export interface Streets {
  pavement: THREE.BufferGeometry;
  asphalt: THREE.BufferGeometry;
  deck: THREE.BufferGeometry;
  white: THREE.BufferGeometry;
  yellow: THREE.BufferGeometry;
  canals: THREE.BufferGeometry;
  piers: THREE.Matrix4[];
}

export function buildStreets(city: CityData): Streets {
  const dense = city.roads.map((r) => densify(r));
  const roads = dense.map((d) => d.road);

  // Which ways touch each node, split by ground and elevated.
  const touch = new Map<string, { ground: number[]; raised: number[] }>();
  roads.forEach((r, ri) => {
    for (const p of r.c) {
      const t = touch.get(key(p)) ?? { ground: [], raised: [] };
      const list = r.e ? t.raised : t.ground;
      if (!list.includes(ri)) list.push(ri);
      touch.set(key(p), t);
    }
  });

  const heights = deckHeights(roads, touch);

  // Junctions: nodes shared by two or more ways at the same level.
  const junctions = new Junctions();
  const isJunction = new Set<string>();
  for (const [k, t] of touch)
    for (const list of [t.ground, t.raised]) {
      if (list.length < 2) continue;
      const [x, y] = k.split(',').map(Number) as Pt;
      const r = Math.max(...list.map((ri) => (roads[ri] as Road).w)) / 2 + 1.5;
      junctions.add(x, y, r);
      isJunction.add(k);
    }

  const pavement = new Builder();
  const asphalt = new Builder();
  const deck = new Builder();
  const white = new Builder();
  const yellow = new Builder();
  const piers: THREE.Matrix4[] = [];

  roads.forEach((r, ri) => {
    const hs = heights[ri] as number[];
    const half = r.w / 2;
    const raised = Boolean(r.e);
    const walk = !raised && PAVED.has(r.k) ? (MAJOR.has(r.k) ? 2.5 : 1.5) : 0;

    // Surfaces, with round joins so bends and junctions have no gaps. On decks a flat disc would poke
    // through a ramp, so joins there go only where the deck is level.
    const original = (dense[ri] as { original: boolean[] }).original;
    let along = 0;
    let nextPier = 16;
    for (let i = 0; i < r.c.length; i++) {
      const p = r.c[i] as Pt;
      const h = hs[i] as number;
      const level = Math.abs((hs[i - 1] ?? h) - h) < 0.05 && Math.abs((hs[i + 1] ?? h) - h) < 0.05;
      if (!raised || (original[i] && level)) asphalt.disc(p[0], p[1], h + Y.asphalt, half);
      if (walk) pavement.disc(p[0], p[1], Y.pavement, half + walk);
      if (i === 0) continue;
      const a = r.c[i - 1] as Pt;
      const len = Math.hypot(p[0] - a[0], p[1] - a[1]);
      if (len < 0.01) continue;
      const ya = hs[i - 1] as number;
      const yb = h;
      strip(asphalt, a, p, 0, len, -half, half, ya + Y.asphalt, yb + Y.asphalt);
      if (walk) strip(pavement, a, p, 0, len, -half - walk, half + walk, Y.pavement, Y.pavement);
      if (raised) {
        // Side walls up to a parapet that grows out of the road at the foot of a ramp. Low decks sit
        // on a solid embankment down to the ground; high ones are a 1.4 m slab on piers.
        const top = (y: number) => y + Math.min(0.9, 0.2 + y);
        const bottom = (y: number) => (y > 3 ? y - 1.4 : -0.2);
        for (const s of [-half, half]) {
          const v = [
            at(a, p, 0, s, bottom(ya)),
            at(a, p, len, s, bottom(yb)),
            at(a, p, len, s, top(yb)),
            at(a, p, 0, s, top(ya)),
          ] as const;
          deck.quad(v[0], v[1], v[2], v[3]);
        }
        strip(deck, a, p, 0, len, -half, half, bottom(ya), bottom(yb));
        // Piers every ~32 m along the way, where the slab is high enough to stand on them.
        for (; nextPier < along + len; nextPier += 32) {
          const d = nextPier - along;
          const y = bottom(ya + ((yb - ya) * d) / len);
          if (y < 2) continue;
          const c = at(a, p, d, 0, 0);
          const m = new THREE.Matrix4().compose(
            new THREE.Vector3(c.x, y / 2, c.z),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(p[1] - a[1], p[0] - a[0])),
            new THREE.Vector3(2.2, y, r.w > 14 ? r.w * 0.55 : 2.2),
          );
          piers.push(m);
        }
        along += len;
      }
    }

    // Lane markings, only on roads wide enough to have lanes.
    if (r.k === 'service' || r.w < 7) return;
    const oneway = Boolean(r.o);
    const lanes = Math.max(1, Math.round((r.w - (oneway ? 1.5 : 2)) / LANE_M));
    const lines: { s: number; dashed: boolean; b: Builder; wd: number }[] = [];
    const edge = half - 0.6;
    if (MAJOR.has(r.k)) {
      lines.push({ s: -edge, dashed: false, b: white, wd: 0.2 });
      lines.push({ s: edge, dashed: false, b: white, wd: 0.2 });
    }
    if (oneway) {
      for (let l = 1; l < lanes; l++)
        lines.push({ s: -edge + ((2 * edge) / lanes) * l, dashed: true, b: white, wd: 0.15 });
    } else {
      // Thai two-way roads: a yellow centre line (double on main roads), white dashes between lanes.
      if (MAJOR.has(r.k)) {
        lines.push({ s: -0.2, dashed: false, b: yellow, wd: 0.15 });
        lines.push({ s: 0.2, dashed: false, b: yellow, wd: 0.15 });
      } else lines.push({ s: 0, dashed: true, b: yellow, wd: 0.15 });
      const per = Math.max(1, Math.floor(lanes / 2));
      for (let l = 1; l < per; l++) {
        const s = (edge / per) * l;
        lines.push({ s, dashed: true, b: white, wd: 0.15 }, { s: -s, dashed: true, b: white, wd: 0.15 });
      }
    }

    // Walk the line in 3 m pieces (3 on, 6 off for dashes), skipping junction circles.
    let run = 0;
    for (let i = 1; i < r.c.length; i++) {
      const a = r.c[i - 1] as Pt;
      const b = r.c[i] as Pt;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ya = (hs[i - 1] as number) + Y.mark;
      const yb = (hs[i] as number) + Y.mark;
      for (let d = 0; d < len; d += 3) {
        const e = Math.min(len, d + 3);
        const mid = at(a, b, (d + e) / 2, 0, 0);
        const inJunction = !raised && junctions.radiusAt(mid.x, -mid.z) > 0;
        const on = Math.floor((run + d) / 3) % 3 === 0;
        if (inJunction) continue;
        for (const ln of lines) {
          if (ln.dashed && !on) continue;
          strip(ln.b, a, b, d, e, ln.s - ln.wd / 2, ln.s + ln.wd / 2, ya, yb);
        }
      }
      run += len;
    }

    // Zebra crossings where a ground-level main road leaves a junction.
    if (raised || !MAJOR.has(r.k)) return;
    for (let i = 0; i < r.c.length; i++) {
      const p = r.c[i] as Pt;
      if (!isJunction.has(key(p))) continue;
      const jr = junctions.radiusAt(p[0], p[1]);
      for (const ni of [i - 1, i + 1]) {
        const q = r.c[ni];
        if (!q) continue;
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const d0 = jr + 0.5;
        if (len < d0 + 8) continue;
        for (let s = -edge + 0.4; s < edge - 0.3; s += 1.2)
          strip(white, p, q, d0, d0 + 3.5, s, s + 0.6, Y.mark, Y.mark);
      }
    }
  });

  // Canals: muddy water ribbons with round joins.
  const canals = new Builder();
  for (const w of city.water) {
    if (!w.c) continue;
    const half = (w.w ?? 6) / 2;
    w.c.forEach((p, i) => {
      canals.disc(p[0], p[1], Y.canal, half);
      const a = w.c?.[i - 1];
      if (!a) return;
      const len = Math.hypot(p[0] - a[0], p[1] - a[1]);
      if (len > 0.01) strip(canals, a, p, 0, len, -half, half, Y.canal, Y.canal);
    });
  }

  return {
    pavement: pavement.geometry(10),
    asphalt: asphalt.geometry(14),
    deck: deck.geometry(0, false),
    white: white.geometry(),
    yellow: yellow.geometry(),
    canals: canals.geometry(),
    piers,
  };
}

// ---------------------------------------------------------------------------------------------
// Trees

function inPolygon(x: number, y: number, p: Pt[]) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i] as Pt;
    const [xj, yj] = p[j] as Pt;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export interface Tree {
  x: number;
  y: number;
  r: number;
  shade: number;
}

/** Point-in-any-building test, with footprints bucketed by 25 m cells. */
export function buildingTester(city: CityData) {
  const CELL = 25;
  const grid = new Map<string, Pt[][]>();
  for (const b of city.buildings) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [x, y] of b.p) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++)
      for (let gy = Math.floor(y0 / CELL); gy <= Math.floor(y1 / CELL); gy++) {
        const k = `${gx},${gy}`;
        const list = grid.get(k) ?? [];
        list.push(b.p);
        grid.set(k, list);
      }
  }
  return (x: number, y: number) =>
    (grid.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []).some((p) => inPolygon(x, y, p));
}

/** Trees filling parks and lining main roads, kept clear of buildings and carriageways. */
export function buildTrees(city: CityData, max = 5000): Tree[] {
  let seed = 23;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const onBuilding = buildingTester(city);

  const half = city.sizeM / 2;
  const trees: Tree[] = [];
  const add = (x: number, y: number, r: number) => {
    if (trees.length >= max || Math.abs(x) > half || Math.abs(y) > half || onBuilding(x, y)) return;
    trees.push({ x, y, r, shade: rnd() });
  };

  for (const g of city.green ?? []) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [x, y] of g.p) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    for (let x = x0; x < x1; x += 9)
      for (let y = y0; y < y1; y += 9) {
        const px = x + rnd() * 7;
        const py = y + rnd() * 7;
        if (rnd() < 0.7 && inPolygon(px, py, g.p)) add(px, py, 2.4 + rnd() * 2.2);
      }
  }

  // Street trees on the pavement of ground-level main roads.
  for (const r of city.roads) {
    if (r.e || !PAVED.has(r.k) || !MAJOR.has(r.k)) continue;
    const off = r.w / 2 + 1.3;
    for (let i = 1; i < r.c.length; i++) {
      const a = r.c[i - 1] as Pt;
      const b = r.c[i] as Pt;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 10; d < len - 10; d += 14)
        for (const s of [-off, off]) {
          if (rnd() < 0.25) continue;
          const v = at(a, b, d, s, 0);
          add(v.x, -v.z, 1.8 + rnd() * 1.2);
        }
    }
  }
  return trees;
}

/** Grey-scale asphalt / concrete grain, tinted by the material colour. */
export function grainTexture(seed0: number, patches: boolean) {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
  let seed = seed0;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = '#E8E8E8';
  ctx.fillRect(0, 0, size, size);
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 232 + (rnd() - 0.5) * 40;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  if (patches)
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = `rgba(${rnd() > 0.5 ? '60,60,60' : '230,230,230'},${0.06 + rnd() * 0.08})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * size, rnd() * size, 10 + rnd() * 40, 6 + rnd() * 24, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Ground between streets and buildings: Bangkok plots are mostly concrete yards and car parks with
 * worn grass, bare earth and tree shade, not a uniform grey. Painted in full colour (use a white
 * material) over a 64 m tile.
 */
export function groundTexture(seed0 = 7) {
  const size = 512; // 8 px per metre over 64 m
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
  let seed = seed0;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const blob = (x: number, y: number, rx: number, ry: number, fill: string) => {
    // draw at the 9 wrapped positions so the tile repeats seamlessly
    for (const dx of [-size, 0, size])
      for (const dy of [-size, 0, size]) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.ellipse(x + dx, y + dy, rx, ry, (x * 7) % Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
  };

  // Concrete yards: warm light grey slabs, 4 m square, each a slightly different shade.
  const slab = 32;
  for (let y = 0; y < size; y += slab)
    for (let x = 0; x < size; x += slab) {
      const v = 160 + rnd() * 18;
      ctx.fillStyle = `rgb(${v + 6},${v + 2},${v - 6})`;
      ctx.fillRect(x, y, slab, slab);
    }
  ctx.strokeStyle = 'rgba(90,85,75,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += slab) {
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, size);
    ctx.moveTo(0, i + 0.5);
    ctx.lineTo(size, i + 0.5);
    ctx.stroke();
  }
  // Worn grass and bare earth: ragged clusters of small tufts, denser in the middle, never a clean disc.
  for (let i = 0; i < 6; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 40 + rnd() * 60;
    const earth = rnd() < 0.3;
    for (let k = 0; k < 160; k++) {
      const a = rnd() * Math.PI * 2;
      const d = r * Math.sqrt(rnd()) * (0.6 + 0.4 * Math.sin(a * 3 + i));
      const tone = earth
        ? `rgba(${140 + rnd() * 20},${120 + rnd() * 16},${92 + rnd() * 12},${0.25 + rnd() * 0.3})`
        : `rgba(${88 + rnd() * 40},${116 + rnd() * 36},${62 + rnd() * 24},${0.25 + rnd() * 0.35})`;
      blob(x + Math.cos(a) * d * 1.4, y + Math.sin(a) * d, 2 + rnd() * 6, 2 + rnd() * 4, tone);
    }
  }
  // Oil stains and wear on the concrete.
  for (let i = 0; i < 40; i++)
    blob(rnd() * size, rnd() * size, 4 + rnd() * 14, 3 + rnd() * 8, `rgba(70,66,60,${0.05 + rnd() * 0.08})`);
  // Fine grain.
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 14;
    img.data[i] = (img.data[i] as number) + n;
    img.data[i + 1] = (img.data[i + 1] as number) + n;
    img.data[i + 2] = (img.data[i + 2] as number) + n;
  }
  ctx.putImageData(img, 0, 0);

  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
