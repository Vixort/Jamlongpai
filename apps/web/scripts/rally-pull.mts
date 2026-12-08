/**
 * Self-check for throwing to a tapped grandma and pulling together in ซิ่งกู้ภัย!.
 * From the repository root:  pnpm tsx apps/web/scripts/rally-pull.mts
 */
import assert from 'node:assert/strict';
import { NO_DRIVER, NO_THROWER, RallySim } from '../app/(play)/rally/_game/sim.ts';

const sim = new RallySim('flood', 1, 1);
while (sim.t < 0.5) sim.step();
const b = sim.boats[0]!;

// A throw that names a grandma in reach goes to her, whatever the side and distance say.
const g = sim.grandmas.find((x) => x.st === 'roof')!;
g.x = b.x + 12;
g.z = b.z + 6;
sim.setThrower(0, { ...NO_THROWER, th: [1, -1, 0, 3, g.id] });
for (let i = 0; i < 60 && g.st !== 'rope'; i++) sim.step();
assert.equal(g.st, 'rope', 'the named grandma is caught');

// One pull heaves her closer; the partner's within PULL_SYNC brings her straight aboard.
g.x = b.x - 14;
g.z = b.z;
const before = Math.hypot(g.x - b.x, g.z - b.z);
sim.setDriver(0, { ...NO_DRIVER, pl: 1 });
sim.step();
assert.ok(Math.hypot(g.x - b.x, g.z - b.z) < before - 2.5, 'a pull heaves her in');
assert.equal(g.st, 'rope');
for (let i = 0; i < 10; i++) sim.step();
sim.setThrower(0, { ...NO_THROWER, th: [1, -1, 0, 3, g.id], pl: 1 });
sim.step();
assert.equal(g.st, 'deck', 'pulling together brings her aboard');
assert.equal(b.deck.length, 1);
console.log('pull ok');
