/**
 * Graphics quality tiers. Measured on an Intel UHD 620 (docs/realism-roadmap.md, Q1): the city is
 * limited by pixels, not triangles. Ambient occlusion, shadows and resolution are what each tier
 * trades; scene clutter costs little and is cut only in the last tier.
 */
export type Quality = 'high' | 'medium' | 'low' | 'saver';
export type QualityPref = 'auto' | Quality;

export interface Tier {
  /** Most pixels per CSS pixel; capped by the screen's own ratio. */
  dpr: number;
  ao: boolean;
  /** Shadow map size; 0 = no shadows. */
  shadow: number;
  /** Close-range building clutter: awnings, AC units, balconies. */
  details: boolean;
  trees: boolean;
  /** Cars, poles and wires, stalls. */
  streetLife: boolean;
  /** Ground and roads without normal and roughness maps. */
  plainGround: boolean;
  bloom: boolean;
}

export const TIERS: Record<Quality, Tier> = {
  high: {
    dpr: 1.5,
    ao: true,
    shadow: 4096,
    details: true,
    trees: true,
    streetLife: true,
    plainGround: false,
    bloom: true,
  },
  medium: {
    dpr: 1,
    ao: false,
    shadow: 2048,
    details: true,
    trees: true,
    streetLife: true,
    plainGround: false,
    bloom: true,
  },
  low: {
    dpr: 0.75,
    ao: false,
    shadow: 0,
    details: false,
    trees: true,
    streetLife: true,
    plainGround: false,
    bloom: false,
  },
  saver: {
    dpr: 0.6,
    ao: false,
    shadow: 0,
    details: false,
    trees: false,
    streetLife: false,
    plainGround: true,
    bloom: false,
  },
};

/**
 * Auto mode's steps, worst to best. Resolution comes down in small steps inside a tier before a
 * whole feature (AO, shadows) is cut, so a slightly slow machine loses a little sharpness rather
 * than its shadows. Resolutions are capped by the screen's own ratio.
 */
export const LADDER: { tier: Quality; dpr: number }[] = [
  { tier: 'saver', dpr: 0.5 },
  { tier: 'saver', dpr: 0.6 },
  { tier: 'low', dpr: 0.65 },
  { tier: 'low', dpr: 0.75 },
  { tier: 'medium', dpr: 0.85 },
  { tier: 'medium', dpr: 1 },
  { tier: 'high', dpr: 1.25 },
  { tier: 'high', dpr: 1.5 },
];

/** Auto mode starts at medium, full resolution, on every device and moves by measured frame rate. */
export const AUTO_START = 5;

export const QUALITY_LABEL: Record<QualityPref, string> = {
  auto: 'อัตโนมัติ',
  high: 'สูง',
  medium: 'กลาง',
  low: 'ต่ำ',
  saver: 'ประหยัดสุด',
};

export const QUALITY_HINT: Record<QualityPref, string> = {
  auto: 'ปรับเองตามความลื่นของเครื่อง',
  high: 'เงาเต็ม แสงเงาตามซอก สำหรับการ์ดจอแยก',
  medium: 'มีเงา ไม่มีแสงเงาตามซอก',
  low: 'ไม่มีเงา ภาพหยาบลงเล็กน้อย',
  saver: 'ลื่นที่สุด ตัดรถ ต้นไม้ และพื้นผิวออก',
};

const KEY = 'jlp.quality';
const isPref = (v: unknown): v is QualityPref => typeof v === 'string' && v in QUALITY_LABEL;

/** `?quality=` wins (for testing), then the saved choice, then auto. */
export function loadPref(): QualityPref {
  if (typeof window === 'undefined') return 'auto';
  const forced = new URLSearchParams(window.location.search).get('quality');
  if (isPref(forced)) return forced;
  try {
    const saved = window.localStorage.getItem(KEY);
    if (isPref(saved)) return saved;
  } catch {
    // storage blocked: fall through
  }
  return 'auto';
}

export function savePref(p: QualityPref) {
  try {
    window.localStorage.setItem(KEY, p);
  } catch {
    // storage blocked: the choice lasts for this visit only
  }
}

/**
 * What the scene is drawing now, for the quality menu: the tier and the measured frame rate.
 * A tiny store, so only the menu re-renders every second, not the whole page.
 */
export interface LiveQuality {
  tier: Quality | null;
  fps: number | null;
  /** When `fps` was measured (ms, performance.now); a still scene draws no frames. */
  at: number;
}
let live: LiveQuality = { tier: null, fps: null, at: 0 };
const SERVER: LiveQuality = live;
const subs = new Set<() => void>();
export const liveQuality = {
  get: () => live,
  server: () => SERVER,
  set(p: Partial<LiveQuality>) {
    live = { ...live, ...p };
    for (const f of subs) f();
  },
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};
