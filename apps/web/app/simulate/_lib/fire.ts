import type { CityData } from './model';

type Building = CityData['buildings'][number];
type Pt = [number, number];

/**
 * A very simple fire spread model for a dense Bangkok community, for learning only.
 *
 * Each house catches fire some minutes after a neighbour is fully alight. How many minutes depends
 * on how close the two are, what the house is made of, the wind, and the season. The arrival time
 * of the fire at every house is then the quickest chain of such steps from where it started
 * (a shortest-path search), so the whole fire is known at once and can be played back or scrubbed.
 *
 * Fire engines arrive after `truckMin` minutes and can only drive along roads wide enough for them.
 * Hoses reach houses near those roads; there the fire stops spreading. Houses deep in narrow alleys
 * burn on. The later the engine comes, the bigger the fire it meets and the less of it one crew
 * can hold.
 *
 * Numbers are tuned to give plausible orders of magnitude (a wooden house fully alight in a few
 * minutes, a fire through a few hundred houses in an hour when nobody can reach it), not to
 * predict a real fire: we do not know what each house is built of or what is stored inside.
 */

export interface FireScenario {
  /** Where the wind blows from, degrees clockwise from north. */
  windFrom: number;
  /** Wind speed, metres per second. */
  windMs: number;
  /** Dry season: wood and roofs dry out, everything catches faster. */
  dry: boolean;
  truck: TruckKind;
  /** Minutes from the first flame until the first engine starts spraying. */
  truckMin: number;
  /** Building where the fire starts. */
  start: number;
}

export type TruckKind = 'big' | 'small';

export const TRUCKS: Record<TruckKind, { name: string; note: string; minRoadM: number; crews: number }> = {
  big: {
    name: 'รถดับเพลิงขนาดใหญ่',
    note: 'บรรทุกน้ำมาก แต่ต้องใช้ถนนกว้าง 6 ม. ขึ้นไป',
    minRoadM: 6,
    crews: 30,
  },
  small: {
    name: 'รถดับเพลิงขนาดเล็ก',
    note: 'เข้าซอยกว้าง 4 ม. ได้ แต่น้ำน้อยกว่า',
    minRoadM: 4,
    crews: 18,
  },
};

export const WIND_RANGE = [0, 8] as const;
export const TRUCK_RANGE = [5, 30] as const;

/** How far a hose line reaches from where the engine parks, metres, when the fire is small enough. */
export const HOSE_M = 70;
/** Minutes from the engine arriving to water on the fire. */
const SETUP_MIN = 3;
/** Gaps wider than this never carry fire, whatever the wind. */
const MAX_GAP = 18;

export const WIND_DIRS = [
  { deg: 0, name: 'เหนือ' },
  { deg: 45, name: 'ตะวันออกเฉียงเหนือ' },
  { deg: 90, name: 'ตะวันออก' },
  { deg: 135, name: 'ตะวันออกเฉียงใต้' },
  { deg: 180, name: 'ใต้' },
  { deg: 225, name: 'ตะวันตกเฉียงใต้' },
  { deg: 270, name: 'ตะวันตก' },
  { deg: 315, name: 'ตะวันตกเฉียงเหนือ' },
] as const;

export function windName(deg: number): string {
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return WIND_DIRS[i]?.name ?? '';
}

export function storeysOf(b: Building): number {
  return Math.max(1, b.f ?? Math.round(b.h / 3.2));
}

export function areaOf(b: Building): number {
  let a = 0;
  const p = b.p;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i] as Pt;
    const [xj, yj] = p[j] as Pt;
    a += (xj + xi) * (yj - yi);
  }
  return Math.abs(a / 2);
}

export function centreOf(b: Building): Pt {
  let x = 0;
  let y = 0;
  for (const [px, py] of b.p) {
    x += px;
    y += py;
  }
  return [x / b.p.length, y / b.p.length];
}

/**
 * Small low houses are taken to be wood or wood-and-brick, the way most homes in old Bangkok
 * communities are; everything else is concrete. We do not know the real material of each house.
 */
export function isWood(b: Building): boolean {
  const u = b.u ?? 'other';
  return (u === 'home' || u === 'other' || u === 'shop') && storeysOf(b) <= 2 && areaOf(b) < 150;
}

/** Minutes a building burns once alight. */
function burnMin(b: Building, wood: boolean): number {
  return wood ? 22 : 35 + 3 * Math.min(10, storeysOf(b));
}

