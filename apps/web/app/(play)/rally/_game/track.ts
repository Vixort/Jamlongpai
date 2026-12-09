import { MAPS, type MapDef, type MapId } from './maps';

/**
 * A course laid out in metres. x is east, z is "north" (forward), y is up. A heading h points along
 * (sin h, cos h); "right" as seen from behind the boat is (-cos h, sin h), and turning right lowers h.
 * Built the same way on the big screen and on every phone from the map and seed, so only moving
 * things ever go over the network.
 */

export const STEP_M = 2;
/** Grandma roofs: the roof top height, and how far past the bank a grandma stands. */
export const ROOF_Y = 2.8;
export const ROOF_GAP = 5.2;
/** Trunk radius of a tree in the lane, and of a post in a shortcut. */
export const TREE_R = 1.1;
export const POST_R = 0.25;
/** Water after the finish line, to stop in. */
export const RUNOUT = 70;
/** On a land course: how high above the ground a grandma waits on her porch. */
export const PORCH_Y = 0.7;

export interface Ramp {
  s: number;
  /** Lateral span, right positive. */
  lo: number;
  hi: number;
  /** 0 low hop, 1 normal, 2 big jump, 3 launcher. */
  size: 0 | 1 | 2 | 3;
  /** A leap: where a boat hitting it at boost speed lands. */
  to?: number;
}
export interface Pad {
  s: number;
  lat: number;
  lo: number;
  hi: number;
  x: number;
  z: number;
  h: number;
}
export interface Current {
  s0: number;
  s1: number;
  lat: number;
  w: number;
}
export interface Box {
  s: number;
  lat: number;
  x: number;
  z: number;
  /** In a shortcut: only good things. */
  good?: boolean;
}
/** A shortcut: a straight channel from 3 m inside the lane at s0 to 3 m inside it at s1. */
export interface Cut {
  s0: number;
  s1: number;
  side: -1 | 1;
  half: number;
  x0: number;
  z0: number;
  h: number;
  len: number;
  /** Ground height at either end; between them it is a straight slope. */
  y0: number;
  y1: number;
  /** Only nitro gets up it. */
  steep: boolean;
}
export interface Spot {
  s: number;
  /** -1 left bank, 1 right bank. */
  side: -1 | 1;
  lat: number;
  x: number;
  z: number;
  /** Roof (or porch) top height, from the ground. */
  y: number;
}
export interface Debris {
  s: number;
  lat: number;
  x: number;
  z: number;
  r: number;
  /** 0–2 floating junk, 3 a tree in the lane, 4 a post in a shortcut. */
  kind: 0 | 1 | 2 | 3 | 4;
}

export interface Track {
  map: MapDef;
  n: number;
  length: number;
  finish: number;
  X: Float32Array;
  Z: Float32Array;
  H: Float32Array;
  HALF: Float32Array;
  /** Ground height of the road (0 on water). */
  Y: Float32Array;
  ZONE: Uint8Array;
  /** A land course: hills, shoulders, no water. */
  land: boolean;
  ramps: Ramp[];
  pads: Pad[];
  currents: Current[];
  boxes: Box[];
  cuts: Cut[];
  /** Roofs with a grandma waiting on top. */
  grandmas: Spot[];
  debris: Debris[];
}

