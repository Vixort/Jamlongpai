import { describe, expect, it } from 'vitest';
import { bathtubFlood } from './bathtub';
import { createGrid, index } from './grid';

describe('bathtubFlood', () => {
  it('floods connected low cells to the water level', () => {
    const g = createGrid(3, 1, 5);
    g.elevation.set([0, 0.5, 2]);
    const d = bathtubFlood(g, [{ x: 0, y: 0 }], 1);
    expect(Array.from(d)).toEqual([1, 0.5, 0]);
  });

  it('leaves a low basin dry when a ridge separates it from the source', () => {
    const g = createGrid(5, 1, 5);
    g.elevation.set([0, 0, 3, 0, 0]);
    const d = bathtubFlood(g, [{ x: 0, y: 0 }], 1);
    expect(d[3]).toBe(0);
    expect(d[4]).toBe(0);
    expect(d[1]).toBe(1);
  });

  it('treats obstacles (buildings, barriers) as walls', () => {
    const g = createGrid(3, 3, 5);
    g.obstacle = new Uint8Array(9);
    for (let y = 0; y < 3; y++) g.obstacle[index(g, 1, y)] = 1;
    const d = bathtubFlood(g, [{ x: 0, y: 1 }], 1);
    expect(d[index(g, 0, 0)]).toBe(1);
    expect(d[index(g, 2, 1)]).toBe(0);
  });

  it('ignores sources outside the grid', () => {
    const g = createGrid(2, 2, 5);
    expect(Array.from(bathtubFlood(g, [{ x: 9, y: 9 }], 1))).toEqual([0, 0, 0, 0]);
  });
});
