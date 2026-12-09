import { DRIVER_ITEMS, type DriverItem, draw, ITEMS, THROWER_ITEMS, type ThrowerItem } from './items';
import type { MapId } from './maps';
import {
  at,
  buildTrack,
  cutAt,
  cutLocal,
  cutS,
  cutY,
  gradeS,
  groundS,
  halfAt,
  headingAt,
  inCurrent,
  locate,
  rng,
  type Track,
} from './track';

/**
 * ซิ่งกู้ภัย! on the big screen. Teams of two race one boat down a single flooded route: the driver
 * steers, drifts and jumps; the thrower aims life rings at grandmas on the roofs along the banks and
 * reels them in. Runs at a fixed 60 steps a second on the big screen only; phones get snapshots.
 */

export const STEP = 1 / 60;
export const COUNTDOWN = 3;
export const LIMIT = 210;
export const AFTER_FIRST = 25;
export const MAX_TEAMS = 8;

export const MAXSPD = 25;
export const BOOST = 34;
export const ACC = 9;
export const BRAKE_SPD = 7;
export const WALL = 1.6;
/** How close a boat's centre gets to the walls of a shortcut. */
export const CUT_WALL = 1;
/** On a land course: the dirt beside the road a pickup can run onto (slowly) before the trees. */
export const SHOULDER = 3;
/** How hard a hill pulls: m/s of top speed per unit of grade. */
const HILL = 45;
export const DECK = 6;
export const RING_T = 0.55;
export const CATCH = 3;
export const BIG_CATCH = 5;
export const ROPE_MAX = 18;
export const NITRO_T = 2;
/** A ring that lands this close to a waiting grandma (× the catch radius) goes to her. */
export const MAGNET = 2;
/** A hull for bumping: two circles of radius HULL_R, HULL_OFF ahead and behind the middle. */
const HULL_R = 1.3;
const HULL_OFF = 1.0;
/** Seconds of a good drift to fill the nitro gauge once. */
const GAUGE_T = 4.5;
export const COMBO_CAP = 600;
export const PLACE_PTS = [400, 300, 220, 160, 130, 100, 70, 40];
export const GRANDMA_PTS = 150;
export const STEAL_PTS = 50;
const DRIFT_LV = [0.7, 1.5, 2.4];
const DRIFT_BOOST = [0.5, 1, 1.5];

export const TEAM_COLORS = ['#d8432b', '#2f7fd0', '#3fa34d', '#e89b2d', '#7a5aa6', '#e05a9a', '#2bb3b1', '#6b6b6b'];
export const TEAM_NAMES = ['ทีมแดง', 'ทีมฟ้า', 'ทีมเขียว', 'ทีมส้ม', 'ทีมม่วง', 'ทีมชมพู', 'ทีมเขียวน้ำทะเล', 'ทีมเทา'];

export interface DriverInput {
  /** Steering −1 (left) … 1 (right). */
  st: number;
  /** Drift button held. */
  dr: boolean;
  br: boolean;
  /** Counters that go up by one per press, so a dropped message never repeats or loses a press. */
  n: number;
  i: number;
  tr: number;
  /** Good taps on the pull bar while a grandma is on the rope. */
  pl: number;
}
export interface ThrowerInput {
  i: number;
  /**
   * Throw: sequence, side (−1 left, 1 right), metres ahead (−8..30), metres out from the hull (3..18),
   * and the grandma tapped (−1 none): the ring goes to her if she is still in reach when it arrives here.
   */
  th: [number, -1 | 1, number, number, number];
  /** Rubbing the reel. */
  re: boolean;
  pl: number;
}
export const NO_DRIVER: DriverInput = { st: 0, dr: false, br: false, n: 0, i: 0, tr: 0, pl: 0 };
export const NO_THROWER: ThrowerInput = { i: 0, th: [0, 1, 0, 0, -1], re: false, pl: 0 };
/** Both on a team pull within this many seconds of each other: she comes straight aboard. */
export const PULL_SYNC = 0.6;
/** How far from the boat a tapped grandma can be and still get the ring. */
export const REACH = 28;

export type ComboKind = 'drift' | 'sdrift' | 'start' | 'air' | 'slip' | 'near' | 'tandem' | 'pull';
export const COMBO_NAMES: Record<ComboKind, string> = {
  drift: 'ดริฟต์',
  sdrift: 'ดริฟต์สลับ',
  start: 'ออกตัวเพอร์เฟกต์',
  air: 'เหินคลื่น',
  slip: 'ดูดลมแซง',
  near: 'เฉียดฉิว',
  tandem: 'ช่วยไปซิ่งไป',
  pull: 'ดึงพร้อมกัน',
};

export type GState = 'roof' | 'rope' | 'deck' | 'float' | 'drone';
export interface Grandma {
  id: number;
  st: GState;
  x: number;
  y: number;
  z: number;
  /** Team holding her: on the rope, on the deck, carried by its drone, or the last one she fell from. */
  team: number;
  /** Seconds left on a drone ride. */
  t: number;
  /** The team she fell off, until someone else gets her aboard (that counts as a steal). */
  from: number;
  /** Bumped whenever she changes state, so phones can tell what is new. */
  v: number;
}

export interface Boat {
  team: number;
  x: number;
  z: number;
  h: number;
  /** Height above the ground; the ground's height under the boat; the nose's pitch (up +). */
  y: number;
  gy: number;
  pt: number;
  vy: number;
  vx: number;
  vz: number;
  spd: number;
  s: number;
  lat: number;
  air: boolean;
  airT: number;
  tricks: number;
  trickT: number;
  /** Size of the ramp this jump left from; a super jump is a weir jump on nitro. */
  jump: number;
  superAir: boolean;
  /** Flying a leap over the roofs: a straight line to where it lands. */
  leap: {
    x0: number;
    z0: number;
    x1: number;
    z1: number;
    s0: number;
    s1: number;
    h: number;
    t: number;
    T: number;
    g: number;
  } | null;
  /** The shortcut the boat is in, −1 when on the main lane. */
  sc: number;
  /** −1 / 1 while drifting that way, 0 when not. */
  drift: number;
  charge: number;
  boost: number;
  nitro: number;
  charges: number;
  spin: number;
  /** Seconds before another bump can slow this boat (so a scrape isn't a string of bumps). */
  bump: number;
  stun: number;
  rev: number;
  fog: number;
  shield: number;
  prop: number;
  mango: number;
  mega: number;
  bigRing: number;
  cap: number;
  deck: number[];
  dItem: DriverItem | null;
  tItem: ThrowerItem | null;
  ringCd: number;
  mult: number;
  lastCombo: number;
  comboPts: number;
  bestCombo: number;
  toast: string;
  toastT: number;
  slip: number;
  slipOut: number;
  place: number;
  finishT: number;
  wrong: number;
  stuck: number;
  stuckS: number;
  steals: number;
  throws: number;
  hits: number;
  drops: number;
  saves: number;
  /** Seconds since the drift button went down during the countdown, for the perfect start. */
  startHeld: number;
  seen: { n: number; i: number; tr: number; ti: number; th: number; pl: number; tpl: number };
  /** Race time of the last good pull by the driver and by the thrower. */
  pullD: number;
  pullT: number;
}

