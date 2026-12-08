import { MAPS, type MapDef, type MapId } from './maps';

/**
 * A course laid out in metres. x is east, z is "north" (forward), y is up. A heading h points along
 * (sin h, cos h); "right" as seen from behind the boat is (-cos h, sin h), and turning right lowers h.
 * Built the same way on the big screen and on every phone from the map and seed, so only moving
 * things ever go over the network.
 */

export const STEP_M = 2;

export interface Ramp {
  s: number;
  /** Lateral span, right positive. */
  lo: number;
  hi: number;
  /** 0 low hop, 1 normal, 2 big jump. */
  size: 0 | 1 | 2;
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
}
export interface Spot {
  s: number;
  /** -1 left bank, 1 right bank. */
  side: -1 | 1;
  lat: number;
  x: number;
  z: number;
  /** Roof top height. */
  y: number;
}
export interface Debris {
  s: number;
  lat: number;
  x: number;
  z: number;
  r: number;
  kind: 0 | 1 | 2;
}

export interface Track {
  map: MapDef;
  n: number;
  length: number;
  X: Float32Array;
  Z: Float32Array;
  H: Float32Array;
  HALF: Float32Array;
  ZONE: Uint8Array;
  ramps: Ramp[];
  pads: Pad[];
  currents: Current[];
  boxes: Box[];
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

  const t: Track = {
    map,
    n,
    length: (n - 1) * STEP_M,
    X,
    Z,
    H,
    HALF,
    ZONE,
    ramps: [],
    pads: [],
    currents: map.currents.map(([s0, s1, lat, w]) => ({ s0, s1, lat, w })),
    boxes: [],
    grandmas: [],
    debris: [],
  };
  const r = rng(seed);

  for (const [s, side, size = 1] of map.ramps) {
    const w = halfAt(t, s);
    const [lo, hi] =
      side === 2 ? [-w, w] : side === 0 ? [-w * 0.35, w * 0.35] : side > 0 ? [1, w - 1.5] : [-w + 1.5, -1];
    t.ramps.push({ s, lo, hi, size });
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
  // Grandmas from the end of the temple yard to just before the finish, alternating banks with some luck.
  let side: -1 | 1 = r() < 0.5 ? -1 : 1;
  for (let s = 190; s < t.length - 140; s += 56 + r() * 26) {
    if (r() < 0.7) side = (side === 1 ? -1 : 1) as -1 | 1;
    const lat = side * (halfAt(t, s) + 4.5 + r() * 1.5);
    const p = at(t, s, lat);
    const roof = 2.4 + r() * 0.8;
    t.grandmas.push({ s, side, lat, x: p.x, z: p.z, y: roof });
    // Now and then two wait on the same roof.
    if (r() < 0.25) {
      const p2 = at(t, s + 3.5, lat);
      t.grandmas.push({ s: s + 3.5, side, lat, x: p2.x, z: p2.z, y: roof });
    }
  }
  // Floating junk, kept clear of ramps, pads, box rows, the narrow alley and the start.
  for (let s = 160; s < t.length - 80; s += 44 + r() * 36) {
    if (
      t.ramps.some((q) => Math.abs(q.s - s) < 30) ||
      t.pads.some((q) => Math.abs(q.s - s) < 18) ||
      map.boxes.some((b) => Math.abs(b - s) < 25) ||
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

/** Whether (s, lat) is inside a fast current. */
export function inCurrent(t: Track, s: number, lat: number) {
  for (const c of t.currents) if (s >= c.s0 && s <= c.s1 && Math.abs(lat - c.lat) <= c.w) return true;
  return false;
}