/** A small seeded random generator, so every device builds the same course. */
export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrack(id: MapId, seed: number): Track {
  const map = MAPS[id];
  const total = map.segs.reduce((a, s) => a + s[0], 0);
  const n = Math.floor(total / STEP_M) + 1;
  const X = new Float32Array(n);
  const Z = new Float32Array(n);
  const H = new Float32Array(n);
  const HALF = new Float32Array(n);
  const ZONE = new Uint8Array(n);
  let x = 0;
  let z = 0;
  let h = 0;
  let i = 0;
  for (const [len, turn, zone, wide] of map.segs) {
    const steps = Math.round(len / STEP_M);
    const dh = (-turn * Math.PI) / 180 / steps;
    for (let k = 0; k < steps && i < n; k++, i++) {
      X[i] = x;
      Z[i] = z;
      H[i] = h;
      ZONE[i] = zone;
      HALF[i] = wide ?? map.zones[zone]?.half ?? 12;
      h += dh;
      x += Math.sin(h) * STEP_M;
      z += Math.cos(h) * STEP_M;
    }
  }
  for (; i < n; i++) {
    X[i] = x;
    Z[i] = z;
    H[i] = h;
    ZONE[i] = ZONE[i - 1] ?? 0;
    HALF[i] = HALF[i - 1] ?? 12;
    x += Math.sin(h) * STEP_M;
    z += Math.cos(h) * STEP_M;
  }
  // Ease the width between zones so the banks never jump.
  const half = Float32Array.from(HALF);
  for (let j = 0; j < n; j++) {
    let sum = 0;
    let c = 0;
    for (let k = -12; k <= 12; k++) {
      const v = half[j + k];
      if (v !== undefined) {
        sum += v;
        c++;
      }
    }
    HALF[j] = sum / c;
  }
  const Y = heights(map.hills ?? [], n);

  const t: Track = {
    map,
    n,
    length: (n - 1) * STEP_M,
    finish: (n - 1) * STEP_M - RUNOUT,
    X,
    Z,
    H,
    HALF,
    Y,
    ZONE,
    land: !!map.hills,
    ramps: [],
    pads: [],
    currents: map.currents.map(([s0, s1, lat, w]) => ({ s0, s1, lat, w })),
    boxes: [],
    cuts: [],
    grandmas: [],
    debris: [],
  };
  const r = rng(seed);

  for (const [s, side, size = 1, to] of map.ramps) {
    const w = halfAt(t, s);
    const [lo, hi] =
      side === 3
        ? [-1.25, 1.25]
        : side === 2
          ? [-w, w]
          : side === 0
            ? [-w * 0.35, w * 0.35]
            : side > 0
              ? [1, w - 1.5]
              : [-w + 1.5, -1];
    t.ramps.push({ s, lo, hi, size, to });
  }
  for (const [s0, s1, side, half, inside] of map.cuts) {
    const a = at(t, s0, side * (halfAt(t, s0) - 3));
    const b = at(t, s1, side * (halfAt(t, s1) - 3));
    const c: Cut = {
      s0,
      s1,
      side,
      half,
      x0: a.x,
      z0: a.z,
      h: Math.atan2(b.x - a.x, b.z - a.z),
      len: Math.hypot(b.x - a.x, b.z - a.z),
      y0: groundS(t, s0),
      y1: groundS(t, s1),
      steep: inside === 'steep',
    };
    t.cuts.push(c);
    if (inside === 'posts' || inside === 'trees') {
      // Staggered posts (or trunks) between the banks: weave or nearly stop.
      const tree = inside === 'trees';
      const gap = tree ? 13 : 8;
      const off = tree ? c.half * 0.45 : 1.1;
      for (let u = 9, k = 0; u < c.len - 8; u += gap, k++) {
        const p = cutAt(c, u, k % 2 ? -off : off);
        t.debris.push({ s: cutS(c, u), lat: 0, x: p.x, z: p.z, r: tree ? TREE_R : POST_R, kind: tree ? 3 : 4 });
      }
    } else if (inside === 'boxes') {
      for (const d of [-1.1, 1.1]) {
        const p = cutAt(c, c.len / 2, d);
        t.boxes.push({ s: cutS(c, c.len / 2), lat: 0, x: p.x, z: p.z, good: true });
      }
    }
  }
  for (const [s, lat] of map.pads) {
    const p = at(t, s, lat);
    t.pads.push({ s, lat, lo: lat - 2, hi: lat + 2, x: p.x, z: p.z, h: p.h });
  }
  for (const s of map.boxes) {
    const w = halfAt(t, s) - 2.5;
    for (let k = 0; k < 5; k++) {
      const lat = -w + ((2 * w) / 4) * k;
      const p = at(t, s, lat);
      t.boxes.push({ s, lat, x: p.x, z: p.z });
    }
  }
  // Grandmas wait on most of the map's flat roofs, now and then two on the same roof.
  for (const [s, side] of map.roofs) {
    if (r() < 0.2) continue;
    const lat = side * (halfAt(t, s) + ROOF_GAP);
    for (const ds of r() < 0.25 ? [0, 3.5] : [0]) {
      const p = at(t, s + ds, lat);
      t.grandmas.push({ s: s + ds, side, lat, x: p.x, z: p.z, y: t.land ? PORCH_Y : ROOF_Y });
    }
  }
  // Trees standing in the lane: they knock a boat like junk does, but never move.
  for (const [s, lat] of map.trees) {
    const p = at(t, s, lat);
    t.debris.push({ s, lat, x: p.x, z: p.z, r: TREE_R, kind: 3 });
  }
  // Floating junk, kept clear of ramps, pads, box rows, the narrow alley and the start.
  for (let s = 160; !t.land && s < t.length - 80; s += 44 + r() * 36) {
    if (
      t.ramps.some((q) => Math.abs(q.s - s) < 30) ||
      t.pads.some((q) => Math.abs(q.s - s) < 18) ||
      map.boxes.some((b) => Math.abs(b - s) < 25) ||
      map.trees.some(([ts]) => Math.abs(ts - s) < 20) ||
      halfAt(t, s) < 9
    )
      continue;
    const w = halfAt(t, s) - 3;
    const lat = (r() * 2 - 1) * w;
    const p = at(t, s, lat);
    t.debris.push({ s, lat, x: p.x, z: p.z, r: 1.2 + r() * 0.6, kind: Math.floor(r() * 3) as 0 | 1 | 2 });
  }
  return t;
}

