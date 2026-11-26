'use client';

import { useEffect, useRef, useState } from 'react';
import type { LoadedPlace } from './model';
import { groundOf } from './terrain';
import { FRAME_S, type TsunamiGrid } from './tsunami';
import type { TsunamiIn, TsunamiOut } from './tsunami.worker';

export interface TsunamiTimeline {
  grid: TsunamiGrid | null;
  /** Depth frames received so far (cm), one every FRAME_S seconds. */
  frames: Int16Array[];
  /** Minutes of the run computed so far. */
  readyMin: number;
  done: boolean;
  maxH: Float32Array | null;
  arr: Float32Array | null;
}

/** Runs the tsunami for a wave size in a worker and collects the frames as they arrive. */
export function useTsunami(place: LoadedPlace | null, amp: number): TsunamiTimeline {
  const worker = useRef<Worker | null>(null);
  const [grid, setGrid] = useState<TsunamiGrid | null>(null);
  const [state, setState] = useState<Omit<TsunamiTimeline, 'grid'>>({
    frames: [],
    readyMin: 0,
    done: false,
    maxH: null,
    arr: null,
  });
  const runId = useRef(0);

  useEffect(() => {
    if (!place) return;
    const w = new Worker(new URL('./tsunami.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (e: MessageEvent<TsunamiOut>) => {
      const m = e.data;
      if (m.type === 'grid') {
        setGrid(m.grid);
        return;
      }
      if (m.id !== runId.current) return;
      if (m.type === 'frames')
        setState((s) => {
          const frames = s.frames.concat(m.frames);
          return { ...s, frames, readyMin: ((frames.length - 1) * FRAME_S) / 60, done: m.done };
        });
      else setState((s) => ({ ...s, maxH: m.maxH, arr: m.arr }));
    };
    const init: TsunamiIn = { type: 'init', ground: groundOf(place), city: place.city };
    w.postMessage(init);
    return () => {
      w.terminate();
      worker.current = null;
    };
  }, [place]);

  useEffect(() => {
    const w = worker.current;
    if (!w || !grid) return;
    const id = ++runId.current;
    setState({ frames: [], readyMin: 0, done: false, maxH: null, arr: null });
    const msg: TsunamiIn = { type: 'run', id, amp };
    w.postMessage(msg);
  }, [grid, amp]);

  return { grid, ...state };
}

/** Water depth (m) at minute t, interpolated between the two frames around it, into `out`. */
export function depthAt(frames: Int16Array[], t: number, out: Float32Array): Float32Array {
  if (!frames.length) return out.fill(0);
  const f = Math.max(0, Math.min(frames.length - 1, (t * 60) / FRAME_S));
  const a = frames[Math.floor(f)] as Int16Array;
  const b = frames[Math.min(frames.length - 1, Math.floor(f) + 1)] as Int16Array;
  const u = f - Math.floor(f);
  for (let c = 0; c < out.length; c++) out[c] = ((a[c] as number) * (1 - u) + (b[c] as number) * u) / 100;
  return out;
}
