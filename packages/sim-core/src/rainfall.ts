/**
 * Rain scenario knobs for the sandbox. Not a forecast: the numbers are tuned so the effect of each
 * knob (rain, duration, drains, canal level, barrier) is easy to see.
 */
export interface RainScenario {
  /** Average rain intensity over the storm, mm per hour. */
  rainMmH: number;
  /** How long it rains, hours. */
  durationH: number;
  /** How much rain the drains can take, mm per hour over the whole area. */
  drainMmH: number;
  /** How full the canals are at the start, 0–100. Fuller canals leave the drains less room. */
  canalPct: number;
  /** A wall across the way into the low spot. */
  barrier: boolean;
  /** How the rain is spread over the storm; `peak` when absent. */
  pattern?: RainPattern;
  /** Sandbags, pumps and blocked drains placed on the map. */
  tools?: FloodTool[];
}

/**
 * - `peak`: builds up, heaviest halfway, tails off (the usual afternoon storm)
 * - `early`: a cloudburst that eases off
 * - `late`: drizzle that turns into a downpour
 * - `bursts`: two heavy spells with a lull between
 */
export type RainPattern = 'peak' | 'early' | 'late' | 'bursts';

export const RAIN_PATTERNS: readonly RainPattern[] = ['peak', 'early', 'late', 'bursts'];

/** Something placed on the map, at local metres (x east, y north). */
export interface FloodTool {
  /** sandbag = a 30 m block of sandbags, pump = a mobile pump into the canals, clog = drains blocked by rubbish. */
  kind: 'sandbag' | 'pump' | 'clog';
  x: number;
  y: number;
}

/** Shape of each pattern over the storm, `u` from 0 to 1; every shape averages 1. */
export function patternShape(pattern: RainPattern, u: number): number {
  switch (pattern) {
    case 'early':
      return 0.3 + 1.4 * (1 - u);
    case 'late':
      return 0.3 + 1.4 * u;
    case 'bursts':
      return 0.25 + 0.75 * (Math.PI / 2) * Math.abs(Math.sin(2 * Math.PI * u));
    default:
      return 0.6 + 0.4 * (Math.PI / 2) * Math.sin(Math.PI * u);
  }
}

/**
 * Rain intensity `hours` after it starts, mm per hour, following the scenario's pattern; whatever
 * the pattern, the storm total is still `rainMmH × durationH`.
 */
export function rainAt(s: RainScenario, hours: number): number {
  if (hours < 0 || hours >= s.durationH || s.durationH <= 0) return 0;
  return s.rainMmH * patternShape(s.pattern ?? 'peak', hours / s.durationH);
}

/** Rough drain capacity once the canals are as full as at the start, for the at-a-glance summary. */
export const effectiveDrain = (s: RainScenario) => s.drainMmH * (1 - s.canalPct / 200);

/** Rain the drains cannot take, mm per hour, by the same rough estimate. */
export const excessRain = (s: RainScenario) => Math.max(0, s.rainMmH - effectiveDrain(s));
