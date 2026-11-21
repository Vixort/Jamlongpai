/**
 * Runs the flood model off the main thread. Given a scenario it steps through the whole timeline
 * and streams frames back in batches (about every 120 ms of work), so the page can show the first
 * hours while the rest is still being computed. A newer `run` cancels the one in progress.
 */
import { type CityInput, FloodSandbox, type RainScenario } from '@jamlongpai/sim-core';

export interface FrameStats {
  /** Depth at the place's low spot, cm. */
  lowCm: number;
  rainMmH: number;
  drainMmH: number;
  /** How full the drain and canal network is, 0–100 (more = canals over their banks). */
  networkPct: number;
}

export type WorkerIn =
  | {
      type: 'init';
      width: number;
      height: number;
      cellSize: number;
      elevation: Float32Array;
      origin: [number, number];
      city: CityInput;
    }
  | { type: 'run'; id: number; scenario: RainScenario; endH: number; stepH: number; depth: boolean };

export interface WorkerOut {
  type: 'frames';
  id: number;
  /** Index of the first frame in this batch. */
  start: number;
  stats: FrameStats[];
  /** `stats.length` depth grids back to back, metres; absent when the run asked for stats only. */
  depth?: Float32Array;
  /** Frames in the whole run. */
  total: number;
}

/** The worker's global scope; typed by hand because the app's TS config uses the DOM lib, not webworker. */
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<WorkerIn>) => void) | null;
  postMessage(msg: WorkerOut, transfer: Transferable[]): void;
};
let sandbox: FloodSandbox | null = null;
let latest = 0;

ctx.onmessage = (e: MessageEvent<WorkerIn>) => {
  const m = e.data;
  if (m.type === 'init') {
    sandbox = new FloodSandbox();
    sandbox.init(
      { width: m.width, height: m.height, cellSize: m.cellSize, elevation: m.elevation },
      {
        city: m.city,
        origin: m.origin,
        scenario: { rainMmH: 0, durationH: 0, drainMmH: 0, canalPct: 0, barrier: false },
      },
    );
    return;
  }
  latest = m.id;
  void run(m);
};

async function run(m: Extract<WorkerIn, { type: 'run' }>) {
  const sb = sandbox;
  if (!sb) return;
  sb.setScenario(m.scenario);
  const total = Math.round(m.endH / m.stepH) + 1;
  let i = 0;
  while (i < total) {
    const t0 = performance.now();
    const start = i;
    const stats: FrameStats[] = [];
    const grids: Float32Array[] = [];
    while (i < total && (i === start || performance.now() - t0 < 120)) {
      sb.setTime(i * m.stepH);
      const r = sb.getRates();
      stats.push({ lowCm: sb.lowSpotCm(), rainMmH: r.rainMmH, drainMmH: r.drainMmH, networkPct: r.networkPct });
      if (m.depth) grids.push(sb.getState());
      i++;
    }
    let depth: Float32Array | undefined;
    if (m.depth) {
      const n = grids[0]?.length ?? 0;
      depth = new Float32Array(n * grids.length);
      for (const [k, g] of grids.entries()) depth.set(g, k * n);
    }
    const msg: WorkerOut = { type: 'frames', id: m.id, start, stats, depth, total };
    ctx.postMessage(msg, depth ? [depth.buffer] : []);
    // Let a newer run (or anything else) in before carrying on.
    await new Promise((r) => setTimeout(r, 0));
    if (latest !== m.id) return;
  }
}
