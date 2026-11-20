import { describe, expect, it } from 'vitest';
import { type CityInput, FloodSandbox } from './floodSandbox';
import { createGrid } from './grid';
import type { RainScenario } from './rainfall';

const rain: RainScenario = { rainMmH: 100, durationH: 3, drainMmH: 40, canalPct: 0, barrier: false };

/** 10×10 grid of 10 m cells centred on 0,0. A wall of buildings splits x ≥ 30 from the rest. */
function setup(extra: Partial<CityInput> = {}) {
  const grid = createGrid(10, 10, 10, 1);
  const city: CityInput = {
    buildings: [
      {
        p: [
          [20, -50],
          [30, -50],
          [30, 50],
          [20, 50],
        ],
        h: 10,
      },
    ],
    roads: [
      {
        c: [
          [-45, 5],
          [15, 5],
        ],
        w: 6,
      },
    ],
    pois: [{ kind: 'school', x: -35, y: -35 }],
    zones: [
      { name: 'west', pts: [[-35, 0]] },
      { name: 'east', pts: [[40, 0]] },
    ],
    barrier: [
      [-20, -50],
      [-20, 50],
    ],
    lowSpot: { x: 5, y: 5 },
    ...extra,
  };
  const sim = new FloodSandbox();
  sim.init(grid, { city, origin: [-50, -50], scenario: rain });
  return sim;
}

describe('FloodSandbox', () => {
  it('is dry before the rain', () => {
    expect(setup().getImpact().peak).toBe(0);
  });

  it('floods around the low spot but not behind the building wall', () => {
    const sim = setup();
    sim.setTime(3);
    const impact = sim.getImpact();
    expect(impact.peak).toBeGreaterThan(30);
    const zones = Object.fromEntries(impact.zones.map((z) => [z.name, z.cm]));
    expect(zones.west).toBeGreaterThan(0);
    expect(zones.east).toBe(0);
    expect(impact.features.school).toBe(1);
    expect(impact.roadKmImpassable).toBeGreaterThan(0);
    expect(impact.buildingsOver30cm).toBe(1);
  });

  it('the barrier keeps water out of the far side', () => {
    const sim = setup();
    sim.setScenario({ ...rain, barrier: true });
    sim.setTime(3);
    const impact = sim.getImpact();
    expect(impact.zones.find((z) => z.name === 'west')?.cm).toBe(0);
    expect(impact.features.school).toBe(0);
  });
});
