/**
 * Self-check for the big screen's slow-motion replay of ซิ่งกู้ภัย!: it lasts about 4 s, crawls
 * through the moment, and draws the boats in between recorded frames.
 * From the repository root:  pnpm tsx apps/web/scripts/rally-replay.mts
 */
import assert from 'node:assert/strict';
import type { View } from '../app/(play)/rally/_game/protocol.ts';
import { REPLAY_AFTER, REPLAY_BEFORE, replaySpeed, viewAt } from '../app/(play)/rally/_game/replay.ts';

let rt = -REPLAY_BEFORE;
let real = 0;
while (rt < REPLAY_AFTER) {
  rt += (1 / 60) * replaySpeed(rt, 0);
  real += 1 / 60;
}
assert.ok(real > 3 && real < 5, `replay lasts ${real.toFixed(2)} s`);
assert.ok(replaySpeed(0, 0) < 0.3 && replaySpeed(-1.5, 0) === 1);

const boat = (x: number, yaw: number) => ({ x, z: 0, h: 0, y: 0, yaw, drift: 0, lv: 0, spd: 10, deck: 0, cap: 6, f: 0 });
const frame = (t: number, x: number, yaw: number): View => ({
  t,
  boats: [boat(x, yaw)],
  gone: [],
  loose: [],
  ropes: [],
  rings: [],
  waves: [],
  anchors: [],
  off: [],
});
const h = [frame(1, 0, 3), frame(1.1, 2, -3)];
const mid = viewAt(h, 1.05)!.boats[0]!;
assert.ok(Math.abs(mid.x - 1) < 1e-9);
// The short way round from 3 to −3 rad crosses ±π, not zero.
assert.ok(Math.abs(Math.abs(mid.yaw) - Math.PI) < 0.01);
assert.equal(viewAt(h, 0.5)!.t, 1);
assert.equal(viewAt(h, 9)!.t, 1.1);
console.log(`replay ok: ${real.toFixed(2)} s on screen for ${(REPLAY_BEFORE + REPLAY_AFTER).toFixed(1)} s of race`);
