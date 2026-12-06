/**
 * Plays rounds of "น้ำมา!" with bots only and prints what happened, to check the rules and the
 * balance after a change: `pnpm tsx scripts/flood-bots.mts [rounds]`.
 */
import { Bot } from '../apps/web/app/(play)/flood/_game/bot.ts';
import { randomLook } from '../apps/web/app/(play)/flood/_game/look.ts';
import { FloodSim } from '../apps/web/app/(play)/flood/_game/sim.ts';

const rounds = Number(process.argv[2] ?? 20);
const names = ['ฝน', 'จ๋า', 'ต้น', 'เมย์', 'บอส', 'มิว'];
const sum: Record<string, number[]> = {};
const add = (k: string, v: number) => {
  sum[k] ??= [];
  sum[k].push(v);
};

for (let r = 0; r < rounds; r++) {
  let seed = r * 7919 + 1;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const sim = new FloodSim(r + 1);
  const bots = names.map((n, i) => {
    sim.addPlayer(n, n, randomLook(), true);
    return new Bot(n, 0.3 + (i / names.length) * 0.7, rand);
  });
  let trucks = 0;
  let was = sim.truck.phase;
  const dt = 1 / 60;
  while (!sim.over) {
    for (const b of bots) sim.setInput(b.id, b.input(sim, dt));
    sim.step(dt);
    sim.events.length = 0;
    if (sim.truck.phase === 'in' && was === 'none') trucks++;
    was = sim.truck.phase;
  }
  const res = sim.results();
  add('trucks', trucks);
  add('elders spawned seen', sim.elders.length);
  for (const x of res) {
    add('score', x.score);
    add('elders', x.stats.elders);
    add('bulls', x.stats.bulls);
    add('pranks', x.stats.pranks);
    add('caught', x.stats.caught);
    add('hits', x.stats.hits);
  }
  add('top', res[0]?.score ?? 0);
  add('last', res.at(-1)?.score ?? 0);
  if (r === 0)
    console.log(
      res.map((x) => `${x.rank}. ${x.name} ${x.score} ${JSON.stringify({ ...x.stats, used: undefined })}`).join('\n'),
    );
}

console.log(`\n${rounds} rounds, average per player (or per round for trucks/top/last):`);
for (const [k, v] of Object.entries(sum)) {
  const avg = v.reduce((a, b) => a + b, 0) / v.length;
  console.log(`${k.padEnd(20)} avg ${avg.toFixed(1)}  min ${Math.min(...v)}  max ${Math.max(...v)}`);
}
