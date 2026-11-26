import type { CityData } from './model';

type Pt = [number, number];

/**
 * Cuts a place's map to its square, so nothing sticks out past the edge of the model.
 *
 * build-city keeps any road, rail line, canal or building that has at least one point inside the
 * square, so long ways (expressways, the BTS line, canals) ran on for hundreds of metres into the
 * empty space round the city. Here lines are cut where they cross the edge and areas are trimmed to
 * the square, like a cut-away architectural model.
 */
export function clipCity(city: CityData): CityData {
  const h = city.sizeM / 2;
  const lines = <T extends { c: Pt[] }>(list: T[]) => list.flatMap((r) => clipLine(r.c, h).map((c) => ({ ...r, c })));
  const areas = <T extends { p: Pt[] }>(list: T[], minArea = 1) =>
    list.flatMap((a) => {
      const p = clipPoly(a.p, h);
      return p.length >= 3 && Math.abs(area(p)) >= minArea ? [{ ...a, p }] : [];
    });
  return {
    ...city,
    roads: lines(city.roads),
    rail: city.rail && lines(city.rail),
    water: city.water.flatMap((w): CityData['water'] => {
      if (w.c) return clipLine(w.c, h).map((c) => ({ ...w, c }));
      if (w.p) {
        const p = clipPoly(w.p, h);
        return p.length >= 3 ? [{ ...w, p }] : [];
      }
      return [];
    }),
    // A sliver of a building at the edge reads as a wall: keep only pieces of a useful size.
    buildings: areas(city.buildings, 12),
    green: city.green && areas(city.green),
    sites: city.sites && areas(city.sites),
    barrier: clipLine(city.barrier, h)[0] ?? [],
  };
}

const same = (a: Pt | undefined, b: Pt) => !!a && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;

/** Liang–Barsky: the part of segment a→b inside the square |x|,|y| ≤ h, or null. */
function clipSegment(a: Pt, b: Pt, h: number): [Pt, Pt] | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, a[0] + h],
    [dx, h - a[0]],
    [-dy, a[1] + h],
    [dy, h - a[1]],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  return [
    [a[0] + t0 * dx, a[1] + t0 * dy],
    [a[0] + t1 * dx, a[1] + t1 * dy],
  ];
}

/** A polyline cut to the square; one way that leaves and comes back becomes several pieces. */
export function clipLine(line: Pt[], h: number): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  const flush = () => {
    if (cur.length >= 2) out.push(cur);
    cur = [];
  };
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1] as Pt;
    const b = line[i] as Pt;
    const s = clipSegment(a, b, h);
    if (!s) {
      flush();
      continue;
    }
    if (!same(cur[cur.length - 1], s[0])) {
      flush();
      cur.push(s[0]);
    }
    cur.push(s[1]);
    if (!same(s[1], b)) flush();
  }
  flush();
  return out;
}

/** Sutherland–Hodgman against the four sides of the square. */
export function clipPoly(poly: Pt[], h: number): Pt[] {
  let pts = poly;
  const sides: [(p: Pt) => boolean, (a: Pt, b: Pt) => Pt][] = [
    [(p) => p[0] >= -h, (a, b) => cross(a, b, 0, -h)],
    [(p) => p[0] <= h, (a, b) => cross(a, b, 0, h)],
    [(p) => p[1] >= -h, (a, b) => cross(a, b, 1, -h)],
    [(p) => p[1] <= h, (a, b) => cross(a, b, 1, h)],
  ];
  for (const [inside, hit] of sides) {
    if (pts.length === 0) break;
    const next: Pt[] = [];
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i] as Pt;
      const prev = pts[(i + pts.length - 1) % pts.length] as Pt;
      if (inside(cur)) {
        if (!inside(prev)) next.push(hit(prev, cur));
        next.push(cur);
      } else if (inside(prev)) next.push(hit(prev, cur));
    }
    pts = next;
  }
  return pts;
}

/** Where segment a→b crosses the line `axis` = v (0: x, 1: y). */
function cross(a: Pt, b: Pt, axis: 0 | 1, v: number): Pt {
  const t = (v - a[axis]) / (b[axis] - a[axis]);
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

function area(p: Pt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i] as Pt;
    const b = p[(i + 1) % p.length] as Pt;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}
