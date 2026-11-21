import { describe, expect, it } from 'vitest';
import { effectiveDrain, RAIN_PATTERNS, type RainScenario, rainAt } from './rainfall';

const base: RainScenario = { rainMmH: 80, durationH: 3, drainMmH: 60, canalPct: 40, barrier: false };

describe('rainfall', () => {
  it('fuller canals reduce drain capacity', () => {
    expect(effectiveDrain(base)).toBeCloseTo(48);
    expect(effectiveDrain({ ...base, canalPct: 100 })).toBeCloseTo(30);
  });

  it('builds up, peaks halfway, and stops when the storm ends', () => {
    expect(rainAt(base, 0)).toBeCloseTo(48);
    expect(rainAt(base, 1.5)).toBeGreaterThan(rainAt(base, 0.5));
    expect(rainAt(base, 1.5)).toBeGreaterThan(rainAt(base, 2.5));
    expect(rainAt(base, 3)).toBe(0);
    expect(rainAt(base, -1)).toBe(0);
  });

  it('the storm total matches the average intensity, whatever the pattern', () => {
    for (const pattern of RAIN_PATTERNS) {
      const s = { ...base, pattern };
      let total = 0;
      const dt = 0.001;
      for (let h = 0; h < s.durationH; h += dt) total += rainAt(s, h) * dt;
      expect(total).toBeCloseTo(s.rainMmH * s.durationH, 0);
    }
  });

  it('a cloudburst comes early, a building storm late', () => {
    expect(rainAt({ ...base, pattern: 'early' }, 0.2)).toBeGreaterThan(rainAt({ ...base, pattern: 'early' }, 2.8));
    expect(rainAt({ ...base, pattern: 'late' }, 2.8)).toBeGreaterThan(rainAt({ ...base, pattern: 'late' }, 0.2));
    // Two spells with a lull halfway.
    const b = { ...base, pattern: 'bursts' as const };
    expect(rainAt(b, 1.5)).toBeLessThan(rainAt(b, 0.75));
    expect(rainAt(b, 1.5)).toBeLessThan(rainAt(b, 2.25));
  });
});