export interface Ring {
  team: number;
  /** From, to and the time left in the air. */
  fx: number;
  fz: number;
  tx: number;
  tz: number;
  t: number;
  big: boolean;
}
export interface Wave {
  team: number;
  s: number;
  lat: number;
  left: number;
}
export interface Anchor {
  team: number;
  x: number;
  z: number;
  s: number;
  t: number;
}
export interface Rope {
  team: number;
  g: number;
}

export type EventKind = 'crash' | 'drop' | 'steal' | 'save' | 'air' | 'combo' | 'finish' | 'item' | 'hit';
export interface GameEvent {
  t: number;
  k: EventKind;
  team: number;
  other: number;
  x: number;
  z: number;
  text: string;
  /** How much the director should care, 0..1. */
  heat: number;
}

export interface Result {
  team: number;
  place: number;
  finished: boolean;
  deck: number;
  combo: number;
  steals: number;
  score: number;
  throws: number;
  hits: number;
  saves: number;
  time: number;
}
export interface Award {
  title: string;
  team: number;
  text: string;
}

export class RallySim {
  readonly track: Track;
  readonly boats: Boat[];
  readonly grandmas: Grandma[];
  rings: Ring[] = [];
  waves: Wave[] = [];
  anchors: Anchor[] = [];
  ropes: Rope[] = [];
  /** Seconds each box waits before it comes back; 0 = there. */
  boxT: number[];
  events: GameEvent[] = [];
  t = -COUNTDOWN;
  over = false;
  firstFinish = -1;
  private finishedCount = 0;
  private readonly rand: () => number;
  private drv: DriverInput[];
  private thr: ThrowerInput[];

  constructor(
    readonly map: MapId,
    readonly seed: number,
    readonly teams: number,
  ) {
    this.track = buildTrack(map, seed);
    this.rand = rng(seed ^ 0x9e3779b9);
    this.grandmas = this.track.grandmas.map((g, id) => ({
      id,
      st: 'roof',
      x: g.x,
      y: g.y,
      z: g.z,
      team: -1,
      t: 0,
      v: 0,
      from: -1,
    }));
    this.boxT = this.track.boxes.map(() => 0);
    this.drv = Array.from({ length: teams }, () => ({ ...NO_DRIVER }));
    this.thr = Array.from({ length: teams }, () => ({ ...NO_THROWER, th: [0, 1, 0, 0, -1] }));
    this.boats = [];
    for (let i = 0; i < teams; i++) {
      // A staggered grid behind the line, two abreast.
      const row = Math.floor(i / 2);
      const s = 14 - row * 7;
      const lat = (i % 2 === 0 ? -1 : 1) * 3.2;
      const p = at(this.track, s, lat);
      this.boats.push(newBoat(i, p.x, p.z, p.h, s, lat));
    }
  }

  setDriver(team: number, v: DriverInput) {
    if (this.drv[team]) this.drv[team] = v;
  }
  setThrower(team: number, v: ThrowerInput) {
    if (this.thr[team]) this.thr[team] = v;
  }
  driverInput(team: number) {
    return this.drv[team] ?? NO_DRIVER;
  }

  /** 0 = in the lead, 1 = last; what the item draw leans on. */
  back(b: Boat) {
    return this.teams > 1 ? (this.rank(b) - 1) / (this.teams - 1) : 0;
  }
  rank(b: Boat) {
    let r = 1;
    for (const o of this.boats) if (o !== b && ahead(o, b)) r++;
    return r;
  }
  order() {
    return [...this.boats].sort((a, b) => (ahead(a, b) ? -1 : ahead(b, a) ? 1 : 0));
  }

  private event(k: EventKind, b: Boat, text: string, heat: number, other = -1) {
    this.events.push({ t: this.t, k, team: b.team, other, x: b.x, z: b.z, text, heat });
    if (this.events.length > 60) this.events.splice(0, this.events.length - 60);
  }
  private toast(b: Boat, text: string) {
    b.toast = text;
    b.toastT = 1.6;
  }

  private combo(b: Boat, kind: ComboKind, pts: number) {
    const chain = this.t - b.lastCombo < 2.5;
    b.mult = chain ? Math.min(3, b.mult === 1 ? 1.5 : b.mult === 1.5 ? 2 : 3) : 1;
    b.lastCombo = this.t;
    const got = Math.round(pts * b.mult);
    const room = Math.max(0, COMBO_CAP - b.comboPts);
    b.comboPts += Math.min(room, got);
    b.bestCombo = Math.max(b.bestCombo, got);
    b.charges = Math.min(3, b.charges + got / 300);
    this.toast(b, `${COMBO_NAMES[kind]}${b.mult > 1 ? ` ×${b.mult}` : ''} +${got}`);
    if (got >= 90 || kind === 'tandem') this.event('combo', b, `${COMBO_NAMES[kind]} +${got}`, Math.min(1, got / 300));
  }

  /** The last grandma on the deck falls in the water behind the boat. */
  private drop(b: Boat, why: string, by = -1) {
    if (b.mango > 0 || b.deck.length === 0) return;
    const id = b.deck.pop() as number;
    const g = this.grandmas[id];
    if (!g) return;
    const back = at(this.track, b.s - 4, clampLat(this.track, b.s - 4, b.lat, 1.5));
    g.st = 'float';
    g.x = back.x;
    g.z = back.z;
    g.y = 0;
    g.team = b.team;
    g.from = b.team;
    g.v++;
    b.drops++;
    this.event('drop', b, why, 0.7, by);
  }

