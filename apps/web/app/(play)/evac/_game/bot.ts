import {
  benchRecipe,
  covers,
  type EvacSim,
  type Input,
  mirrorX,
  NO_INPUT,
  type Player,
  type Rect,
  type Station,
} from './sim';
import type { Kind } from './supplies';

type Press = 'a' | 'b' | 'hold-b' | null;
interface Goal {
  x: number;
  y: number;
  press: Press;
}

/** Things still missing from a bag for one person, counting doubles. */
function missing(bag: Kind[], wants: Kind[]) {
  const left = [...bag];
  const out: Kind[] = [];
  for (const w of wants) {
    const i = left.indexOf(w);
    if (i < 0) out.push(w);
    else left.splice(i, 1);
  }
  return out;
}

/** Where to stand to use a table: below the ones on the wall, above the bench, beside a pack table. */
function spot(s: Station): { x: number; y: number } {
  if (s.kind === 'water' || s.kind === 'plug') return { x: s.x + s.w / 2, y: s.y + s.h + 24 };
  if (s.kind === 'bench') return { x: s.x + s.w / 2, y: s.y - 24 };
  return { x: s.team === 0 ? s.x + s.w + 30 : s.x - 30, y: s.y + s.h / 2 };
}

const blocked = (r: Rect, ax: number, ay: number, bx: number, by: number) => {
  for (let i = 1; i < 12; i++) {
    const x = ax + ((bx - ax) * i) / 12;
    const y = ay + ((by - ay) * i) / 12;
    if (x > r.x - 8 && x < r.x + r.w + 8 && y > r.y - 8 && y < r.y + r.h + 8) return true;
  }
  return false;
};

/**
 * A computer player: picks the most urgent person in its team's queue, works out what that bag still
 * needs and fetches it, through the tap, the plug or the bench when it has to. It fills a team on the
 * big screen and lets a script play whole rounds. `skill` 0..1: how quickly and tidily it moves.
 */
export class Bot {
  private pause = 0;
  private lastA = false;
  private lastB = false;
  private lastC = false;

  constructor(
    readonly id: string,
    private readonly skill = 0.6,
    private readonly rand: () => number = Math.random,
  ) {}

  input(sim: EvacSim, dt: number): Input {
    const p = sim.players.find((x) => x.id === this.id);
    if (!p || p.down > 0 || p.stun > 0 || sim.t < 0) return this.out(null, NO_INPUT);
    this.pause -= dt;
    if (this.pause > 0) return this.out(null, NO_INPUT);
    if (this.rand() < (1 - this.skill) * 0.006) this.pause = 0.3 + this.rand() * 0.5;

    const goal = this.goal(sim, p);
    if (!goal) return this.out(null, NO_INPUT);
    let { x, y } = goal;
    // Around a table that stands in the way, by the corner that makes the shortest trip.
    for (const s of sim.stations) {
      if (!blocked(s, p.x, p.y, x, y)) continue;
      let best: [number, number] | null = null;
      let bd = Infinity;
      for (const [cx, cy] of [
        [s.x - 36, s.y - 36],
        [s.x + s.w + 36, s.y - 36],
        [s.x - 36, s.y + s.h + 36],
        [s.x + s.w + 36, s.y + s.h + 36],
      ] as [number, number][]) {
        if (blocked(s, p.x, p.y, cx, cy) || cy < 250 || cy > 878 || Math.hypot(cx - p.x, cy - p.y) < 24) continue;
        const d = Math.hypot(cx - p.x, cy - p.y) + Math.hypot(x - cx, y - cy) + (blocked(s, cx, cy, x, y) ? 400 : 0);
        if (d < bd) {
          bd = d;
          best = [cx, cy];
        }
      }
      if (best) [x, y] = best;
      break;
    }
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.hypot(dx, dy);
    const there = d < 14 && x === goal.x && y === goal.y;
    const inp: Input = { x: 0, y: 0, a: false, b: false, c: false };
    if (!there) {
      const sp = Math.max(0.4, Math.min(1, d / 40)) * (0.75 + this.skill * 0.25);
      inp.x = (dx / d) * sp;
      inp.y = (dy / d) * sp;
    }
    // A shove now and then, at someone from the other team close ahead.
    if (!p.dashCd)
      for (const o of sim.players)
        if (
          o.team !== p.team &&
          o.down <= 0 &&
          Math.hypot(o.x - p.x, o.y - p.y) < 110 &&
          (o.x - p.x) * p.dx + (o.y - p.y) * p.dy > 0 &&
          this.rand() < 0.01 + this.skill * 0.02
        )
          inp.c = true;
    return this.out(there ? goal.press : null, inp);
  }

  /** Presses are edges: a button goes down for one step, then up again. */
  private out(press: Press, inp: Input): Input {
    const r = { ...inp };
    if (press === 'a') r.a = !this.lastA;
    if (press === 'b') r.b = !this.lastB;
    if (press === 'hold-b') r.b = true;
    if (r.c) r.c = !this.lastC;
    this.lastA = r.a;
    this.lastB = r.b;
    this.lastC = r.c;
    return r;
  }

