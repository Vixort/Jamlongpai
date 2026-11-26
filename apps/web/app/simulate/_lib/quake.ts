import type { CityData } from './model';

type Building = CityData['buildings'][number];

/**
 * A very simple earthquake shaking estimate for Bangkok, for learning only.
 *
 * - Shaking at the bedrock falls off with distance. Short, quick waves die out over long
 *   distances faster than slow, long waves, so a quake 1,000 km away reaches Bangkok mostly as
 *   slow waves.
 * - The soft clay under Bangkok amplifies slow waves of about 1 second, and the deep basin
 *   amplifies waves of 3–5 seconds.
 * - A building sways at its own period, about 0.1 s per storey. Tall buildings (1–3 s) catch the
 *   slow waves that a far quake sends and the clay amplifies; low buildings (0.1–0.4 s) feel far
 *   quakes only a little but take the brunt of a near one.
 *
 * Numbers are tuned to give plausible orders of magnitude (the 2025 Myanmar quake swayed Bangkok
 * towers hard while people on the ground barely felt it), not to assess any real building: we do
 * not know when each one was built or how.
 */

export interface QuakeScenario {
  /** Moment magnitude. */
  mag: number;
  /** Distance to the fault, km. */
  distKm: number;
  /** Where the waves come from, degrees clockwise from north. */
  bearing: number;
}

export interface QuakePreset extends QuakeScenario {
  id: string;
  name: string;
  /** One line: what this case is. */
  note: string;
}

export const QUAKE_PRESETS: QuakePreset[] = [
  {
    id: 'sagaing',
    name: 'แบบ 28 มี.ค. 2568',
    note: 'รอยเลื่อนสะกาย เมียนมา ขนาด 7.7 ห่างราว 1,000 กม. (เหตุการณ์จริง)',
    mag: 7.7,
    distKm: 1000,
    bearing: 330,
  },
  {
    id: 'three-pagodas',
    name: 'รอยเลื่อนเจดีย์สามองค์',
    note: 'สมมติขนาด 7.0 ที่กาญจนบุรี ห่างราว 250 กม.',
    mag: 7.0,
    distKm: 250,
    bearing: 290,
  },
  {
    id: 'si-sawat',
    name: 'รอยเลื่อนศรีสวัสดิ์',
    note: 'สมมติขนาด 6.5 ห่างราว 180 กม.',
    mag: 6.5,
    distKm: 180,
    bearing: 300,
  },
];

export const MAG_RANGE = [5, 8] as const;
export const DIST_RANGE = [50, 1200] as const;

/** 0 felt lightly · 1 sways, things fall · 2 walls, ceilings and glass may crack · 3 structure may be damaged. */
export type QuakeLevel = 0 | 1 | 2 | 3;

export const LEVEL_INFO: Record<QuakeLevel, { name: string; text: string; color: string }> = {
  0: { name: 'สั่นเบา', text: 'รู้สึกเล็กน้อยหรือไม่รู้สึก', color: '#C9D8CE' },
  1: { name: 'โยกชัด', text: 'โคมไฟแกว่ง ของบนชั้นวางตกหล่น', color: '#F2C94C' },
  2: { name: 'ผนังอาจร้าว', text: 'ผนัง ฝ้า หรือกระจกอาจร้าวหรือหล่น', color: '#E8822D' },
  3: { name: 'โครงสร้างเสี่ยง', text: 'อาจเสียหายต่อเสาหรือคาน ต้องตรวจก่อนกลับเข้าใช้', color: '#D6453D' },
};

/** Spectral acceleration thresholds (g, after the vulnerability factor) between levels. */
const LEVEL_AT = [0.008, 0.025, 0.08] as const;

/** Ground period of the soft clay and of the deep basin, seconds. */
const CLAY_T = 1;
const BASIN_T = 4;

/** Soft clay and basin amplification of motion at period `t` relative to bedrock. */
export function siteAmp(t: number): number {
  const bump = (t0: number, w: number) => Math.exp(-(Math.log(t / t0) ** 2) / (2 * w * w));
  return 1 + 4 * bump(CLAY_T, 0.5) + 1.5 * bump(BASIN_T, 0.4);
}

/** Response acceleration (g) of a building with natural period `t` on Bangkok clay. */
export function spectralG(s: QuakeScenario, t: number): number {
  const r = s.distKm;
  // Quick waves lose energy on the way much faster than slow ones.
  const loss = 0.002 * r * (1 / (1 + t / 0.3));
  // Small quakes do not make slow waves at all; big ones do.
  const corner = 10 ** (0.5 * s.mag - 3.3);
  const tail = Math.max(0, Math.log10(t / corner));
  const log = 0.5 * s.mag - Math.log10(r + 10) - loss - 2.74 - tail;
  return 10 ** log * siteAmp(t);
}

