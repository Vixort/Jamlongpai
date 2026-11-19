import type { TerrainGrid } from './grid';

export interface ImpactSummary {
  /** Deepest water (or most intense value) anywhere on the grid, in the module's unit. */
  peak: number;
  affectedAreaKm2: number;
  /** Counts keyed by feature class, e.g. { building: 120, hospital: 1 }. */
  features: Record<string, number>;
}

/**
 * Contract every hazard implements. The sandbox runs `step` live in the browser;
 * the later "realistic" mode can satisfy the same contract by replaying
 * precomputed server results, so the UI never has to change.
 */
export interface HazardModule<P, S = Float32Array> {
  readonly id: string;
  init(grid: TerrainGrid, params: P): void;
  /** Advance the simulation by dt seconds. */
  step(dt: number): void;
  /** Current per-cell state for rendering (e.g. water depth in metres). */
  getState(): S;
  getImpact(): ImpactSummary;
}
