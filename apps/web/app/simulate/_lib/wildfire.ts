import type { LoadedPlace } from './model';
import { cellAt, cellCentre, centroid, fillPolygon, type Ground, groundOf, Heap, rai, stampLine } from './terrain';

type Pt = [number, number];

/**
 * A forest fire on real ground, as arrival times: Dijkstra from the ignition cell, where crossing
 * from one cell to the next takes distance / rate of spread. The rate follows the usual rules of
 * thumb for surface fires:
 *
 * - Slope: about twice as fast for every 10° uphill, half as fast for every 10° downhill
 *   (McArthur's rule), which is why a fire below you on a hillside is the dangerous one.
 * - Wind: faster with the wind, slower against it (exp(0.06 · km/h · cos angle)).
 * - Fuel: dry deciduous leaf litter burns best; moist evergreen forest high on the mountain, roads,
 *   villages and streams slow or stop it. A firebreak (a cleared strip) stops a surface fire.
 * - Season: the leaf litter is driest in March–April, the haze season; in the rains a fire barely
 *   creeps.
 *
 * It is a teaching model: no spotting from embers, no fuel map from survey, no crown fire.
 */

export type Season = 'early' | 'peak' | 'wet';

export const SEASONS: { id: Season; label: string; month: string; base: number; note: string }[] = [
  { id: 'early', label: 'ต้นหน้าแล้ง', month: 'ม.ค.', base: 0.45, note: 'ใบไม้เริ่มร่วง เชื้อเพลิงยังชื้นอยู่บ้าง' },
  { id: 'peak', label: 'แล้งจัด', month: 'มี.ค.–เม.ย.', base: 1, note: 'ใบไม้แห้งกรอบทับถมหนา ช่วงไฟป่าและฝุ่นควันหนักที่สุด' },
  { id: 'wet', label: 'หน้าฝน', month: 'ส.ค.', base: 0.04, note: 'ใบไม้และดินเปียก ไฟแทบลามไม่ได้' },
];

export interface WildfireParams {
  /** Where the fire starts, local metres. */
  start: Pt;
  season: Season;
  /** Wind speed km/h and the direction it blows FROM, degrees clockwise from north. */
  windKmh: number;
  windFrom: number;
  /** Firebreaks as polylines, local metres. */
  breaks: Pt[][];
}

export interface WildfireRun {
  /** Minutes from ignition until the fire reaches each cell; Infinity if it never does. */
  arr: Float32Array;
  /** Fuel factor per cell, 0 (does not burn) … 1. */
  fuel: Float32Array;
  /** Arrival minutes of burnable cells, sorted, for "how much has burnt by t". */
  sorted: Float32Array;
  /** Arrival minutes per building (centroid cell). */
  bArr: Float32Array;
  cellM2: number;
}

/** A cell stays alight this long after the front passes, minutes. */
export const BURN_MIN = 25;
/** The model stops here, minutes. */
export const MAX_MIN = 12 * 60;

/** Fuel per cell from the ground and the map. Cached per place. */
const fuelCache = new WeakMap<LoadedPlace, Float32Array>();
export function fuelOf(place: LoadedPlace): Float32Array {
  const hit = fuelCache.get(place);
  if (hit) return hit;
  const g = groundOf(place);
  const fuel = new Float32Array(g.n * g.n);
  for (let c = 0; c < fuel.length; c++) {
    const z = g.elev[c] as number;
    // Deciduous dipterocarp forest low down; moister hill evergreen forest above about 1,000 m.
    fuel[c] = z < 900 ? 1 : z > 1150 ? 0.45 : 1 - ((z - 900) / 250) * 0.55;
  }
  const { city } = place;
  for (const b of city.buildings) fillPolygon(g, b.p, (c) => (fuel[c] = Math.min(fuel[c] as number, 0.3)));
  for (const b of city.buildings) {
    const [x, y] = centroid(b.p);
    const c = cellAt(g, x, y);
    if (c >= 0) fuel[c] = Math.min(fuel[c] as number, 0.3);
  }
  for (const r of city.roads) {
    // Wide roads are a real break; a narrow track only slows the fire.
    const f = r.w >= 6 ? 0.08 : r.w >= 4 ? 0.2 : 0.5;
    stampLine(g, r.c, Math.max(r.w, 4), (c) => (fuel[c] = Math.min(fuel[c] as number, f)));
  }
  for (const w of city.water) {
    if (w.p) fillPolygon(g, w.p, (c) => (fuel[c] = 0));
    if (w.c) stampLine(g, w.c, Math.max(w.w ?? 4, 4), (c) => (fuel[c] = Math.min(fuel[c] as number, 0.15)));
  }
  fuelCache.set(place, fuel);
  return fuel;
}

/** Sixteen directions, so the burnt shape is not an octagon. */
const STEPS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
  [2, 1],
  [2, -1],
  [-2, 1],
  [-2, -1],
  [1, 2],
  [1, -2],
  [-1, 2],
  [-1, -2],
];

