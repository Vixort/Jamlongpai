import { index, type TerrainGrid } from './grid';

export interface Cell {
  x: number;
  y: number;
}

/**
 * "Bathtub" flood: raise water to `waterLevel` from the given source cells and
 * flood every 4-connected cell lower than that level. Cells that are lower but
 * not connected to a source stay dry, unlike a naive threshold.
 * Returns water depth in metres per cell.
 */
export function bathtubFlood(grid: TerrainGrid, sources: Cell[], waterLevel: number): Float32Array {
  const { width, height, elevation, obstacle } = grid;
  const depth = new Float32Array(width * height);
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];

  for (const s of sources) {
    if (s.x < 0 || s.y < 0 || s.x >= width || s.y >= height) continue;
    stack.push(index(grid, s.x, s.y));
  }

  while (stack.length > 0) {
    const i = stack.pop() as number;
    if (seen[i]) continue;
    seen[i] = 1;
    if (obstacle?.[i]) continue;
    const z = elevation[i] as number;
    if (z >= waterLevel) continue;
    depth[i] = waterLevel - z;
    const x = i % width;
    const y = (i - x) / width;
    if (x > 0) stack.push(i - 1);
    if (x < width - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - width);
    if (y < height - 1) stack.push(i + width);
  }
  return depth;
}
