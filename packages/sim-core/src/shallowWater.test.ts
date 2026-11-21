import { describe, expect, it } from 'vitest';
import { ShallowWater } from './shallowWater';

function make(w: number, h: number, bed: (x: number, y: number) => number) {
  const b = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = bed(x, y);
  return new ShallowWater({ width: w, height: h, cellSize: 10, bed: b, manning: new Float32Array(w * h).fill(0.03) });
}

function run(sw: ShallowWater, seconds: number) {
  let t = 0;
  while (t < seconds) {
    const dt = Math.min(seconds - t, sw.stableDt());
    sw.step(dt);
    t += dt;
  }
}

describe('ShallowWater', () => {
  it('a lake at rest stays at rest over an uneven bed', () => {
    const sw = make(12, 12, (x, y) => 0.3 * Math.sin(x) * Math.cos(y));
    for (let c = 0; c < sw.h.length; c++) sw.h[c] = 1 - (sw.bed[c] as number);
    const before = Float64Array.from(sw.h);
    run(sw, 600);
    for (let c = 0; c < sw.h.length; c++)
      expect(Math.abs((sw.h[c] as number) - (before[c] as number))).toBeLessThan(1e-9);
  });

  it('water runs downhill and none is lost', () => {
    const sw = make(20, 3, (x) => 0.05 * (20 - x));
    for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) sw.h[y * 20 + x] = 0.5;
    const v0 = sw.volume();
    const centre = () => {
      let m = 0;
      let s = 0;
      for (let c = 0; c < sw.h.length; c++) {
        m += (sw.h[c] as number) * (c % 20);
        s += sw.h[c] as number;
      }
      return m / s;
    };
    const c0 = centre();
    run(sw, 1800);
    expect(centre()).toBeGreaterThan(c0 + 8);
    expect(Math.abs(sw.volume() - v0) / v0).toBeLessThan(1e-9);
    for (const v of sw.h) expect(v).toBeGreaterThanOrEqual(0);
  });

  it('walls keep water on their side', () => {
    const sw = make(10, 4, () => 0);
    const wall = new Uint8Array(40);
    for (let y = 0; y < 4; y++) wall[y * 10 + 5] = 1;
    sw.setBlocked(wall);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) sw.h[y * 10 + x] = 1;
    run(sw, 1200);
    for (let y = 0; y < 4; y++) for (let x = 5; x < 10; x++) expect(sw.h[y * 10 + x]).toBe(0);
  });
});
