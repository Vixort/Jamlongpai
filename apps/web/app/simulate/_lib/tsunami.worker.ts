/**
 * Runs the tsunami model off the main thread. `init` builds the coarse grid once and sends it back;
 * each `run` streams frames as they are computed and finishes with the summary grids. A newer run
 * replaces the one in progress (the model runs to the end in one go, so it is simply superseded).
 */
import type { CityData } from './model';
import type { Ground } from './terrain';
import { runTsunami, type TsunamiGrid, tsunamiGrid } from './tsunami';

export type TsunamiIn = { type: 'init'; ground: Ground; city: CityData } | { type: 'run'; id: number; amp: number };

export type TsunamiOut =
  | { type: 'grid'; grid: TsunamiGrid }
  | { type: 'frames'; id: number; frames: Int16Array[]; done: boolean }
  | { type: 'summary'; id: number; maxH: Float32Array; arr: Float32Array };

let grid: TsunamiGrid | null = null;
const post = (m: TsunamiOut) => (self as unknown as Worker).postMessage(m);

self.onmessage = (e: MessageEvent<TsunamiIn>) => {
  const m = e.data;
  if (m.type === 'init') {
    grid = tsunamiGrid(m.ground, m.city);
    post({ type: 'grid', grid });
    return;
  }
  if (!grid) return;
  const res = runTsunami(grid, { amp: m.amp }, (frames, done) => post({ type: 'frames', id: m.id, frames, done }));
  post({ type: 'summary', id: m.id, maxH: res.maxH, arr: res.arr });
};
