import { ITEM_KINDS, ITEMS, type ItemKind } from './items';
import { type Look, PLAYER_COLORS } from './look';

/**
 * One round of "น้ำมา!": the rules, with no drawing and no network. The big screen runs it and draws
 * what it holds; bots and test scripts can run it too. Units are pixels of a 1600 × 900 screen: x grows
 * to the right along the street, y grows downwards, and the street is at `GROUND`.
 */

export const W = 1600;
export const H = 900;
export const GROUND = 780;
export const ROUND = 90;
export const COUNTDOWN = 3;
/** The top of the mattress on the rescue truck, in screen pixels. */
export const MAT_Y = 378;
/** The mattress, measured from the truck's left edge. */
export const MAT_L = 20;
export const MAT_R = 246;
export const TRUCK_W = 380;

const G = 2600;
const THROW_G = 1800;
const SPEED = 300;
const CARRY_SPEED = 235;
const JUMP_V = 930;
/** The sideways push of a leap while aiming. */
const LEAP = 620;
/** Player body: x is the middle, y the feet. */
export const PW = 44;
export const PH = 130;

export const PRANK = 20;
export const SAVE = 200;
export const BULL = 50;
/** Seconds without a press, shorter than a float, after which a caught player stays in the water until they press something. */
export const IDLE = 2.5;
export const SURVIVE = 100;
export const CAUGHT = 50;
/** Lost when a thrown elder misses the truck. */
export const MISS = 50;

export interface Input {
  l: boolean;
  r: boolean;
  j: boolean;
  u: boolean;
  d: boolean;
}
export const NO_INPUT: Input = { l: false, r: false, j: false, u: false, d: false };

export type State = 'ok' | 'ragdoll' | 'slip' | 'stun' | 'slide' | 'float';

export interface Stats {
  elders: number;
  bulls: number;
  pranks: number;
  caught: number;
  hits: number;
  slips: number;
  /** Thrown elders that missed the truck. */
  misses: number;
  /** How many times each item was used. */
  used: Partial<Record<ItemKind, number>>;
}

export interface Player {
  id: string;
  name: string;
  look: Look;
  /** The player's own colour on the big screen: name tag, ring, aiming line. No two players share one. */
  color: string;
  bot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ground: boolean;
  face: 1 | -1;
  state: State;
  stateT: number;
  knock: number;
  slideDir: number;
  held: ItemKind | null;
  carry: boolean;
  aiming: boolean;
  aimT: number;
  boostT: number;
  slowT: number;
  noJumpT: number;
  umbrellaT: number;
  shield: boolean;
  grabWait: number;
  /** Seconds since this player last pressed anything; someone who walked away floats instead of being caught again and again. */
  idleT: number;
  jumpBuf: number;
  score: number;
  stats: Stats;
  input: Input;
  last: Input;
  /** Seconds of running, for the legs. */
  anim: number;
  moving: boolean;
  gone: boolean;
}

export interface Elder {
  id: number;
  x: number;
  y: number;
  state: 'wait' | 'fly';
  /** A throw is worked out on the screen, so the truck, which drives along with the camera, stays put. */
  fly?: { x0: number; y0: number; vx: number; vy: number; t: number; by: string; air: boolean };
}

/** A save worth showing again at the end: the highlight reel picks from these. */
export interface Moment {
  /** The elder's id, which is also the `throw` event's id. */
  id: number;
  /** Round time of the landing. */
  t: number;
  by: string;
  bull: boolean;
  /** Thrown in the air (a jump shot). */
  air: boolean;
  /** Thrown as the truck was already driving off. */
  late: boolean;
  /** How far the elder flew, in pixels. */
  far: number;
  /** Which way the throw went: 1 right, −1 left. */
  dir: 1 | -1;
  /** Seconds in the air. */
  flight: number;
}

export interface Obstacle {
  id: number;
  kind: 'crate' | 'sandbag' | 'car' | 'chair';
  x: number;
  w: number;
  h: number;
}

export interface GroundItem {
  id: number;
  kind: ItemKind;
  x: number;
  /** Nobody can pick it up until this many seconds pass (so a dropped thing is not picked straight back). */
  wait: number;
}

export interface Shot {
  id: number;
  kind: 'trash' | 'durian' | 'slipper';
  owner: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  rolling: boolean;
  target: string | null;
  spin: number;
}

export interface Chicken {
  id: number;
  owner: string;
  x: number;
  y: number;
  vy: number;
  target: string | null;
  t: number;
  face: 1 | -1;
  peckWait: number;
}

export interface Zone {
  id: number;
  kind: 'peel' | 'soap' | 'plara' | 'stink';
  owner: string;
  x: number;
  w: number;
  t: number;
  arm: number;
  done: Set<string>;
}

