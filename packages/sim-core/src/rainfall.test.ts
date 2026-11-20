import { describe, expect, it } from 'vitest';
import { depthAtLowSpot, effectiveDrain, type RainScenario } from './rainfall';

const base: RainScenario = { rainMmH: 80, durationH: 3, drainMmH: 60, canalPct: 40, barrier: false };

describe('rainfall curve', () => {
  it('fuller canals reduce drain capacity', () => {
    expect(effectiveDrain(base)).toBeCloseTo(48);
    expect(effectiveDrain({ ...base, canalPct: 100 })).toBeCloseTo(30);
  });

  it('rises while it rains and recedes after', () => {
    const a = depthAtLowSpot(base, 1);
    const peak = depthAtLowSpot(base, 3);
    const after = depthAtLowSpot(base, 5);
    expect(a).toBeGreaterThan(0);
    expect(peak).toBeGreaterThan(a);
    expect(after).toBeLessThan(peak);
    expect(depthAtLowSpot(base, 100)).toBe(0);
  });

  it('stays dry when drains keep up', () => {
    expect(depthAtLowSpot({ ...base, rainMmH: 20 }, 2)).toBe(0);
  });

  it('a barrier lowers the depth', () => {
    expect(depthAtLowSpot(base, 3, true)).toBeLessThan(depthAtLowSpot(base, 3, false));
  });
});
