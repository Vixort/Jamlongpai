import { bathtubFlood } from './bathtub';
import type { TerrainGrid } from './grid';
import type { HazardModule, ImpactSummary } from './hazard';
import { depthAtLowSpot, type RainScenario } from './rainfall';

export type Pt = [number, number];

/** A prebuilt city in local metres (x east, y north), as written by `scripts/build-city.mts`. */
export interface CityInput {
  buildings: { p: Pt[]; h: number }[];
  roads: { c: Pt[]; w: number }[];
  pois: { kind: 'hospital' | 'school' | 'station'; x: number; y: number; name?: string }[];
  zones: { name: string; pts: Pt[] }[];
  barrier: Pt[];
  lowSpot: { x: number; y: number };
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

const IMPASSABLE_M = 0.3;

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
 * Flood sandbox: the rain curve gives the depth at the low spot, and the water
 * spreads from there over the terrain, around buildings (and the barrier).
 */
export class FloodSandbox implements HazardModule<FloodParams> {
  readonly id = 'flood';
  hours = 0;
  private grid!: TerrainGrid;
  private params!: FloodParams;
  private buildingMask!: Uint8Array;
  private barrierMask!: Uint8Array;
  private source = 0;
  private depth: Float32Array = new Float32Array(0);
  /** Per building: the open cells just outside its footprint. */
  private edges: number[][] = [];
  private roadCells: number[] = [];
  private poiCells: number[][] = [];
  private zoneCells: number[][] = [];

  init(grid: TerrainGrid, params: FloodParams): void {
    this.grid = grid;
    this.params = params;
    const { width: w, height: h, cellSize: cs } = grid;
    const [ox, oy] = params.origin;
    const cellAt = (x: number, y: number) => {
      const cx = Math.floor((x - ox) / cs);
      const cy = Math.floor((y - oy) / cs);
      return cx >= 0 && cy >= 0 && cx < w && cy < h ? cy * w + cx : -1;
    };

    // Buildings → mask, remembering which cells each one covers.
    this.buildingMask = new Uint8Array(w * h);
    const footprints: number[][] = [];
    for (const b of params.city.buildings) {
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
      const cells: number[] = [];
      const cx0 = Math.max(0, Math.floor((x0 - ox) / cs));
      const cx1 = Math.min(w - 1, Math.floor((x1 - ox) / cs));
      const cy0 = Math.max(0, Math.floor((y0 - oy) / cs));
      const cy1 = Math.min(h - 1, Math.floor((y1 - oy) / cs));
      for (let cy = cy0; cy <= cy1; cy++)
        for (let cx = cx0; cx <= cx1; cx++)
          if (pointInPolygon(ox + (cx + 0.5) * cs, oy + (cy + 0.5) * cs, b.p)) cells.push(cy * w + cx);
      // Small buildings that miss every cell centre still count by their centre.
      if (cells.length === 0) {
        const c = cellAt((x0 + x1) / 2, (y0 + y1) / 2);
        if (c >= 0) cells.push(c);
      }
      for (const c of cells) this.buildingMask[c] = 1;
      footprints.push(cells);
    }
    this.edges = footprints.map((cells) => {
      const out = new Set<number>();
      for (const c of cells) {
        const x = c % w;
        for (const n of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w])
          if (n >= 0 && n < w * h && !this.buildingMask[n]) out.add(n);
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

    // Water starts at the open cell nearest the low spot.
    const want = cellAt(params.city.lowSpot.x, params.city.lowSpot.y);
    this.source = this.nearestOpen(want >= 0 ? want : Math.floor((w * h) / 2));

    const sample = (pts: Pt[]) => pts.map(([x, y]) => cellAt(x, y)).filter((c) => c >= 0);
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
      return c < 0 ? [] : [c, c - 1, c + 1, c - w, c + w].filter((n) => n >= 0 && n < w * h);
    });
    this.zoneCells = params.city.zones.map((z) => sample(z.pts));
    this.setTime(0);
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
          if (x >= 0 && y >= 0 && x < w && y < h && !this.barrierMask[y * w + x]) return y * w + x;
        }
    return start;
  }

  setScenario(scenario: RainScenario): void {
    this.params = { ...this.params, scenario };
    this.setTime(this.hours);
  }

  /** Jump to `hours` after the rain starts and recompute the water. */
  setTime(hours: number): void {
    this.hours = hours;
    const g = this.grid;
    const s = this.params.scenario;
    const cm = depthAtLowSpot(s, hours);
    g.obstacle = s.barrier ? this.barrierMask : this.buildingMask;
    const w = g.width;
    const src = { x: this.source % w, y: Math.floor(this.source / w) };
    this.depth =
      cm > 0 ? bathtubFlood(g, [src], (g.elevation[this.source] as number) + cm / 100) : new Float32Array(w * g.height);
  }

  step(dt: number): void {
    this.setTime(this.hours + dt / 3600);
  }

  getState(): Float32Array {
    return this.depth;
  }

  getImpact(): FloodImpact {
    const d = this.depth;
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