export interface Truck {
  phase: 'none' | 'in' | 'wait' | 'out';
  /** Screen x of its left edge. */
  sx: number;
  stop: number;
  t: number;
  next: number;
  aboard: number;
}

export type Tone = 'good' | 'bad' | 'info';
export type Sfx = 'hit' | 'boing' | 'slip' | 'throw' | 'save' | 'honk' | 'cluck' | 'splash' | 'pick' | 'miss' | 'eat';
export type Ev =
  | { k: 'pop'; x: number; y: number; text: string; tone: Tone }
  | { k: 'toast'; text: string }
  | { k: 'sfx'; s: Sfx }
  /** An elder has just left someone's hands; x and y are the thrower's feet on the screen. */
  | { k: 'throw'; id: number; by: string; x: number; y: number };

/** What one phone needs to show. */
export interface Status {
  phase: 'count' | 'play' | 'over';
  left: number;
  color: string;
  held: ItemKind | null;
  carry: boolean;
  canThrow: boolean;
  aim: number | null;
  score: number;
  rank: number;
  of: number;
  state: State;
  shield: boolean;
  boost: boolean;
}

export interface Result {
  id: string;
  name: string;
  look: Look;
  color: string;
  rank: number;
  score: number;
  survived: boolean;
  stats: Stats;
}

