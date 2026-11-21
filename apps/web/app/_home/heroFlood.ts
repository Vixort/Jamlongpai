import type { RainScenario } from '@jamlongpai/sim-core';

/**
 * The homepage slider shows the flood after 3 hours of rain at any intensity. Running the model for
 * every slider position would take seconds each, so `scripts/build-hero-flood.mts` runs it once per
 * level below and stores the depth grids; the page blends between the two nearest levels.
 *
 * File layout (`hero-flood.bin`): for each level, one byte per cell, depth in cm (capped at 255).
 * `hero-flood.json`: { levels, lowCm } with the low-spot depth per level.
 */
export const HERO_PLACE = 'dindaeng-ratchathewi';
export const HERO_LEVELS = [0, 20, 40, 60, 80, 100, 120, 140, 160] as const;
export const HERO_HOURS = 3;

/** Same knobs as the simulate page's defaults, minus the canal, so "drains take 60" holds. */
export const heroScenario = (rain: number): RainScenario => ({
  rainMmH: rain,
  durationH: HERO_HOURS,
  drainMmH: 60,
  canalPct: 0,
  barrier: false,
});

export interface HeroFlood {
  levels: number[];
  lowCm: number[];
  /** Depth in cm per level, one byte per cell. */
  grids: Uint8Array[];
}

export async function loadHeroFlood(signal?: AbortSignal): Promise<HeroFlood> {
  const base = `/places/${HERO_PLACE}`;
  const [meta, bin] = await Promise.all([
    fetch(`${base}/hero-flood.json`, { signal }).then(
      (r) => r.json() as Promise<{ levels: number[]; lowCm: number[] }>,
    ),
    fetch(`${base}/hero-flood.bin`, { signal }).then((r) => r.arrayBuffer()),
  ]);
  const n = bin.byteLength / meta.levels.length;
  return { ...meta, grids: meta.levels.map((_, i) => new Uint8Array(bin, i * n, n)) };
}

/** Depth grid (metres) and low-spot depth (cm) for any rain, blended from the two nearest levels. */
export function heroDepthAt(f: HeroFlood, rain: number): { depth: Float32Array; lowCm: number } {
  const { levels } = f;
  let i = 0;
  while (i < levels.length - 2 && rain > (levels[i + 1] as number)) i++;
  const a = levels[i] as number;
  const b = levels[i + 1] as number;
  const t = Math.min(1, Math.max(0, (rain - a) / (b - a)));
  const ga = f.grids[i] as Uint8Array;
  const gb = f.grids[i + 1] as Uint8Array;
  const depth = new Float32Array(ga.length);
  for (let c = 0; c < ga.length; c++) depth[c] = ((ga[c] as number) * (1 - t) + (gb[c] as number) * t) / 100;
  return { depth, lowCm: (f.lowCm[i] as number) * (1 - t) + (f.lowCm[i + 1] as number) * t };
}