  /** Spin out: the hull turns round, steering stops, one grandma may fall. */
  private hit(b: Boat, why: string, by: number, spin = 0.9) {
    if (b.prop > 0) return;
    b.spin = Math.max(b.spin, spin);
    b.spd *= 0.45;
    b.drift = 0;
    b.charge = 0;
    this.drop(b, why, by);
  }
  /** Blocked by the shield? Uses it up. */
  private shielded(b: Boat) {
    if (b.shield <= 0) return false;
    b.shield = 0;
    this.toast(b, 'ทุ่นกำบังกันไว้ได้!');
    return true;
  }

  step() {
    if (this.over) return;
    const dt = STEP;
    const racing = this.t >= 0;
    const prevT = this.t;
    this.t += dt;
    if (prevT < 0 && this.t >= 0) {
      for (const b of this.boats) {
        // Held drift for under ~0.7 s when the light turned green: the perfect start.
        if (b.startHeld > 0 && b.startHeld < 0.75) {
          b.boost = 1;
          this.combo(b, 'start', 60);
        } else if (b.startHeld >= 0.75) {
          b.stun = 0.5;
          this.toast(b, 'เครื่องดับ! กดดริฟต์ตอน "1" พอดีนะ');
        }
      }
    }
    for (const b of this.boats) {
      const d = this.drv[b.team] ?? NO_DRIVER;
      if (!racing) {
        b.startHeld = d.dr ? b.startHeld + dt : 0;
        b.seen.n = d.n;
        b.seen.i = d.i;
        b.seen.tr = d.tr;
        b.seen.pl = d.pl;
        continue;
      }
      this.driverItems(b, d);
      this.throwerItems(b, this.thr[b.team] ?? NO_THROWER);
      this.move(b, d, dt);
    }
    if (racing) {
      this.collide();
      this.stepRings(dt);
      this.stepRopes(dt);
      this.stepGrandmas(dt);
      this.stepHazards(dt);
      this.stepBoxes(dt);
      this.finishCheck();
    }
  }

