/**
 * Self-check for the land course of ซิ่งกู้ภัย! (ไฟลามสวนยาง): bots race it several times; every
 * pickup must finish, crests must throw pickups into the air, the shortcuts and the ravine leap must
 * get used, and nobody may get stuck. Run: pnpm tsx apps/web/scripts/rally-hills.mts [rounds]
 */
import { DriverBot, ThrowerBot } from '../app/(play)/rally/_game/bot.ts';
import { RallySim } from '../app/(play)/rally/_game/sim.ts';
import { groundS, rng } from '../app/(play)/rally/_game/track.ts';

const rounds = Number(process.argv[2] ?? 4);
const teams = 6;
const tally: Record<string, number> = {};
const add = (k: string) => {
  tally[k] = (tally[k] ?? 0) + 1;
};
const times: number[] = [];
let dnf = 0;
for (let k = 0; k < rounds; k++) {
  const seed = 500 + k * 31;
  const sim = new RallySim('fire', seed, teams);
  const r = rng(seed + 1);
  const skill = (i: number) => 0.25 + (0.7 * i) / (teams - 1);
  const d = Array.from({ length: teams }, (_, i) => new DriverBot(i, skill(i), r));
  const t = Array.from({ length: teams }, (_, i) => new ThrowerBot(i, skill(i), r));
  const was = sim.boats.map(() => ({ sc: -1, air: false, toast: '' }));
  while (!sim.over && sim.t < 260) {
    for (let i = 0; i < teams; i++) {
      sim.setDriver(i, { ...d[i]!.input(sim, 1 / 60) });
      const th = t[i]!.input(sim, 1 / 60);
      sim.setThrower(i, { ...th, th: [...th.th] as typeof th.th });
    }
    sim.step();
    sim.boats.forEach((b, i) => {
      const w = was[i]!;
      if (b.sc >= 0 && w.sc < 0) add(`cut ${'ABCE'[b.sc]} in`);
      if (b.sc < 0 && w.sc >= 0) add(`cut ${'ABCE'[w.sc]} out`);
      if (b.air && !w.air)
        add(b.leap ? 'leap over the ravine' : b.jump === 1 && !b.leap ? `air at ${Math.round(b.s / 50) * 50}` : 'ramp');
      if (b.toast !== w.toast && b.toastT > 1) {
        if (b.toast === 'กลับเข้าเส้นทาง') add(`respawn near ${Math.round(b.s / 20) * 20}`);
        if (/ลงไม่สวย/.test(b.toast)) add('bad landing');
      }
      // The ground under a pickup never jumps (it would show as a pop on screen).
      if (Math.abs(b.gy - (b.sc < 0 ? groundS(sim.track, b.s) : b.gy)) > 0.5) add('ground mismatch');
      w.sc = b.sc;
      w.air = b.air;
      w.toast = b.toast;
    });
  }
  for (const x of sim.results()) {
    if (x.finished) times.push(x.time);
    else dnf++;
  }
  console.log(
    `round ${k}: ${sim
      .results()
      .map((x) => (x.finished ? x.time.toFixed(0) : 'DNF'))
      .join(' ')}`,
  );
}
console.log(
  Object.entries(tally)
    .sort()
    .map(([k, v]) => `  ${k}: ${v}`)
    .join('\n'),
);
const lo = Math.min(...times);
const hi = Math.max(...times);
console.log(`finish ${lo.toFixed(0)}–${hi.toFixed(0)} s, DNF ${dnf}`);
const respawns = Object.entries(tally)
  .filter(([k]) => k.startsWith('respawn'))
  .reduce((a, [, v]) => a + v, 0);
const airs = Object.entries(tally)
  .filter(([k]) => k.startsWith('air at'))
  .reduce((a, [, v]) => a + v, 0);
if (dnf > 0) throw new Error('a pickup did not finish');
if (lo < 70 || hi > 140) throw new Error('race length out of range');
if (airs < rounds * teams) throw new Error('crests hardly throw anyone');
if (!tally['cut B in'] || !tally['leap over the ravine']) throw new Error('the hard shortcuts never get used');
if (respawns > rounds * 2) throw new Error('pickups get stuck');
if (tally['ground mismatch']) throw new Error('ground height jumps');
console.log('hills ok');
