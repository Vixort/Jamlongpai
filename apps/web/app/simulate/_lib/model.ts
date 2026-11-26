import type { CityInput, FloodTool, RainPattern, RainScenario } from '@jamlongpai/sim-core';
import { clipCity } from './clip';

/** city.json as written by scripts/build-city.mts. */
export interface CityData extends CityInput {
  slug: string;
  attribution: string;
  sizeM: number;
  lowSpot: { name: string; x: number; y: number };
  /** o = one-way, e = deck level for bridges and expressways. */
  roads: { c: [number, number][]; w: number; k: string; n?: string; o?: 1; e?: number }[];
  water: { p?: [number, number][]; c?: [number, number][]; w?: number }[];
  /** Footprint, height (m), use, and storeys when the source knows them. */
  buildings: { p: [number, number][]; h: number; u?: BuildingUse; f?: number }[];
  green?: { p: [number, number][] }[];
  /** Rail lines from OSM; e = deck height in metres (0 = at grade). */
  rail?: { c: [number, number][]; e: number }[];
  /** Construction sites, drawn with a corrugated hoarding round the edge. */
  sites?: { p: [number, number][] }[];
  /** Bus stop positions. */
  stops?: [number, number][];
  /** Named landmark buildings (GISTDA): roof position and height, shown as labels when zoomed in. */
  landmarks?: { n: string; x: number; y: number; h: number; u: BuildingUse }[];
}

export type BuildingUse = 'home' | 'flat' | 'shop' | 'office' | 'civic' | 'temple' | 'industry' | 'other';

export interface TerrainMeta {
  width: number;
  height: number;
  cellSize: number;
  origin: [number, number];
  terrain: string;
}

export interface LoadedPlace {
  city: CityData;
  meta: TerrainMeta;
  elevation: Float32Array;
}

export async function loadPlace(slug: string, signal?: AbortSignal): Promise<LoadedPlace> {
  const base = `/places/${slug}`;
  const [city, meta, terrain] = await Promise.all([
    fetch(`${base}/city.json`, { signal }).then((r) => r.json() as Promise<CityData>),
    fetch(`${base}/meta.json`, { signal }).then((r) => r.json() as Promise<TerrainMeta>),
    fetch(`${base}/terrain.bin`, { signal }).then((r) => r.arrayBuffer()),
  ]);
  return { city: clipCity(city), meta, elevation: new Float32Array(terrain) };
}

export interface SimState {
  rain: number;
  duration: number;
  drain: number;
  canal: number;
  barrier: boolean;
  pattern: RainPattern;
  /** Sandbags, pumps and clogged drains placed on the map. */
  tools: FloodTool[];
  /** Hours since the rain started. */
  hours: number;
  /** Simulated minutes per real second. */
  speed: number;
  playing: boolean;
  preset: number;
}

/** The timeline runs past the end of the rain so you can watch the water go down. */
export const timelineEnd = (s: Pick<SimState, 'duration'>) => s.duration + 3;

export const presets = [
  { label: 'ฝนหนัก 1 ชม.', rain: 70, duration: 1, drops: 2, storm: false },
  { label: 'ฝนต่อเนื่อง 3 ชม.', rain: 80, duration: 3, drops: 4, storm: false },
  { label: 'พายุ 5 ชม.', rain: 130, duration: 5, drops: 4, storm: true },
] as const;

export const speeds = [1, 10, 60] as const;

export const initialState: SimState = {
  rain: 80,
  duration: 3,
  drain: 60,
  canal: 40,
  barrier: false,
  pattern: 'peak',
  tools: [],
  hours: 2.1,
  speed: 10,
  playing: false,
  preset: 1,
};

export type SimAction =
  | { type: 'set'; patch: Partial<SimState> }
  | { type: 'preset'; index: number }
  /** `limitH`: don't run past the frames computed so far. */
  | { type: 'tick'; dtSec: number; limitH?: number }
  | { type: 'togglePlay' };