  private move(b: Boat, d: DriverInput, dt: number) {
    const tr = this.track;
    for (const k of [
      'boost',
      'nitro',
      'spin',
      'bump',
      'stun',
      'rev',
      'fog',
      'shield',
      'prop',
      'mango',
      'mega',
      'ringCd',
      'toastT',
    ] as const)
      if (b[k] > 0) b[k] = Math.max(0, b[k] - dt);
    if (b.place > 0) {
      // Past the line: coast to a stop.
      b.spd = Math.max(0, b.spd - 10 * dt);
      b.drift = 0;
    }

    let st = Math.max(-1, Math.min(1, d.st));
    if (b.rev > 0) st = -st;
    const out = b.spin > 0 || b.stun > 0 || b.place > 0;
    if (out) st = 0;

    if (d.pl !== b.seen.pl) {
      b.seen.pl = d.pl;
      this.pull(b, true);
    }
    // Nitro: a press spends one full charge.
    if (d.n !== b.seen.n) {
      b.seen.n = d.n;
      if (b.charges >= 1 && b.nitro <= 0 && !out) {
        b.charges -= 1;
        b.nitro = NITRO_T;
        this.toast(b, 'ไนโตร!');
      }
    }

    const fast = b.nitro > 0 || b.boost > 0 || b.prop > 0;
    let target = b.place > 0 ? 0 : fast ? BOOST : MAXSPD;
    if (d.br && !fast) target = BRAKE_SPD;
    // A fast current carries the boat along.
    const carried = !b.air && target > 0 && inCurrent(tr, b.s, b.lat);
    if (carried) target += 7;
    // On land: uphill slows, downhill speeds up; the dirt shoulder drags; a steep cut stops all but nitro.
    const cut = tr.cuts[b.sc];
    let steep = false;
    if (tr.land && !b.air && target > 0) {
      target -= (cut ? (cut.y1 - cut.y0) / cut.len : gradeS(tr, b.s)) * HILL;
      if (!cut && Math.abs(b.lat) > halfAt(tr, b.s) - WALL) target *= 0.65;
      if (cut?.steep && !fast) {
        target = Math.min(target, 3);
        steep = true;
      }
    }
    if (b.stun > 0) target = 0;
    const rate = b.spd < target ? (fast || carried ? ACC * 2.5 : ACC) : d.br || steep ? 22 : 6;
    b.spd += Math.sign(target - b.spd) * Math.min(Math.abs(target - b.spd), rate * dt);

    // Drifting: needs the button, a turn and some speed. The nose kicks into the bend and the hull
    // slides round it, tighter than steering alone; the slide fills the nitro gauge, and letting go
    // gives a boost by how long it lasted. Switching sides mid-drift keeps the charge.
    if (!b.air && !out) {
      if (b.drift === 0) {
        if (d.dr && Math.abs(st) > 0.3 && b.spd > 10) {
          b.drift = Math.sign(st);
          b.charge = 0;
          b.h -= b.drift * 0.15;
        }
      } else if (!d.dr || b.spd < 8) {
        this.endDrift(b);
      } else {
        if (Math.sign(st) === -b.drift && Math.abs(st) > 0.6) {
          b.drift = -b.drift;
          if (b.charge >= DRIFT_LV[0]!) this.combo(b, 'sdrift', 20);
        }
        b.charge += dt * (0.6 + 0.4 * Math.abs(st));
      }
    }
    if (b.air) b.drift = 0;

    const grip = b.drift !== 0 ? 3.2 : b.air ? 0.3 : 4.5;
    const turnScale = Math.max(0.3, Math.min(1, b.spd / 12));
    let yaw = st * 1.5 * turnScale;
    // Into the bend 2.1 rad/s, hands off 1.3, steering out 0.5: the slide is held, its line steered.
    if (b.drift !== 0) yaw = b.drift * (1.3 + 0.8 * Math.max(-1, Math.min(1, st * b.drift))) * turnScale;
    if (b.air) yaw *= 0.4;
    if (b.drift !== 0) {
      const slip = Math.abs(angleDiff(Math.atan2(b.vx, b.vz), b.h));
      b.charges = Math.min(3, b.charges + (dt / GAUGE_T) * Math.min(1, slip / 0.35) * Math.min(1, b.spd / MAXSPD));
    }
    b.h -= yaw * dt;
    if (b.spin > 0) b.h += 9 * dt * (b.team % 2 ? 1 : -1);

    const prevS = b.s;
    if (b.leap) {
      // A leap: straight over the roofs to the landing spot, turning to it, then to the lane there.
      const L = b.leap;
      L.t += dt;
      const u = Math.min(1, L.t / L.T);
      b.h += angleDiff(u < 0.6 ? L.h : headingAt(tr, L.s1), b.h) * Math.min(1, dt * 4);
      b.vx = (L.x1 - L.x0) / L.T;
      b.vz = (L.z1 - L.z0) / L.T;
      b.x = L.x0 + (L.x1 - L.x0) * u;
      b.z = L.z0 + (L.z1 - L.z0) * u;
      b.s = L.s0 + (L.s1 - L.s0) * u;
      b.lat = 0;
    } else {
      const k = 1 - Math.exp(-grip * dt);
      b.vx += (Math.sin(b.h) * b.spd - b.vx) * k;
      b.vz += (Math.cos(b.h) * b.spd - b.vz) * k;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      this.keepIn(b, dt);
    }

    // Ramps: low hops over the dikes, normal ramps, the log over the treetops, the big weir jump
    // (a super jump on nitro), and the shop sign that throws a boat at boost speed over the roofs.
    if (!b.air) {
      for (const r of tr.ramps) {
        if (prevS < r.s && b.s >= r.s && b.lat >= r.lo && b.lat <= r.hi) {
          b.air = true;
          b.airT = 0;
          b.tricks = 0;
          b.trickT = 0;
          b.jump = r.size;
          b.superAir = r.size === 2 && b.nitro > 0;
          this.endDrift(b);
          if (r.to !== undefined && fast && b.spd > 28) {
            this.leapOff(b, r.to);
            this.event('air', b, 'เหินข้ามตึกแถว!', 0.9);
          } else if (r.to !== undefined || r.size === 0) b.vy = 4 + 0.07 * b.spd;
          else if (r.size === 3) {
            b.vy = 18;
            this.event('air', b, 'ขอนไม้ส่งฟ้า!', 0.8);
          } else if (r.size === 2) {
            b.vy = 9 + 0.17 * b.spd;
            if (b.superAir) this.event('air', b, 'ซูเปอร์เหินฝาย!', 1);
            else this.event('air', b, 'เหินข้ามฝาย!', 0.6);
          } else b.vy = 6 + 0.12 * b.spd;
          if (tr.land && !b.leap) b.vy += b.spd * gradeS(tr, b.s);
          break;
        }
      }
      // Boost pads
      for (const p of tr.pads) {
        if (prevS < p.s && b.s >= p.s && b.lat >= p.lo && b.lat <= p.hi) {
          b.boost = Math.max(b.boost, 1.1);
          b.spd = Math.max(b.spd, MAXSPD);
        }
      }
    }
    // The ground under the boat (0 on water). On a crest the road falls away faster than gravity
    // pulls, so a fast pickup takes off.
    if (tr.land) {
      const gy = b.gy;
      const c = tr.cuts[b.sc];
      b.gy = c ? cutY(c, cutLocal(c, b.x, b.z).u) : groundS(tr, b.s);
      if (b.air) b.y -= b.gy - gy;
      else if (!c && b.spd > 10) {
        const bend = (groundS(tr, b.s + 4) - 2 * groundS(tr, b.s) + groundS(tr, b.s - 4)) / 16;
        if (-bend * b.spd * b.spd > 9.8) {
          b.air = true;
          b.airT = 0;
          b.tricks = 0;
          b.trickT = 0;
          b.jump = 1;
          b.superAir = false;
          this.endDrift(b);
          b.vy = b.spd * gradeS(tr, b.s);
          b.y = 0.01;
        }
      }
      const pitch = b.air
        ? Math.max(-0.45, Math.min(0.45, Math.atan2(b.vy, Math.max(8, b.spd)) * 0.7))
        : Math.atan(c ? (c.y1 - c.y0) / c.len : gradeS(tr, b.s));
      b.pt += (pitch - b.pt) * Math.min(1, dt * 8);
    }
    if (b.air) {
      b.airT += dt;
      if (d.tr !== b.seen.tr) {
        b.seen.tr = d.tr;
        if (b.trickT <= 0) {
          b.trickT = 0.45;
          b.tricks++;
        }
      }
      if (b.trickT > 0) b.trickT = Math.max(0, b.trickT - dt);
      b.vy -= (b.leap ? b.leap.g : b.nitro > 0 ? 9 : tr.land ? 13 : 18) * dt;
      b.y += b.vy * dt;
      if (b.y <= 0) {
        b.y = 0;
        b.vy = 0;
        b.air = false;
        b.leap = null;
        // A super jump scores its tricks twice.
        const x2 = b.superAir ? 2 : 1;
        b.superAir = false;
        if (b.trickT > 0) {
          b.spd *= 0.55;
          b.spin = 0.4;
          this.toast(b, 'ลงไม่สวย เสียหลัก!');
        } else {
          if (b.tricks > 0) {
            b.boost = Math.max(b.boost, 0.6);
            this.combo(b, 'air', (40 + 30 * b.tricks) * x2);
            if (b.tricks >= 2) this.event('air', b, `ท่าเหิน ×${b.tricks}`, 0.8);
          } else if (b.airT > 0.6) {
            this.combo(b, 'air', 25 * x2);
          }
          if (b.jump === 3) {
            b.charges = Math.min(3, b.charges + 1);
            this.toast(b, 'ลงสวย! ได้ไนโตร 1 ขีด');
          } else if (tr.land && b.airT > 0.35) {
            // Over the hills: every clean landing tops up the nitro, ready for the cliff.
            b.charges = Math.min(3, b.charges + 0.4);
            this.toast(b, 'ลงสวย! ไนโตร +');
          }
        }
      }
    } else {
      b.seen.tr = d.tr;
    }

    // Slipstream: tuck in behind someone, then pull out for a burst.
    let tucked = false;
    for (const o of this.boats) {
      if (o === b || o.place > 0) continue;
      const gap = o.s - b.s;
      if (gap > 2 && gap < 12 && Math.abs(o.lat - b.lat) < 2.5) tucked = true;
    }
    if (tucked) {
      b.slip += dt;
      b.slipOut = 0;
    } else if (b.slip >= 1.5) {
      b.slipOut += dt;
      if (b.slipOut < 1) {
        b.slip = 0;
        b.boost = Math.max(b.boost, 0.8);
        this.combo(b, 'slip', 30);
      }
    } else {
      b.slip = Math.max(0, b.slip - dt * 2);
    }

    // Wrong way or stuck: put the boat back on the course.
    const th = b.sc >= 0 ? (tr.cuts[b.sc]?.h ?? 0) : headingAt(tr, b.s);
    const off = Math.abs(angleDiff(b.h, th));
    b.wrong = off > 1.9 && b.place === 0 ? b.wrong + dt : 0;
    if (b.place === 0 && b.spin <= 0 && b.stun <= 0) {
      if (b.s > b.stuckS + 4) {
        b.stuckS = b.s;
        b.stuck = 0;
      } else b.stuck += dt;
    }
    if (b.wrong > 3 || b.stuck > 3.5) this.respawn(b);
  }

