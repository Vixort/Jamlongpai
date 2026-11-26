import { ShallowWater } from '@jamlongpai/sim-core';
import type { CityData } from './model';
import { fillPolygon, type Ground, Heap, stampLine } from './terrain';

type Pt = [number, number];

/**
 * A tsunami reaching the coast, on the same shallow-water solver as the flood model but on a
 * coarser grid (three terrain cells per side). The sea level along the open-sea edges follows a
 * wave train shaped like the 2004 one at Patong: the sea first draws back, then a first wave, then
 * a second that is bigger. Ground from the Copernicus DEM with roofs filtered out; the sea floor
 * is a simple sloping shelf, not a survey, so the timing and depths are only indicative.
 */

export interface TsunamiParams {
  /** Height of the biggest wave at the edge of the model, metres. */
  amp: number;
}

export const WAVES: { amp: number; label: string; note: string }[] = [
  { amp: 2, label: 'คลื่นเล็ก', note: 'สูงราว 2 ม. ที่นอกชายฝั่ง' },
  { amp: 4, label: 'ใกล้เคียงปี 2547', note: 'สูงราว 4 ม. ที่นอกชายฝั่ง คล้ายวันที่ 26 ธ.ค. 2547' },
  { amp: 8, label: 'คลื่นใหญ่กว่า', note: 'สูงราว 8 ม. ที่นอกชายฝั่ง' },
];

/** Minutes the model runs. */
export const END_MIN = 60;
/** Seconds between stored frames. */
export const FRAME_S = 10;

const gauss = (t: number, mu: number, s: number) => Math.exp(-(((t - mu) / s) ** 2));

/** Sea level at the edge of the model at minute t, metres. */
export function seaLevel(amp: number, t: number): number {
  const ramp = Math.min(1, t / 2);
  return (
    ramp *
    amp *
    (-0.45 * gauss(t, 8, 3.2) +
      0.7 * gauss(t, 15, 2.6) -
      0.35 * gauss(t, 22, 3) +
      gauss(t, 31, 3.4) +
      0.45 * gauss(t, 47, 4))
  );
}

/** Key moments of the wave train, minutes, for the story and the timeline marks. */
export const MOMENTS = { recede: 8, first: 15, second: 31, third: 47 };

export interface TsunamiGrid {
  /** Coarse grid edge, cells. */
  n: number;
  /** Coarse cell size, metres. */
  cell: number;
  x0: number;
  y0: number;
  bed: Float32Array;
  manning: Float32Array;
  /** 1 on the open-sea cells along the edge, where the wave comes in. */
  edge: Uint8Array;
  /** 1 on cells that are sea at normal level. */
  sea: Uint8Array;
}

/** Coarse grid for the tsunami: f × f terrain cells each. */
export function tsunamiGrid(g: Ground, city: CityData, f = 3): TsunamiGrid {
  const n = Math.floor(g.n / f);
  const cell = g.cell * f;
  const bed = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let b = 0; b < f; b++) for (let a = 0; a < f; a++) s += g.elev[(j * f + b) * g.n + i * f + a] as number;
      // The shelf is capped at 20 m deep: it barely changes the wave and allows longer time steps.
      bed[j * n + i] = Math.max(-20, s / (f * f));
    }
  const coarse: Ground = { n, cell, x0: g.x0, y0: g.y0, elev: bed };
  // Friction: open sea and sand are smooth; streets less so; blocks of buildings slow the water a lot.
  const built = new Float32Array(n * n);
  for (const b of city.buildings)
    fillPolygon(g, b.p, (c) => {
      const i = Math.floor((c % g.n) / f);
      const j = Math.floor(Math.floor(c / g.n) / f);
      if (i < n && j < n) built[j * n + i] = (built[j * n + i] as number) + 1 / (f * f);
    });
  const manning = new Float32Array(n * n);
  for (let c = 0; c < n * n; c++)
    manning[c] = (bed[c] as number) < 0 ? 0.025 : 0.035 + 0.1 * Math.min(1, built[c] as number);
  for (const r of city.roads)
    stampLine(coarse, r.c, r.w, (c) => {
      if ((bed[c] as number) >= 0) manning[c] = Math.min(manning[c] as number, 0.04);
    });
  // Sea at normal level: below-zero cells connected to the edge.
  const sea = new Uint8Array(n * n);
  const edge = new Uint8Array(n * n);
  const stack: number[] = [];
  for (let k = 0; k < n; k++)
    for (const c of [k, (n - 1) * n + k, k * n, k * n + n - 1])
      if ((bed[c] as number) < 0 && !edge[c]) {
        edge[c] = 1;
        sea[c] = 1;
        stack.push(c);
      }
  while (stack.length) {
    const c = stack.pop() as number;
    const i = c % n;
    for (const k of [i > 0 ? c - 1 : -1, i < n - 1 ? c + 1 : -1, c - n, c + n]) {
      if (k < 0 || k >= n * n || sea[k] || (bed[k] as number) >= 0) continue;
      sea[k] = 1;
      stack.push(k);
    }
  }
  return { n, cell, x0: g.x0, y0: g.y0, bed, manning, edge, sea };
}