export function storeysOf(b: Building): number {
  return Math.max(1, b.f ?? Math.round(b.h / 3.2));
}

/** Natural period of a building, seconds: about 0.1 s per storey. */
export function periodOf(b: Building): number {
  return Math.max(0.1, 0.1 * storeysOf(b));
}

/** Old shophouses, wooden houses and temples are weaker per unit of shaking than newer frames. */
const FRAGILITY: Record<string, number> = {
  home: 1.4,
  shop: 1.4,
  temple: 1.3,
  industry: 1.1,
  other: 1.1,
  flat: 1,
  office: 1,
  civic: 1,
};

/** Only low shophouses and houses count as the fragile kind; a 30-storey mall is a modern frame. */
function fragility(b: Building): number {
  const u = b.u ?? 'other';
  if ((u === 'shop' || u === 'home') && storeysOf(b) > 5) return 1;
  return FRAGILITY[u] ?? 1.1;
}

export function levelOfG(g: number): QuakeLevel {
  return g < LEVEL_AT[0] ? 0 : g < LEVEL_AT[1] ? 1 : g < LEVEL_AT[2] ? 2 : 3;
}

export interface BuildingShake {
  period: number;
  /** Response acceleration, g. */
  g: number;
  level: QuakeLevel;
  /** Estimated real sway at the roof, metres. */
  roofM: number;
}

export function shakeOf(s: QuakeScenario, b: Building): BuildingShake {
  const period = periodOf(b);
  const g = spectralG(s, period);
  const level = levelOfG(g * fragility(b));
  // Spectral displacement, then roughly 1.4× that at the roof for the first sway mode.
  const roofM = 1.4 * g * 9.81 * (period / (2 * Math.PI)) ** 2;
  return { period, g, level, roofM };
}

export interface CityShake {
  /** Per building, in `city.buildings` order. */
  period: Float32Array;
  level: Uint8Array;
  roofM: Float32Array;
  /** Buildings at each level. */
  count: [number, number, number, number];
  /** Strong shaking lasts this many seconds. */
  durationS: number;
}

export function shakeCity(city: CityData, s: QuakeScenario): CityShake {
  const n = city.buildings.length;
  const out: CityShake = {
    period: new Float32Array(n),
    level: new Uint8Array(n),
    roofM: new Float32Array(n),
    count: [0, 0, 0, 0],
    durationS: shakeDuration(s),
  };
  city.buildings.forEach((b, i) => {
    const r = shakeOf(s, b);
    out.period[i] = r.period;
    out.level[i] = r.level;
    out.roofM[i] = r.roofM;
    out.count[r.level]++;
  });
  return out;
}

/** Bigger and farther quakes shake for longer: the waves spread out on the way. */
export function shakeDuration(s: QuakeScenario): number {
  return Math.round(15 + (s.mag - 5) * 12 + s.distKm / 40);
}

/** Shaking strength 0–1 at `t` seconds after the waves arrive: build up, hold, die down. */
export function envelope(t: number, durationS: number): number {
  if (t <= 0) return 0;
  if (t < 4) return t / 4;
  if (t < durationS) return 1;
  return Math.max(0, 1 - (t - durationS) / 12);
}

/**
 * What someone on floor `floor` of a building feels. The ground floor feels the ground itself
 * (quick motion, weak from a far quake); the top floor feels the building's full sway.
 */
export function feltAt(s: QuakeScenario, b: Building, floor: number): QuakeLevel {
  const top = shakeOf(s, b).g;
  const ground = spectralG(s, 0.2);
  const share = Math.min(1, Math.max(0, (floor - 1) / Math.max(1, storeysOf(b) - 1)));
  return levelOfG(ground + (Math.max(top, ground) - ground) * share);
}

/**
 * Index of the building whose footprint contains (x, y), or -1. A click on a wall lands on the
 * footprint's edge, so a point within `slackM` of a wall counts too (the closest wall wins).
 */
export function buildingAt(city: CityData, x: number, y: number, slackM = 3): number {
  let best = -1;
  let bestD = slackM;
  for (let i = 0; i < city.buildings.length; i++) {
    const p = (city.buildings[i] as Building).p;
    let inside = false;
    for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
      const [xa, ya] = p[a] as [number, number];
      const [xb, yb] = p[b] as [number, number];
      if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside;
      const dx = xb - xa;
      const dy = yb - ya;
      const t = Math.max(0, Math.min(1, ((x - xa) * dx + (y - ya) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(x - xa - t * dx, y - ya - t * dy);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (inside) return i;
  }
  return best;
}

export function centreOf(b: Building): [number, number] {
  let x = 0;
  let y = 0;
  for (const [px, py] of b.p) {
    x += px;
    y += py;
  }
  return [x / b.p.length, y / b.p.length];
}