  /** Banks and shortcuts: where the boat is along the course, and the walls it slides along. */
  private keepIn(b: Boat, dt: number) {
    const tr = this.track;
    const loc = locate(tr, b.x, b.z, b.s);
    const lim = halfAt(tr, loc.s) - WALL + (tr.land ? SHOULDER : 0);
    const inLane = Math.abs(loc.lat) <= lim;
    // Through the gap in the bank at the mouth of a shortcut.
    if (b.sc < 0 && !inLane) {
      b.sc = tr.cuts.findIndex((c) => {
        if (c.side !== Math.sign(loc.lat) || Math.abs(loc.s - c.s0) > (tr.land ? 30 : 10)) return false;
        const q = cutLocal(c, b.x, b.z);
        return q.u >= 0 && Math.abs(q.d) <= c.half - CUT_WALL;
      });
    }
    const c = tr.cuts[b.sc];
    if (c) {
      const q = cutLocal(c, b.x, b.z);
      const w = c.half - CUT_WALL;
      if (inLane && (q.u < 0 || q.u > c.len || Math.abs(q.d) > w)) b.sc = -1;
      else {
        const u = Math.max(0, Math.min(c.len, q.u));
        const d = Math.max(-w, Math.min(w, q.d));
        if (u !== q.u || d !== q.d) {
          const p = cutAt(c, u, d);
          b.x = p.x;
          b.z = p.z;
          if (d !== q.d) this.slide(b, c.h, Math.sign(q.d), dt);
        }
        b.s = cutS(c, u);
        // Off the main lane, so nothing on it (ramps, pads, currents, waves) applies here.
        b.lat = c.side * (halfAt(tr, b.s) + 5);
        return;
      }
    }
    b.s = loc.s;
    b.lat = loc.lat;
    if (!inLane) {
      const side = Math.sign(b.lat);
      const p = at(tr, b.s, side * lim);
      b.x = p.x;
      b.z = p.z;
      b.lat = side * lim;
      this.slide(b, p.h, side, dt);
    }
  }

  /** Against a wall running along heading h on that side: lose the speed into it, a little more on a real knock. */
  private slide(b: Boat, h: number, side: number, dt: number) {
    const rx = -Math.cos(h);
    const rz = Math.sin(h);
    const vl = b.vx * rx + b.vz * rz;
    if (vl * side > 0) {
      b.vx -= rx * vl * 1.4;
      b.vz -= rz * vl * 1.4;
      if (Math.abs(vl) > 4) b.spd *= 0.85;
      else b.spd *= 1 - 0.6 * dt;
    }
  }

  /** Off the shop sign at boost speed: a straight flight high over the roofs to `to`. */
  private leapOff(b: Boat, to: number) {
    const p = at(this.track, to, 0);
    const dist = Math.hypot(p.x - b.x, p.z - b.z);
    const T = dist / Math.max(b.spd, 30);
    const peak = Math.max(8, dist * 0.15);
    const h = Math.atan2(p.x - b.x, p.z - b.z);
    b.leap = { x0: b.x, z0: b.z, x1: p.x, z1: p.z, s0: b.s, s1: to, h, t: 0, T, g: (8 * peak) / (T * T) };
    b.vy = (4 * peak) / T;
  }

  private endDrift(b: Boat) {
    if (b.drift === 0) return;
    let lv = 0;
    for (const v of DRIFT_LV) if (b.charge >= v) lv++;
    if (lv > 0) {
      b.boost = Math.max(b.boost, DRIFT_BOOST[lv - 1]!);
      this.combo(b, 'drift', [30, 60, 100][lv - 1]!);
    }
    b.drift = 0;
    b.charge = 0;
  }

  private respawn(b: Boat) {
    const s = Math.max(0, b.stuckS - 4);
    const p = at(this.track, s, 0);
    b.x = p.x;
    b.z = p.z;
    b.h = p.h;
    b.s = s;
    b.lat = 0;
    b.spd = 8;
    b.vx = Math.sin(p.h) * 8;
    b.vz = Math.cos(p.h) * 8;
    b.drift = 0;
    b.wrong = 0;
    b.stuck = 0;
    b.air = false;
    b.y = 0;
    b.gy = groundS(this.track, s);
    b.pt = 0;
    b.sc = -1;
    b.leap = null;
    b.superAir = false;
    this.toast(b, 'กลับเข้าเส้นทาง');
  }

  private driverItems(b: Boat, d: DriverInput) {
    if (d.i === b.seen.i) return;
    b.seen.i = d.i;
    const it = b.dItem;
    if (!it || b.place > 0) return;
    b.dItem = null;
    switch (it) {
      case 'fuel':
        b.charges = Math.min(3, b.charges + 1);
        break;
      case 'propeller':
        b.prop = 4;
        break;
      case 'buoy':
        b.shield = 20;
        break;
      case 'anchor': {
        const p = at(this.track, b.s - 5, b.lat);
        this.anchors.push({ team: b.team, x: p.x, z: p.z, s: b.s - 5, t: 20 });
        break;
      }
      case 'wave':
        this.waves.push({ team: b.team, s: b.s + 4, lat: b.lat, left: 150 });
        break;
      case 'horn':
        for (const o of this.boats) {
          if (o === b || o.place > 0) continue;
          if (Math.hypot(o.x - b.x, o.z - b.z) < 14 && !this.shielded(o)) {
            o.rev = 2;
            this.toast(o, 'โดนแตร! พวงมาลัยกลับด้าน');
            this.event('hit', o, 'ตกใจเสียงแตร', 0.4, b.team);
          }
        }
        break;
    }
    this.event('item', b, ITEMS[it].name, 0.3);
  }

  /** The nearest team ahead within `range` metres of course. */
  private ahead(b: Boat, range: number) {
    let best: Boat | null = null;
    for (const o of this.boats) {
      if (o === b || o.place > 0) continue;
      const gap = o.s - b.s;
      if (gap > 0 && gap < range && (!best || gap < best.s - b.s)) best = o;
    }
    return best;
  }

