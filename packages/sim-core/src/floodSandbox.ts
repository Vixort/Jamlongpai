import type { TerrainGrid } from './grid';
import type { HazardModule, ImpactSummary } from './hazard';
import { type RainScenario, rainAt } from './rainfall';
import { ShallowWater } from './shallowWater';

export type Pt = [number, number];

/** A prebuilt city in local metres (x east, y north), as written by `scripts/build-city.mts`. */
export interface CityInput {
  buildings: { p: Pt[]; h: number }[];
  /** Centreline, width (m), and deck height for bridges and expressways (no drains up there). */
  roads: { c: Pt[]; w: number; e?: number }[];
  pois: { kind: 'hospital' | 'school' | 'station'; x: number; y: number; name?: string }[];
  zones: { name: string; pts: Pt[] }[];
  barrier: Pt[];
  lowSpot: { x: number; y: number };
  /** Canals, ponds and rivers: polygons (`p`) or centrelines with a width (`c`, `w`). */
  water?: { p?: Pt[]; c?: Pt[]; w?: number }[];
  /** Parks and lawns, where some rain soaks in. */
  green?: { p: Pt[] }[];
}

export interface FloodParams {
  city: CityInput;
  /** Metres of the grid's south-west corner, e.g. [-700, -700]. */
  origin: Pt;
  scenario: RainScenario;
}

export interface FloodImpact extends ImpactSummary {
  buildingsOver30cm: number;
  roadKmImpassable: number;
  /** Deepest water along each zone, cm, in the same order as `city.zones`. */
  zones: { name: string; cm: number }[];
  /** Indexes into `city.pois` that the water reaches. */
  wetPois: number[];
}

/** Where all the water is, m³. `rain + initial` always equals the rest added up. */
export interface FloodBudget {
  rain: number;
  /** Water in the drain and canal network at the start, including the canals on the map. */
  initial: number;
  /** On the streets and plots. */
  surface: number;
  /** In the drain and canal network: the part on the map plus the pipes and canals beyond it. */
  network: number;
  pumped: number;
  soaked: number;
}

/** A walk to safety: cell centres in local metres, which target it reaches, and how wet it is. */
export interface EvacRoute {
  path: Pt[];
  target: number;
  lengthM: number;
  /** Deepest water on the way, cm. */
  maxCm: number;
}

/** Deepest water an adult should wade through, m (knee to thigh, where currents start to knock people over). */
export const WALK_MAX_M = 0.5;

/** Smallest-first queue of grid cells for the route search. */
class MinHeap {
  private items: number[] = [];
  private keys: number[] = [];
  get size() {
    return this.items.length;
  }
  push(item: number, key: number) {
    const it = this.items;
    const ks = this.keys;
    let i = it.length;
    it.push(item);
    ks.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if ((ks[p] as number) <= key) break;
      it[i] = it[p] as number;
      ks[i] = ks[p] as number;
      i = p;
    }
    it[i] = item;
    ks[i] = key;
  }
  pop(): [number, number] {
    const it = this.items;
    const ks = this.keys;
    const top: [number, number] = [it[0] as number, ks[0] as number];
    const lastI = it.pop() as number;
    const lastK = ks.pop() as number;
    const n = it.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && (ks[c + 1] as number) < (ks[c] as number)) c++;
        if ((ks[c] as number) >= lastK) break;
        it[i] = it[c] as number;
        ks[i] = ks[c] as number;
        i = c;
      }
      it[i] = lastI;
      ks[i] = lastK;
    }
    return top;
  }
}

/** What the drains, canals and pumps are doing right now. */
export interface FloodRates {
  /** Rain falling now, mm/h. */
  rainMmH: number;
  /** Rain the drains are taking in now, mm/h over the whole area. */
  drainMmH: number;
  /** How full the drain and canal network is, 0–100 (over 100 = canals over their banks). */
  networkPct: number;
}

const IMPASSABLE_M = 0.3;
/** Canal bed below its bank, m. */
const CANAL_DEPTH = 3;
/** Canal water below the lowest bank when the network is empty, m. */
const FREEBOARD_MAX = 2;
/** Drain and canal storage, as mm of water over the whole area. Includes pipes and canals beyond the map. */
const NETWORK_MM = 40;
/** Pumping stations empty the network at this share of the drain capacity. */
const PUMP_SHARE = 0.75;
/** Head between street and canal at which the drains run at full capacity, m; less head, less flow. */
const DRAIN_HEAD = 1.2;
/** Rain that soaks into parks and lawns, mm/h. */
const SOAK_MMH = 15;
/**
 * A cell beside roofs takes at most this many cells' worth of rain, its own included; the rest goes
 * down the downpipes straight into the drains. At 10 m cells the gaps between row houses are single
 * cells, and without this they would fill like buckets.
 */
