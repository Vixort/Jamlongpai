/** Plays whole rounds of ซิ่งกู้ภัย! with bots, to tune the course length and the numbers. */
import { DriverBot, ThrowerBot } from '../app/(play)/rally/_game/bot.ts';
import { RallySim } from '../app/(play)/rally/_game/sim.ts';
import { rng } from '../app/(play)/rally/_game/track.ts';

const rounds = Number(process.argv[2] ?? 4);
const teams = Number(process.argv[3] ?? 6);
for (let k = 0; k < rounds; k++) {
  const seed = 1000 + k * 77;
  const sim = new RallySim('flood', seed, teams);
  const r = rng(seed + 1);
  const d = Array.from({ length: teams }, (_, i) => new DriverBot(i, 0.3 + (0.6 * i) / Math.max(1, teams - 1), r));
  const t = Array.from({ length: teams }, (_, i) => new ThrowerBot(i, 0.3 + (0.6 * i) / Math.max(1, teams - 1), r));
  let steps = 0;
  const counts: Record<string, number> = {};
  while (!sim.over && steps < 60 * 400) {
    for (let i = 0; i < teams; i++) {
      sim.setDriver(i, { ...d[i]!.input(sim, 1 / 60) });
      const th = t[i]!.input(sim, 1 / 60);
      sim.setThrower(i, { ...th, th: [...th.th] as typeof th.th });
    }
    const n = sim.events.length;
    sim.step();
    for (const e of sim.events.slice(n)) counts[e.k] = (counts[e.k] ?? 0) + 1;
    steps++;
  }
  console.log(
    `round ${k} len ${sim.track.length.toFixed(0)}m grandmas ${sim.grandmas.length} t=${sim.t.toFixed(1)}s`,
    counts,
  );
  for (const x of sim.results())
    console.log(
      `  #${x.place} team${x.team} ${x.finished ? 'fin ' + x.time.toFixed(1) : 'DNF'} deck ${x.deck} combo ${x.combo} steals ${x.steals} hits ${x.hits}/${x.throws} score ${x.score}`,
    );
  console.log(
    '  respawns?',
    sim.boats.map((b) => b.drops).join(','),
    sim
      .awards()
      .map((a) => a.title)
      .join(', '),
  );
}