  private throwerItems(b: Boat, d: ThrowerInput) {
    // Throws
    if (d.th[0] !== b.seen.th) {
      b.seen.th = d.th[0];
      if (b.ringCd <= 0 && b.place === 0) this.throwRing(b, d.th[1], d.th[2], d.th[3], d.th[4]);
    }
    if (d.pl !== b.seen.tpl) {
      b.seen.tpl = d.pl;
      this.pull(b, false);
    }
    if (d.i === b.seen.ti) return;
    b.seen.ti = d.i;
    const it = b.tItem;
    if (!it || b.place > 0) return;
    b.tItem = null;
    switch (it) {
      case 'ring':
        b.bigRing = 3;
        break;
      case 'seat':
        b.cap += 2;
        break;
      case 'mango':
        b.mango = 10;
        break;
      case 'megaphone':
        b.mega = 6;
        break;
      case 'drone': {
        let best: Grandma | null = null;
        let bd = Infinity;
        for (const g of this.grandmas) {
          if (g.st !== 'roof' && g.st !== 'float') continue;
          const dist = Math.hypot(g.x - b.x, g.z - b.z);
          if (dist < 50 && dist < bd) {
            bd = dist;
            best = g;
          }
        }
        if (best && b.deck.length < b.cap) {
          best.st = 'drone';
          best.team = b.team;
          best.t = 1.5;
          best.v++;
        } else this.toast(b, 'โดรนหาคุณยายไม่เจอ');
        break;
      }
      case 'hook': {
        const o = this.ahead(b, 80);
        if (!o || o.deck.length === 0) {
          this.toast(b, 'ข้างหน้าไม่มีใครมีคุณยาย');
          break;
        }
        if (this.shielded(o)) break;
        if (b.deck.length >= b.cap) {
          this.toast(b, 'ท้ายเรือเต็มแล้ว');
          break;
        }
        const id = o.deck.pop() as number;
        const g = this.grandmas[id];
        if (g) {
          g.team = b.team;
          g.v++;
          b.deck.push(id);
          b.steals++;
          this.event('steal', b, `เบ็ดตกยายจาก${TEAM_NAMES[o.team]}`, 0.9, o.team);
        }
        break;
      }
      case 'balloon': {
        const o = this.ahead(b, 120);
        if (o && !this.shielded(o)) {
          o.fog = 3;
          this.event('hit', o, 'โดนลูกโป่งน้ำ', 0.4, b.team);
        }
        break;
      }
    }
    this.event('item', b, ITEMS[it].name, 0.3);
  }

  /** A good tap on the pull bar: a strong heave, or, with the partner's within PULL_SYNC s, she is aboard. */
  private pull(b: Boat, driver: boolean) {
    if (driver) b.pullD = this.t;
    else b.pullT = this.t;
    const rp = this.ropes.find((r) => r.team === b.team);
    const g = rp ? this.grandmas[rp.g] : undefined;
    if (!rp || !g || g.st !== 'rope') return;
    if (Math.abs(b.pullD - b.pullT) < PULL_SYNC && b.deck.length < b.cap) {
      b.pullD = -9;
      b.pullT = -9;
      this.ropes = this.ropes.filter((r) => r !== rp);
      this.board(b, g);
      this.combo(b, 'pull', 50);
      this.toast(b, 'ดึงพร้อมกัน! ขึ้นเรือเลย');
      return;
    }
    const dx = b.x - g.x;
    const dz = b.z - g.z;
    const dist = Math.hypot(dx, dz);
    const v = Math.min(dist - 2.3, 3);
    if (v > 0) {
      g.x += (dx / dist) * v;
      g.z += (dz / dist) * v;
    }
  }

  throwRing(b: Boat, side: -1 | 1, f: number, l: number, target = -1) {
    f = Math.max(-8, Math.min(30, f));
    l = Math.max(3, Math.min(18, l));
    const dx = Math.sin(b.h);
    const dz = Math.cos(b.h);
    const rx = -Math.cos(b.h);
    const rz = Math.sin(b.h);
    const out = side * (l + 1.2);
    const big = b.bigRing > 0;
    if (big) b.bigRing--;
    let tx = b.x + dx * f + rx * out;
    let tz = b.z + dz * f + rz * out;
    // The phone saw her a moment ago; if she is still waiting and in reach, aim at where she is now.
    const want = this.grandmas[target];
    if (want && (want.st === 'roof' || want.st === 'float') && Math.hypot(want.x - b.x, want.z - b.z) < REACH) {
      tx = want.x;
      tz = want.z;
    }
    // Close enough to a waiting grandma: the ring goes to her.
    const near = (big ? BIG_CATCH : CATCH) * (b.mega > 0 ? 1.6 : 1) * MAGNET;
    let bd = near;
    for (const g of this.grandmas) {
      if (g.st !== 'roof' && g.st !== 'float') continue;
      const dist = Math.hypot(g.x - tx, g.z - tz);
      if (dist < bd) {
        bd = dist;
        tx = g.x;
        tz = g.z;
      }
    }
    this.rings.push({ team: b.team, fx: b.x, fz: b.z, tx, tz, t: RING_T, big });
    b.ringCd = 0.8;
    b.throws++;
  }

  private stepRings(dt: number) {
    for (const r of this.rings) {
      r.t -= dt;
      if (r.t > 0) continue;
      const b = this.boats[r.team];
      if (!b) continue;
      const rad = (r.big ? BIG_CATCH : CATCH) * (b.mega > 0 ? 1.6 : 1);
      if (this.ropes.some((p) => p.team === b.team)) continue;
      let best: Grandma | null = null;
      let bd = Infinity;
      for (const g of this.grandmas) {
        if (g.st !== 'roof' && g.st !== 'float') continue;
        const dist = Math.hypot(g.x - r.tx, g.z - r.tz);
        if (dist < rad * 1.5 && dist < bd) {
          bd = dist;
          best = g;
        }
      }
      if (!best) continue;
      if (b.deck.length >= b.cap) {
        this.toast(b, 'ท้ายเรือเต็มแล้ว!');
        continue;
      }
      b.hits++;
      best.st = 'rope';
      best.team = b.team;
      best.v++;
      this.ropes.push({ team: b.team, g: best.id });
      this.toast(b, bd < rad * 0.5 ? 'ตรงเป้า!' : 'คว้าได้!');
    }
    this.rings = this.rings.filter((r) => r.t > 0);
  }