/** A small seeded random source, so a round can be replayed in tests. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const press = (p: Player, k: keyof Input) => p.input[k] && !p.last[k];
const release = (p: Player, k: keyof Input) => !p.input[k] && p.last[k];
const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export class FloodSim {
  t = -COUNTDOWN;
  over = false;
  players: Player[] = [];
  elders: Elder[] = [];
  obstacles: Obstacle[] = [];
  items: GroundItem[] = [];
  shots: Shot[] = [];
  chickens: Chicken[] = [];
  zones: Zone[] = [];
  truck: Truck = { phase: 'none', sx: W + 40, stop: 900, t: 0, next: 12, aboard: 0 };
  /** The front of the wave, in street pixels. */
  wave = 120;
  waveSpeed = 0;
  camX = 0;
  events: Ev[] = [];
  moments: Moment[] = [];
  private rand: () => number;
  private uid = 1;
  private genX = 760;
  private nextElder = 300;
  private toastWait = 0;

  constructor(seed = Date.now()) {
    this.rand = rng(seed);
  }

  addPlayer(id: string, name: string, look: Look, bot = false) {
    if (this.players.some((p) => p.id === id)) return;
    const i = this.players.length;
    this.players.push({
      id,
      name,
      look,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length] as string,
      bot,
      x: 520 + i * 70,
      y: GROUND,
      vx: 0,
      vy: 0,
      ground: true,
      face: 1,
      state: 'ok',
      stateT: 0,
      knock: 0,
      slideDir: 1,
      held: null,
      carry: false,
      aiming: false,
      aimT: 0,
      boostT: 0,
      slowT: 0,
      noJumpT: 0,
      umbrellaT: 0,
      shield: false,
      grabWait: 0,
      idleT: 0,
      jumpBuf: 0,
      score: 0,
      stats: { elders: 0, bulls: 0, pranks: 0, caught: 0, hits: 0, slips: 0, misses: 0, used: {} },
      input: { ...NO_INPUT },
      last: { ...NO_INPUT },
      anim: 0,
      moving: false,
      gone: false,
    });
  }

  setInput(id: string, input: Input) {
    const p = this.players.find((x) => x.id === id);
    if (!p) return;
    p.input = { ...input };
  }

  /** The player has left; their character stays out of the way. */
  drop(id: string) {
    const p = this.players.find((x) => x.id === id);
    if (p) {
      p.gone = true;
      p.input = { ...NO_INPUT };
    }
  }

  get left() {
    return Math.max(0, Math.min(ROUND, ROUND - this.t));
  }

  ranking() {
    return [...this.players].sort((a, b) => b.score - a.score || b.x - a.x);
  }

  step(dt: number) {
    if (this.over) return;
    this.t += dt;
    this.fill();
    if (this.t < 0) {
      for (const p of this.players) p.last = { ...p.input };
      return;
    }
    this.moveWave(dt);
    this.moveTruck(dt);
    for (const p of this.players) this.movePlayer(p, dt);
    this.moveElders(dt);
    this.moveShots(dt);
    this.moveChickens(dt);
    this.checkZones(dt);
    for (const it of this.items) it.wait -= dt;
    this.tidy();
    for (const p of this.players) p.last = { ...p.input };
    this.toastWait -= dt;
    if (this.t >= ROUND) this.finish();
  }

  // ——— the world ———

  /** Lays out the street ahead of the camera. */
  private fill() {
    const r = this.rand;
    while (this.genX < this.camX + W + 500) {
      const gap = 230 + r() * 260;
      this.genX += gap;
      this.nextElder -= gap;
      if (this.nextElder <= 0) {
        this.elders.push({ id: this.uid++, x: this.genX, y: GROUND, state: 'wait' });
        this.nextElder = 800 + r() * 600;
        continue;
      }
      if (r() < 0.45) {
        const k = r();
        const o: Obstacle =
          k < 0.45
            ? { id: this.uid++, kind: 'crate', x: this.genX, w: 78, h: 64 }
            : k < 0.8
              ? { id: this.uid++, kind: 'sandbag', x: this.genX, w: 110, h: 44 }
              : { id: this.uid++, kind: 'car', x: this.genX, w: 180, h: 84 };
        this.obstacles.push(o);
        this.genX += o.w;
      } else {
        this.items.push({ id: this.uid++, kind: this.someItem(), x: this.genX, wait: 0 });
      }
    }
  }

  private someItem(): ItemKind {
    const kinds = ITEM_KINDS.filter((k) => ITEMS[k].weight > 0);
    const total = kinds.reduce((s, k) => s + ITEMS[k].weight, 0);
    let n = this.rand() * total;
    for (const k of kinds) {
      n -= ITEMS[k].weight;
      if (n <= 0) return k;
    }
    return 'trash';
  }

  private active() {
    return this.players.filter((p) => !p.gone && p.state !== 'float');
  }

  private moveWave(dt: number) {
    const base = 150 + (this.t >= 30 ? 40 : 0) + (this.t >= 60 ? 40 : 0);
    const lead = Math.max(this.wave, ...this.active().map((p) => p.x));
    // The camera keeps the leader on screen: the further ahead they run, the faster the water comes.
    const push = Math.max(0, lead - (this.wave + 1180)) * 1.6;
    this.waveSpeed = base + push;
    this.wave += this.waveSpeed * dt;
    this.camX = this.wave - 140;
    if (this.t > 29.9 && this.t - dt <= 30) this.toast('คลื่นเร็วขึ้น!');
    if (this.t > 59.9 && this.t - dt <= 60) this.toast('คลื่นเร็วขึ้นอีก!');
  }

  private moveTruck(dt: number) {
    const k = this.truck;
    k.t += dt;
    if (k.phase === 'none') {
      k.next -= dt;
      if (k.next <= 0 && this.t < ROUND - 6) {
        k.phase = 'in';
        k.t = 0;
        k.sx = W + 40;
        k.stop = 640 + this.rand() * 420;
        k.aboard = 0;
        this.toast('รถกู้ภัยมาแล้ว! อุ้มคนแก่ แล้วกดใช้ของค้างเพื่อเล็ง');
        this.sfx('honk');
      }
    } else if (k.phase === 'in') {
      k.sx = toward(k.sx, k.stop, 900 * dt);
      if (k.sx === k.stop) {
        k.phase = 'wait';
        k.t = 0;
      }
    } else if (k.phase === 'wait') {
      if (k.t >= 7) {
        k.phase = 'out';
        k.t = 0;
      }
    } else {
      k.sx += 700 * dt;
      if (k.sx > W + 60) {
        k.phase = 'none';
        k.next = 8 + this.rand() * 4;
        for (const p of this.players) if (p.aiming) p.aiming = false;
      }
    }
  }

  /** The truck can take someone now. */
  get truckHere() {
    return this.truck.phase === 'in' || this.truck.phase === 'wait';
  }

  // ——— players ———

  private movePlayer(p: Player, dt: number) {
    if (p.gone) {
      p.x = Math.max(p.x, this.wave + 30);
      return;
    }
    p.stateT -= dt;
    p.boostT -= dt;
    p.slowT -= dt;
    p.noJumpT -= dt;
    p.umbrellaT -= dt;
    p.grabWait -= dt;
    p.jumpBuf -= dt;
    const i = p.input;
    p.idleT = p.bot || i.l || i.r || i.j || i.u || i.d ? 0 : p.idleT + dt;

    if (p.state === 'float') {
      p.x = this.wave + 40;
      p.y = GROUND - 10;
      // Nobody at the phone: keep floating rather than land in front of the wave and lose points again.
      if (p.stateT <= 0 && p.idleT < IDLE) this.respawn(p);
      return;
    }
    if (p.state !== 'ok' && p.stateT <= 0) p.state = 'ok';

    const free = p.state === 'ok';
    const dir = (p.input.r ? 1 : 0) - (p.input.l ? 1 : 0);
    if (free && dir) p.face = dir as 1 | -1;
    let speed = p.carry ? CARRY_SPEED : SPEED;
    if (p.boostT > 0) speed *= 1.6;
    if (p.slowT > 0) speed *= 0.5;
    if (p.aiming) speed *= 0.5;
    if (p.umbrellaT > 0 && !p.ground) speed *= 1.3;

    if (p.state === 'slide') p.vx = p.slideDir * 540;
    else p.vx = free ? dir * speed : 0;
    p.vx += p.knock;
    p.knock = toward(p.knock, 0, 1300 * dt);
    p.moving = free && dir !== 0;
    if (p.moving) p.anim += dt * (speed / SPEED);

    if (free) {
      if (press(p, 'j')) p.jumpBuf = 0.15;
      if (p.jumpBuf > 0 && p.ground && p.noJumpT <= 0) {
        p.vy = -JUMP_V * (p.carry ? 0.93 : 1);
        p.ground = false;
        p.jumpBuf = 0;
        // A jump shot: jumping while aiming with a direction held leaps forward or back.
        if (p.aiming && dir) {
          p.knock = dir * LEAP;
          p.vy = -JUMP_V * 1.02;
        }
      } else if (p.jumpBuf > 0 && p.ground && press(p, 'j')) {
        this.pop(p.x, p.y - PH - 20, 'ไก่จิก กระโดดไม่ได้!', 'bad');
      }
      if (press(p, 'u')) this.use(p);
      if (release(p, 'u') && p.aiming) this.throwElder(p);
      if (press(p, 'd')) this.dropHeld(p);
    } else {
      p.aiming = false;
    }
    if (p.aiming) p.aimT += dt / 1.1;

    // Sideways, against obstacles.
    p.x += p.vx * dt;
    for (const o of this.obstacles) {
      const top = GROUND - o.h;
      if (p.y <= top + 4) continue;
      const l = o.x - PW / 2;
      const r = o.x + o.w + PW / 2;
      if (p.x > l && p.x < r) p.x = p.x - l < r - p.x ? l : r;
    }
    p.x = Math.min(p.x, this.camX + W - 40);

    // Up and down, onto the street or the top of something.
    const g = p.umbrellaT > 0 && p.vy > 0 ? G * 0.25 : G;
    p.vy += g * dt;
    if (p.umbrellaT > 0 && p.vy > 170) p.vy = 170;
    const was = p.y;
    p.y += p.vy * dt;
    p.ground = false;
    let floor = GROUND;
    for (const o of this.obstacles) {
      const top = GROUND - o.h;
      if (p.x > o.x - PW / 2 + 4 && p.x < o.x + o.w + PW / 2 - 4 && was <= top + 1) floor = Math.min(floor, top);
    }
    if (p.y >= floor) {
      p.y = floor;
      p.vy = 0;
      p.ground = true;
    }

    if (p.x - PW / 2 < this.wave) this.caught(p);
    else this.pickUp(p);
  }

  private caught(p: Player) {
    p.state = 'float';
    p.stateT = 2.6;
    p.score = Math.max(0, p.score - CAUGHT);
    p.stats.caught++;
    p.aiming = false;
    p.boostT = p.slowT = p.umbrellaT = 0;
    if (p.held) this.dropItem(p.held === 'peel' ? 'banana' : p.held, this.wave + 200 + this.rand() * 200, 0);
    p.held = null;
    if (p.carry) {
      p.carry = false;
      this.toast(`เรือกู้ภัยรับคนแก่ที่${p.name}อุ้มไปแล้ว`);
    }
    this.pop(p.x + 60, p.y - PH - 20, `คลื่นทัน −${CAUGHT}`, 'bad');
    this.sfx('splash');
  }

  private respawn(p: Player) {
    p.state = 'ok';
    p.x = this.wave + 320 + this.rand() * 120;
    p.y = GROUND - 380;
    p.vy = 0;
    p.knock = 0;
    for (const o of this.obstacles) if (p.x > o.x - PW && p.x < o.x + o.w + PW) p.x = o.x + o.w + PW;
  }

  private pickUp(p: Player) {
    if (p.state !== 'ok' || p.y < GROUND - 100) return;
    if (!p.carry && p.grabWait <= 0) {
      const e = this.elders.find((x) => x.state === 'wait' && Math.abs(x.x - p.x) < 44);
      if (e) {
        this.elders = this.elders.filter((x) => x !== e);
        if (p.held) this.dropItem(p.held === 'peel' ? 'banana' : p.held, p.x - p.face * 40, 0.8);
        p.held = null;
        p.carry = true;
        this.pop(p.x, p.y - PH - 30, 'อุ้มไว้! รอรถกู้ภัย', 'info');
        this.sfx('pick');
        return;
      }
    }
    if (p.carry || p.held || p.grabWait > 0) return;
    const it = this.items.find((x) => x.wait <= 0 && Math.abs(x.x - p.x) < 40);
    if (!it) return;
    this.items = this.items.filter((x) => x !== it);
    p.held = it.kind;
    this.pop(p.x, p.y - PH - 30, ITEMS[it.kind].name, 'info');
    this.sfx('pick');
  }

  private dropItem(kind: ItemKind, x: number, wait: number) {
    this.items.push({ id: this.uid++, kind, x, wait });
  }

  private dropHeld(p: Player) {
    if (p.carry) {
      p.aiming = false;
      p.carry = false;
      p.grabWait = 0.8;
      this.elders.push({ id: this.uid++, x: p.x + p.face * 36, y: GROUND, state: 'wait' });
      this.pop(p.x, p.y - PH - 30, 'วางคุณยายลง', 'info');
      return;
    }
    if (!p.held) return;
    if (p.held === 'peel') {
      this.use(p);
      return;
    }
    this.dropItem(p.held, p.x + p.face * 12, 0.7);
    p.held = null;
    p.grabWait = 0.7;
  }

  // ——— items ———

  private use(p: Player) {
    if (p.carry) {
      if (this.truckHere) {
        p.aiming = true;
        p.aimT = 0;
      } else this.pop(p.x, p.y - PH - 30, 'รอรถกู้ภัยก่อน', 'info');
      return;
    }
    const k = p.held;
    if (!k) return;
    p.held = null;
    p.stats.used[k] = (p.stats.used[k] ?? 0) + 1;
    const hand = p.y - 80;
    switch (k) {
      case 'trash':
      case 'durian':
        this.shots.push({
          id: this.uid++,
          kind: k,
          owner: p.id,
          x: p.x + p.face * 30,
          y: hand,
          vx: p.face * (k === 'trash' ? 880 : 760) + p.vx * 0.3,
          vy: k === 'trash' ? -420 : -540,
          t: 0,
          rolling: false,
          target: null,
          spin: 0,
        });
        this.sfx('throw');
        break;
      case 'slipper': {
        const target = this.ranking().find((x) => x.id !== p.id && !x.gone && x.state !== 'float');
        this.shots.push({
          id: this.uid++,
          kind: 'slipper',
          owner: p.id,
          x: p.x + p.face * 30,
          y: hand,
          vx: p.face * 600,
          vy: -500,
          t: 0,
          rolling: false,
          target: target?.id ?? null,
          spin: 0,
        });
        this.sfx('throw');
        break;
      }
      case 'banana':
        p.boostT = 2;
        p.held = 'peel';
        this.pop(p.x, p.y - PH - 30, 'วิ่งไว 2 วิ!', 'good');
        this.sfx('eat');
        break;
      case 'peel':
        this.zone('peel', p, p.x - p.face * 50, 36, 25);
        break;
      case 'soap':
        this.zone('soap', p, p.x - p.face * 90, 150, 7);
        break;
      case 'plara':
        this.zone('plara', p, p.x - p.face * 80, 130, 8);
        break;
      case 'fish': {
        for (const v of this.others(p)) {
          const dx = (v.x - p.x) * p.face;
          if (dx > -10 && dx < 130 && Math.abs(v.y - p.y) < 110) this.hit(v, p, 'fish', 0.7, p.face * 560);
        }
        this.dropItem('fish', p.x + p.face * 170, 0.4);
        this.pop(p.x + p.face * 60, p.y - PH, 'ตับ!', 'info');
        this.sfx('hit');
        break;
      }
      case 'horn': {
        let n = 0;
        for (const v of this.others(p)) {
          const dx = (v.x - p.x) * p.face;
          if (dx < 0 && dx > -360 && Math.abs(v.y - p.y) < 220) {
            if (v.held) {
              this.dropItem(v.held === 'peel' ? 'banana' : v.held, v.x - v.face * 30, 0.6);
              v.held = null;
            }
            v.state = 'stun';
            v.stateT = 0.6;
            v.aiming = false;
            this.prank(p, v, 'สะดุ้ง!');
            n++;
          }
        }
        if (!n) this.pop(p.x - p.face * 80, p.y - PH, 'ปู๊น!', 'info');
        this.sfx('honk');
        break;
      }
      case 'chicken': {
        const others = this.others(p);
        const target =
          this.rand() < 0.25 || !others.length
            ? p
            : others.reduce((a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a));
        this.chickens.push({
          id: this.uid++,
          owner: p.id,
          x: p.x + p.face * 30,
          y: GROUND,
          vy: -300,
          target: target.id,
          t: 6,
          face: p.face,
          peckWait: 0.5,
        });
        this.sfx('cluck');
        break;
      }
      case 'chair':
        this.obstacles.push({ id: this.uid++, kind: 'chair', x: p.x - p.face * 70 - 28, w: 56, h: 58 });
        break;
      case 'basin':
        p.shield = true;
        this.pop(p.x, p.y - PH - 30, 'สวมกะละมัง', 'good');
        break;
      case 'umbrella':
        p.umbrellaT = 5;
        this.pop(p.x, p.y - PH - 30, 'กางร่ม!', 'good');
        break;
    }
  }

  private others(p: Player) {
    return this.players.filter((v) => v !== p && !v.gone && v.state !== 'float');
  }

  private zone(kind: Zone['kind'], p: Player, x: number, w: number, t: number) {
    this.zones.push({
      id: this.uid++,
      kind,
      owner: p.id,
      x,
      w,
      t,
      arm: kind === 'peel' ? 0.8 : 0.3,
      done: new Set([p.id]),
    });
  }

  /** Something landed on `v`. Returns whether it counted. */
  private hit(v: Player, by: Player | null, kind: ItemKind, time: number, knock: number) {
    if (v.shield) {
      v.shield = false;
      this.pop(v.x, v.y - PH - 30, 'โป๊ง! กะละมังกันไว้', 'info');
      this.sfx('boing');
      return false;
    }
    v.aiming = false;
    if (v.carry) {
      v.state = 'stun';
      v.stateT = 0.4;
      v.knock = knock * 0.4;
    } else {
      v.state = 'ragdoll';
      v.stateT = time;
      v.knock = knock;
      v.vy = Math.min(v.vy, -300);
    }
    v.stats.hits++;
    if (by && by !== v) this.prank(by, v, `${ITEMS[kind].name}โดน${v.name}!`);
    this.sfx('hit');
    return true;
  }

  private prank(by: Player, v: Player, text: string) {
    by.score += PRANK;
    by.stats.pranks++;
    this.pop(by.x, by.y - PH - 30, `+${PRANK}`, 'good');
    this.toast(`${by.name}: ${text}`);
    if (v.carry) return;
  }

  private moveShots(dt: number) {
    for (const s of this.shots) {
      s.t += dt;
      s.spin += dt * 12;
      if (s.kind === 'slipper') {
        const v = this.players.find((x) => x.id === s.target && !x.gone && x.state !== 'float');
        if (v && s.t > 0.25) {
          const dx = v.x - s.x;
          const dy = v.y - 80 - s.y;
          const d = Math.hypot(dx, dy) || 1;
          s.vx += ((dx / d) * 1150 - s.vx) * Math.min(1, dt * 5);
          s.vy += ((dy / d) * 1150 - s.vy) * Math.min(1, dt * 5);
        } else s.vy += 900 * dt;
      } else if (s.rolling) {
        s.vx = toward(s.vx, 0, 900 * dt);
      } else s.vy += 2000 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.kind !== 'slipper' && s.y >= GROUND - 22) {
        s.y = GROUND - 22;
        s.vy = 0;
        if (s.kind === 'durian') {
          this.stink(s);
          s.t = 99;
        } else if (!s.rolling) {
          s.rolling = true;
          s.vx *= 0.8;
        }
      }
      for (const v of this.players) {
        if (s.t >= 99) break;
        if (v.id === s.owner || v.gone || v.state === 'float' || v.state === 'ragdoll') continue;
        if (Math.abs(v.x - s.x) < 34 && s.y > v.y - PH - 10 && s.y < v.y + 10) {
          const by = this.players.find((x) => x.id === s.owner) ?? null;
          if (s.kind === 'slipper') {
            if (v.id !== s.target) continue;
            this.hit(v, by, 'slipper', 1, Math.sign(s.vx) * 200);
          } else this.hit(v, by, s.kind, s.kind === 'trash' ? 1.5 : 1.2, Math.sign(s.vx) * 380);
          if (s.kind === 'durian') this.stink(s);
          s.t = 99;
        }
      }
    }
    this.shots = this.shots.filter(
      (s) =>
        s.t < (s.kind === 'slipper' ? 3.5 : s.rolling ? 2 : 4) && s.x > this.wave - 50 && s.x < this.camX + W + 300,
    );
  }

  private stink(s: Shot) {
    this.zones.push({
      id: this.uid++,
      kind: 'stink',
      owner: s.owner,
      x: s.x - 80,
      w: 160,
      t: 3,
      arm: 0,
      done: new Set(),
    });
  }

  private moveChickens(dt: number) {
    for (const c of this.chickens) {
      c.t -= dt;
      c.peckWait -= dt;
      const v = this.players.find((x) => x.id === c.target && !x.gone && x.state !== 'float');
      if (v) {
        const dx = v.x - c.x;
        c.face = dx >= 0 ? 1 : -1;
        c.x += c.face * Math.min(Math.abs(dx), 380 * dt);
        if (Math.abs(dx) < 30 && c.peckWait <= 0 && v.y > GROUND - 160) {
          v.noJumpT = 2.5;
          c.peckWait = 1.5;
          const by = this.players.find((x) => x.id === c.owner);
          if (by && by !== v) this.prank(by, v, `ไก่จิก${v.name}!`);
          else this.pop(v.x, v.y - PH - 30, 'โดนไก่ตัวเองจิก!', 'bad');
          this.sfx('cluck');
          const next = this.players.filter((x) => x !== v && !x.gone && x.state !== 'float');
          c.target = next.length ? (next[Math.floor(this.rand() * next.length)] as Player).id : null;
        }
      }
      c.vy += G * dt;
      c.y += c.vy * dt;
      if (c.y >= GROUND) {
        c.y = GROUND;
        c.vy = -260;
      }
    }
    this.chickens = this.chickens.filter((c) => c.t > 0 && c.x > this.wave);
  }

  private checkZones(dt: number) {
    for (const z of this.zones) {
      z.t -= dt;
      z.arm -= dt;
      for (const v of this.players) {
        if (v.gone || v.state === 'float' || !v.ground || v.y < GROUND - 2) continue;
        if (v.x < z.x || v.x > z.x + z.w) continue;
        const own = v.id === z.owner;
        if (z.kind === 'peel') {
          if (own && z.arm > 0) continue;
          if (v.carry) {
            v.state = 'stun';
            v.stateT = 0.5;
          } else {
            v.state = 'slip';
            v.stateT = 1.5;
            v.aiming = false;
          }
          v.stats.slips++;
          z.t = 0;
          const by = this.players.find((x) => x.id === z.owner);
          if (by && !own) this.prank(by, v, `${v.name}ลื่นเปลือกกล้วย!`);
          else this.pop(v.x, v.y - PH - 30, 'เหยียบเปลือกตัวเอง!', 'bad');
          this.sfx('slip');
          break;
        }
        if (z.done.has(v.id)) continue;
        z.done.add(v.id);
        const by = this.players.find((x) => x.id === z.owner);
        if (z.kind === 'soap') {
          v.state = 'slide';
          v.stateT = 1;
          v.slideDir = v.face;
          if (by && !own) this.prank(by, v, `${v.name}ไถลฟองสบู่!`);
          this.sfx('slip');
        } else {
          v.slowT = z.kind === 'plara' ? 2 : 1.5;
          this.pop(v.x, v.y - PH - 30, 'เหม็น!', 'bad');
          if (z.kind === 'plara' && by && !own) this.prank(by, v, `${v.name}เหม็นปลาร้า!`);
        }
      }
    }
    this.zones = this.zones.filter((z) => z.t > 0 && z.x + z.w > this.wave);
  }

  // ——— the elderly ———

  /** Where the elder would be thrown from, on the screen. */
  private hand(p: Player) {
    const dir = this.truckDir(p);
    return { x: p.x - this.camX + dir * 10, y: p.y - 125, dir };
  }

  private truckDir(p: Player) {
    const mid = this.truck.sx + (MAT_L + MAT_R) / 2;
    return mid >= p.x - this.camX ? 1 : -1;
  }

  /** How hard the throw is, from how long the button has been held: it swings up and down. */
  static power(aimT: number) {
    const k = aimT % 2;
    return k < 1 ? k : 2 - k;
  }

  private launch(p: Player, power: number) {
    const { x, y, dir } = this.hand(p);
    const speed = 900 + power * 1000;
    const a = (68 * Math.PI) / 180;
    // In the air the leap's own speed carries into the throw, so a jump shot forward throws further.
    const carry = p.ground ? 0 : p.vx * 0.5;
    return { x0: x, y0: y, vx: dir * speed * Math.cos(a) + carry, vy: -speed * Math.sin(a) };
  }

  /** The path of a throw at this power, in screen pixels, for the aiming line. */
  arc(p: Player, power = FloodSim.power(p.aimT)) {
    const l = this.launch(p, power);
    const pts: number[] = [];
    for (let t = 0; t < 2.4; t += 0.04) {
      const x = l.x0 + l.vx * t;
      const y = l.y0 + l.vy * t + 0.5 * THROW_G * t * t;
      pts.push(x, y);
      if (l.vy + THROW_G * t > 0 && y >= MAT_Y && x > this.truck.sx && x < this.truck.sx + TRUCK_W) break;
      if (y > GROUND) break;
    }
    return pts;
  }

  /** Where on the screen a throw at this power comes down to the mattress's height, or null if it never gets that high. */
  landing(p: Player, power: number) {
    const l = this.launch(p, power);
    const c = l.y0 - MAT_Y;
    const disc = l.vy * l.vy - 2 * THROW_G * c;
    if (disc < 0) return null;
    const t = (-l.vy + Math.sqrt(disc)) / THROW_G;
    return l.x0 + l.vx * t;
  }

  private throwElder(p: Player) {
    p.aiming = false;
    if (!this.truckHere && this.truck.phase !== 'out') return;
    const power = FloodSim.power(p.aimT);
    const l = this.launch(p, power);
    p.carry = false;
    const id = this.uid++;
    this.events.push({ k: 'throw', id, by: p.id, x: p.x - this.camX, y: p.y });
    this.elders.push({
      id,
      x: p.x,
      y: p.y - 125,
      state: 'fly',
      fly: { ...l, t: 0, by: p.id, air: !p.ground },
    });
    this.sfx('throw');
  }

  private moveElders(dt: number) {
    const keep: Elder[] = [];
    for (const e of this.elders) {
      if (e.state === 'wait') {
        if (e.x < this.wave + 10) {
          this.toast('เรือกู้ภัยรับคนแก่ที่ไม่มีใครช่วยไปแล้ว');
          continue;
        }
        keep.push(e);
        continue;
      }
      const f = e.fly as NonNullable<Elder['fly']>;
      const before = f.y0 + f.vy * f.t + 0.5 * THROW_G * f.t * f.t;
      f.t += dt;
      const sx = f.x0 + f.vx * f.t;
      const sy = f.y0 + f.vy * f.t + 0.5 * THROW_G * f.t * f.t;
      e.x = sx + this.camX;
      e.y = sy;
      const by = this.players.find((x) => x.id === f.by);
      const down = f.vy + THROW_G * f.t > 0;
      const onBed = sx > this.truck.sx + MAT_L && sx < this.truck.sx + MAT_R && this.truck.phase !== 'none';
      if (down && before < MAT_Y && sy >= MAT_Y && onBed) {
        this.truck.aboard++;
        const mid = this.truck.sx + (MAT_L + MAT_R) / 2;
        const bull = Math.abs(sx - mid) < (MAT_R - MAT_L) * 0.17;
        if (by) {
          by.score += SAVE + (bull ? BULL : 0);
          by.stats.elders++;
          if (bull) by.stats.bulls++;
          this.moments.push({
            id: e.id,
            t: this.t,
            by: by.id,
            bull,
            air: f.air,
            late: this.truck.phase === 'out',
            far: Math.round(Math.abs(sx - f.x0)),
            dir: f.vx < 0 ? -1 : 1,
            flight: Math.round(f.t * 100) / 100,
          });
        }
        this.pop(sx + this.camX, MAT_Y - 40, bull ? `+${SAVE + BULL} กลางที่นอน!` : `+${SAVE}`, 'good');
        this.toast(`${by?.name ?? 'ใครสักคน'} ส่งคนแก่ขึ้นรถกู้ภัยแล้ว`);
        this.sfx('save');
        continue;
      }
      if (sy > GROUND - 40 || f.t > 3) {
        this.sfx('miss');
        if (by) {
          by.score = Math.max(0, by.score - MISS);
          by.stats.misses++;
        }
        if (by && !by.gone && by.state !== 'float' && !by.carry) {
          by.carry = true;
          if (by.held) {
            this.dropItem(by.held === 'peel' ? 'banana' : by.held, by.x - by.face * 40, 0.8);
            by.held = null;
          }
          this.pop(by.x, by.y - PH - 30, `พลาด! −${MISS} ยายเด้งกลับมา`, 'bad');
        } else {
          if (by) this.pop(e.x, GROUND - 60, `พลาด! −${MISS}`, 'bad');
          keep.push({ id: e.id, x: Math.max(e.x, this.wave + 200), y: GROUND, state: 'wait' });
        }
        continue;
      }
      keep.push(e);
    }
    this.elders = keep;
  }

  // ——— the rest ———

  private tidy() {
    const left = this.wave - 300;
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > left);
    this.items = this.items.filter((i) => i.x > this.wave);
  }

  private finish() {
    this.over = true;
    for (const p of this.players) {
      p.aiming = false;
      if (!p.gone && p.state !== 'float') p.score += SURVIVE;
    }
  }

  results(): Result[] {
    return this.ranking().map((p, i) => ({
      id: p.id,
      name: p.name,
      look: p.look,
      color: p.color,
      rank: i + 1,
      score: p.score,
      survived: p.state !== 'float' && !p.gone,
      stats: p.stats,
    }));
  }

  status(id: string): Status | null {
    const p = this.players.find((x) => x.id === id);
    if (!p) return null;
    const order = this.ranking();
    return {
      phase: this.over ? 'over' : this.t < 0 ? 'count' : 'play',
      left: Math.ceil(this.t < 0 ? -this.t : this.left),
      color: p.color,
      held: p.held,
      carry: p.carry,
      canThrow: p.carry && this.truckHere,
      aim: p.aiming ? Math.round(FloodSim.power(p.aimT) * 20) / 20 : null,
      score: p.score,
      rank: order.indexOf(p) + 1,
      of: order.length,
      state: p.state,
      shield: p.shield,
      boost: p.boostT > 0,
    };
  }

  private pop(x: number, y: number, text: string, tone: Tone) {
    this.events.push({ k: 'pop', x, y, text, tone });
  }
  private toast(text: string) {
    if (this.toastWait > 0.6 && !text.includes('รถกู้ภัยมา')) return;
    this.toastWait = 1.2;
    this.events.push({ k: 'toast', text });
  }
  private sfx(s: Sfx) {
    this.events.push({ k: 'sfx', s });
  }
}
