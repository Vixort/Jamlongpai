'use client';

import type { RainScenario } from '@jamlongpai/sim-core';
import { useEffect, useRef, useState } from 'react';
import type { FrameStats, WorkerIn, WorkerOut } from './flood.worker';
import type { LoadedPlace } from './model';

/** One frame every 3 simulated minutes. */
export const STEP_H = 0.05;

interface Run {
  id: number;
  frames: Float32Array[];
  stats: FrameStats[];
  total: number;
}

export interface FloodTimeline {
  /** Depth grid for frame `i`, falling back to the previous run's while this one catches up. */
  frame(i: number): Float32Array | undefined;
  /** Stats for frame `i`, with the same fallback. */
  statsAt(i: number): FrameStats | undefined;
  /** This run's low-spot depth so far, for the chart. */
  series: { h: number; cm: number }[];
  /** The comparison run: `compare` if given, else the same storm with the barrier the other way round. */
  ghost: { h: number; cm: number }[];
  /** Depth grid of the comparison run, only when comparing against a saved scenario. */
  ghostFrame(i: number): Float32Array | undefined;
  /** Frames of the comparison run computed so far. */
  ghostReady: number;
  /** Depth at one cell in every frame computed so far, cm, for the probe. */
  cellSeries(cell: number): { h: number; cm: number }[];
  /** Frames computed so far / frames in the run. */
  ready: number;
  total: number;
  /** Bumps whenever new frames arrive. */
  version: number;
}

function startWorker(place: LoadedPlace) {
  const w = new Worker(new URL('./flood.worker.ts', import.meta.url), { type: 'module' });
  const { meta, city, elevation } = place;
  const init: WorkerIn = {
    type: 'init',
    width: meta.width,
    height: meta.height,
    cellSize: meta.cellSize,
    elevation,
    origin: meta.origin,
    city,
  };
  w.postMessage(init);
  return w;
}

/**
 * Runs the flood model in two web workers: one computes the whole timeline for the scenario
 * (depth grids and stats), the other the same storm with the barrier flipped, for the chart's
 * dashed line. Changing the scenario restarts both.
 */
export function useFloodTimeline(
  place: LoadedPlace | null,
  scenario: RainScenario,
  endH: number,
  compare: RainScenario | null = null,
): FloodTimeline {
  const [version, setVersion] = useState(0);
  const workers = useRef<{ main: Worker; ghost: Worker } | null>(null);
  const cur = useRef<Run>({ id: 0, frames: [], stats: [], total: 0 });
  const prev = useRef<Run>({ id: 0, frames: [], stats: [], total: 0 });
  const ghost = useRef<FrameStats[]>([]);
  const ghostFrames = useRef<Float32Array[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    if (!place) return;
    const main = startWorker(place);
    const gw = startWorker(place);
    main.onmessage = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      const run = cur.current;
      if (m.id !== run.id) return;
      run.total = m.total;
      const n = m.depth ? m.depth.length / m.stats.length : 0;
      m.stats.forEach((s, k) => {
        run.stats[m.start + k] = s;
        if (m.depth) run.frames[m.start + k] = m.depth.subarray(k * n, (k + 1) * n);
      });
      setVersion((v) => v + 1);
    };
    gw.onmessage = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.id !== cur.current.id) return;
      const n = m.depth ? m.depth.length / m.stats.length : 0;
      m.stats.forEach((s, k) => {
        ghost.current[m.start + k] = s;
        if (m.depth) ghostFrames.current[m.start + k] = m.depth.subarray(k * n, (k + 1) * n);
      });
      setVersion((v) => v + 1);
    };
    workers.current = { main, ghost: gw };
    return () => {
      main.terminate();
      gw.terminate();
      workers.current = null;
      cur.current = { id: 0, frames: [], stats: [], total: 0 };
      prev.current = { id: 0, frames: [], stats: [], total: 0 };
    };
  }, [place]);

  const { rainMmH, durationH, drainMmH, canalPct, barrier, pattern, tools } = scenario;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `place` restarts the run once its workers exist
  useEffect(() => {
    const w = workers.current;
    if (!w) return;
    const id = ++nextId.current;
    // Keep the last run around (whichever has more frames) so the scene never flashes dry.
    if (cur.current.stats.length >= prev.current.stats.length) prev.current = cur.current;
    cur.current = { id, frames: [], stats: [], total: Math.round(endH / STEP_H) + 1 };
    ghost.current = [];
    ghostFrames.current = [];
    const s: RainScenario = { rainMmH, durationH, drainMmH, canalPct, barrier, pattern, tools };
    const run = (sc: RainScenario, depth: boolean): WorkerIn => ({
      type: 'run',
      id,
      scenario: sc,
      endH,
      stepH: STEP_H,
      depth,
    });
    w.main.postMessage(run(s, true));
    w.ghost.postMessage(compare ? run(compare, true) : run({ ...s, barrier: !barrier }, false));
    setVersion((v) => v + 1);
  }, [place, rainMmH, durationH, drainMmH, canalPct, barrier, pattern, tools, endH, compare]);

  const c = cur.current;
  const toSeries = (stats: FrameStats[]) => {
    const out: { h: number; cm: number }[] = [];
    for (let i = 0; i < stats.length && stats[i]; i++) out.push({ h: i * STEP_H, cm: (stats[i] as FrameStats).lowCm });
    return out;
  };
  const series = toSeries(c.stats);
  return {
    frame: (i) => c.frames[i] ?? prev.current.frames[i],
    statsAt: (i) => c.stats[i] ?? prev.current.stats[i],
    series,
    ghost: toSeries(ghost.current),
    ghostFrame: (i) => ghostFrames.current[i],
    ghostReady: toSeries(ghost.current).length,
    cellSeries: (cell) => {
      const out: { h: number; cm: number }[] = [];
      for (let i = 0; i < c.frames.length && c.frames[i]; i++)
        out.push({ h: i * STEP_H, cm: ((c.frames[i] as Float32Array)[cell] ?? 0) * 100 });
      return out;
    },
    ready: series.length,
    total: c.total,
    version,
  };
}