  private stepRopes(dt: number) {
    this.ropes = this.ropes.filter((rp) => {
      const b = this.boats[rp.team];
      const g = this.grandmas[rp.g];
      if (!b || !g || g.st !== 'rope') return false;
      // She always comes in faster than the boat goes; reeling only hurries her.
      const reel = (this.thr[b.team]?.re ? 14 : 7) + (b.mega > 0 ? 3 : 0);
      const dx = b.x - g.x;
      const dz = b.z - g.z;
      const dist = Math.hypot(dx, dz);
      if (dist > ROPE_MAX + 12) {
        g.st = 'float';
        g.y = 0;
        g.v++;
        this.toast(b, 'เชือกขาด!');
        return false;
      }
      if (dist < 2.2) {
        if (b.deck.length >= b.cap) {
          g.st = 'float';
          g.v++;
          return false;
        }
        this.board(b, g);
        return false;
      }
      const v = Math.min(dist, (b.spd + reel) * dt);
      g.x += (dx / dist) * v;
      g.z += (dz / dist) * v;
      g.y = Math.max(0, g.y - 6 * dt);
      return true;
    });
  }

  private board(b: Boat, g: Grandma) {
    g.st = 'deck';
    g.team = b.team;
    g.y = 0;
    g.v++;
    b.deck.push(g.id);
    b.saves++;
    if (g.from >= 0 && g.from !== b.team) {
      b.steals++;
      this.event('steal', b, `ได้คุณยายที่หล่นจาก${TEAM_NAMES[g.from]}`, 0.7, g.from);
    }
    g.from = -1;
    this.event('save', b, `ช่วยคุณยายขึ้นเรือ (${b.deck.length})`, 0.35);
    if (b.drift !== 0) this.combo(b, 'tandem', 100);
  }

  private stepGrandmas(dt: number) {
    for (const g of this.grandmas) {
      if (g.st === 'drone') {
        const b = this.boats[g.team];
        if (!b) continue;
        g.t -= dt;
        const k = Math.min(1, dt / Math.max(dt, g.t));
        g.x += (b.x - g.x) * k;
        g.z += (b.z - g.z) * k;
        g.y = 4 + Math.sin(g.t * 3);
        if (g.t <= 0) {
          if (b.deck.length < b.cap) this.board(b, g);
          else {
            g.st = 'float';
            g.y = 0;
            g.v++;
          }
        }
      } else if (g.st === 'float') {
        // Driving right over a floating grandma scoops her up.
        for (const b of this.boats) {
          if (b.air || b.place > 0 || b.deck.length >= b.cap) continue;
          if (Math.hypot(g.x - b.x, g.z - b.z) < 2.6) {
            this.board(b, g);
            break;
          }
        }
      }
    }
  }

