import type { LoadedPlace } from './model';

type Pt = [number, number];

/** A place's height grid with helpers. Local metres: x east, y north; row 0 is the south edge. */
export interface Ground {
  n: number;
  cell: number;
  /** World x, y of the south-west corner. */
  x0: number;
  y0: number;
  elev: Float32Array;
}

export function groundOf(place: LoadedPlace): Ground {
  const { meta, elevation } = place;
  return { n: meta.width, cell: meta.cellSize, x0: meta.origin[0], y0: meta.origin[1], elev: elevation };
}

/** Cell index under a point, or -1 outside the grid. */
export function cellAt(g: Ground, x: number, y: number): number {
  const i = Math.floor((x - g.x0) / g.cell);
  const j = Math.floor((y - g.y0) / g.cell);
  if (i < 0 || j < 0 || i >= g.n || j >= g.n) return -1;
  return j * g.n + i;
}

export function cellCentre(g: Ground, c: number): Pt {
  const i = c % g.n;
  const j = (c - i) / g.n;
  return [g.x0 + (i + 0.5) * g.cell, g.y0 + (j + 0.5) * g.cell];
}

/** Ground height at a point, bilinear between cell centres. */
export function heightAt(g: Ground, x: number, y: number): number {
  const fx = Math.max(0, Math.min(g.n - 1.001, (x - g.x0) / g.cell - 0.5));
  const fy = Math.max(0, Math.min(g.n - 1.001, (y - g.y0) / g.cell - 0.5));
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const u = fx - i;
  const v = fy - j;
  const e = g.elev;
  const k = j * g.n + i;
  const a = e[k] as number;
  const b = e[k + 1] as number;
  const c = e[k + g.n] as number;
  const d = e[k + g.n + 1] as number;
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

/** Calls `f` for every cell within `w / 2` of the polyline. */
export function stampLine(g: Ground, line: Pt[], w: number, f: (c: number) => void) {
  const r = Math.max(g.cell * 0.5, w / 2);
  for (let s = 0; s + 1 < line.length; s++) {
    const [ax, ay] = line[s] as Pt;
    const [bx, by] = line[s + 1] as Pt;
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(len / (g.cell * 0.5)));
    for (let k = 0; k <= steps; k++) {
      const x = ax + ((bx - ax) * k) / steps;
      const y = ay + ((by - ay) * k) / steps;
      const span = Math.ceil(r / g.cell);
      const ci = Math.floor((x - g.x0) / g.cell);
      const cj = Math.floor((y - g.y0) / g.cell);
      for (let dj = -span; dj <= span; dj++)
        for (let di = -span; di <= span; di++) {
          const i = ci + di;
          const j = cj + dj;
          if (i < 0 || j < 0 || i >= g.n || j >= g.n) continue;
          const px = g.x0 + (i + 0.5) * g.cell;
          const py = g.y0 + (j + 0.5) * g.cell;
          if (Math.hypot(px - x, py - y) <= r) f(j * g.n + i);
        }
    }
  }
}

/** Calls `f` for every cell whose centre is inside the polygon. */
export function fillPolygon(g: Ground, p: Pt[], f: (c: number) => void) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of p) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const j0 = Math.max(0, Math.floor((minY - g.y0) / g.cell));
  const j1 = Math.min(g.n - 1, Math.ceil((maxY - g.y0) / g.cell));
  for (let j = j0; j <= j1; j++) {
    const y = g.y0 + (j + 0.5) * g.cell;
    const xs: number[] = [];
    for (let k = 0; k < p.length; k++) {
      const [ax, ay] = p[k] as Pt;
      const [bx, by] = p[(k + 1) % p.length] as Pt;
      if (ay <= y !== by <= y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil(((xs[k] as number) - g.x0) / g.cell - 0.5));
      const i1 = Math.min(g.n - 1, Math.floor(((xs[k + 1] as number) - g.x0) / g.cell - 0.5));
      for (let i = i0; i <= i1; i++) f(j * g.n + i);
    }
  }
}

/** A small binary min-heap of (cell, key) for Dijkstra. */
export class Heap {
  private items: number[] = [];
  private keys: number[] = [];
  get size() {
    return this.items.length;
  }
  push(item: number, key: number) {
    const { items, keys } = this;
    let i = items.length;
    items.push(item);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if ((keys[p] as number) <= key) break;
      items[i] = items[p] as number;
      keys[i] = keys[p] as number;
      i = p;
    }
    items[i] = item;
    keys[i] = key;
  }
  pop(): [number, number] {
    const { items, keys } = this;
    const top: [number, number] = [items[0] as number, keys[0] as number];
    const item = items.pop() as number;
    const key = keys.pop() as number;
    const n = items.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const r = l + 1;
        const c = r < n && (keys[r] as number) < (keys[l] as number) ? r : l;
        if ((keys[c] as number) >= key) break;
        items[i] = items[c] as number;
        keys[i] = keys[c] as number;
        i = c;
      }
      items[i] = item;
      keys[i] = key;
    }
    return top;
  }
}

/** Roughly where a building stands: its footprint's centroid. */
export function centroid(p: Pt[]): Pt {
  let x = 0;
  let y = 0;
  for (const [a, b] of p) {
    x += a;
    y += b;
  }
  return [x / p.length, y / p.length];
}

/** 1 ไร่ = 1,600 m². */
export const rai = (m2: number) => m2 / 1600;