/** Minutes from a neighbour being fully alight to this building catching, before gap and wind. */
function catchMin(b: Building, wood: boolean): number {
  if (wood) return 3;
  return storeysOf(b) > 4 ? 25 : 10;
}

interface Neighbour {
  j: number;
  /** Gap between the two walls, metres. */
  gap: number;
  /** Unit vector from this building's centre towards the neighbour's. */
  dx: number;
  dy: number;
}

export interface FireCity {
  wood: Uint8Array;
  centre: Pt[];
  nbr: Neighbour[][];
  /** Distance from each building to the nearest road each kind of engine can use, metres. */
  roadM: Record<TruckKind, Float32Array>;
  /** Per road: can each kind of engine drive it. */
  roadOk: Record<TruckKind, boolean[]>;
}

const cache = new WeakMap<CityData, FireCity>();

function segDist(px: number, py: number, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}

/** Smallest distance between two footprints (0 when they touch or overlap at a vertex). */
function gapBetween(p: Pt[], q: Pt[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (const [x, y] of p)
    for (let i = 0, j = q.length - 1; i < q.length; j = i++)
      best = Math.min(best, segDist(x, y, q[j] as Pt, q[i] as Pt));
  for (const [x, y] of q)
    for (let i = 0, j = p.length - 1; i < p.length; j = i++)
      best = Math.min(best, segDist(x, y, p[j] as Pt, p[i] as Pt));
  return best;
}

/** Neighbours, materials and road access of every building; computed once per city. */
export function fireCity(city: CityData): FireCity {
  const hit = cache.get(city);
  if (hit) return hit;
  const B = city.buildings;
  const n = B.length;
  const wood = new Uint8Array(n);
  const centre: Pt[] = [];
  const box: [number, number, number, number][] = [];
  const CELL = 25;
  const grid = new Map<string, number[]>();
  B.forEach((b, i) => {
    wood[i] = isWood(b) ? 1 : 0;
    centre.push(centreOf(b));
    let x0 = Number.POSITIVE_INFINITY;
    let y0 = Number.POSITIVE_INFINITY;
    let x1 = Number.NEGATIVE_INFINITY;
    let y1 = Number.NEGATIVE_INFINITY;
    for (const [x, y] of b.p) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    box.push([x0, y0, x1, y1]);
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++)
      for (let gy = Math.floor(y0 / CELL); gy <= Math.floor(y1 / CELL); gy++) {
        const k = `${gx},${gy}`;
        const list = grid.get(k);
        if (list) list.push(i);
        else grid.set(k, [i]);
      }
  });

  const nbr: Neighbour[][] = B.map(() => []);
  for (let i = 0; i < n; i++) {
    const [x0, y0, x1, y1] = box[i] as [number, number, number, number];
    const seen = new Set<number>();
    for (let gx = Math.floor((x0 - MAX_GAP) / CELL); gx <= Math.floor((x1 + MAX_GAP) / CELL); gx++)
      for (let gy = Math.floor((y0 - MAX_GAP) / CELL); gy <= Math.floor((y1 + MAX_GAP) / CELL); gy++)
        for (const j of grid.get(`${gx},${gy}`) ?? []) {
          if (j <= i || seen.has(j)) continue;
          seen.add(j);
          const bj = box[j] as [number, number, number, number];
          if (bj[0] > x1 + MAX_GAP || bj[2] < x0 - MAX_GAP || bj[1] > y1 + MAX_GAP || bj[3] < y0 - MAX_GAP) continue;
          const gap = gapBetween((B[i] as Building).p, (B[j] as Building).p);
          if (gap > MAX_GAP) continue;
          const [cx, cy] = centre[i] as Pt;
          const [dx0, dy0] = centre[j] as Pt;
          const len = Math.hypot(dx0 - cx, dy0 - cy) || 1;
          const dx = (dx0 - cx) / len;
          const dy = (dy0 - cy) / len;
          (nbr[i] as Neighbour[]).push({ j, gap, dx, dy });
          (nbr[j] as Neighbour[]).push({ j: i, gap, dx: -dx, dy: -dy });
        }
  }

  // Engines drive on roads at ground level that are wide enough; expressways and decks do not count.
  const roadOk = {} as FireCity['roadOk'];
  const roadM = {} as FireCity['roadM'];
  for (const kind of Object.keys(TRUCKS) as TruckKind[]) {
    const minW = TRUCKS[kind].minRoadM;
    roadOk[kind] = city.roads.map((r) => r.w >= minW && !r.e && r.k !== 'motorway');
    const dist = new Float32Array(n).fill(Number.POSITIVE_INFINITY);
    city.roads.forEach((r, ri) => {
      if (!roadOk[kind][ri]) return;
      for (let s = 1; s < r.c.length; s++) {
        const a = r.c[s - 1] as Pt;
        const b = r.c[s] as Pt;
        for (let i = 0; i < n; i++) {
          const [x, y] = centre[i] as Pt;
          // Cheap reject before the exact distance.
          if (Math.min(Math.abs(x - a[0]), Math.abs(x - b[0])) > (dist[i] as number) + Math.abs(a[0] - b[0])) continue;
          const d = segDist(x, y, a, b) - r.w / 2;
          if (d < (dist[i] as number)) dist[i] = Math.max(0, d);
        }
      }
    });
    roadM[kind] = dist;
  }

  const out = { wood, centre, nbr, roadM, roadOk };
  cache.set(city, out);
  return out;
}

