import { angleDiff, type Boat, type DriverInput, type RallySim, type ThrowerInput } from './sim';
import { at, type Cut, cutAt, cutLocal, halfAt, headingAt } from './track';

/**
 * Computer teammates. A driver bot follows the course, swings toward roofs with grandmas when its
 * partner needs a throw, drifts through the bends, steers round trees and fires items; good ones
 * also take the shortcuts now and then and save nitro for the weir. A thrower bot aims with some
 * wobble and reels in. `skill` 0..1 sets how tidy they are, so bots fill teams and test the round.
 */

export class DriverBot {
  private out: DriverInput = { st: 0, dr: false, br: false, n: 0, i: 0, tr: 0, pl: 0 };
  private pullWait = 0;
  private itemWait = 0;
  private wob = 0;
  /** The shortcut coming up, and whether this bot goes for it (decided once each time). */
  private cutSeen = -1;
  private cutGo = false;
  /** Just out of a shortcut: merge calmly along the near bank for a moment. */
  private inCut = -1;
  private outT = -9;
  private outSide = 0;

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
    // Hit the pull bar now and then while the team has a grandma on the rope.
    this.pullWait -= dt;
    if (this.pullWait <= 0 && sim.ropes.some((r) => r.team === this.team)) {
      if (this.rand() < 0.25 + this.skill * 0.5) o.pl++;
      this.pullWait = 0.5 + this.rand() * 0.7;
    }
    // Where to be across the lane: near a bank with a grandma coming, else the inside of the next bend.
    const half = halfAt(tr, b.s);
    let lat = 0;
    let look = 14 + b.spd * 0.7;
    let aimS = -1;
    const want = this.grandmaAhead(sim, b);
    if (want) lat = want.side * (half - 3);
    else {
      const bend = angleDiff(headingAt(tr, b.s + 45), headingAt(tr, b.s + 10));
      lat = Math.max(-1, Math.min(1, -bend * 2)) * (half - 4);
      const box = tr.boxes.find((x) => !x.good && x.s > b.s + 10 && x.s < b.s + 60);
      if (box && this.skill > 0.4) lat = box.lat;
      // Good drivers line up with boost pads and ride the fast currents.
      if (this.skill > 0.35) {
        const pad = tr.pads.find((x) => x.s > b.s + 4 && x.s < b.s + 45);
        if (pad) lat = pad.lat;
        const cur = tr.currents.find((c) => b.s + 30 > c.s0 && b.s < c.s1 - 10);
        if (cur && !pad) lat = cur.lat;
      }
      // ...and the log between the trees, and the shop sign when going fast enough to fly off it.
      if (this.skill > 0.5) {
        const fast = b.boost > 0 || b.nitro > 0 || b.prop > 0;
        const r = tr.ramps.find(
          (x) => (x.size === 3 || (x.to !== undefined && fast)) && x.s > b.s + 2 && x.s < b.s + 40,
        );
        if (r) {
          lat = (r.lo + r.hi) / 2;
          look = Math.min(look, Math.max(8, (r.s - b.s) * 0.5 + 4));
          aimS = r.s;
        }
      }
    }
    if (this.inCut >= 0 && b.sc < 0) {
      this.outT = sim.t;
      this.outSide = tr.cuts[this.inCut]?.side ?? 0;
    }
    this.inCut = b.sc;
    const merging = sim.t - this.outT < 1.2;
    if (merging) {
      lat = this.outSide * (half - 3);
      look = 12;
    }
    // Trees and junk ahead (not the two beside a ramp it is lining up for): take the line across the
    // lane that is clear of all of them, nearest the one it wanted, not cutting in front of one late.
    lat = Math.max(-(half - 2.5), Math.min(half - 2.5, lat));
    const near = tr.debris.filter((j) => j.kind !== 4 && j.s - b.s > 0.5 && j.s - b.s < 50 && Math.abs(j.s - aimS) > 1);
    let dodging = false;
    if (near.length) {
      const lim = half - 2.5;
      const room = (j: (typeof near)[number]) => j.r + 2.3;
      let best = lat;
      let cost = Infinity;
      for (let c = -lim; c <= lim + 0.01; c += 0.5) {
        let k = Math.abs(c - lat) * 0.2;
        for (const j of near) {
          const ahead = j.s - b.s;
          if (Math.abs(c - j.lat) < room(j)) k += 10 * (1 - ahead / 60);
          if (ahead < 30 && Math.sign(c - j.lat) !== Math.sign(b.lat - j.lat)) k += 8 * (1 - ahead / 30);
        }
        if (k < cost) {
          cost = k;
          best = c;
        }
      }
      lat = best;
      for (const j of near) {
        const ahead = j.s - b.s;
        if (ahead < 35 && (Math.abs(b.lat - j.lat) < room(j) || Math.sign(lat - j.lat) !== Math.sign(b.lat - j.lat))) {
          look = Math.min(look, Math.max(8, ahead * 0.5 + 4));
          dodging = true;
        }
      }
    }
    this.wob += (this.rand() - 0.5) * dt * 6;
    this.wob *= 0.98;
    lat += this.wob * (1 - this.skill) * 4;
    let p = at(tr, b.s + look, lat);
    // A shortcut: wait on the far side, slow down, turn in through the gap, weave down the channel.
    const cut = this.cutAhead(sim, b);
    if (cut) {
      const q = cutLocal(cut, b.x, b.z);
      if (b.sc >= 0) {
        // Aim for the gap beside the next post, else straight on down the middle.
        p = { ...cutAt(cut, q.u + 7, 0), h: cut.h };
        for (const j of tr.debris) {
          if (j.kind < 3) continue;
          const k = cutLocal(cut, j.x, j.z);
          if (k.u > q.u - 0.5 && k.u < q.u + (j.kind === 3 ? 14 : 9) && Math.abs(k.d) < cut.half) {
            // Posts stand close to the middle, trunks well to one side: go round the other way.
            const by = Math.abs(k.d) > 2 ? 1.4 : 0.65;
            p = { ...cutAt(cut, k.u + 0.5, k.d > 0 ? -by : by), h: cut.h };
            break;
          }
        }
      } else if (cut.s0 - b.s > 18) p = at(tr, b.s + look, -cut.side * (half - 4));
      else p = { ...cutAt(cut, Math.max(0, q.u) + 8, 0), h: cut.h };
    }
    const want_h = Math.atan2(p.x - b.x, p.z - b.z);
    const err = angleDiff(want_h, b.h);
    o.st = Math.max(-1, Math.min(1, -err * 2.6));
    const sharp = Math.abs(angleDiff(headingAt(tr, b.s + 40), headingAt(tr, b.s)));
    o.dr = !cut && !dodging && !merging && this.skill > 0.3 && sharp > 0.45 && Math.abs(o.st) > 0.25 && b.spd > 14;
    if (o.dr && b.drift !== 0) {
      // A drift always turns (1.3 rad/s hands off, 0.5 to 2.1): steer for the turn wanted, and let go
      // (taking the boost) once the bend opens out wider than a drift can.
      const want = o.st * b.drift * 1.5;
      if (want < 0.6) o.dr = false;
      else o.st = b.drift * Math.max(-0.55, Math.min(1, (want - 1.3) / 0.8));
    }
    // Ease off as a grandma comes up so the partner can throw, and to turn into a shortcut.
    const roped = sim.ropes.some((r) => r.team === b.team);
    o.br = !!want && want.dist < 30 && b.spd > 20 && !roped;
    const posts = tr.debris.some((j) => j.kind >= 3 && cut && Math.abs(cutLocal(cut, j.x, j.z).d) < cut.half);
    if (cut && (b.sc >= 0 ? posts && b.spd > 13 : cut.s0 - b.s < 22 && b.spd > 14)) o.br = true;
    if (merging && b.spd > 15) o.br = true;
    // Too fast to get clear of a tree (or lined up wrong for the log) close ahead: brake.
    const blocked = near.some((j) => j.s - b.s < 20 && Math.abs(b.lat - j.lat) < j.r + 1.2);
    if ((blocked || (aimS > 0 && aimS - b.s < 20 && Math.abs(b.lat - lat) > 0.8)) && b.spd > 18) o.br = true;