export function reducer(s: SimState, a: SimAction): SimState {
  switch (a.type) {
    case 'set': {
      const next = { ...s, ...a.patch };
      if ('rain' in a.patch || 'duration' in a.patch) next.preset = -1;
      next.hours = Math.min(next.hours, timelineEnd(next));
      return next;
    }
    case 'preset': {
      const p = presets[a.index];
      if (!p) return s;
      return { ...s, rain: p.rain, duration: p.duration, preset: a.index, hours: p.duration };
    }
    case 'tick': {
      const end = timelineEnd(s);
      const hours = Math.min(s.hours + (a.dtSec * s.speed) / 60, a.limitH ?? end);
      return hours >= end ? { ...s, hours: end, playing: false } : { ...s, hours };
    }
    case 'togglePlay':
      if (s.playing) return { ...s, playing: false };
      return { ...s, playing: true, hours: s.hours >= timelineEnd(s) ? 0 : s.hours };
  }
}

export const toScenario = (s: SimState): RainScenario => ({
  rainMmH: s.rain,
  durationH: s.duration,
  drainMmH: s.drain,
  canalPct: s.canal,
  barrier: s.barrier,
  pattern: s.pattern,
  tools: s.tools,
});

/** Most things that can be placed on the map at once. */
export const MAX_TOOLS = 10;

export const rainPatterns: { id: RainPattern; label: string; hint: string }[] = [
  { id: 'peak', label: 'ค่อยๆ หนักขึ้น', hint: 'หนักสุดกลางพายุ แล้วซาลง' },
  { id: 'early', label: 'เทลงมาทีเดียว', hint: 'หนักสุดตอนต้น แล้วเบาลง' },
  { id: 'late', label: 'หนักช่วงท้าย', hint: 'ปรอยๆ ก่อน แล้วเทหนัก' },
  { id: 'bursts', label: 'มาเป็นระลอก', hint: 'หนักสองช่วง เว้นช่วงกลาง' },
];

export function formatHours(h: number): string {
  const whole = Math.floor(h);
  const m = Math.round((h - whole) * 60);
  return m === 60 ? `${whole + 1}:00` : `${whole}:${String(m).padStart(2, '0')}`;
}

/** Plain-language water level against an adult's body. */
export function bodyLabel(cm: number): string {
  if (cm < 3) return 'ถนนยังแห้ง';
  if (cm < 15) return 'น้ำสูงถึงข้อเท้า';
  if (cm < 35) return 'น้ำสูงถึงหน้าแข้ง';
  if (cm < 55) return 'น้ำสูงถึงเข่า';
  if (cm < 90) return 'น้ำสูงถึงต้นขา';
  if (cm < 115) return 'น้ำสูงถึงเอว';
  return 'น้ำสูงถึงอก';
}

/** `excess`: rain the drains are not taking right now, mm/h. `cm`: depth at the low spot. */
export function statusOf(excess: number, cm: number): { text: string; tone: 'ok' | 'warn' | 'alert' } {
  if (cm < 3 && excess <= 0) return { text: 'ท่อระบายน้ำยังรับไหว ถนนยังแห้ง', tone: 'ok' };
  if (cm < 3) return { text: 'ฝนตกเกินที่ท่อรับไหว น้ำเริ่มขังตามขอบถนน', tone: 'warn' };
  if (cm < 30) return { text: 'น้ำเริ่มขังในที่ต่ำ รถยังพอผ่านได้', tone: 'warn' };
  if (cm < 80) return { text: 'น้ำท่วมถนน รถเก๋งผ่านไม่ได้', tone: 'alert' };
  return { text: 'ท่วมหนัก ชั้นล่างของบ้านเริ่มจมน้ำ', tone: 'alert' };
}

/** One line describing a setup, e.g. for the scenario saved to compare against. */
export function describeSetup(s: SimState): string {
  const parts = [`ฝน ${s.rain} มม./ชม. ${s.duration} ชม.`, `ท่อ ${s.drain}`, `คลอง ${s.canal}%`];
  const pat = rainPatterns.find((p) => p.id === s.pattern);
  if (pat && s.pattern !== 'peak') parts.push(pat.label);
  if (s.barrier) parts.push('มีคันกั้น');
  const count = (k: string) => s.tools.filter((t) => t.kind === k).length;
  if (count('pump')) parts.push(`ปั๊ม ${count('pump')}`);
  if (count('sandbag')) parts.push(`กระสอบทราย ${count('sandbag')}`);
  if (count('clog')) parts.push(`ท่อตัน ${count('clog')}`);
  return parts.join(' · ');
}