const RAIN_WEIGHT_MAX = 3;
/** Water a boxed-in courtyard keeps before the rest runs out through its alley, m. */
const ALLEY_KEEP = 0.02;
/** Road cells a patch of open ground needs to count as part of the street network. */
const STREET_MIN_CELLS = 40;
/** A sandbag block covers the cells within this many cells of where it is placed (a 3×3 block, ~30 m). */
const SANDBAG_CELLS = 1.5;
/** A mobile pump: m³/s, from the cells within this many cells of it. Bangkok's are roughly 0.25–1 m³/s. */
const PUMP_M3S = 0.5;
const PUMP_REACH_CELLS = 2.5;
/** Drains blocked within this many metres of a "clogged drain" marker. */
const CLOG_M = 60;
const MANNING_ROAD = 0.02;
const MANNING_OPEN = 0.05;

function pointInPolygon(x: number, y: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i] as Pt;
    const [xj, yj] = poly[j] as Pt;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Flood sandbox: rain falls on every cell, roofs drain to the ground beside them, and the water
 * runs over the terrain with a local-inertial shallow-water model ({@link ShallowWater}).
 *
 * Street drains take water off road cells into one lumped drain-and-canal network. The network
 * has a fixed storage and pumping stations empty it at a fixed rate. As it fills, the canal level
 * rises, the drains slow down (less head to push water out), and when it is over full the canals
 * on the map spill onto the streets beside them.
 */
export class FloodSandbox implements HazardModule<FloodParams> {
  readonly id = 'flood';
  hours = 0;
  private grid!: TerrainGrid;
  private params!: FloodParams;
  private sw!: ShallowWater;
  private buildingMask!: Uint8Array;
  private barrierMask!: Uint8Array;
  private canalMask!: Uint8Array;
  private canalCells: number[] = [];
  private canalBank = 0;
  private drainCells: number[] = [];
  private greenCells: number[] = [];
  private source = 0;
  /** Per building: its footprint cells and the open cells just outside it. */
  private footprints: number[][] = [];
  private edges: number[][] = [];
  private roadCells: number[] = [];
  private poiCells: number[][] = [];
  private zoneCells: number[][] = [];
  /** Rain each cell receives per unit rainfall: 1 for open ground, more beside roofs, 0 when blocked. */
  private rainWeight!: Float32Array;
  private rainWeightSum = 0;
  private walkable = new Uint8Array(0);
  private openDrains: number[] = [];
  /** Cells each mobile pump draws from. */
  private pumpCells: number[][] = [];
  /** Hidden alleys: water above the puddle depth in `alleyFrom[k]` moves to `alleyTo[k]` each step. */
  private alleyFrom = new Int32Array(0);
  private alleyTo = new Int32Array(0);
  /** Per open drain: its share of the drain capacity, in cells' worth of rain. */
  private drainShare = new Float32Array(0);
  private openCanals: number[] = [];
  private openGreen: number[] = [];
  private area = 0;
  /** Water in the network off the map (pipes and canals beyond it), m³. */
  private network = 0;
  /** Water level in the canals, m. */
  private level = 0;
  /** Rain a second piped straight off roofs into the network, per unit rainfall, in cells. */
  private roofPiped = 0;
  private totals = { rain: 0, initial: 0, pumped: 0, soaked: 0, drained: 0 };
  private rates: FloodRates = { rainMmH: 0, drainMmH: 0, networkPct: 0 };
  private depth: Float32Array = new Float32Array(0);
  private depthHours = -1;

