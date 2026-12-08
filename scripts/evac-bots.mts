/**
 * Plays rounds of "ศูนย์อพยพป่วน!" with bots only and prints what happened, to check the rules and
 * the balance after a change: `pnpm tsx scripts/evac-bots.mts [rounds] [players per team]`.
 */
import { Bot } from '../apps/web/app/(play)/evac/_game/bot.ts';
import { EvacSim, type Team } from '../apps/web/app/(play)/evac/_game/sim.ts';
import { randomLook } from '../apps/web/app/(play)/flood/_game/look.ts';

const rounds = Number(process.argv[2] ?? 10);
const per = Number(process.argv[3] ?? 2);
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
  const sim = new EvacSim(r + 1);
  const bots: Bot[] = [];
  for (let i = 0; i < per * 2; i++) {
    const id = `b${i}`;
    sim.addPlayer(id, id, randomLook(), (i % 2) as Team, true);
    bots.push(new Bot(id, 0.4 + ((i >> 1) / per) * 0.5, rand));
  }
  const dt = 1 / 60;
  let walk = 0;
  let wrong = 0;
  while (!sim.over) {
    for (const b of bots) sim.setInput(b.id, b.input(sim, dt));
    sim.step(dt);
    for (const e of sim.events) {
      if (e.k === 'pop' && e.text.startsWith('รอนาน')) walk++;
      if (e.k === 'pop' && e.text.startsWith('ของไม่ครบ')) wrong++;
    }
    sim.events.length = 0;
  }
  const res = sim.results();
  const bags = res.reduce((s, x) => s + x.stats.bags, 0);
  add('orange', sim.score[0]);
  add('blue', sim.score[1]);
  add('bags', bags);
  add('walkoffs', walk);
  add('wrong', wrong);
  add(
    'falls',
    res.reduce((s, x) => s + x.stats.falls, 0),
  );
  add(
    'steals',
    res.reduce((s, x) => s + x.stats.steals, 0),
  );
  add('loose', sim.loose.length);
  console.log(
    `#${r + 1} ${sim.score[0]}:${sim.score[1]} bags ${bags} walk ${walk} wrong ${wrong} awards ${res
      .filter((x) => x.award)
      .map((x) => `${x.name}=${x.award}`)
      .join(' ')}`,
  );
}
for (const [k, v] of Object.entries(sum))
  console.log(
    k.padEnd(9),
    'avg',
    (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1),
    'min',
    Math.min(...v),
    'max',
    Math.max(...v),
  );