  private goal(sim: EvacSim, p: Player): Goal | null {
    const team = p.team;
    const mates = sim.players.filter((x) => x.team === team);
    const me = mates.indexOf(p);
    const packs = sim.stations.filter((s) => s.kind === 'pack' && s.team === team);
    const mine = (s: Station['kind']) => sim.stations.find((s2) => s2.kind === s && s2.team === team) as Station;
    const table = packs[me % packs.length] as Station;
    const q = sim.queueOf(team).sort((a, b) => a.patience - b.patience);
    const target = q[me % 2] ?? q[0];

    // The cat, when it is close.
    if (sim.cat && !p.hold && Math.hypot(sim.cat.x - p.x, sim.cat.y - p.y) < 320)
      return { x: sim.cat.x, y: sim.cat.y, press: null };

    // A bucket under a leak, for the second player of a team.
    const drip = sim.puddles.find(
      (d) => d.drip && !sim.loose.some((l) => l.kind === 'bucket' && Math.hypot(l.x - d.x, l.y - d.y) < 46),
    );
    if (p.hold === 'bucket') {
      if (!drip) return { x: p.x, y: p.y, press: 'a' };
      const d = Math.hypot(drip.x - p.x, drip.y - p.y);
      return d < 50 ? { x: p.x, y: p.y, press: 'a' } : { x: drip.x, y: drip.y, press: null };
    }
    if (drip && me === 1 && !p.hold) {
      const b = sim.loose
        .filter((l) => l.kind === 'bucket' && !l.fly && !sim.puddles.some((d) => Math.hypot(l.x - d.x, l.y - d.y) < 46))
        .sort((a, b2) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b2.x - p.x, b2.y - p.y))[0];
      if (b) return { x: b.x, y: b.y, press: 'a' };
    }

    const deliver = { x: mirrorX(team, 306), y: p.y < 560 ? 600 : p.y > 640 ? 600 : p.y, press: 'a' as Press };
    if (p.hold === 'bag') {
      if (q.some((e) => covers(p.bag, e.wants))) return deliver;
      const free = packs.find((s) => s.bag === null);
      if (free) return { ...spot(free), press: 'a' };
      return { x: p.x, y: p.y, press: 'a' };
    }
    if (!target) return null;
    const bag = table.bag;
    if (!bag) return null;
    if (covers(bag, target.wants) && !p.hold) return { ...spot(table), press: 'a' };
    const need = missing(bag, target.wants);

    if (p.hold) {
      const k = p.hold;
      if (need.includes(k)) return { ...spot(table), press: 'a' };
      const water = mine('water');
      const plug = mine('plug');
      const bench = mine('bench');
      if (k === 'bottle' && !water.items.length) return { ...spot(water), press: 'a' };
      if (k === 'powerbankLow' && !plug.items.length) return { ...spot(plug), press: 'a' };
      if (
        (k === 'flashlight' || k === 'battery' || k === 'docsLoose') &&
        bench.items.length < 2 &&
        !bench.items.includes(k)
      )
        return { ...spot(bench), press: 'a' };
      // Something no one needs: put it down here.
      return { x: p.x, y: p.y, press: 'a' };
    }

    for (const k of need) {
      const g = this.fetch(sim, p, k);
      if (g) return g;
    }
    return null;
  }

  /** How to come by one wanted thing with empty hands. */
  private fetch(sim: EvacSim, p: Player, k: Kind): Goal | null {
    const team = p.team;
    const mine = (s: Station['kind']) => sim.stations.find((s2) => s2.kind === s && s2.team === team) as Station;
    const lying = sim.loose
      .filter((l) => l.kind === k && !l.fly)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (lying && Math.hypot(lying.x - p.x, lying.y - p.y) < 500) return { x: lying.x, y: lying.y, press: 'a' };
    const ready = sim.stations.find((s) => s.team === team && s.kind !== 'pack' && s.items.includes(k));
    if (ready) return { ...spot(ready), press: 'a' };
    const shelf = (kind: Kind): Goal | null => {
      const s = sim.shelfSpot(kind);
      return s ? { x: s.x, y: 262, press: s.row === 0 ? 'a' : 'b' } : null;
    };
    if (k === 'water') return mine('water').items.length ? null : shelf('bottle');
    if (k === 'powerbank') return mine('plug').items.length ? null : shelf('powerbankLow');
    if (k === 'flashlightOn' || k === 'docs') {
      const bench = mine('bench');
      const r = benchRecipe(bench);
      if (r === k) return { ...spot(bench), press: 'hold-b' };
      const parts: Kind[] = k === 'docs' ? ['docsLoose'] : ['flashlight', 'battery'];
      const lack = parts.find((x) => !bench.items.includes(x));
      if (!lack || bench.items.length >= 2) return null;
      // Someone on the team may already be bringing it.
      if (sim.players.some((o) => o.team === team && o.hold === lack)) return null;
      return shelf(lack);
    }
    return shelf(k);
  }
}