export function runWildfire(place: LoadedPlace, p: WildfireParams): WildfireRun {
  const g: Ground = groundOf(place);
  const { n, cell, elev } = g;
  const base = SEASONS.find((s) => s.id === p.season)?.base ?? 1;
  const fuel = fuelOf(place).slice();
  // Firebreaks: stamped at least a cell either side so a diagonal step cannot slip through.
  for (const line of p.breaks) stampLine(g, line, cell * 2, (c) => (fuel[c] = 0));
  // Wind blows towards (from + 180°); local x east, y north.
  const to = ((p.windFrom + 180) * Math.PI) / 180;
  const wx = Math.sin(to);
  const wy = Math.cos(to);
  const kw = 0.06 * p.windKmh;
  const arr = new Float32Array(n * n).fill(Number.POSITIVE_INFINITY);
  const start = cellAt(g, p.start[0], p.start[1]);
  if (start >= 0 && (fuel[start] as number) > 0) {
    const heap = new Heap();
    arr[start] = 0;
    heap.push(start, 0);
    while (heap.size) {
      const [c, t] = heap.pop();
      if (t > (arr[c] as number) || t > MAX_MIN) continue;
      const i = c % n;
      const j = (c - i) / n;
      const zc = elev[c] as number;
      for (const [di, dj] of STEPS) {
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
        const k = jj * n + ii;
        // A knight's move also crosses the two cells it passes between.
        let f = fuel[k] as number;
        if (Math.abs(di) + Math.abs(dj) > 1) {
          const a = fuel[j * n + ii] as number;
          const b = fuel[jj * n + i] as number;
          f = Math.min(f, Math.max(a, b));
          if (Math.abs(di) === 2 || Math.abs(dj) === 2) {
            const mi = i + Math.sign(di);
            const mj = j + Math.sign(dj);
            f = Math.min(f, fuel[mj * n + mi] as number);
          }
        }
        if (f <= 0.01) continue;
        const d = Math.hypot(di, dj) * cell;
        const deg = (Math.atan(((elev[k] as number) - zc) / d) * 180) / Math.PI;
        const slope = Math.min(8, Math.max(0.3, 2 ** (deg / 10)));
        const wind = Math.exp((kw * (di * wx + dj * wy)) / Math.hypot(di, dj));
        const rate = base * f * slope * wind; // m/min
        const nt = t + d / rate;
        if (nt < (arr[k] as number)) {
          arr[k] = nt;
          heap.push(k, nt);
        }
      }
    }
  }
  // Cells reached after the model's end were only queued, not burnt in the window.
  for (let c = 0; c < arr.length; c++) if ((arr[c] as number) > MAX_MIN) arr[c] = Number.POSITIVE_INFINITY;
  const burnable: number[] = [];
  for (let c = 0; c < arr.length; c++) if (Number.isFinite(arr[c] as number)) burnable.push(arr[c] as number);
  const sorted = Float32Array.from(burnable).sort();
  const bArr = new Float32Array(place.city.buildings.length);
  place.city.buildings.forEach((b, i) => {
    const [x, y] = centroid(b.p);
    const c = cellAt(g, x, y);
    // A building catches when the fire reaches the land next to it.
    let best = Number.POSITIVE_INFINITY;
    if (c >= 0) {
      const ci = c % n;
      const cj = (c - ci) / n;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const ii = ci + di;
          const jj = cj + dj;
          if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
          best = Math.min(best, arr[jj * n + ii] as number);
        }
    }
    bArr[i] = best;
  });
  return { arr, fuel, sorted, bArr, cellM2: cell * cell };
}

/** Area the fire has reached by minute t, ไร่. */
export function burntRai(run: WildfireRun, t: number): number {
  let lo = 0;
  let hi = run.sorted.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if ((run.sorted[m] as number) <= t) lo = m + 1;
    else hi = m;
  }
  return rai(lo * run.cellM2);
}

/** Minutes until the fire reaches the point (nearest cell within ~20 m), Infinity if never. */
export function arrivalAt(place: LoadedPlace, run: WildfireRun, x: number, y: number): number {
  const g = groundOf(place);
  const c = cellAt(g, x, y);
  if (c < 0) return Number.POSITIVE_INFINITY;
  let best = run.arr[c] as number;
  const i = c % g.n;
  const j = (c - i) / g.n;
  for (let dj = -1; dj <= 1; dj++)
    for (let di = -1; di <= 1; di++) {
      const ii = i + di;
      const jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= g.n || jj >= g.n) continue;
      best = Math.min(best, run.arr[jj * g.n + ii] as number);
    }
  return best;
}

/** Distance from (x, y) to the nearest burning or burnt cell at minute t, metres. */
export function nearestFlameM(place: LoadedPlace, run: WildfireRun, t: number, x: number, y: number): number {
  const g = groundOf(place);
  let best = Number.POSITIVE_INFINITY;
  for (let c = 0; c < run.arr.length; c++) {
    if ((run.arr[c] as number) > t) continue;
    const [cx, cy] = cellCentre(g, c);
    const d = Math.hypot(cx - x, cy - y);
    if (d < best) best = d;
  }
  return best;
}

/** How steep the ground is at the point, degrees. */
export function slopeDeg(place: LoadedPlace, x: number, y: number): number {
  const g = groundOf(place);
  const c = cellAt(g, x, y);
  if (c < 0) return 0;
  const i = Math.min(g.n - 2, Math.max(1, c % g.n));
  const j = Math.min(g.n - 2, Math.max(1, Math.floor(c / g.n)));
  const e = g.elev;
  const dx = ((e[j * g.n + i + 1] as number) - (e[j * g.n + i - 1] as number)) / (2 * g.cell);
  const dy = ((e[(j + 1) * g.n + i] as number) - (e[(j - 1) * g.n + i] as number)) / (2 * g.cell);
  return (Math.atan(Math.hypot(dx, dy)) * 180) / Math.PI;
}