const clampI = (t: Track, i: number) => Math.max(0, Math.min(t.n - 1, i));

/**
 * Road height every STEP_M from the map's knots: straight grades between them, each knot rounded by
 * a vertical curve of its radius as on a real road. A pickup leaves the ground on a crest of radius R
 * at √(g·R) m/s and above.
 */
function heights(knots: [number, number, number?][], n: number) {
  const Y = new Float32Array(n);
  if (knots.length < 2) return Y;
  const g = knots.slice(1).map((k, i) => (k[1] - knots[i]![1]) / (k[0] - knots[i]![0]));
  for (let i = 0; i < n; i++) {
    const s = i * STEP_M;
    let k = 0;
    while (k < knots.length - 2 && s >= knots[k + 1]![0]) k++;
    let y = knots[k]![1] + g[k]! * (s - knots[k]![0]);
    for (const j of [k, k + 1]) {
      if (j <= 0 || j >= knots.length - 1) continue;
      const [ks, ky, kr = 160] = knots[j]!;
      const g0 = g[j - 1]!;
      const g1 = g[j]!;
      const lc = kr * Math.abs(g1 - g0);
      const d = s - (ks - lc / 2);
      if (lc > 0 && d >= 0 && d <= lc) y = ky - (g0 * lc) / 2 + g0 * d + ((g1 - g0) * d * d) / (2 * lc);
    }
    Y[i] = y;
  }
  return Y;
}

/** Road height at distance s. */
export function groundS(t: Track, s: number) {
  const f = Math.max(0, Math.min(t.length, s)) / STEP_M;
  const i = clampI(t, Math.floor(f));
  const a = t.Y[i] ?? 0;
  return a + ((t.Y[clampI(t, i + 1)] ?? a) - a) * (f - i);
}
/** Ground height u metres into a shortcut. */
export function cutY(c: Cut, u: number) {
  return c.y0 + (c.y1 - c.y0) * Math.max(0, Math.min(1, u / c.len));
}
/** Road grade (rise per metre) at s, for the pull of a hill. */
export function gradeS(t: Track, s: number) {
  return (groundS(t, s + 1) - groundS(t, s - 1)) / 2;
}
/**
 * Ground height under any point, for drawing things that sit on it: the road near `hint` (found
 * anywhere when there is no hint), or a shortcut's slope when the point is in one off the road.
 */