export interface TsunamiResult {
  /** Water depth per coarse cell every FRAME_S seconds, centimetres. */
  frames: Int16Array[];
  /** Deepest water on each cell, metres (land cells only; 0 on the sea). */
  maxH: Float32Array;
  /** Minute the water first reaches 10 cm on each land cell; Infinity if never. */
  arr: Float32Array;
}

/**
 * Runs the whole wave train. `onFrames` is called with each new batch so a page can start
 * * playing before the run ends.
 */
export function runTsunami(
  tg: TsunamiGrid,
  p: TsunamiParams,
  onFrames?: (frames: Int16Array[], done: boolean) => void,
): TsunamiResult {
  const { n, bed, edge, sea } = tg;
  const sw = new ShallowWater({ width: n, height: n, cellSize: tg.cell, bed, manning: tg.manning });
  for (let c = 0; c < n * n; c++) if (sea[c]) sw.h[c] = -(bed[c] as number);
  const frames: Int16Array[] = [];
  const maxH = new Float32Array(n * n);
  const arr = new Float32Array(n * n).fill(Number.POSITIVE_INFINITY);
  const snap = () => {
    const f = new Int16Array(n * n);
    for (let c = 0; c < n * n; c++) f[c] = Math.min(32000, Math.round((sw.h[c] as number) * 100));
    frames.push(f);
  };
  snap();
  let t = 0;
  let next = FRAME_S;
  let batch = 0;
  const end = END_MIN * 60;
  while (t < end) {
    const dt = Math.min(sw.stableDt(2), next - t);
    sw.step(dt);
    t += dt;
    const eta = seaLevel(p.amp, t / 60);
    for (let c = 0; c < n * n; c++) {
      if (edge[c]) sw.h[c] = Math.max(0, eta - (bed[c] as number));
    }
    if (t >= next - 1e-6) {
      for (let c = 0; c < n * n; c++) {
        if (sea[c]) continue;
        const h = sw.h[c] as number;
        if (h > (maxH[c] as number)) maxH[c] = h;
        if (h > 0.1 && !Number.isFinite(arr[c] as number)) arr[c] = t / 60;
      }
      snap();
      next += FRAME_S;
      if (onFrames && ++batch % 30 === 0) onFrames(frames.slice(frames.length - 30), false);
    }
  }
  onFrames?.(frames.slice(frames.length - (batch % 30)), true);
  return { frames, maxH, arr };
}

/** Index of a coarse cell under a point, or -1. */
export function tCell(tg: TsunamiGrid, x: number, y: number): number {
  const i = Math.floor((x - tg.x0) / tg.cell);
  const j = Math.floor((y - tg.y0) / tg.cell);
  return i < 0 || j < 0 || i >= tg.n || j >= tg.n ? -1 : j * tg.n + i;
}

export function tCentre(tg: TsunamiGrid, c: number): Pt {
  const i = c % tg.n;
  return [tg.x0 + (i + 0.5) * tg.cell, tg.y0 + ((c - i) / tg.n + 0.5) * tg.cell];
}

/** Walking pace for an evacuation with family, m/s. */
export const WALK_MS = 1.2;

export interface EvacPath {
  pts: Pt[];
  lengthM: number;
  /** Ground height where the path ends, metres. */
  endZ: number;
}

/**
 * Shortest walk from `from` to ground at least `safeZ` metres above the sea, preferring roads.
 * Walking over sea cells is not allowed.
 */
export function evacPath(tg: TsunamiGrid, city: CityData, from: Pt, safeZ = 15): EvacPath | null {
  const { n, bed, sea } = tg;
  const coarse: Ground = { n, cell: tg.cell, x0: tg.x0, y0: tg.y0, elev: bed };
  const road = new Uint8Array(n * n);
  for (const r of city.roads) stampLine(coarse, r.c, r.w, (c) => (road[c] = 1));
  const start = tCell(tg, from[0], from[1]);
  if (start < 0) return null;
  const dist = new Float32Array(n * n).fill(Number.POSITIVE_INFINITY);
  const prev = new Int32Array(n * n).fill(-1);
  const heap = new Heap();
  dist[start] = 0;
  heap.push(start, 0);
  let goal = -1;
  while (heap.size) {
    const [c, d] = heap.pop();
    if (d > (dist[c] as number)) continue;
    if ((bed[c] as number) >= safeZ) {
      goal = c;
      break;
    }
    const i = c % n;
    const j = (c - i) / n;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
        const k = jj * n + ii;
        if (sea[k]) continue;
        const step = Math.hypot(di, dj) * tg.cell;
        // Off-road means through buildings and yards: count it as much longer.
        const climb = Math.max(0, (bed[k] as number) - (bed[c] as number));
        const cost = step * (road[k] ? 1 : 2.5) + climb * 8;
        const nd = d + cost;
        if (nd < (dist[k] as number)) {
          dist[k] = nd;
          prev[k] = c;
          heap.push(k, nd);
        }
      }
  }
  if (goal < 0) return null;
  const cells: number[] = [];
  for (let c = goal; c >= 0; c = prev[c] as number) cells.push(c);
  cells.reverse();
  const pts = cells.map((c) => tCentre(tg, c));
  pts[0] = from;
  let lengthM = 0;
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1] as Pt;
    const b = pts[k] as Pt;
    lengthM += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return { pts, lengthM, endZ: bed[goal] as number };
}
