import type { View } from './protocol';
import { lerpView } from './world3d';

/** A replay shows this much of the race before and after its moment (seconds of race time). */
export const REPLAY_BEFORE = 1.5;
export const REPLAY_AFTER = 0.7;
/** The big screen during a replay: black and white, a little punchier. */
export const REPLAY_FILTER = 'grayscale(1) contrast(1.18) brightness(1.05)';

/** Replay speed: full speed in the run-up, easing down to a crawl through the moment, then back. About 4 s in all. */
export function replaySpeed(rt: number, at: number) {
  const k = Math.min(1, Math.max(0, (Math.abs(rt - at) - 0.15) / 0.5));
  return 0.22 + 0.78 * k * k * (3 - 2 * k);
}

/** The race as it was at time t, in between the two recorded frames either side of it. */
export function viewAt(h: View[], t: number) {
  const i = h.findIndex((v) => v.t > t);
  if (i <= 0) return h[i < 0 ? h.length - 1 : 0];
  const a = h[i - 1]!;
  const b = h[i]!;
  return lerpView(a, b, (t - a.t) / Math.max(1e-6, b.t - a.t));
}
