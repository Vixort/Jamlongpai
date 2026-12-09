import type { View } from './protocol';
import { angleDiff } from './sim';
import { lerpView } from './world3d';

/**
 * Plays the race on a phone from snapshots that arrive late, unevenly and sometimes not at all
 * (about 5 a second over Broadcast, 20 over the direct link). Time runs on the race clock, not on
 * when packets land: a clock locked to the quickest arrivals, a buffer sized from the jitter, a short
 * guess ahead when a snapshot is late, and whatever jump a late snapshot causes eased out instead
 * of shown.
 */
export class Playback {
  private snaps: View[] = [];
  /** Race time minus local time, following the quickest arrivals. */
  private off = Number.NaN;
  private jitter = 0.05;
  /** Race time between snapshots. */
  private gap = 0.1;
  private delay = 0.15;
  private lastNow = Number.NaN;
  /** Per boat: how far a late snapshot moved it, shown fading out instead of as a jump. */
  private corr: { x: number; y: number; z: number; gy: number; yaw: number }[] = [];
  private started = false;

  push(v: View, nowMs: number) {
    const last = this.snaps[this.snaps.length - 1];
    if (last && v.t <= last.t) return;
    const now = nowMs / 1000;
    const before = this.started ? this.sample(this.rt(now)) : null;
    const s = v.t - now;
    // First, or the host stalled or jumped: start the clock again.
    if (!(Math.abs(s - this.off) < 1)) this.off = s;
    else if (s > this.off) this.off += (s - this.off) * 0.3;
    else this.off += (s - this.off) * 0.01;
    this.jitter += (Math.min(0.5, Math.abs(this.off - s)) - this.jitter) * 0.1;
    if (last) this.gap += (Math.min(0.5, v.t - last.t) - this.gap) * 0.2;
    this.snaps.push(v);
    if (this.snaps.length > 40) this.snaps.shift();
    if (!before) return;
    const after = this.sample(this.rt(now));
    after.boats.forEach((b, i) => {
      const a = before.boats[i];
      if (!a) return;
      const c = this.corr[i] ?? { x: 0, y: 0, z: 0, gy: 0, yaw: 0 };
      this.corr[i] = c;
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      // A respawn really is a jump.
      if (dx * dx + dz * dz > 15 * 15) return;
      c.x += dx;
      c.z += dz;
      c.y += a.y - b.y;
      c.gy += a.gy - b.gy;
      c.yaw += angleDiff(a.yaw, b.yaw);
    });
  }

  /** The race to draw now, or null before the first snapshot. */
  view(nowMs: number): View | null {
    if (!this.snaps.length) return null;
    this.started = true;
    const now = nowMs / 1000;
    const dt = Number.isNaN(this.lastNow) ? 0 : Math.max(0, Math.min(0.1, now - this.lastNow));
    this.lastNow = now;
    // Enough buffer to ride out the jitter; it grows quickly and shrinks slowly, so time never jumps.
    const want = Math.max(0.06, Math.min(0.7, this.gap + 2 * this.jitter + 0.02));
    this.delay += Math.max(-0.1 * dt, Math.min(0.3 * dt, want - this.delay));
    const v = this.sample(this.rt(now));
    const fade = Math.exp(-dt / 0.15);
    return {
      ...v,
      boats: v.boats.map((b, i) => {
        const c = this.corr[i];
        if (!c) return b;
        c.x *= fade;
        c.y *= fade;
        c.gy *= fade;
        c.z *= fade;
        c.yaw *= fade;
        return { ...b, x: b.x + c.x, y: Math.max(0, b.y + c.y), gy: b.gy + c.gy, z: b.z + c.z, yaw: b.yaw + c.yaw };
      }),
    };
  }

  private rt(now: number) {
    return now + this.off - this.delay;
  }

  /** The race at time t: in between two snapshots, or guessed a little past the last one. */
  private sample(t: number): View {
    const s = this.snaps;
    const last = s[s.length - 1]!;
    if (t <= s[0]!.t) return s[0]!;
    for (let i = s.length - 1; i > 0; i--) {
      const a = s[i - 1]!;
      if (a.t <= t) {
        const b = s[i]!;
        if (t <= b.t) return lerpView(a, b, (t - a.t) / Math.max(1e-6, b.t - a.t));
        break;
      }
    }
    const prev = s[s.length - 2];
    if (!prev) return last;
    // Late: carry on the way the last two went, for at most half a second.
    const ahead = Math.min(t - last.t, 0.5);
    return lerpView(prev, last, 1 + ahead / Math.max(1e-6, last.t - prev.t));
  }
}
