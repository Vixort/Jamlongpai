import { describe, expect, it } from 'vitest';
import { type CityInput, FloodSandbox } from './floodSandbox';
import { createGrid } from './grid';
import type { RainScenario } from './rainfall';

const rain: RainScenario = { rainMmH: 100, durationH: 2, drainMmH: 40, canalPct: 30, barrier: false };

/**
 * 20×10 grid of 10 m cells, origin at (-100, -50). The ground falls 1 m from west to east, to the
 * low spot near the east edge. A wall of buildings stands at x 20–30, a canal runs along the
 * south edge, and the barrier line is at x = -20.
 */
function setup(scenario: Partial<RainScenario> = {}, extra: Partial<CityInput> = {}) {
  const grid = createGrid(20, 10, 10);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 20; x++) grid.elevation[y * 20 + x] = 2 - x / 20;
  const city: CityInput = {
    buildings: [
      {
        p: [
          [20, -30],
          [30, -30],
          [30, 50],
          [20, 50],
        ],
        h: 10,
      },
    ],
    roads: [
      {
        c: [
          [-95, 5],
          [95, 5],
        ],
        w: 8,
      },
    ],
    pois: [{ kind: 'school', x: 85, y: 15 }],
    zones: [
      { name: 'west', pts: [[-85, 5]] },
      { name: 'east', pts: [[85, 5]] },
    ],
    barrier: [
      [-20, -40],
      [-20, 50],
    ],
    lowSpot: { x: 85, y: 5 },
    water: [
      {
        c: [
          [-100, -45],
          [100, -45],
        ],
        w: 8,
      },
    ],
    ...extra,
  };
  const sim = new FloodSandbox();
  sim.init(grid, { city, origin: [-100, -50], scenario: { ...rain, ...scenario } });
  return sim;
}

describe('FloodSandbox', () => {
  it('is dry before the rain', () => {
    expect(setup().getImpact().peak).toBe(0);
  });

  it('keeps every drop of water accounted for', () => {
    const sim = setup();
    for (const h of [0.5, 1, 2, 3]) {
      sim.setTime(h);
      const b = sim.budget();
      const error = b.surface + b.network + b.pumped + b.soaked - b.rain - b.initial;
      expect(b.rain).toBeGreaterThan(0);
      expect(Math.abs(error) / b.rain).toBeLessThan(0.01);
    }
  });

  it('rain falls everywhere, not just at the low spot', () => {
    const sim = setup({ drainMmH: 0 });
    sim.setTime(0.5);
    const d = sim.getState();
    // West of the building wall, far from the low spot, there is water too.
    expect(d[5 * 20 + 2]).toBeGreaterThan(0.005);
    expect(sim.getImpact().zones.find((z) => z.name === 'west')?.cm).toBeGreaterThan(0);
  });

  it('water collects at the low end', () => {
    const sim = setup({ drainMmH: 10 }, { lowSpot: { x: 95, y: 35 } });
    sim.setTime(2);
    const d = sim.getState();
    expect(d[8 * 20 + 19]).toBeGreaterThan(d[8 * 20 + 1] as number);
    expect(sim.lowSpotCm()).toBeGreaterThan(5);
  });

  it('stays dry when the drains keep up', () => {
    const sim = setup({ rainMmH: 20, drainMmH: 80, canalPct: 0 });
    sim.setTime(2);
    expect(sim.lowSpotCm()).toBeLessThan(3);
  });

  it('fuller canals flood more', () => {
    const low = setup({ canalPct: 0 });
    const full = setup({ canalPct: 100 });
    low.setTime(2);
    full.setTime(2);
    expect(full.lowSpotCm()).toBeGreaterThan(low.lowSpotCm());
  });

  it('the barrier holds back run-off from upstream', () => {
    const off = setup();
    const on = setup({ barrier: true });
    off.setTime(2);
    on.setTime(2);
    expect(on.lowSpotCm()).toBeLessThan(off.lowSpotCm());
  });

  it('the water goes down after the rain stops', () => {
    const sim = setup();
    sim.setTime(2);
    const peak = sim.lowSpotCm();
    sim.setTime(5);
    expect(sim.lowSpotCm()).toBeLessThan(peak);
  });

  it('going back in time gives the same answer as running there directly', () => {
    const a = setup();
    a.setTime(2);
    a.setTime(1);
    const b = setup();
    b.setTime(1);
    expect(a.lowSpotCm()).toBeCloseTo(b.lowSpotCm(), 6);
  });

  it('a pump at the low spot lowers the water there, and keeps the water accounted for', () => {
    const off = setup({ drainMmH: 10 });
    const on = setup({ drainMmH: 10, tools: [{ kind: 'pump', x: 85, y: 5 }] });
    off.setTime(2);
    on.setTime(2);
    expect(on.lowSpotCm()).toBeLessThan(off.lowSpotCm() - 1);
    const b = on.budget();
    expect(Math.abs(b.surface + b.network + b.pumped + b.soaked - b.rain - b.initial) / b.rain).toBeLessThan(0.01);
  });

  it('sandbags across the street hold back the run-off', () => {
    const off = setup();
    const on = setup({ tools: [-5, 5, 15, 25, 35].flatMap((y) => [{ kind: 'sandbag' as const, x: 0, y }]) });
    off.setTime(2);
    on.setTime(2);
    expect(on.lowSpotCm()).toBeLessThan(off.lowSpotCm());
  });

  it('clogged drains flood more', () => {
    const ok = setup();
    const clogged = setup({ tools: [{ kind: 'clog', x: 60, y: 5 }] });
    ok.setTime(2);
    clogged.setTime(2);
    expect(clogged.lowSpotCm()).toBeGreaterThan(ok.lowSpotCm());
  });

  it('finds a walk to safety that stays out of deep water', () => {
    const sim = setup();
    const d = new Float32Array(200);
    // A deep pool across the middle rows, except a shallow gap at the top.
    for (let y = 0; y < 9; y++) d[y * 20 + 15] = 0.8;
    const r = sim.route(d, [45, 5], [[95, 5]]);
    expect(r).not.toBeNull();
    expect(r?.maxCm).toBeLessThanOrEqual(50);
    expect(r?.path.some(([, y]) => y > 35)).toBe(true);
    // Fully cut off.
    d[9 * 20 + 15] = 0.8;
    expect(sim.route(d, [45, 5], [[95, 5]])).toBeNull();
  });
});
