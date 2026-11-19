/** A regular elevation grid, row-major, metres above mean sea level. */
export interface TerrainGrid {
  width: number;
  height: number;
  /** Cell edge length in metres. */
  cellSize: number;
  elevation: Float32Array;
  /** 1 where a building or wall blocks water, else 0. Same length as elevation. */
  obstacle?: Uint8Array;
}

export function createGrid(width: number, height: number, cellSize: number, fill = 0): TerrainGrid {
  return { width, height, cellSize, elevation: new Float32Array(width * height).fill(fill) };
}

export const index = (g: TerrainGrid, x: number, y: number) => y * g.width + x;