  init(grid: TerrainGrid, params: FloodParams): void {
    this.grid = grid;
    this.params = params;
    const { width: w, height: h, cellSize: cs } = grid;
    const n = w * h;
    const [ox, oy] = params.origin;
    const cellAt = (x: number, y: number) => {
      const cx = Math.floor((x - ox) / cs);
      const cy = Math.floor((y - oy) / cs);
      return cx >= 0 && cy >= 0 && cx < w && cy < h ? cy * w + cx : -1;
    };
    const fillPolygon = (poly: Pt[], out: (c: number) => void) => {
      let x0 = Number.POSITIVE_INFINITY;
      let y0 = Number.POSITIVE_INFINITY;
      let x1 = Number.NEGATIVE_INFINITY;
      let y1 = Number.NEGATIVE_INFINITY;
      for (const [x, y] of poly) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
      let any = false;
      const cx0 = Math.max(0, Math.floor((x0 - ox) / cs));
      const cx1 = Math.min(w - 1, Math.floor((x1 - ox) / cs));
      const cy0 = Math.max(0, Math.floor((y0 - oy) / cs));
      const cy1 = Math.min(h - 1, Math.floor((y1 - oy) / cs));
      for (let cy = cy0; cy <= cy1; cy++)
        for (let cx = cx0; cx <= cx1; cx++)
          if (pointInPolygon(ox + (cx + 0.5) * cs, oy + (cy + 0.5) * cs, poly)) {
            out(cy * w + cx);
            any = true;
          }
      // Shapes that miss every cell centre still count by their centre.
      if (!any) {
        const c = cellAt((x0 + x1) / 2, (y0 + y1) / 2);
        if (c >= 0) out(c);
      }
    };
    /** Every cell within `width / 2` of the polyline. */
    const stampLine = (line: Pt[], width: number, out: (c: number) => void) => {
      const half = Math.max(width, cs * 0.6) / 2;
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1] as Pt;
        const [bx, by] = line[i] as Pt;
        const len = Math.hypot(bx - ax, by - ay);
        if (len === 0) continue;
        const nx = -(by - ay) / len;
        const ny = (bx - ax) / len;
        const steps = Math.ceil(len / (cs / 2));
        const across = Math.max(1, Math.ceil((2 * half) / (cs / 2)));
        for (let s = 0; s <= steps; s++)
          for (let a = 0; a <= across; a++) {
            const t = -half + (2 * half * a) / across;
            const c = cellAt(ax + ((bx - ax) * s) / steps + nx * t, ay + ((by - ay) * s) / steps + ny * t);
            if (c >= 0) out(c);
          }
      }
    };

    // Buildings → mask, remembering which cells each one covers.
    this.buildingMask = new Uint8Array(n);
    this.footprints = params.city.buildings.map((b) => {
      const cells: number[] = [];
      fillPolygon(b.p, (c) => cells.push(c));
      for (const c of cells) this.buildingMask[c] = 1;
      return cells;
    });
    this.edges = this.footprints.map((cells) => {
      const out = new Set<number>();
      for (const c of cells) {
        const x = c % w;
        for (const nb of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w])
          if (nb >= 0 && nb < n && !this.buildingMask[nb]) out.add(nb);
      }
      return [...out];
    });

    // Barrier line → its own mask, stamped one cell wide.
    this.barrierMask = this.buildingMask.slice();
    const line = params.city.barrier;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1] as Pt;
      const [bx, by] = line[i] as Pt;
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / (cs / 3));
      for (let s = 0; s <= steps; s++) {
        const c = cellAt(ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps);
        if (c >= 0) this.barrierMask[c] = 1;
      }
    }

    // Canals and ponds: deep cells whose level follows the network.
    this.canalMask = new Uint8Array(n);
    const markCanal = (c: number) => {
      if (!this.buildingMask[c]) this.canalMask[c] = 1;
    };
    for (const wtr of params.city.water ?? []) {
      if (wtr.p && wtr.p.length > 2) fillPolygon(wtr.p, markCanal);
      else if (wtr.c && wtr.c.length > 1) stampLine(wtr.c, wtr.w ?? 8, markCanal);
    }
    this.canalCells = [];
    for (let c = 0; c < n; c++) if (this.canalMask[c]) this.canalCells.push(c);
    this.canalBank = this.canalCells.length ? Math.min(...this.canalCells.map((c) => grid.elevation[c] as number)) : 0;

    // Road surface: drains, and smoother than plots.
    const roadMask = new Uint8Array(n);
    for (const r of params.city.roads)
      if (!r.e)
        stampLine(r.c, r.w, (c) => {
          roadMask[c] = 1;
        });
    // On foot: anywhere outside buildings, and over a canal only where a road crosses it.
    this.walkable = new Uint8Array(n);
    for (const r of params.city.roads)
      if ((r.e ?? 0) <= 1)
        stampLine(r.c, r.w, (c) => {
          this.walkable[c] = 1;
        });
    for (let c = 0; c < n; c++)
      this.walkable[c] = this.buildingMask[c] ? 0 : this.canalMask[c] ? (this.walkable[c] as number) : 1;
    const green = new Uint8Array(n);
    for (const g of params.city.green ?? [])
      fillPolygon(g.p, (c) => {
        green[c] = 1;
      });
    this.drainCells = [];
    this.greenCells = [];
    const manning = new Float32Array(n);
    const bed = new Float32Array(n);
    for (let c = 0; c < n; c++) {
      const free = !this.buildingMask[c] && !this.canalMask[c];
      if (free && roadMask[c]) this.drainCells.push(c);
      if (free && green[c] && !roadMask[c]) this.greenCells.push(c);
      manning[c] = roadMask[c] || this.canalMask[c] ? MANNING_ROAD : MANNING_OPEN;
      bed[c] = (grid.elevation[c] as number) - (this.canalMask[c] ? CANAL_DEPTH : 0);
    }
    this.sw = new ShallowWater({ width: w, height: h, cellSize: cs, bed, manning });
    this.area = n * cs * cs;

    // The low spot is read at the open land cell nearest it.
    const want = cellAt(params.city.lowSpot.x, params.city.lowSpot.y);
    // Read it at the lowest ground within 40 m: the named spot is a street, not the plot beside it.
    const near = this.nearestOpen(want >= 0 ? want : Math.floor(n / 2));
    this.source = near;
    const nx = near % w;
    const ny = Math.floor(near / w);
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = nx + dx;
        const y = ny + dy;
        const c = y * w + x;
        if (x < 0 || y < 0 || x >= w || y >= h || dx * dx + dy * dy > 16) continue;
        if (this.barrierMask[c] || this.canalMask[c]) continue;
        if ((grid.elevation[c] as number) < (grid.elevation[this.source] as number)) this.source = c;
      }

    // Impact sampling: road centrelines, POIs with their neighbours, zone points.
    this.roadCells = [];
    for (const r of params.city.roads)
      for (let i = 1; i < r.c.length; i++) {
        const [ax, ay] = r.c[i - 1] as Pt;
        const [bx, by] = r.c[i] as Pt;
        const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / cs));
        for (let s = 0; s < steps; s++) {
          const c = cellAt(ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps);
          if (c >= 0) this.roadCells.push(c);
        }
      }
    this.poiCells = params.city.pois.map((p) => {
      const c = cellAt(p.x, p.y);
      return c < 0 ? [] : [c, c - 1, c + 1, c - w, c + w].filter((nb) => nb >= 0 && nb < n);
    });
    this.zoneCells = params.city.zones.map((z) => z.pts.map(([x, y]) => cellAt(x, y)).filter((c) => c >= 0));
    this.reset();
  }

  private nearestOpen(start: number): number {
    const { width: w, height: h } = this.grid;
    const sx = start % w;
    const sy = Math.floor(start / w);
    for (let r = 0; r < Math.max(w, h); r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const x = sx + dx;
          const y = sy + dy;
          const c = y * w + x;
          if (x >= 0 && y >= 0 && x < w && y < h && !this.barrierMask[c] && !this.canalMask[c]) return c;
        }
    return start;
  }

  /** Back to the moment the rain starts, with the canals as full as the scenario says. */
  private reset(): void {
    const sw = this.sw;
    const s = this.params.scenario;
    const { width: w } = this.grid;
    const n = sw.h.length;
    sw.reset();
    const walls = (s.barrier ? this.barrierMask : this.buildingMask).slice();
    const tools = this.placeTools(s);
    for (const c of tools.sandbag) if (!this.canalMask[c]) walls[c] = 1;
    sw.setBlocked(walls);
    const blocked = sw.blocked;
    this.pumpCells = tools.pump.map((cells) => cells.filter((c) => !blocked[c]));
    const land = (c: number) => !blocked[c] && !this.canalMask[c];

    // Each roof's rain runs off evenly onto the open ground around it, up to a point; the rest is piped.
    const weight = new Float32Array(n);
    let roofs = 0;
    for (let c = 0; c < n; c++) weight[c] = land(c) ? 1 : 0;
    this.footprints.forEach((cells, i) => {
      roofs += cells.length;
      const open = (this.edges[i] ?? []).filter(land);
      for (const c of open) weight[c] = (weight[c] as number) + cells.length / open.length;
    });
    let spilled = 0;
    for (let c = 0; c < n; c++) {
      const k = weight[c] as number;
      if (k > RAIN_WEIGHT_MAX) weight[c] = RAIN_WEIGHT_MAX;
      if (k > 1) spilled += (weight[c] as number) - 1;
    }
    this.roofPiped = roofs - spilled;
    this.rainWeight = weight;
    this.rainWeightSum = weight.reduce((a, b) => a + b, 0);
    this.openGreen = this.greenCells.filter((c) => !blocked[c]);
    this.openCanals = this.canalCells.filter((c) => !blocked[c]);

    // Drains are on the roads. Ground that has no way to a road at this grid size (courtyards
    // boxed in by buildings: their real alleys are narrower than a cell) spills through a hidden
    // alley onto the nearest street that does.
    const drain = new Uint8Array(n);
    for (const c of this.drainCells) if (!blocked[c]) drain[c] = 1;
    const patchOf = new Int32Array(n).fill(-1);
    const patchHasDrain: boolean[] = [];
    for (let start = 0; start < n; start++) {
      if ((patchOf[start] as number) >= 0 || !land(start)) continue;
      const id = patchHasDrain.length;
      let drains = 0;
      const stack = [start];
      patchOf[start] = id;
      while (stack.length) {
        const c = stack.pop() as number;
        if (drain[c]) drains++;
        const x = c % w;
        for (const nb of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w])
          if (nb >= 0 && nb < n && (patchOf[nb] as number) < 0 && land(nb)) {
            patchOf[nb] = id;
            stack.push(nb);
          }
      }
      // A scrap of road boxed in by buildings is not the street network: it has an alley too.
      patchHasDrain.push(drains >= STREET_MIN_CELLS);
    }
    // Breadth-first from every street-connected cell, through buildings too: the nearest one wins.
    const street = new Int32Array(n).fill(-1);
    const queue: number[] = [];
    for (let c = 0; c < n; c++)
      if ((patchOf[c] as number) >= 0 && patchHasDrain[patchOf[c] as number]) {
        street[c] = c;
        queue.push(c);
      }
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q] as number;
      const x = c % w;
      for (const nb of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w])
        if (nb >= 0 && nb < n && (street[nb] as number) < 0) {
          street[nb] = street[c] as number;
          queue.push(nb);
        }
    }
    const from: number[] = [];
    const to: number[] = [];
    for (let c = 0; c < n; c++)
      if ((patchOf[c] as number) >= 0 && !patchHasDrain[patchOf[c] as number] && (street[c] as number) >= 0) {
        from.push(c);
        to.push(street[c] as number);
      }
    this.alleyFrom = Int32Array.from(from);
    this.alleyTo = Int32Array.from(to);
    this.openDrains = [];
    for (let c = 0; c < n; c++) if (drain[c]) this.openDrains.push(c);
    // Every road drain takes an equal share of the capacity for the whole area.
    this.drainShare = new Float32Array(this.openDrains.length).fill(
      this.openDrains.length ? n / this.openDrains.length : 0,
    );
    // Rubbish-blocked drains take nothing; the rest don't make up for them.
    const clogged = new Set(tools.clog);
    this.openDrains.forEach((c, k) => {
      if (clogged.has(c)) this.drainShare[k] = 0;
    });

    this.network = this.capacity() * Math.min(1, Math.max(0, s.canalPct / 100)) * 0.95;
    this.level = this.canalBank - FREEBOARD_MAX * (1 - this.network / this.capacity());
    for (const c of this.openCanals) sw.h[c] = Math.max(0, this.level - (sw.bed[c] as number));
    this.totals = { rain: 0, initial: this.network + sw.volume(), pumped: 0, soaked: 0, drained: 0 };
    this.rates = { rainMmH: rainAt(s, 0), drainMmH: 0, networkPct: (100 * this.network) / this.capacity() };
    this.hours = 0;
    this.depthHours = -1;
  }

  /** Cells under each placed tool: sandbags and clogged drains flat, one list per pump. */
  private placeTools(s: RainScenario) {
    const { width: w, height: hh, cellSize: cs } = this.grid;
    const [ox, oy] = this.params.origin;
    const around = (x: number, y: number, r: number) => {
      const cx = Math.floor((x - ox) / cs);
      const cy = Math.floor((y - oy) / cs);
      const out: number[] = [];
      const rc = Math.ceil(r);
      for (let dy = -rc; dy <= rc; dy++)
        for (let dx = -rc; dx <= rc; dx++) {
          const gx = cx + dx;
          const gy = cy + dy;
          if (gx >= 0 && gy >= 0 && gx < w && gy < hh && dx * dx + dy * dy <= r * r) out.push(gy * w + gx);
        }
      return out;
    };
    const sandbag: number[] = [];
    const clog: number[] = [];
    const pump: number[][] = [];
    for (const t of s.tools ?? []) {
      if (t.kind === 'sandbag') sandbag.push(...around(t.x, t.y, SANDBAG_CELLS));
      else if (t.kind === 'clog') clog.push(...around(t.x, t.y, CLOG_M / cs));
      else pump.push(around(t.x, t.y, PUMP_REACH_CELLS));
    }
    return { sandbag, clog, pump };
  }

  /** Off-map network storage when the canals stand at `level`. */
  private offMap(level: number): number {
    return Math.max(0, this.capacity() * (1 - (this.canalBank - level) / FREEBOARD_MAX));
  }

  /**
   * Share the network's water between the canals on the map and the storage beyond it, so both
   * stand at one level: what ran into a canal raises the level everywhere, and an over-full
   * network lifts the canals over their banks.
   */
  private settleNetwork(): void {
    const h = this.sw.h;
    const bed = this.sw.bed;
    const cellArea = this.sw.dx * this.sw.dx;
    const cells = this.openCanals;
    let total = this.network;
    for (const c of cells) total += (h[c] as number) * cellArea;
    const stored = (L: number) => {
      let v = this.offMap(L);
      for (const c of cells) {
        const d = L - (bed[c] as number);
        if (d > 0) v += d * cellArea;
      }
      return v;
    };
    // The level moves little per step: bracket around the last one, widen if needed, then bisect.
    let lo = this.level - 0.05;
    let hi = this.level + 0.05;
    while (stored(lo) > total && lo > this.canalBank - FREEBOARD_MAX - CANAL_DEPTH) lo -= 0.5;
    while (stored(hi) < total) hi += 0.5;
    for (let k = 0; k < 14; k++) {
      const mid = 0.5 * (lo + hi);
      if (stored(mid) < total) lo = mid;
      else hi = mid;
    }
    this.level = 0.5 * (lo + hi);
    let onMap = 0;
    for (const c of cells) {
      const d = Math.max(0, this.level - (bed[c] as number));
      h[c] = d;
      onMap += d * cellArea;
    }
    this.network = total - onMap;
  }

  private capacity(): number {
    return (NETWORK_MM / 1000) * this.area;
  }

  /** Canal water below the lowest bank, m; negative when the canals are over their banks. */
  private freeboard(): number {
    return this.canalBank - this.level;
  }

  setScenario(scenario: RainScenario): void {
    this.params = { ...this.params, scenario };
    this.reset();
  }

  /** Run to `hours` after the rain starts (from the start again if that is earlier than now). */
  setTime(hours: number): void {
    if (hours < this.hours - 1e-9) this.reset();
    this.step((hours - this.hours) * 3600);
  }

  /** Advance the simulation by `dt` seconds. */
  step(dt: number): void {
    let left = dt;
    const drained0 = this.totals.drained;
    while (left > 1e-6) {
      const sub = Math.min(left, this.stableDt());
      this.substep(sub);
      left -= sub;
    }
    const s = this.params.scenario;
    this.rates = {
      rainMmH: rainAt(s, this.hours),
      drainMmH: dt > 0 ? ((this.totals.drained - drained0) / this.area) * 1000 * (3600 / dt) : this.rates.drainMmH,
      networkPct: (100 * this.network) / this.capacity(),
    };
  }

  private stableDt(): number {
    // Canal cells sit at one level, so their depth does not set the pace; spilling over the banks does.
    const spill = Math.max(0, -this.freeboard());
    const dt = this.sw.stableDt(5, this.canalMask);
    return spill > 1e-3 ? Math.min(dt, (0.7 * this.sw.dx) / Math.sqrt(9.81 * spill)) : dt;
  }

  private substep(dt: number): void {
    const sw = this.sw;
    const h = sw.h;
    const cellArea = sw.dx * sw.dx;
    const s = this.params.scenario;

    // 1. Rain: on open ground, on the ground beside each roof, and straight into the canals.
    const r = (rainAt(s, this.hours) / 1000 / 3600) * dt;
    if (r > 0) {
      const wgt = this.rainWeight;
      for (let c = 0; c < h.length; c++) {
        const k = wgt[c] as number;
        if (k > 0) h[c] = (h[c] as number) + r * k;
      }
      const piped = r * this.roofPiped * cellArea;
      this.network += r * this.openCanals.length * cellArea + piped;
      this.totals.drained += piped;
      this.totals.rain += r * (this.rainWeightSum + this.openCanals.length + this.roofPiped) * cellArea;
    }

    // 2. Street drains, slower as the canals fill and the water has less head to push out.
    const head = Math.min(1, Math.max(0, this.freeboard() / DRAIN_HEAD));
    if (this.openDrains.length && head > 0) {
      const perShare = (s.drainMmH / 1000 / 3600) * Math.sqrt(head) * dt;
      const drains = this.openDrains;
      const share = this.drainShare;
      let took = 0;
      for (let k = 0; k < drains.length; k++) {
        const c = drains[k] as number;
        const v = h[c] as number;
        const cap = perShare * (share[k] as number);
        const t = Math.min(v, cap);
        h[c] = v - t;
        took += t;
      }
      this.network += took * cellArea;
      this.totals.drained += took * cellArea;
    }

    // 2b. Boxed-in courtyards spill through their alleys onto the street.
    for (let k = 0; k < this.alleyFrom.length; k++) {
      const c = this.alleyFrom[k] as number;
      const v = (h[c] as number) - ALLEY_KEEP;
      if (v > 0) {
        h[c] = ALLEY_KEEP;
        const t = this.alleyTo[k] as number;
        h[t] = (h[t] as number) + v;
      }
    }

    // 2c. Mobile pumps lift water from around them into the canals.
    for (const cells of this.pumpCells) {
      let avail = 0;
      for (const c of cells) avail += h[c] as number;
      const take = Math.min(avail, (PUMP_M3S * dt) / cellArea);
      if (take <= 0) continue;
      const f = 1 - take / avail;
      for (const c of cells) h[c] = (h[c] as number) * f;
      this.network += take * cellArea;
    }

    // 3. Some rain soaks into parks.
    const soak = (SOAK_MMH / 1000 / 3600) * dt;
    let soaked = 0;
    for (const c of this.openGreen) {
      const v = h[c] as number;
      const t = Math.min(v, soak);
      h[c] = v - t;
      soaked += t;
    }
    this.totals.soaked += soaked * cellArea;

    // 4. Pumping stations empty the network.
    const pump = Math.min(this.network, (PUMP_SHARE * s.drainMmH * this.area * dt) / 1000 / 3600);
    this.network -= pump;
    this.totals.pumped += pump;

    // 5. Water runs over the ground.
    sw.step(dt);

    // 6. Canals and the network beyond the map settle to one level.
    this.settleNetwork();
    this.hours += dt / 3600;
  }

  /** Water depth on the ground per cell, metres; canals show only what is over their banks. */
  getState(): Float32Array {
    if (this.depthHours === this.hours) return this.depth;
    const h = this.sw.h;
    const d = new Float32Array(h.length);
    for (let c = 0; c < h.length; c++) {
      const v = h[c] as number;
      d[c] = this.canalMask[c] ? Math.max(0, v - CANAL_DEPTH) : v;
    }
    this.depth = d;
    this.depthHours = this.hours;
    return d;
  }

  /** Depth at the low spot, cm. */
  lowSpotCm(): number {
    return (this.sw.h[this.source] as number) * 100;
  }

  getRates(): FloodRates {
    return this.rates;
  }

  budget(): FloodBudget {
    const canalOnMap = this.openCanals.reduce((v, c) => v + (this.sw.h[c] as number), 0) * this.sw.dx ** 2;
    return {
      rain: this.totals.rain,
      initial: this.totals.initial,
      surface: this.sw.volume(this.canalMask),
      network: this.network + canalOnMap,
      pumped: this.totals.pumped,
      soaked: this.totals.soaked,
    };
  }

  getImpact(): FloodImpact {
    return this.impactOf(this.getState());
  }

  /** Grid cell under a point in local metres, or -1 off the map. */
  cellAt(x: number, y: number): number {
    const { width: w, height: h, cellSize: cs } = this.grid;
    const cx = Math.floor((x - this.params.origin[0]) / cs);
    const cy = Math.floor((y - this.params.origin[1]) / cs);
    return cx < 0 || cy < 0 || cx >= w || cy >= h ? -1 : cy * w + cx;
  }

  /** Centre of a cell in local metres. */
  cellCentre(c: number): Pt {
    const { width: w, cellSize: cs } = this.grid;
    return [this.params.origin[0] + ((c % w) + 0.5) * cs, this.params.origin[1] + (Math.floor(c / w) + 0.5) * cs];
  }

  /** Whether the cell is under a building. */
  isBuilding(c: number): boolean {
    return !!this.buildingMask[c];
  }

  /**
   * The safest short walk from `from` to whichever of `targets` is easiest to reach on depth grid
   * `d`: never through water deeper than `maxWadeM` (or than where it starts, if that is deeper),
   * and avoiding deep water where a detour is short. Targets standing in more than 30 cm don't count. Null when none can be reached.
   */
  route(d: Float32Array, from: Pt, targets: Pt[], maxWadeM = WALK_MAX_M): EvacRoute | null {
    const { width: w, height: hh } = this.grid;
    const cs = this.grid.cellSize;
    const n = w * hh;
    const nearestWalk = (x: number, y: number) => {
      const c0 = this.cellAt(x, y);
      if (c0 < 0) return -1;
      for (let r = 0; r <= 4; r++)
        for (let dy = -r; dy <= r; dy++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const cx = (c0 % w) + dx;
            const cy = Math.floor(c0 / w) + dy;
            const c = cy * w + cx;
            if (cx >= 0 && cy >= 0 && cx < w && cy < hh && this.walkable[c]) return c;
          }
      return -1;
    };
    const start = nearestWalk(from[0], from[1]);
    if (start < 0) return null;
    // Already standing in deep water: wading no deeper than here is still the way out.
    const limit = Math.max(maxWadeM, (d[start] as number) + 0.05);
    const goal = new Int32Array(n).fill(-1);
    targets.forEach(([x, y], i) => {
      const c = nearestWalk(x, y);
      if (c >= 0 && (d[c] as number) <= 0.3) goal[c] = i;
    });
    const cost = new Float64Array(n).fill(Number.POSITIVE_INFINITY);
    const prev = new Int32Array(n).fill(-1);
    const heap = new MinHeap();
    cost[start] = 0;
    heap.push(start, 0);
    let end = -1;
    const pace = (c: number) => 1 + 6 * Math.max(0, (d[c] as number) - 0.05);
    while (heap.size) {
      const [c, k] = heap.pop();
      if (k > (cost[c] as number)) continue;
      if ((goal[c] as number) >= 0) {
        end = c;
        break;
      }
      const x = c % w;
      const y = Math.floor(c / w);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= hh) continue;
          const nb = ny * w + nx;
          if (!this.walkable[nb] || (d[nb] as number) > limit) continue;
          // No squeezing diagonally between two buildings.
          if (dx && dy && (!this.walkable[y * w + nx] || !this.walkable[ny * w + x])) continue;
          const nk = (k as number) + (dx && dy ? Math.SQRT2 : 1) * cs * 0.5 * (pace(c) + pace(nb));
          if (nk < (cost[nb] as number)) {
            cost[nb] = nk;
            prev[nb] = c;
            heap.push(nb, nk);
          }
        }
    }
    if (end < 0) return null;
    const cells: number[] = [];
    for (let c = end; c >= 0; c = prev[c] as number) cells.push(c);
    cells.reverse();
    const path = cells.map((c) => this.cellCentre(c));
    let lengthM = 0;
    let maxCm = 0;
    for (let i = 0; i < cells.length; i++) {
      maxCm = Math.max(maxCm, (d[cells[i] as number] as number) * 100);
      if (i)
        lengthM += Math.hypot((path[i] as Pt)[0] - (path[i - 1] as Pt)[0], (path[i] as Pt)[1] - (path[i - 1] as Pt)[1]);
    }
    return { path, target: goal[end] as number, lengthM, maxCm };
  }

  /** Impact of any depth grid on this city, e.g. a stored frame. */
  impactOf(d: Float32Array): FloodImpact {
    const cs = this.grid.cellSize;
    let peak = 0;
    let wet = 0;
    for (let i = 0; i < d.length; i++) {
      const v = d[i] as number;
      if (v > peak) peak = v;
      if (v > 0.1) wet++;
    }
    let buildings = 0;
    for (const edge of this.edges) if (edge.some((c) => (d[c] as number) > IMPASSABLE_M)) buildings++;
    let roadCells = 0;
    for (const c of this.roadCells) if ((d[c] as number) > IMPASSABLE_M) roadCells++;
    const features: Record<string, number> = { hospital: 0, school: 0, station: 0 };
    const wetPois: number[] = [];
    this.params.city.pois.forEach((p, i) => {
      if (!(this.poiCells[i] ?? []).some((c) => (d[c] as number) > 0.1)) return;
      features[p.kind] = (features[p.kind] ?? 0) + 1;
      wetPois.push(i);
    });
    features.building = buildings;
    return {
      peak: Math.round(peak * 100),
      affectedAreaKm2: (wet * cs * cs) / 1e6,
      features,
      buildingsOver30cm: buildings,
      roadKmImpassable: (roadCells * cs) / 1000,
      wetPois,
      zones: this.params.city.zones.map((z, i) => ({
        name: z.name,
        cm: Math.round(Math.max(0, ...(this.zoneCells[i] ?? []).map((c) => d[c] as number)) * 100),
      })),
    };
  }
}