  private collide() {
    const bs = this.boats;
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const a = bs[i]!;
        const c = bs[j]!;
        if (Math.abs(a.y + a.gy - c.y - c.gy) > 1.2) continue;
        if (Math.hypot(c.x - a.x, c.z - a.z) > 5) continue;
        // Each hull is two circles, bow and stern, so boats touch side by side and nose to tail
        // where they look like they do: the closest pair of circles decides.
        let dx = 0;
        let dz = 0;
        let d = Infinity;
        for (const ka of [-1, 1])
          for (const kc of [-1, 1]) {
            const ex = c.x + Math.sin(c.h) * kc * HULL_OFF - (a.x + Math.sin(a.h) * ka * HULL_OFF);
            const ez = c.z + Math.cos(c.h) * kc * HULL_OFF - (a.z + Math.cos(a.h) * ka * HULL_OFF);
            const e = Math.hypot(ex, ez);
            if (e < d) {
              d = e;
              dx = ex;
              dz = ez;
            }
          }
        if (d > HULL_R * 2 || d < 1e-4) continue;
        const nx = dx / d;
        const nz = dz / d;
        const push = (HULL_R * 2 - d) / 2;
        a.x -= nx * push;
        a.z -= nz * push;
        c.x += nx * push;
        c.z += nz * push;
        const va = a.vx * nx + a.vz * nz;
        const vc = c.vx * nx + c.vz * nz;
        const rel = va - vc;
        if (rel <= 0) continue;
        // A bump: both bounce off and both lose speed, more the harder it was (not a propeller boat).
        // A real knock also breaks a drift. Nobody spins and nobody falls off.
        const kick = rel * 0.85;
        a.vx -= nx * kick;
        a.vz -= nz * kick;
        c.vx += nx * kick;
        c.vz += nz * kick;
        if (rel < 3) continue;
        const loss = Math.min(0.4, 0.05 + rel * 0.03);
        for (const o of [a, c]) {
          if (o.prop > 0 || o.bump > 0) continue;
          o.bump = 0.8;
          o.spd *= 1 - loss;
          if (rel > 6) {
            o.drift = 0;
            o.charge = 0;
            this.toast(o, 'ชน! ความเร็วตก');
          }
        }
        if (rel > 9) {
          const by = a.spd > c.spd ? a : c;
          const other = by === a ? c : a;
          this.event(
            'crash',
            other,
            `${TEAM_NAMES[by.team]}ชน${TEAM_NAMES[other.team]}`,
            Math.min(1, rel / 14),
            by.team,
          );
        }
      }
    }
  }

  private stepHazards(dt: number) {
    const tr = this.track;
    // Floating junk: knock or near miss.
    for (const b of this.boats) {
      if (b.air || b.place > 0) continue;
      for (const j of tr.debris) {
        if (Math.abs(j.s - b.s) > 6) continue;
        const d = Math.hypot(j.x - b.x, j.z - b.z);
        const key = j.s;
        if (d < j.r + 0.9) {
          if ((b as BoatNear).nearKey !== key) {
            (b as BoatNear).nearKey = key;
            if (!this.shielded(b)) {
              this.hit(b, j.kind === 4 ? 'ชนเสา' : j.kind === 3 ? 'ชนต้นไม้' : 'ชนซากลอยน้ำ', -1, 0.6);
              // A post in a shortcut all but stops the boat.
              if (j.kind === 4) b.spd *= 0.3;
            }
          }
        } else if (d < j.r + 2.2 && b.s > j.s && b.s - j.s < 2 && (b as BoatNear).nearKey !== key) {
          (b as BoatNear).nearKey = key;
          if (b.spd > 15) this.combo(b, 'near', 30);
        }
      }
    }
    // Waves roll forward down the course.
    for (const w of this.waves) {
      const mv = 45 * dt;
      w.s += mv;
      w.left -= mv;
      for (const b of this.boats) {
        if (b.team === w.team || b.place > 0 || b.air) continue;
        if (Math.abs(b.s - w.s) < 2.5 && Math.abs(b.lat - w.lat) < 5) {
          w.left = 0;
          if (!this.shielded(b)) {
            this.hit(b, 'โดนคลื่นยักษ์', w.team);
            this.event('crash', b, `คลื่นยักษ์ของ${TEAM_NAMES[w.team]}`, 0.9, w.team);
          }
        }
      }
    }
    this.waves = this.waves.filter((w) => w.left > 0 && w.s < tr.length);
    for (const a of this.anchors) {
      a.t -= dt;
      for (const b of this.boats) {
        if (b.air || b.place > 0) continue;
        if (b.team === a.team && a.t > 19) continue;
        if (Math.hypot(a.x - b.x, a.z - b.z) < 2) {
          a.t = 0;
          if (this.shielded(b)) continue;
          b.stun = 1.5;
          b.spd = 0;
          b.vx *= 0.2;
          b.vz *= 0.2;
          this.drop(b, 'ติดสมอ', a.team);
          this.event('crash', b, `ติดสมอของ${TEAM_NAMES[a.team]}`, 0.8, a.team);
        }
      }
    }
    this.anchors = this.anchors.filter((a) => a.t > 0);
  }

  private stepBoxes(dt: number) {
    const tr = this.track;
    tr.boxes.forEach((bx, i) => {
      const t = this.boxT[i] ?? 0;
      if (t > 0) {
        this.boxT[i] = Math.max(0, t - dt);
        return;
      }
      for (const b of this.boats) {
        if (b.y > 1.5 || b.place > 0) continue;
        if (Math.abs(bx.s - b.s) > 12) continue;
        if (Math.hypot(bx.x - b.x, bx.z - b.z) < 2) {
          this.boxT[i] = 3;
          // A box hidden in a shortcut draws like the last boat does: the good things.
          const back = bx.good ? 1 : this.back(b);
          let got = false;
          if (!b.dItem) {
            b.dItem = draw(DRIVER_ITEMS, back, this.rand);
            got = true;
          }
          if (!b.tItem) {
            b.tItem = draw(THROWER_ITEMS, back, this.rand);
            got = true;
          }
          if (got) this.toast(b, 'ได้ของจากกล่อง!');
          break;
        }
      }
    });
  }

  private finishCheck() {
    const line = this.track.finish;
    for (const b of this.boats) {
      if (b.place === 0 && b.s >= line) {
        this.finishedCount++;
        b.place = this.finishedCount;
        b.finishT = this.t;
        this.endDrift(b);
        if (this.firstFinish < 0) this.firstFinish = this.t;
        this.event('finish', b, `เข้าเส้นชัยที่ ${b.place}`, b.place === 1 ? 1 : 0.5);
      }
    }
    if (
      this.finishedCount === this.boats.length ||
      (this.firstFinish >= 0 && this.t - this.firstFinish > AFTER_FIRST) ||
      this.t >= LIMIT
    )
      this.over = true;
  }

  results(): Result[] {
    return this.order().map((b, i) => {
      const finished = b.place > 0;
      const place = i + 1;
      const score =
        b.deck.length * GRANDMA_PTS +
        (finished ? (PLACE_PTS[b.place - 1] ?? 40) : 0) +
        b.comboPts +
        b.steals * STEAL_PTS;
      return {
        team: b.team,
        place,
        finished,
        deck: b.deck.length,
        combo: b.comboPts,
        steals: b.steals,
        score,
        throws: b.throws,
        hits: b.hits,
        saves: b.saves,
        time: finished ? b.finishT : this.t,
      };
    });
  }

  awards(): Award[] {
    const out: Award[] = [];
    const best = (f: (b: Boat) => number) => this.boats.reduce((a, b) => (f(b) > f(a) ? b : a), this.boats[0]!);
    const d = best((b) => b.comboPts);
    if (d.comboPts > 0) out.push({ title: 'นักดริฟต์', team: d.team, text: `แต้มคอมโบ ${d.comboPts}` });
    const a = best((b) => (b.throws >= 3 ? b.hits / b.throws : 0));
    if (a.throws >= 3 && a.hits > 0)
      out.push({ title: 'มือห่วงทอง', team: a.team, text: `โยนโดน ${a.hits} จาก ${a.throws} ครั้ง` });
    const s = best((b) => b.steals);
    if (s.steals > 0) out.push({ title: 'จอมขโมย', team: s.team, text: `ได้คุณยายจากทีมอื่น ${s.steals} คน` });
    return out;
  }
}

type BoatNear = Boat & { nearKey?: number };

function newBoat(team: number, x: number, z: number, h: number, s: number, lat: number): Boat {
  return {
    team,
    x,
    z,
    h,
    y: 0,
    gy: 0,
    pt: 0,
    vy: 0,
    vx: 0,
    vz: 0,
    spd: 0,
    s,
    lat,
    air: false,
    airT: 0,
    tricks: 0,
    trickT: 0,
    jump: 0,
    superAir: false,
    leap: null,
    sc: -1,
    drift: 0,
    charge: 0,
    boost: 0,
    nitro: 0,
    charges: 1,
    spin: 0,
    bump: 0,
    stun: 0,
    rev: 0,
    fog: 0,
    shield: 0,
    prop: 0,
    mango: 0,
    mega: 0,
    bigRing: 0,
    cap: DECK,
    deck: [],
    dItem: null,
    tItem: null,
    ringCd: 0,
    mult: 1,
    lastCombo: -99,
    comboPts: 0,
    bestCombo: 0,
    toast: '',
    toastT: 0,
    slip: 0,
    slipOut: 0,
    place: 0,
    finishT: 0,
    wrong: 0,
    stuck: 0,
    stuckS: s,
    steals: 0,
    throws: 0,
    hits: 0,
    drops: 0,
    saves: 0,
    startHeld: 0,
    seen: { n: 0, i: 0, tr: 0, ti: 0, th: 0, pl: 0, tpl: 0 },
    pullD: -9,
    pullT: -9,
  };
}

/** a is ahead of b: finished earlier, or further down the course. */
function ahead(a: Boat, b: Boat) {
  if (a.place > 0 && b.place > 0) return a.place < b.place;
  if (a.place > 0) return true;
  if (b.place > 0) return false;
  return a.s > b.s;
}

export function angleDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function clampLat(t: Track, s: number, lat: number, margin: number) {
  const w = halfAt(t, s) - margin;
  return Math.max(-w, Math.min(w, lat));
}
