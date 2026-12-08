import { angleDiff, type Boat, type DriverInput, type RallySim, type ThrowerInput } from './sim';
import { at, halfAt, headingAt } from './track';

/**
 * Computer teammates. A driver bot follows the course, swings toward roofs with grandmas when its
 * partner needs a throw, drifts through the bends and fires items; a thrower bot aims with some
 * wobble and reels in. `skill` 0..1 sets how tidy they are, so bots fill teams and test the round.
 */

export class DriverBot {
  private out: DriverInput = { st: 0, dr: false, br: false, n: 0, i: 0, tr: 0 };
  private itemWait = 0;
  private wob = 0;

  constructor(
    readonly team: number,
    private readonly skill = 0.6,
    private readonly rand: () => number = Math.random,
  ) {}

  input(sim: RallySim, dt: number): DriverInput {
    const b = sim.boats[this.team];
    if (!b) return this.out;
    const o = this.out;
    const tr = sim.track;
    if (sim.t < 0) {
      // Go for the perfect start most of the time.
      o.dr = sim.t > -0.6 + (1 - this.skill) * 0.3 * this.rand();
      o.st = 0;
      return o;
    }
    // Where to be across the lane: near a bank with a grandma coming, else the inside of the next bend.
    const half = halfAt(tr, b.s);
    let lat = 0;
    const want = this.grandmaAhead(sim, b);
    if (want) lat = want.side * (half - 3);
    else {
      const bend = angleDiff(headingAt(tr, b.s + 45), headingAt(tr, b.s + 10));
      lat = Math.max(-1, Math.min(1, -bend * 2)) * (half - 4);
      const box = tr.boxes.find((x) => x.s > b.s + 10 && x.s < b.s + 60);
      if (box && this.skill > 0.4) lat = box.lat;
      // Good drivers line up with boost pads and ride the fast currents.
      if (this.skill > 0.35) {
        const pad = tr.pads.find((x) => x.s > b.s + 4 && x.s < b.s + 45);
        if (pad) lat = pad.lat;
        const cur = tr.currents.find((c) => b.s + 30 > c.s0 && b.s < c.s1 - 10);
        if (cur && !pad) lat = cur.lat;
      }
    }
    lat = Math.max(-(half - 2.5), Math.min(half - 2.5, lat));
    this.wob += (this.rand() - 0.5) * dt * 6;
    this.wob *= 0.98;
    lat += this.wob * (1 - this.skill) * 4;
    const look = 14 + b.spd * 0.7;
    const p = at(tr, b.s + look, lat);
    const want_h = Math.atan2(p.x - b.x, p.z - b.z);
    const err = angleDiff(want_h, b.h);
    o.st = Math.max(-1, Math.min(1, -err * 2.6));
    const sharp = Math.abs(angleDiff(headingAt(tr, b.s + 40), headingAt(tr, b.s)));
    o.dr = this.skill > 0.3 && sharp > 0.45 && Math.abs(o.st) > 0.25 && b.spd > 14;
    // Slow down while the partner is pulling someone in.
    const roped = sim.ropes.some((r) => r.team === b.team);
    o.br = roped && b.spd > 14;
    if (want && want.dist < 30 && b.spd > 20 && !roped) o.br = true;

    if (b.charges >= 1 && b.nitro <= 0 && sharp < 0.2 && !roped && this.rand() < 0.02 * this.skill) o.n++;
    if (b.air && b.tricks < 1 + Math.round(this.skill) && b.trickT <= 0 && b.airT > 0.1 && b.vy > -3) o.tr++;
    if (b.dItem) {
      this.itemWait -= dt;
      if (this.itemWait <= 0) {
        o.i++;
        this.itemWait = 1 + this.rand() * 3;
      }
    }
    return o;
  }

  private grandmaAhead(sim: RallySim, b: Boat) {
    if (b.deck.length >= b.cap) return null;
    let best: { side: number; dist: number } | null = null;
    for (const g of sim.grandmas) {
      if (g.st !== 'roof') continue;
      const spot = sim.track.grandmas[g.id];
      if (!spot) continue;
      const d = spot.s - b.s;
      if (d < 5 || d > 70) continue;
      if (!best || d < best.dist) best = { side: spot.side, dist: d };
    }
    return best;
  }
}

export class ThrowerBot {
  private out: ThrowerInput = { i: 0, th: [0, 1, 0, 0], re: false };
  private wait = 0;
  private itemWait = 0;

  constructor(
    readonly team: number,
    private readonly skill = 0.6,
    private readonly rand: () => number = Math.random,
  ) {}

  input(sim: RallySim, dt: number): ThrowerInput {
    const b = sim.boats[this.team];
    const o = this.out;
    if (!b || sim.t < 0) return o;
    o.re = sim.ropes.some((r) => r.team === b.team) && this.rand() < 0.5 + this.skill * 0.5;
    this.wait -= dt;
    if (b.tItem) {
      this.itemWait -= dt;
      if (this.itemWait <= 0) {
        o.i++;
        this.itemWait = 1 + this.rand() * 3;
      }
    }
    if (this.wait > 0 || b.ringCd > 0 || o.re || b.deck.length >= b.cap) return o;
    const dx = Math.sin(b.h);
    const dz = Math.cos(b.h);
    const rx = -Math.cos(b.h);
    const rz = Math.sin(b.h);
    for (const g of sim.grandmas) {
      if (g.st !== 'roof' && g.st !== 'float') continue;
      const ox = g.x - b.x;
      const oz = g.z - b.z;
      const f = ox * dx + oz * dz;
      const r = ox * rx + oz * rz;
      const side = r >= 0 ? 1 : -1;
      const l = Math.abs(r) - 1.2;
      if (f < -2 || f > 22 || l < 3 || l > 17) continue;
      // Aim where she will be relative to the boat when the ring lands... the ring lands where aimed,
      // so just aim at her, with a wobble that shrinks with skill.
      const miss = (1 - this.skill) * 5;
      o.th = [o.th[0] + 1, side as -1 | 1, f + (this.rand() - 0.5) * miss, l + (this.rand() - 0.5) * miss];
      this.wait = 0.4 + (1 - this.skill) * 1.2 + this.rand() * 0.6;
      break;
    }
    return o;
  }
}
