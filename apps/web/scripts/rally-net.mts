/**
 * How smooth a phone's picture of ซิ่งกู้ภัย! is over a bad network. Races bots, sends snapshots the
 * way the big screen does (20 a second over the direct link, 5 over Broadcast), delays, shuffles and
 * drops them, then draws 60 frames a second with the old arrival-time playback and with Playback,
 * and counts the frames where a boat visibly jumps or stalls. Fails if Playback is not clearly better.
 * From the repository root:  pnpm tsx apps/web/scripts/rally-net.mts
 */
import assert from 'node:assert/strict';
import { DriverBot, ThrowerBot } from '../app/(play)/rally/_game/bot.ts';
import { Playback } from '../app/(play)/rally/_game/playback.ts';
import { packView, unpackView, type View, viewOf } from '../app/(play)/rally/_game/protocol.ts';
import { RallySim } from '../app/(play)/rally/_game/sim.ts';
import { rng } from '../app/(play)/rally/_game/track.ts';
import { lerpView } from '../app/(play)/rally/_game/world3d.ts';

const teams = 4;
const sim = new RallySim('flood', 4242, teams);
const r = rng(9);
const d = Array.from({ length: teams }, (_, i) => new DriverBot(i, 0.5 + i * 0.12, r));
const th = Array.from({ length: teams }, (_, i) => new ThrowerBot(i, 0.6, r));
// The race as the big screen has it, every step from the start to 45 s.
const truth: View[] = [];
while (sim.t < 45) {
  for (let i = 0; i < teams; i++) {
    sim.setDriver(i, { ...d[i]!.input(sim, 1 / 60) });
    const t = th[i]!.input(sim, 1 / 60);
    sim.setThrower(i, { ...t, th: [...t.th] as typeof t.th });
  }
  sim.step();
  if (sim.t > 0) truth.push(viewOf(sim));
}

/** Snapshots as the phone gets them: [arrival in phone ms, view]. The phone clock is offset on purpose. */
function wire(hz: number, base: number, jitter: number, loss: number, seed: number) {
  const rr = rng(seed);
  const out: [number, View][] = [];
  const every = Math.round(60 / hz);
  for (let i = 0; i < truth.length; i += every) {
    if (rr() < loss) continue;
    const v = unpackView(JSON.parse(JSON.stringify(packView(truth[i]!))))!;
    // Mostly quick, sometimes very late (a long tail, like phone data).
    const late = base + jitter * rr() ** 3 * 3;
    out.push([v.t * 1000 + 777_000 + late, v]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/** The old phone: in between snapshots by when they arrived. */
function oldPlay(snapsIn: [number, View][], frames: number[]) {
  const snaps: { at: number; v: View }[] = [];
  let gap = 200;
  let k = 0;
  return frames.map((now) => {
    while (k < snapsIn.length && snapsIn[k]![0] <= now) {
      const [at, v] = snapsIn[k++]!;
      const prev = snaps[snaps.length - 1];
      if (prev) {
        if (v.t <= prev.v.t) continue;
        gap = gap * 0.8 + (at - prev.at) * 0.2;
      }
      snaps.push({ at, v });
      if (snaps.length > 12) snaps.shift();
    }
    if (!snaps.length) return null;
    const t = now - Math.max(70, Math.min(600, gap * 1.6));
    let v = snaps[snaps.length - 1]!.v;
    for (let i = snaps.length - 1; i > 0; i--) {
      const a = snaps[i - 1]!;
      const b = snaps[i]!;
      if (a.at <= t && t <= b.at) {
        v = lerpView(a.v, b.v, (t - a.at) / Math.max(1, b.at - a.at));
        break;
      }
      if (i === 1 && t < a.at) v = a.v;
    }
    return v;
  });
}

function newPlay(snapsIn: [number, View][], frames: number[]) {
  const p = new Playback();
  let k = 0;
  return frames.map((now) => {
    while (k < snapsIn.length && snapsIn[k]![0] <= now) {
      const [at, v] = snapsIn[k++]!;
      p.push(v, at);
    }
    return p.view(now);
  });
}

/** Frames where boat 0 jumps (moves 0.3 m more or less than the frame before) or stalls while racing. */
function score(views: (View | null)[]) {
  let jumps = 0;
  let stalls = 0;
  let worst = 0;
  let n = 0;
  for (let i = 2; i < views.length; i++) {
    const [a, b, c] = [views[i - 2]?.boats[0], views[i - 1]?.boats[0], views[i]?.boats[0]];
    if (!a || !b || !c) continue;
    const j = Math.hypot(c.x - 2 * b.x + a.x, c.z - 2 * b.z + a.z);
    if (j > 15) continue; // a respawn
    worst = Math.max(worst, j);
    if (j > 0.3) jumps++;
    if (Math.hypot(c.x - b.x, c.z - b.z) < 0.01 && c.spd > 5) stalls++;
    n++;
  }
  return { jumps, stalls, worst: +worst.toFixed(2), n };
}

const frames: number[] = [];
for (let ms = 777_000 + 2000; ms < 777_000 + 44_000; ms += 1000 / 60) frames.push(ms);
const cases: [string, number, number, number, number][] = [
  ['direct 20/s', 20, 40, 40, 0.02],
  ['Broadcast 5/s', 5, 120, 150, 0.05],
  ['Broadcast 5/s, bad', 5, 150, 350, 0.12],
];
for (const [name, hz, base, jit, loss] of cases) {
  const w = wire(hz, base, jit, loss, hz * 31 + jit);
  const o = score(oldPlay(w, frames));
  const n = score(newPlay(w, frames));
  console.log(
    `${name.padEnd(20)} old: ${o.jumps} jumps ${o.stalls} stalls worst ${o.worst} m | new: ${n.jumps} jumps ${n.stalls} stalls worst ${n.worst} m  (${n.n} frames)`,
  );
  assert.ok(n.jumps + n.stalls <= Math.max(3, (o.jumps + o.stalls) / 3), `${name}: not smoother`);
}
console.log('playback ok');
