/**
 * Synthetic ground for a place, in metres above mean sea level.
 *
 * Within ~1.5 km of central Bangkok the real ground varies by less than the error of free DEMs
 * (≈2 m), so we build plausible relief from the street layout instead:
 *
 * - a slow, gentle relief (±15 cm over a few hundred metres) and a shallow bowl at the place's
 *   known low spot, so that is still where the water ends up deepest;
 * - plots filled 25 cm above the main roads, as people raise their land;
 * - sois 10 cm below the main roads they lead off: older, narrower, and sunk over the years;
 * - sags along the roads every ~80–150 m where water ponds first;
 * - dips at road junctions and on the ground road under a flyover.
 *
 * Everything is seeded from the place, so a rebuild gives the same ground.
 */
type Pt = [number, number];

export interface TerrainRoad {
  c: Pt[];
  w: number;
  /** OSM highway class. */
  k: string;
  /** Deck level: 0/undefined = on the ground, ≥1 = bridge or flyover. */
  e?: number;
}

export interface TerrainInput {
  sizeM: number;
  cell: number;
  roads: TerrainRoad[];
  lowSpot: { x: number; y: number };
  /** Anything stable, e.g. the slug; seeds the noise. */
  seed: string;
}

const MAIN = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
const BASE = 1.5;
const PLOT_RISE = 0.25;
const SOI_DROP = 0.1;
const SAG = 0.12;
const JUNCTION_DIP = 0.06;
const UNDER_FLYOVER_DIP = 0.08;

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Smooth value noise in [-1, 1] with features about `scale` metres apart. */
function valueNoise(seed: number, scale: number) {
  const hash = (x: number, y: number) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  return (px: number, py: number) => {
    const x = px / scale;
    const y = py / scale;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi);
    const b = hash(xi + 1, yi);
    const c = hash(xi, yi + 1);
    const d = hash(xi + 1, yi + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  };
}

/** Marks every cell within `w / 2` of the polyline (at least the cell under it). */
export function stampLine(mask: Uint8Array, n: number, half: number, cell: number, line: Pt[], w: number, value = 1) {
  const r = Math.max(1, Math.round(w / 2 / cell));
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1] as Pt;
    const [bx, by] = line[i] as Pt;
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / (cell / 2));
    for (let s = 0; s <= steps; s++) {
      const t = steps ? s / steps : 0;
      const cx = Math.floor((ax + (bx - ax) * t + half) / cell);
      const cy = Math.floor((ay + (by - ay) * t + half) / cell);
      for (let dy = -r + 1; dy < r; dy++)
        for (let dx = -r + 1; dx < r; dx++) {
          const x = cx + dx;
          const y = cy + dy;
          if (x >= 0 && y >= 0 && x < n && y < n) mask[y * n + x] = value;
        }
    }
  }
}

export function buildTerrain({ sizeM, cell, roads, lowSpot, seed }: TerrainInput): Float32Array {
  const n = Math.round(sizeM / cell);
  const half = sizeM / 2;
  const s = hashSeed(seed);
  const relief = valueNoise(s, 420);
  const sags = valueNoise(s ^ 0x9e3779b9, 110);

  // 0 = plot, 1 = main road, 2 = soi. Main roads stamped last so they win at junctions.
  const kind = new Uint8Array(n * n);
  const ground = roads.filter((r) => !r.e);
  for (const r of ground) if (!MAIN.has(r.k)) stampLine(kind, n, half, cell, r.c, r.w, 2);
  for (const r of ground) if (MAIN.has(r.k)) stampLine(kind, n, half, cell, r.c, r.w, 1);

  // How many separate roads touch each cell: 2 or more is a junction.
  const touches = new Uint8Array(n * n);
  const once = new Uint8Array(n * n);
  for (const r of ground) {
    once.fill(0);
    stampLine(once, n, half, cell, r.c, Math.max(r.w, cell));
    for (let i = 0; i < once.length; i++) if (once[i]) touches[i] = Math.min(255, (touches[i] as number) + 1);
  }
  const underFlyover = new Uint8Array(n * n);
  for (const r of roads) if (r.e && r.e > 0) stampLine(underFlyover, n, half, cell, r.c, r.w);

  const elev = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const px = x * cell + cell / 2 - half;
      const py = y * cell + cell / 2 - half;
      const dist = Math.hypot(px - lowSpot.x, py - lowSpot.y);
      const bowl = 0.55 * Math.exp(-(dist * dist) / (2 * 220 ** 2));
      const trend = 0.2 * (dist / sizeM);
      let z = BASE - bowl + trend + 0.15 * relief(px, py);
      const k = kind[i] as number;
      if (k === 0) z += PLOT_RISE;
      else {
        if (k === 2) z -= SOI_DROP;
        // Sags: only the low half of the noise digs in, so roads get separate puddles, not waves.
        z -= SAG * Math.max(0, -sags(px, py));
        if ((touches[i] as number) >= 2) z -= JUNCTION_DIP;
        if (underFlyover[i]) z -= UNDER_FLYOVER_DIP;
      }
      elev[i] = Math.round(z * 1000) / 1000;
    }
  return elev;
}

/**
 * A flood wall around the low spot on the side the water comes from: a 240° arc 180 m out,
 * open on the side facing away from the middle of the map (downhill, where water leaves).
 */
export function buildBarrier(lowSpot: { x: number; y: number }, radius = 180): Pt[] {
  const facing = Math.atan2(-lowSpot.y, -lowSpot.x);
  const pts: Pt[] = [];
  const span = (240 * Math.PI) / 180;
  for (let i = 0; i <= 24; i++) {
    const a = facing - span / 2 + (span * i) / 24;
    pts.push([
      Math.round((lowSpot.x + Math.cos(a) * radius) * 10) / 10,
      Math.round((lowSpot.y + Math.sin(a) * radius) * 10) / 10,
    ]);
  }
  return pts;
}