export interface FireRun {
  /** Minutes after the start when each building catches; Infinity = never. */
  ign: Float32Array;
  /** Minutes when it stops burning (burnt out or put out). */
  out: Float32Array;
  /** 1 = within reach of the engine's hoses. */
  reach: Uint8Array;
  /** How far the hoses could reach given the size of the fire when the engine came, metres. */
  hoseM: number;
  /** Buildings burning when the engine started spraying. */
  burningAtTruck: number;
  /** Buildings that caught at all: wooden, concrete. */
  burnt: { wood: number; concrete: number };
  /** Minutes until the last building caught (the fire stopped spreading). */
  containedMin: number;
  /** Minutes until the last flame went out. */
  endMin: number;
}

/** Binary min-heap of [time, index]. */
class Heap {
  private t: number[] = [];
  private i: number[] = [];
  get size() {
    return this.t.length;
  }
  push(t: number, i: number) {
    this.t.push(t);
    this.i.push(i);
    let c = this.t.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if ((this.t[p] as number) <= t) break;
      this.swap(c, p);
      c = p;
    }
  }
  pop(): [number, number] {
    const top: [number, number] = [this.t[0] as number, this.i[0] as number];
    const lt = this.t.pop() as number;
    const li = this.i.pop() as number;
    if (this.t.length) {
      this.t[0] = lt;
      this.i[0] = li;
      let c = 0;
      for (;;) {
        const l = 2 * c + 1;
        const r = l + 1;
        let m = c;
        if (l < this.t.length && (this.t[l] as number) < (this.t[m] as number)) m = l;
        if (r < this.t.length && (this.t[r] as number) < (this.t[m] as number)) m = r;
        if (m === c) break;
        this.swap(c, m);
        c = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number) {
    [this.t[a], this.t[b]] = [this.t[b] as number, this.t[a] as number];
    [this.i[a], this.i[b]] = [this.i[b] as number, this.i[a] as number];
  }
}

/** One shortest-path pass; `reach` (or null for no engine) decides where the hoses stop the fire. */
function spread(city: CityData, fc: FireCity, s: FireScenario, reach: Uint8Array | null) {
  const B = city.buildings;
  const n = B.length;
  const ign = new Float32Array(n).fill(Number.POSITIVE_INFINITY);
  const out = new Float32Array(n).fill(Number.POSITIVE_INFINITY);
  const done = new Uint8Array(n);
  const water = s.truckMin + SETUP_MIN;
  // Wind blows towards the opposite of where it comes from; local metres are x east, y north.
  const a = (s.windFrom * Math.PI) / 180;
  const wx = -Math.sin(a);
  const wy = -Math.cos(a);
  const season = s.dry ? 0.75 : 1;
  const heap = new Heap();
  if (s.start >= 0 && s.start < n) {
    ign[s.start] = 0;
    heap.push(0, s.start);
  }
  while (heap.size) {
    const [t, i] = heap.pop();
    if (done[i]) continue;
    done[i] = 1;
    const b = B[i] as Building;
    const wood = fc.wood[i] === 1;
    let end = t + burnMin(b, wood);
    // Hoses on it: it stops spreading once the water is on, and goes out soon after.
    if (reach?.[i]) end = Math.min(end, Math.max(t + 4, water + (wood ? 6 : 10)));
    out[i] = end;
    const spreadEnd = reach?.[i] ? Math.min(end, Math.max(t, water)) : end;
    // A house needs a few minutes to be fully alight before it can set its neighbours going.
    const ready = t + (wood ? 2 : 6);
    for (const nb of fc.nbr[i] as Neighbour[]) {
      const j = nb.j;
      if (done[j]) continue;
      const along = s.windMs * (nb.dx * wx + nb.dy * wy);
      // Heat crosses small gaps; downwind, flames lean over and embers fly further.
      const reachGap = (wood ? 6 : 3) + 1.3 * Math.max(0, along);
      if (nb.gap > reachGap) continue;
      const woodJ = fc.wood[j] === 1;
      const delay = (catchMin(B[j] as Building, woodJ) * season * (1 + nb.gap / 2) ** 1.5) / Math.exp(0.16 * along);
      const tj = ready + delay;
      if (tj >= spreadEnd) continue;
      if (reach?.[j] && tj > water) continue;
      if (tj < (ign[j] as number)) {
        ign[j] = tj;
        heap.push(tj, j);
      }
    }
  }
  return { ign, out };
}

export function runFire(city: CityData, s: FireScenario): FireRun {
  const fc = fireCity(city);
  const n = city.buildings.length;
  const water = s.truckMin + SETUP_MIN;
  // First without the engine, to see how big the fire is when it arrives.
  const free = spread(city, fc, s, null);
  let burning = 0;
  for (let i = 0; i < n; i++) if ((free.ign[i] as number) <= water && (free.out[i] as number) > water) burning++;
  // One crew can hold a small fire anywhere its hoses reach; a big one only close to the road.
  const crews = TRUCKS[s.truck].crews;
  const hoseM = HOSE_M * Math.max(0.3, Math.min(1, crews / Math.max(1, burning)));
  const reach = new Uint8Array(n);
  const dist = fc.roadM[s.truck];
  for (let i = 0; i < n; i++) reach[i] = (dist[i] as number) <= hoseM ? 1 : 0;
  const { ign, out } = spread(city, fc, s, reach);
  const burnt = { wood: 0, concrete: 0 };
  let containedMin = 0;
  let endMin = 0;
  for (let i = 0; i < n; i++) {
    const t = ign[i] as number;
    if (!Number.isFinite(t)) continue;
    if (fc.wood[i]) burnt.wood++;
    else burnt.concrete++;
    containedMin = Math.max(containedMin, t);
    endMin = Math.max(endMin, out[i] as number);
  }
  return { ign, out, reach, hoseM, burningAtTruck: burning, burnt, containedMin, endMin };
}

/** Buildings burning and burnt out at minute `t`. */
export function fireAt(run: FireRun, t: number): { burning: number; burnt: number } {
  let burning = 0;
  let burnt = 0;
  for (let i = 0; i < run.ign.length; i++) {
    const a = run.ign[i] as number;
    if (a > t) continue;
    if ((run.out[i] as number) > t) burning++;
    else burnt++;
  }
  return { burning, burnt };
}

/** Distance from a point to the nearest building burning at minute `t`, metres (Infinity if none). */
export function nearestFireM(city: CityData, run: FireRun, t: number, x: number, y: number): number {
  const fc = fireCity(city);
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < run.ign.length; i++) {
    if ((run.ign[i] as number) > t || (run.out[i] as number) <= t) continue;
    const [cx, cy] = fc.centre[i] as Pt;
    best = Math.min(best, Math.hypot(cx - x, cy - y));
  }
  return best;
}

/**
 * A good default start: a wooden house in the thickest cluster of wooden houses and away from the
 * roads a big engine can use, where a fire is hardest to reach.
 */
export function defaultStart(city: CityData): number {
  const fc = fireCity(city);
  const woods = city.buildings.map((_, i) => i).filter((i) => fc.wood[i]);
  let best = woods[0] ?? 0;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const i of woods) {
    const [x, y] = fc.centre[i] as Pt;
    let dense = 0;
    for (const j of woods) {
      const [u, v] = fc.centre[j] as Pt;
      if (Math.abs(u - x) < 40 && Math.abs(v - y) < 40) dense++;
    }
    const score = dense + Math.min(40, fc.roadM.big[i] as number) * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}