export function groundAt(t: Track, x: number, z: number, hint = -1) {
  if (!t.land) return 0;
  const loc = locate(t, x, z, hint >= 0 ? hint : nearestS(t, x, z));
  if (Math.abs(loc.lat) > halfAt(t, loc.s) + 1) {
    for (const c of t.cuts) {
      const q = cutLocal(c, x, z);
      if (q.u >= 0 && q.u <= c.len && Math.abs(q.d) <= c.half + 1) return cutY(c, q.u);
    }
  }
  return groundS(t, loc.s);
}
/** The course distance nearest (x, z), searched over the whole course. */
export function nearestS(t: Track, x: number, z: number) {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < t.n; i += 4) {
    const d = (x - t.X[i]!) ** 2 + (z - t.Z[i]!) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best * STEP_M;
}

export function halfAt(t: Track, s: number) {
  return t.HALF[clampI(t, Math.round(s / STEP_M))] ?? 12;
}
export function headingAt(t: Track, s: number) {
  const f = s / STEP_M;
  const i = clampI(t, Math.floor(f));
  const j = clampI(t, i + 1);
  const a = t.H[i] ?? 0;
  const b = t.H[j] ?? 0;
  return a + (b - a) * Math.min(1, Math.max(0, f - i));
}

/** The point `lat` metres right of the centre line at distance `s`. */
export function at(t: Track, s: number, lat = 0) {
  const f = Math.max(0, Math.min(t.length, s)) / STEP_M;
  const i = clampI(t, Math.floor(f));
  const j = clampI(t, i + 1);
  const k = f - i;
  const x0 = t.X[i] ?? 0;
  const z0 = t.Z[i] ?? 0;
  const x = x0 + ((t.X[j] ?? x0) - x0) * k;
  const z = z0 + ((t.Z[j] ?? z0) - z0) * k;
  const h = headingAt(t, s);
  return { x: x - Math.cos(h) * lat, z: z + Math.sin(h) * lat, h };
}

/**
 * Where (x, z) is along the course: distance s and lateral offset (right +). Searches near `hint`
 * (the last known s) so it stays cheap and never jumps to a far part of the route.
 */
export function locate(t: Track, x: number, z: number, hint: number) {
  const c = clampI(t, Math.round(hint / STEP_M));
  let best = c;
  let bd = Infinity;
  for (let i = clampI(t, c - 30); i <= clampI(t, c + 30); i++) {
    const dx = x - (t.X[i] ?? 0);
    const dz = z - (t.Z[i] ?? 0);
    const d = dx * dx + dz * dz;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  const h = t.H[best] ?? 0;
  const dx = x - (t.X[best] ?? 0);
  const dz = z - (t.Z[best] ?? 0);
  const along = dx * Math.sin(h) + dz * Math.cos(h);
  const lat = -dx * Math.cos(h) + dz * Math.sin(h);
  return { s: Math.max(0, Math.min(t.length, best * STEP_M + along)), lat, h };
}

/** Where (x, z) is in a shortcut: u metres along it, d metres right of its centre line. */
export function cutLocal(c: Cut, x: number, z: number) {
  const dx = x - c.x0;
  const dz = z - c.z0;
  return { u: dx * Math.sin(c.h) + dz * Math.cos(c.h), d: -dx * Math.cos(c.h) + dz * Math.sin(c.h) };
}
export function cutAt(c: Cut, u: number, d = 0) {
  return { x: c.x0 + Math.sin(c.h) * u - Math.cos(c.h) * d, z: c.z0 + Math.cos(c.h) * u + Math.sin(c.h) * d };
}
/** The course distance a boat u metres into a shortcut counts as, for the standings. */
export function cutS(c: Cut, u: number) {
  return c.s0 + (c.s1 - c.s0) * Math.max(0, Math.min(1, u / c.len));
}

/** Whether (s, lat) is inside a fast current. */
export function inCurrent(t: Track, s: number, lat: number) {
  for (const c of t.currents) if (s >= c.s0 && s <= c.s1 && Math.abs(lat - c.lat) <= c.w) return true;
  return false;
}
