/**
 * Simple rain → depth curve for the sandbox. Not a forecast: it is tuned so the
 * effect of each knob (rain, duration, drains, canal level, barrier) is easy to see.
 */
export interface RainScenario {
  /** Rain intensity, mm per hour. */
  rainMmH: number;
  /** How long it rains, hours. */
  durationH: number;
  /** How much rain the drains can take, mm per hour. */
  drainMmH: number;
  /** How full the canals are at the start, 0–100. Fuller canals drain slower. */
  canalPct: number;
  /** A barrier keeps part of the run-off out of the basin. */
  barrier: boolean;
}

/** Drain capacity after accounting for how full the canals are. */
export const effectiveDrain = (s: RainScenario) => s.drainMmH * (1 - s.canalPct / 200);

/** Rain the drains cannot take, mm per hour. */
export const excessRain = (s: RainScenario) => Math.max(0, s.rainMmH - effectiveDrain(s));

/** How fast water goes down after the rain stops, cm per hour. */
export const recessionRate = (s: RainScenario) => Math.max(5, effectiveDrain(s) * 0.25);

/** Water depth at the place's low spot, in cm, `hours` after the rain starts. */
export function depthAtLowSpot(s: RainScenario, hours: number, barrier = s.barrier): number {
  const f = barrier ? 0.8 : 1;
  const rise = excessRain(s) * 0.5 * f;
  if (hours <= s.durationH) return rise * Math.max(0, hours);
  return Math.max(0, rise * s.durationH - recessionRate(s) * (hours - s.durationH));
}

/** Evenly spaced samples of the curve from 0 to `toHours`, for charts. */
export function depthSeries(s: RainScenario, toHours: number, samples = 120, barrier = s.barrier) {
  const out: { h: number; cm: number }[] = [];
  for (let i = 0; i <= samples; i++) {
    const h = (toHours * i) / samples;
    out.push({ h, cm: depthAtLowSpot(s, h, barrier) });
  }
  return out;
}