    // Only nitro gets up a steep cut: turn in slowly, then fire it.
    if (cut?.steep && b.sc >= 0 && b.charges >= 1 && b.nitro <= 0) o.n++;
    // Keep a nitro charge for a super jump off the weir (on land, the leap over the ravine), and fire it just before.
    const weir = tr.ramps.find((x) => (tr.land ? x.to !== undefined : x.size === 2));
    const toWeir = weir ? weir.s - b.s : Infinity;
    const steepAhead = tr.cuts.some((c) => c.steep && c.s0 - b.s > -4 && c.s0 - b.s < 250);
    const saving = this.skill > 0.5 && ((toWeir > 0 && toWeir < 500 && b.charges < 2) || steepAhead);
    if (this.skill > 0.5 && b.charges >= 1 && b.nitro <= 0 && toWeir > 3 && toWeir < 16) o.n++;
    else if (
      !saving &&
      !near.length &&
      b.charges >= 1 &&
      b.nitro <= 0 &&
      sharp < 0.2 &&
      !roped &&
      this.rand() < 0.02 * this.skill
    )
      o.n++;
    if (b.air && b.tricks < 1 + Math.round(this.skill) && b.trickT <= 0 && b.airT > 0.1 && b.vy > -3) o.tr++;
    if (b.dItem) {
      this.itemWait -= dt;
      if (this.itemWait <= 0) {
        o.i++;
        this.itemWait = 1 + this.rand() * 3;
      }
    }
    // A horn blast swaps the wheel round for 2 s: a moment to notice, then steer the other way.
    if (b.rev > 0 && b.rev < 1.6) o.st = -o.st;
    return o;
  }

  /** The shortcut this bot is in or is about to turn into, if it means to take it. */
  private cutAhead(sim: RallySim, b: Boat): Cut | null {
    const cuts = sim.track.cuts;
    if (b.sc >= 0) return cuts[b.sc] ?? null;
    const i = cuts.findIndex((c) => c.s0 - b.s > -4 && c.s0 - b.s < 60);
    if (i < 0) return null;
    if (this.cutSeen !== i) {
      this.cutSeen = i;
      this.cutGo = this.skill > 0.5 && this.rand() < this.skill && (!cuts[i]?.steep || b.charges >= 1);
    }
    return this.cutGo ? (cuts[i] ?? null) : null;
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
  private out: ThrowerInput = { i: 0, th: [0, 1, 0, 0, -1], re: false, pl: 0 };
  private pullWait = 0;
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
    this.pullWait -= dt;
    if (o.re && this.pullWait <= 0) {
      if (this.rand() < 0.3 + this.skill * 0.5) o.pl++;
      this.pullWait = 0.5 + this.rand() * 0.7;
    }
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
      o.th = [o.th[0] + 1, side as -1 | 1, f + (this.rand() - 0.5) * miss, l + (this.rand() - 0.5) * miss, -1];
      this.wait = 0.4 + (1 - this.skill) * 1.2 + this.rand() * 0.6;
      break;
    }
    return o;
  }
}
