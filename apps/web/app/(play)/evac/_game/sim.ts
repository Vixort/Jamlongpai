import type { Look } from '../../flood/_game/look';
import { isWantable, type Kind, NAMES, SHELF } from './supplies';

/**
 * ศูนย์อพยพป่วน!: two teams pack relief bags for the people queueing at their counter. The big screen
 * runs this at a fixed step; phones only send a joystick and three buttons. Coordinates are the
 * design's 1600 × 900 room, seen from above at an angle: y is where a player's feet are.
 */

export const W = 1600;
export const H = 900;
export const ROUND = 150;
export const COUNTDOWN = 3;
/** The last seconds, when people arrive faster. */
export const RUSH = 30;
export const FLOOR_Y = 214;
export const MIN_X = 296;
export const MAX_X = 1304;
export const MIN_Y = 250;
export const MAX_Y = 878;
const SPEED = 270;
const BAG_SPEED = 235;
const R = 16;
const REACH = 46;
export const PACK_MAX = 4;
export const DELIVER = 100;
export const FAST = 30;
export const WRONG = 30;
export const WALKOFF = 50;
export const CAT_PTS = 50;
const QUEUE = 3;
export const WATER_T = 3;
export const PLUG_T = 5;
/** Seconds a thing lies on the floor before someone tidies it away; the last few it blinks. */
export const LOOSE_LIFE = 10;
export const BAG_LIFE = 16;
export const BLINK = 3;

export type Team = 0 | 1;
export interface Input {
  /** Joystick, −1..1 each way. */
  x: number;
  y: number;
  a: boolean;
  b: boolean;
  c: boolean;
}
export const NO_INPUT: Input = { x: 0, y: 0, a: false, b: false, c: false };

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type StationKind = 'water' | 'plug' | 'pack';
export interface Station extends Rect {
  id: number;
  kind: StationKind;
  team: Team;
  /** What sits on it: one thing on the water tap and on the plug. */
  items: Kind[];
  /** Seconds of filling, charging or work done. */
  t: number;
  /** A pack table's bag, or null while a new one is on its way. */
  bag: Kind[] | null;
  wait: number;
}

export interface Stats {
  bags: number;
  steals: number;
  passes: number;
  falls: number;
  bumps: number;
  points: number;
}

export interface Player {
  id: string;
  name: string;
  look: Look;
  team: Team;
  bot: boolean;
  x: number;
  y: number;
  face: 1 | -1;
  /** The way the player last pushed the stick, for throws and dashes. */
  dx: number;
  dy: number;
  moving: boolean;
  hold: Kind | null;
  /** What is in the bag, when `hold` is a bag, and whose table it came from. */
  bag: Kind[];
  bagTeam: Team;
  input: Input;
  last: Input;
  /** Seconds left on the floor after a fall or a bump. */
  down: number;
  stun: number;
  dash: number;
  dashCd: number;
  /** Seconds the throw button has been held while carrying something. */
  charge: number;
  slipCd: number;
  kx: number;
  ky: number;
  gone: boolean;
  stats: Stats;
}

export interface Loose {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Height above the floor while flying. */
  z: number;
  /** Seconds of flight left and in all; 0 on the floor. */
  fly: number;
  flyAll: number;
  /** Seconds it has lain on the floor. */
  age: number;
  bag?: Kind[];
  tint?: Team;
  by?: string;
}

export interface Kindof {
  name: string;
  wants: Kind[];
  patience: number;
  look: Look;
}
const L = (
  skin: string,
  hairStyle: Look['hairStyle'],
  hair: string,
  shirt: string,
  hat: Look['hat'] = 'none',
): Look => ({
  skin,
  hairStyle,
  hair,
  shirt,
  pants: '#3a4a6b',
  hat,
  hatColor: '#8a6a3d',
  vest: false,
});
export const PEOPLE: Kindof[] = [
  { name: 'ยาย', wants: ['medicine', 'water'], patience: 58, look: L('#f1c9a5', 'bun', '#e9e4dc', '#b5537a') },
  { name: 'แม่ลูกอ่อน', wants: ['milk', 'water'], patience: 50, look: L('#e8b48a', 'long', '#2b2622', '#2f6b2a') },
  {
    name: 'ลุงชาวนา',
    wants: ['noodle', 'water'],
    patience: 52,
    look: L('#c68a5a', 'round', '#6f6a62', '#8a6a3d', 'cap'),
  },
  { name: 'เด็ก', wants: ['milk', 'noodle'], patience: 40, look: L('#f6d3b3', 'spiky', '#2b2622', '#f2c230') },
  { name: 'พี่วัยรุ่น', wants: ['powerbank', 'noodle'], patience: 50, look: L('#e8b48a', 'bun', '#6b3e1f', '#6d4c9a') },
];
export const GRUMPY: Kindof = {
  name: 'ลุงขี้บ่น',
  wants: ['medicine', 'powerbank', 'noodle', 'water'],
  patience: 50,
  look: L('#c68a5a', 'round', '#1d1b18', '#3a4a6b'),
};

export interface Evacuee {
  id: number;
  team: Team;
  who: Kindof;
  wants: Kind[];
  patience: number;
  max: number;
  double: boolean;
  /** Walking in, waiting at the counter, or leaving glad or cross. */
  state: 'wait' | 'glad' | 'cross';
  /** Seconds since it arrived or left. */
  t: number;
  /** Where it stands, eased toward its place in the queue. */
  y: number;
}

export type EventKind = 'leak' | 'blackout' | 'donation' | 'flood' | 'cat' | 'grumpy';
export const EVENT_NAMES: Record<EventKind, string> = {
  leak: 'หลังคารั่ว!',
  blackout: 'ไฟดับ!',
  donation: 'ของบริจาคมาแล้ว!',
  flood: 'น้ำเข้าศาลา!',
  cat: 'แมวหลุด!',
  grumpy: 'ลุงขี้บ่นแซงคิว!',
};
export const EVENT_HINTS: Record<EventKind, string> = {
  leak: 'เอาถังรองน้ำไปวางใต้จุดรั่ว ไม่งั้นลื่นล้ม',
  blackout: 'ปลั๊กหยุดชาร์จ มองเห็นแค่รอบตัว',
  donation: 'ของฟรีกลางห้อง ใครถึงก่อนได้ก่อน',
  flood: 'ครึ่งล่างเดินช้าลง เดินแถวบนแทน',
  cat: 'แมวคาบของจากถุง จับได้ +50',
  grumpy: 'ขอ 4 อย่าง ส่งทันได้คะแนนสองเท่า',
};
const EVENT_LEN: Record<EventKind, number> = { leak: 26, blackout: 12, donation: 3, flood: 15, cat: 16, grumpy: 2 };
/** When the events start, how far apart, and how long the big screen warns before each. */
const EVENT_FIRST = 22;
const EVENT_GAP = 25;
export const WARN = 6;

export interface Puddle {
  x: number;
  y: number;
  r: number;
  /** Still dripping into it, unless a bucket stands under the drip. */
  drip: boolean;
}
export interface Cat {
  x: number;
  y: number;
  vx: number;
  vy: number;
  item: Kind | null;
  t: number;
  turn: number;
  target: number | null;
  face: 1 | -1;
}

export type Tone = 'good' | 'bad' | 'info';
export type Sfx = 'hit' | 'boing' | 'slip' | 'throw' | 'save' | 'splash' | 'pick' | 'miss' | 'cluck';
export type Ev =
  | { k: 'pop'; x: number; y: number; text: string; tone: Tone }
  | { k: 'toast'; text: string }
  | { k: 'sfx'; s: Sfx };

export interface Status {
  phase: 'count' | 'play' | 'end';
  left: number;
  team: Team;
  hold: Kind | null;
  bag: Kind[];
  /** What the two buttons would do right now. */
  a: string;
  b: string;
  /** Where the arrow on the big screen points this player, in words. */
  go: string;
  score: [number, number];
  points: number;
  down: boolean;
  /** 0..1 while winding up a throw. */
  charge: number | null;
  /** 0..1, 1 when the dash is ready. */
  dash: number;
  event: string | null;
  /** What the first people in the team's queue want, most urgent first. */
  wants: Kind[][];
}

export interface Result {
  id: string;
  name: string;
  look: Look;
  team: Team;
  points: number;
  stats: Stats;
  award: Award | null;
}
export type Award = 'hero' | 'thief' | 'slip' | 'pass';
export const AWARDS: Record<Award, [string, string]> = {
  hero: ['ฮีโร่ศูนย์อพยพ', 'ยกถุงไปส่งเองมากที่สุดในห้อง'],
  thief: ['จอมฉก', 'ฉกของอีกทีมได้มากที่สุด'],
  slip: ['ลื่นเก่ง', 'ล้มบ่อยที่สุดในห้อง'],
  pass: ['มือส่งแม่น', 'โยนให้เพื่อนรับได้มากที่สุด'],
};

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

/** The orange side's layout; the blue side is its mirror. */
const LAYOUT: [StationKind, number, number, number, number][] = [
  ['water', 300, 150, 120, 100],
  ['plug', 440, 160, 100, 90],
  ['pack', 340, 430, 170, 110],
  ['pack', 340, 660, 170, 110],
];
/** The shelf against the back wall: one row of boxes. Keep in step with scripts/evac-assets.py. */
export const SHELF_X = 595;
export const SHELF_W = 410;
export const SHELF_N = 5;
export const SHELF_COL = (SHELF_W - 20) / SHELF_N;
/** The middle of each box on the shelf. */
export const shelfX = (i: number) => SHELF_X + 10 + (i + 0.5) * SHELF_COL;
/** Where the people in each queue stand. */
export const QUEUE_Y = [330, 500, 670, 830];
export const mirrorX = (team: Team, x: number) => (team === 0 ? x : W - x);
export const inDeliver = (team: Team, x: number) => (team === 0 ? x < 322 : x > W - 322);

/** What a tap or plug turns a thing into, once it is done. */
const MADE: Partial<Record<Kind, true>> = { water: true, powerbank: true };

const rectDist = (r: Rect, x: number, y: number) =>
  Math.hypot(Math.max(r.x - x, 0, x - (r.x + r.w)), Math.max(r.y - y, 0, y - (r.y + r.h)));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Is every wanted thing in the bag, counting doubles? */
export function covers(bag: Kind[], wants: Kind[]) {
  return missing(bag, wants).length === 0;
}
/** Things still missing from a bag for one person, counting doubles. */
export function missing(bag: Kind[], wants: Kind[]) {
  const left = [...bag];
  const out: Kind[] = [];
  for (const w of wants) {
    const i = left.indexOf(w);
    if (i < 0) out.push(w);
    else left.splice(i, 1);
  }
  return out;
}

export interface Guide {
  x: number;
  y: number;
  label: string;
}

interface Act {
  label: string;
  run: () => void;
}

export class EvacSim {
  t = -COUNTDOWN;
  players: Player[] = [];
  stations: Station[] = [];
  loose: Loose[] = [];
  queue: Evacuee[] = [];
  puddles: Puddle[] = [];
  cat: Cat | null = null;
  score: [number, number] = [0, 0];
  events: Ev[] = [];
  /** The event on now and seconds left of it, and the next one. */
  event: { k: EventKind; left: number } | null = null;
  next: { k: EventKind; at: number } | null = null;
  over = false;
  private rand: () => number;
  private ids = 1;
  private plan: EventKind[] = [];
  private spawnAt = [1, 1];
  private spawned = [0, 0];
  private order: number[] = [];
  /** This round's shelf: the usual one, or flipped left to right. */
  shelf: Kind[];

  constructor(seed = Math.floor(Math.random() * 1e9)) {
    this.rand = rng(seed);
    let id = 1;
    for (const team of [0, 1] as Team[])
      for (const [kind, x, y, w, h] of LAYOUT)
        this.stations.push({
          id: id++,
          kind,
          team,
          x: team === 0 ? x : W - x - w,
          y,
          w,
          h,
          items: [],
          t: 0,
          bag: kind === 'pack' ? [] : null,
          wait: 0,
        });
    this.addBuckets();
    this.shelf = this.rand() < 0.5 ? [...SHELF] : [...SHELF].reverse();
    // Both teams get the same people in the same order.
    for (let i = 0; i < 60; i++) this.order.push(Math.floor(this.rand() * PEOPLE.length));
    const all: EventKind[] = ['leak', 'blackout', 'donation', 'flood', 'cat', 'grumpy'];
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [all[i], all[j]] = [all[j] as EventKind, all[i] as EventKind];
    }
    this.plan = all;
    this.next = { k: all[0] as EventKind, at: EVENT_FIRST };
  }

  private addBuckets() {
    for (const x of [590, 1010]) this.drop({ kind: 'bucket', x, y: 290, vx: 0, vy: 0 });
  }

  get left() {
    return Math.max(0, Math.min(ROUND, ROUND - this.t));
  }
  get rush() {
    return this.t > ROUND - RUSH;
  }
  get dark() {
    return this.event?.k === 'blackout';
  }
  get wet() {
    return this.event?.k === 'flood';
  }

  addPlayer(id: string, name: string, look: Look, team: Team, bot = false) {
    const mine = this.players.filter((p) => p.team === team).length;
    this.players.push({
      id,
      name,
      look,
      team,
      bot,
      x: mirrorX(team, 600 + (mine % 2) * 80),
      y: 360 + mine * 110,
      face: team === 0 ? 1 : -1,
      dx: team === 0 ? 1 : -1,
      dy: 0,
      moving: false,
      hold: null,
      bag: [],
      bagTeam: team,
      input: { ...NO_INPUT },
      last: { ...NO_INPUT },
      down: 0,
      stun: 0,
      dash: 0,
      dashCd: 0,
      charge: 0,
      slipCd: 0,
      kx: 0,
      ky: 0,
      gone: false,
      stats: { bags: 0, steals: 0, passes: 0, falls: 0, bumps: 0, points: 0 },
    });
  }

  setInput(id: string, input: Input) {
    const p = this.players.find((x) => x.id === id);
    if (p && !p.gone) p.input = input;
  }

  /** Puts a thing on the floor. */
  drop(o: { kind: Kind; x: number; y: number; vx: number; vy: number; bag?: Kind[]; tint?: Team }) {
    const it: Loose = { id: this.ids++, z: 0, fly: 0, flyAll: 0, age: 0, ...o };
    this.loose.push(it);
    // Keep the floor from filling up: the oldest plain thing goes first.
    if (this.loose.length > 44) {
      const i = this.loose.findIndex((l) => l.kind !== 'bag' && l.kind !== 'bucket' && !l.fly);
      if (i >= 0) this.loose.splice(i, 1);
    }
    return it;
  }
  /** A phone that left mid-round: its player stands still and drops what it held. */
  leave(id: string) {
    const p = this.players.find((x) => x.id === id);
    if (!p) return;
    this.letGo(p, 0, 0);
    p.gone = true;
    p.input = { ...NO_INPUT };
  }
  /** A phone that dropped out and came back. */
  back(id: string) {
    const p = this.players.find((x) => x.id === id);
    if (p) p.gone = false;
  }

  queueOf(team: Team) {
    return this.queue.filter((e) => e.team === team && e.state === 'wait');
  }

  shelfAt(x: number): Kind {
    const col = clamp(Math.floor((x - SHELF_X - 10) / SHELF_COL), 0, SHELF_N - 1);
    return this.shelf[col] as Kind;
  }
  /** Where to stand to take a thing off the shelf. */
  shelfSpot(kind: Kind): number | null {
    const i = this.shelf.indexOf(kind);
    return i < 0 ? null : shelfX(i);
  }
  nearShelf(p: Player) {
    return p.y < 312 && p.x > SHELF_X - 16 && p.x < SHELF_X + SHELF_W + 16;
  }

  private emit(e: Ev) {
    this.events.push(e);
  }
  private pop(x: number, y: number, text: string, tone: Tone = 'good') {
    this.emit({ k: 'pop', x, y, text, tone });
  }

  /** Puts down whatever a player holds, flung by (vx, vy). */
  private letGo(p: Player, vx: number, vy: number) {
    if (!p.hold) return;
    this.drop({
      kind: p.hold,
      x: p.x + p.dx * 10,
      y: p.y + 4,
      vx,
      vy,
      ...(p.hold === 'bag' ? { bag: p.bag, tint: p.bagTeam } : {}),
    });
    p.hold = null;
    p.bag = [];
    p.charge = 0;
  }
  private take(p: Player, kind: Kind, bag?: Kind[], tint?: Team) {
    p.hold = kind;
    p.bag = bag ?? [];
    p.bagTeam = tint ?? p.team;
    this.emit({ k: 'sfx', s: 'pick' });
  }

  private nearStations(p: Player) {
    return this.stations
      .map((s) => ({ s, d: rectDist(s, p.x, p.y) }))
      .filter((o) => o.d < REACH)
      .sort((a, b) => a.d - b.d)
      .map((o) => o.s);
  }
  private nearLoose(p: Player) {
    let best: Loose | null = null;
    let bd = 54;
    for (const l of this.loose) {
      if (l.fly) continue;
      const d = Math.hypot(l.x - p.x, l.y - p.y);
      if (d < bd) {
        bd = d;
        best = l;
      }
    }
    return best;
  }

  /** What A does right now for this player: take, put, lift a bag or hand it over. */
  private actA(p: Player): Act | null {
    const near = this.nearStations(p);
    if (p.hold) {
      const k = p.hold;
      for (const s of near) {
        if (s.kind === 'pack') {
          if (k === 'bag' && s.bag === null)
            return {
              label: 'วางถุงบนโต๊ะ',
              run: () => {
                s.bag = p.bag;
                s.wait = 0;
                p.hold = null;
                p.bag = [];
              },
            };
          if (k !== 'bag' && isWantable(k) && s.bag && s.bag.length < PACK_MAX)
            return {
              label: `ใส่${NAMES[k]}ลงถุง`,
              run: () => {
                s.bag?.push(k);
                p.hold = null;
                this.emit({ k: 'sfx', s: 'pick' });
              },
            };
          if (k !== 'bag' && s.bag && s.bag.length >= PACK_MAX) return { label: 'ถุงเต็มแล้ว', run: () => {} };
        }
        if (s.kind === 'water' && !s.items.length && k === 'bottle')
          return { label: 'วางขวดกรอกน้ำ', run: () => this.place(p, s) };
        if (s.kind === 'plug' && !s.items.length && k === 'powerbankLow')
          return { label: 'เสียบชาร์จ', run: () => this.place(p, s) };
      }
      if (k === 'bag' && inDeliver(p.team, p.x)) return { label: 'ส่งถุงให้ผู้อพยพ', run: () => this.deliver(p) };
      return { label: k === 'bag' ? 'วางถุงลงพื้น' : 'วางลงพื้น', run: () => this.letGo(p, p.dx * 60, p.dy * 60) };
    }
    // Something on the floor right at the feet comes first; a table next comes before one further off.
    const l = this.nearLoose(p);
    const ld = l ? Math.hypot(l.x - p.x, l.y - p.y) : Infinity;
    const pickLoose = l
      ? {
          label: `หยิบ${NAMES[l.kind]}`,
          run: () => {
            this.loose.splice(this.loose.indexOf(l), 1);
            this.take(p, l.kind, l.bag, l.tint);
          },
        }
      : null;
    if (pickLoose && ld < 30) return pickLoose;
    for (const s of near) {
      if (s.kind === 'pack' && s.bag?.length) {
        const bag = s.bag;
        const steal = s.team !== p.team;
        return {
          label: steal ? 'ฉกถุงอีกทีม!' : 'ยกถุง',
          run: () => {
            s.bag = null;
            s.wait = 1;
            this.take(p, 'bag', bag, s.team);
            if (steal) {
              p.stats.steals++;
              this.pop(p.x, p.y - 150, 'ฉก!', 'info');
            }
          },
        };
      }
      if (s.kind !== 'pack' && s.items.length) {
        const kind = s.items[0] as Kind;
        return {
          label: `หยิบ${NAMES[kind]}`,
          run: () => {
            s.items = [];
            s.t = 0;
            this.take(p, kind);
            if (s.team !== p.team && MADE[kind]) {
              p.stats.steals++;
              this.pop(p.x, p.y - 150, 'ฉก!', 'info');
            }
          },
        };
      }
    }
    if (pickLoose) return pickLoose;
    if (this.nearShelf(p)) {
      const k = this.shelfAt(p.x);
      return { label: `หยิบ${NAMES[k]}`, run: () => this.take(p, k) };
    }
    return null;
  }

  /** What B does: take the last thing back out of a bag on a table, or wind up a throw. */
  private actB(p: Player): { label: string; kind: 'out' | 'throw'; run?: () => void } | null {
    if (p.hold) return { label: 'ค้างไว้แล้วปล่อยเพื่อโยน', kind: 'throw' };
    const s = this.nearStations(p).find((x) => x.kind === 'pack' && x.bag?.length);
    if (s?.bag) {
      const bag = s.bag;
      const k = bag[bag.length - 1] as Kind;
      return {
        label: `เอา${NAMES[k]}ออกจากถุง`,
        kind: 'out',
        run: () => {
          bag.pop();
          this.take(p, k);
          if (s.team !== p.team) {
            p.stats.steals++;
            this.pop(p.x, p.y - 150, 'ฉก!', 'info');
          }
        },
      };
    }
    return null;
  }

  /**
   * Where a player should take what it holds: the tap for an empty bottle, the plug for a flat power
   * bank, a pack table whose bag is short of it, the counter for a bag someone is waiting for. With
   * empty hands, a bag that is ready to go. Null when there is nowhere useful.
   */
  guide(p: Player): Guide | null {
    const team = p.team;
    const mine = this.stations.filter((s) => s.team === team);
    const at = (s: Station, label: string): Guide => ({ x: s.x + s.w / 2, y: s.y + s.h / 2, label });
    const q = this.queueOf(team).sort((a, b) => a.patience - b.patience);
    const near = (list: Station[]) =>
      list.sort((a, b) => rectDist(a, p.x, p.y) - rectDist(b, p.x, p.y))[0] as Station | undefined;
    const k = p.hold;
    if (!k) {
      const ready = near(
        mine.filter((s) => s.kind === 'pack' && s.bag?.length && q.some((e) => covers(s.bag ?? [], e.wants))),
      );
      return ready ? at(ready, 'ถุงครบแล้ว ยกไปส่ง') : null;
    }
    if (k === 'bucket') {
      const d = this.puddles.find(
        (x) => x.drip && !this.loose.some((l) => l.kind === 'bucket' && Math.hypot(l.x - x.x, l.y - x.y) < 46),
      );
      return d ? { x: d.x, y: d.y, label: 'วางถังใต้จุดรั่ว' } : null;
    }
    if (k === 'bottle') {
      const s = mine.find((x) => x.kind === 'water');
      return s ? at(s, 'ไปจุดกรอกน้ำ') : null;
    }
    if (k === 'powerbankLow') {
      const s = mine.find((x) => x.kind === 'plug');
      return s ? at(s, 'ไปจุดชาร์จ') : null;
    }
    if (k === 'bag') {
      const e = q.find((x) => covers(p.bag, x.wants));
      if (e) return { x: mirrorX(team, 302), y: clamp(e.y, MIN_Y, MAX_Y), label: `ส่งให้${e.who.name}ที่เคาน์เตอร์` };
      const free = near(mine.filter((s) => s.kind === 'pack' && s.bag === null));
      return free ? at(free, 'ของยังไม่ครบ วางถุงคืนโต๊ะ') : null;
    }
    if (!isWantable(k)) return null;
    // The table whose bag, for someone in the queue, still lacks this.
    const packs = mine.filter((s) => s.kind === 'pack' && s.bag && s.bag.length < PACK_MAX);
    const needs = packs.filter((s) => q.some((e) => missing(s.bag ?? [], e.wants).includes(k)));
    const s = near(needs.length ? needs : packs);
    if (!s) return null;
    return at(s, needs.length ? `ใส่${NAMES[k]}ลงถุงที่โต๊ะแพ็ก` : 'ยังไม่มีใครขอ วางที่โต๊ะแพ็กไว้ก่อน');
  }

  private place(p: Player, s: Station) {
    if (!p.hold) return;
    s.items.push(p.hold);
    s.t = 0;
    p.hold = null;
    this.emit({ k: 'sfx', s: 'pick' });
  }

  private deliver(p: Player) {
    const bag = p.bag;
    const q = this.queueOf(p.team)
      .filter((e) => covers(bag, e.wants))
      .sort((a, b) => a.patience / a.max - b.patience / b.max);
    p.hold = null;
    p.bag = [];
    const e = q[0];
    if (!e) {
      this.score[p.team] -= WRONG;
      p.stats.points -= WRONG;
      this.pop(p.x, p.y - 150, `ของไม่ครบ −${WRONG}`, 'bad');
      this.emit({ k: 'sfx', s: 'miss' });
      return;
    }
    const fast = e.patience > (e.max * 2) / 3;
    const pts = (DELIVER + (fast ? FAST : 0)) * (e.double ? 2 : 1);
    this.score[p.team] += pts;
    p.stats.points += pts;
    p.stats.bags++;
    e.state = 'glad';
    e.t = 0;
    this.pop(mirrorX(p.team, 130), e.y - 150, `+${pts}${fast ? ' ทันใจ!' : ''}`);
    this.emit({ k: 'sfx', s: 'save' });
  }

  private throwIt(p: Player) {
    if (!p.hold) return;
    const c = clamp(p.charge / 0.8, 0, 1);
    const dist = 150 + c * 300;
    const T = 0.42 + c * 0.22;
    const it = this.drop({
      kind: p.hold,
      x: p.x + p.dx * 20,
      y: p.y,
      vx: (p.dx * dist) / T,
      vy: (p.dy * dist) / T,
      ...(p.hold === 'bag' ? { bag: p.bag, tint: p.bagTeam } : {}),
    });
    it.fly = T;
    it.flyAll = T;
    it.z = 60;
    it.by = p.id;
    p.hold = null;
    p.bag = [];
    p.charge = 0;
    this.emit({ k: 'sfx', s: 'throw' });
  }

  private fall(p: Player, secs: number, vx: number, vy: number) {
    if (p.down > 0) return;
    this.letGo(p, vx * 0.6, vy * 0.6);
    p.down = secs;
    p.kx = vx;
    p.ky = vy;
    p.dash = 0;
    p.stats.falls++;
  }

  status(id: string): Status | null {
    const p = this.players.find((x) => x.id === id);
    if (!p) return null;
    const playing = this.t >= 0 && !this.over;
    const a = playing && p.down <= 0 ? this.actA(p) : null;
    const b = playing && p.down <= 0 ? this.actB(p) : null;
    let event: string | null = null;
    if (this.event) event = `${EVENT_NAMES[this.event.k]} ${EVENT_HINTS[this.event.k]}`;
    else if (this.next && this.next.at - this.t <= WARN)
      event = `อีก ${Math.ceil(this.next.at - this.t)} วิ ${EVENT_NAMES[this.next.k]}`;
    else if (this.rush) event = 'โค้งสุดท้าย! ผู้อพยพมาถี่ขึ้น';
    return {
      phase: this.t < 0 ? 'count' : this.over ? 'end' : 'play',
      left: this.t < 0 ? Math.ceil(-this.t) : Math.ceil(this.left),
      team: p.team,
      hold: p.hold,
      bag: p.hold === 'bag' ? p.bag : [],
      a: a?.label ?? '',
      b: b?.label ?? '',
      go: playing ? (this.guide(p)?.label ?? '') : '',
      score: this.score,
      points: p.stats.points,
      down: p.down > 0 || p.stun > 0,
      charge: p.hold && p.input.b && b?.kind === 'throw' ? Math.round(clamp(p.charge / 0.8, 0, 1) * 10) / 10 : null,
      dash: p.dashCd > 0 ? Math.round((1 - p.dashCd / 1.5) * 10) / 10 : 1,
      event,
      wants: this.queueOf(p.team)
        .sort((x, y) => x.patience - y.patience)
        .slice(0, 3)
        .map((e) => e.wants),
    };
  }

  step(dt: number) {
    if (this.over) return;
    this.t += dt;
    for (const p of this.players) {
      if (this.t < 0) p.last = { ...p.input };
    }
    if (this.t < 0) return;
    if (this.t >= ROUND) {
      this.over = true;
      return;
    }
    this.runEvents(dt);
    this.runQueue(dt);
    this.runStations(dt);
    for (const p of this.players) this.runPlayer(p, dt);
    this.runLoose(dt);
    this.runCat(dt);
    for (const p of this.players) p.last = { ...p.input };
  }

  private runPlayer(p: Player, dt: number) {
    const inp = p.input;
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.slipCd = Math.max(0, p.slipCd - dt);
    if (p.down > 0 || p.stun > 0) {
      p.down = Math.max(0, p.down - dt);
      p.stun = Math.max(0, p.stun - dt);
      p.x += p.kx * dt;
      p.y += p.ky * dt;
      p.kx *= 0.9;
      p.ky *= 0.9;
      p.moving = false;
      p.charge = 0;
      if (p.down <= 0 && p.stun <= 0) p.slipCd = 1.4;
      this.collide(p);
      return;
    }
    const press = (k: 'a' | 'b' | 'c') => inp[k] && !p.last[k];
    const mag = Math.hypot(inp.x, inp.y);
    if (mag > 0.25) {
      p.dx = inp.x / mag;
      p.dy = inp.y / mag;
      if (Math.abs(inp.x) > 0.2) p.face = inp.x > 0 ? 1 : -1;
    }
    // Dash.
    if (press('c') && p.dashCd <= 0) {
      p.dash = 0.2;
      p.dashCd = 1.5;
      this.emit({ k: 'sfx', s: 'boing' });
    }
    let speed = (p.hold === 'bag' ? BAG_SPEED : SPEED) * Math.min(1, mag);
    if (this.wet && p.y > 620) speed *= 0.5;
    let vx = mag > 0.25 ? (inp.x / Math.max(1, mag)) * speed : 0;
    let vy = mag > 0.25 ? (inp.y / Math.max(1, mag)) * speed : 0;
    if (p.dash > 0) {
      p.dash -= dt;
      vx = p.dx * SPEED * 3.2;
      vy = p.dy * SPEED * 3.2;
      for (const o of this.players) {
        if (o === p || o.team === p.team || o.down > 0 || o.gone) continue;
        if (Math.hypot(o.x - p.x, o.y - p.y) < 40) {
          this.fall(o, 0.9, p.dx * 420, p.dy * 420);
          p.stats.bumps++;
          p.dash = 0;
          this.pop(o.x, o.y - 150, 'โป๊ก!', 'bad');
          this.emit({ k: 'sfx', s: 'hit' });
        }
      }
    }
    p.moving = Math.hypot(vx, vy) > 20;
    p.x += vx * dt;
    p.y += vy * dt;
    this.collide(p);

    // Puddles trip anyone running through them.
    if (p.moving && p.slipCd <= 0 && p.dash <= 0)
      for (const d of this.puddles)
        if (d.r > 26 && ((p.x - d.x) / d.r) ** 2 + ((p.y - d.y) / (d.r * 0.45)) ** 2 < 1) {
          this.fall(p, 0.8, p.dx * 240, p.dy * 240);
          this.pop(p.x, p.y - 150, 'ลื่น!', 'bad');
          this.emit({ k: 'sfx', s: 'slip' });
          break;
        }
    if (p.down > 0) return;

    if (press('a')) this.actA(p)?.run();
    const b = this.actB(p);
    if (press('b') && b?.kind === 'out') b.run?.();
    else if (p.hold && inp.b && b?.kind === 'throw') p.charge += dt;
    else if (p.hold && p.last.b && !inp.b && p.charge > 0) this.throwIt(p);
    else p.charge = 0;
  }

  /** Keeps a player inside the room and out of the tables. */
  private collide(p: Player) {
    for (const s of this.stations) {
      const nx = clamp(p.x, s.x, s.x + s.w);
      const ny = clamp(p.y, s.y, s.y + s.h);
      const dx = p.x - nx;
      const dy = p.y - ny;
      const d = Math.hypot(dx, dy);
      if (d >= R) continue;
      if (d > 0.01) {
        p.x = nx + (dx / d) * R;
        p.y = ny + (dy / d) * R;
      } else {
        // Inside: out by the nearest side.
        const out = [p.x - s.x, s.x + s.w - p.x, p.y - s.y, s.y + s.h - p.y];
        const m = Math.min(...out);
        if (m === out[0]) p.x = s.x - R;
        else if (m === out[1]) p.x = s.x + s.w + R;
        else if (m === out[2]) p.y = s.y - R;
        else p.y = s.y + s.h + R;
      }
    }
    p.x = clamp(p.x, MIN_X, MAX_X);
    p.y = clamp(p.y, MIN_Y, MAX_Y);
  }

  private runLoose(dt: number) {
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i] as Loose;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      if (l.fly > 0) {
        l.fly -= dt;
        const s = 1 - Math.max(0, l.fly) / l.flyAll;
        l.z = 30 + 110 * 4 * s * (1 - s) - 30 * s;
        const by = this.players.find((p) => p.id === l.by);
        for (const p of this.players) {
          if (p.id === l.by || p.down > 0 || p.gone || Math.hypot(p.x - l.x, p.y - l.y) > 46) continue;
          const mate = by && by.team === p.team;
          if (!p.hold) {
            this.loose.splice(i, 1);
            this.take(p, l.kind, l.bag, l.tint);
            if (mate && by) {
              by.stats.passes++;
              this.pop(p.x, p.y - 150, 'รับได้!');
            } else if (by) {
              p.stats.steals++;
              this.pop(p.x, p.y - 150, 'ดักได้!', 'info');
            }
            break;
          }
          if (!mate) {
            p.stun = 0.6;
            this.letGo(p, l.vx * 0.2, l.vy * 0.2);
            this.pop(p.x, p.y - 150, 'โดน!', 'bad');
            this.emit({ k: 'sfx', s: 'hit' });
            l.vx *= 0.2;
            l.vy *= 0.2;
            l.fly = 0;
            break;
          }
        }
        if (l.fly <= 0) {
          l.fly = 0;
          l.z = 0;
          l.vx *= 0.25;
          l.vy *= 0.25;
        }
      } else {
        // Things left lying about are tidied away; buckets stay for the leaks.
        l.age += dt;
        if (l.kind !== 'bucket' && l.age > (l.kind === 'bag' ? BAG_LIFE : LOOSE_LIFE)) {
          this.loose.splice(i, 1);
          continue;
        }
        const f = Math.exp(-6 * dt);
        l.vx *= f;
        l.vy *= f;
        // Water on the floor carries things along.
        if (this.wet && l.y > 620) {
          l.vx += Math.sin(this.t * 0.7 + l.id) * 40 * dt;
          l.vy += Math.cos(this.t * 0.5 + l.id) * 14 * dt;
        }
      }
      if (l.x < MIN_X || l.x > MAX_X) l.vx = -l.vx * 0.4;
      if (l.y < MIN_Y || l.y > MAX_Y) l.vy = -l.vy * 0.4;
      l.x = clamp(l.x, MIN_X, MAX_X);
      l.y = clamp(l.y, MIN_Y, MAX_Y);
      if (!l.fly)
        for (const s of this.stations)
          if (rectDist(s, l.x, l.y) < 1) {
            // A thing landing on a table rolls off its front.
            l.y = s.y + s.h + 12 > MAX_Y ? s.y - 12 : s.y + s.h + 12;
          }
    }
  }

  private runStations(dt: number) {
    for (const s of this.stations) {
      if (s.kind === 'pack' && s.bag === null) {
        s.wait -= dt;
        if (s.wait <= 0) s.bag = [];
      }
      if (s.kind === 'water' && s.items[0] === 'bottle') {
        s.t += dt;
        if (s.t >= WATER_T) {
          s.items = ['water'];
          s.t = 0;
          this.emit({ k: 'sfx', s: 'splash' });
        }
      }
      if (s.kind === 'plug' && s.items[0] === 'powerbankLow' && !this.dark) {
        s.t += dt;
        if (s.t >= PLUG_T) {
          s.items = ['powerbank'];
          s.t = 0;
        }
      }
    }
  }

  private runQueue(dt: number) {
    for (const team of [0, 1] as Team[]) {
      this.spawnAt[team] = (this.spawnAt[team] as number) - dt;
      const q = this.queueOf(team);
      if ((this.spawnAt[team] as number) <= 0 && q.length < QUEUE) {
        const n = this.spawned[team] as number;
        this.spawned[team] = n + 1;
        const who = PEOPLE[this.order[n % this.order.length] as number] as Kindof;
        this.addEvacuee(team, who, false);
        this.spawnAt[team] = this.rush ? 5 : n < 1 ? 4 : 9;
      }
    }
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const e = this.queue[i] as Evacuee;
      e.t += dt;
      if (e.state !== 'wait') {
        if (e.t > 1.6) this.queue.splice(i, 1);
        continue;
      }
      const at = this.queueOf(e.team).indexOf(e);
      const y = QUEUE_Y[Math.min(at, QUEUE_Y.length - 1)] as number;
      e.y += (y - e.y) * Math.min(1, dt * 5);
      e.patience -= dt;
      if (e.patience <= 0) {
        e.state = 'cross';
        e.t = 0;
        this.score[e.team] -= WALKOFF;
        this.pop(mirrorX(e.team, 130), e.y - 150, `รอนานไป −${WALKOFF}`, 'bad');
        this.emit({ k: 'sfx', s: 'miss' });
      }
    }
  }

  private addEvacuee(team: Team, who: Kindof, double: boolean) {
    const e: Evacuee = {
      id: this.ids++,
      team,
      who,
      wants: [...who.wants],
      patience: who.patience,
      max: who.patience,
      double,
      state: 'wait',
      t: 0,
      y: double ? (QUEUE_Y[0] as number) - 40 : 920,
    };
    if (double) this.queue.unshift(e);
    else this.queue.push(e);
  }

  private runEvents(dt: number) {
    if (this.event) {
      this.event.left -= dt;
      if (this.event.left <= 0) this.endEvent(this.event.k);
    }
    if (this.next && this.t >= this.next.at) {
      const k = this.next.k;
      const i = this.plan.indexOf(k);
      const after = this.plan[i + 1];
      const at = this.next.at + EVENT_GAP;
      this.next = after && at < ROUND - 8 ? { k: after, at } : null;
      this.startEvent(k);
    }
    // Leaks drip into puddles that grow, unless a bucket stands under them; then they dry slowly.
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const d = this.puddles[i] as Puddle;
      const caught = this.loose.some((l) => l.kind === 'bucket' && !l.fly && Math.hypot(l.x - d.x, l.y - d.y) < 46);
      if (d.drip && !caught) d.r = Math.min(110, d.r + 4.5 * dt);
      else d.r -= (caught ? 6 : 3) * dt;
      if (d.r <= 0) this.puddles.splice(i, 1);
    }
  }

  private startEvent(k: EventKind) {
    this.event = { k, left: EVENT_LEN[k] };
    this.emit({ k: 'toast', text: `${EVENT_NAMES[k]} ${EVENT_HINTS[k]}` });
    if (k === 'leak') {
      for (let i = 0; i < 3; i++)
        this.puddles.push({
          x: 560 + i * 240 + (this.rand() - 0.5) * 80,
          y: 380 + this.rand() * 380,
          r: 20,
          drip: true,
        });
      this.emit({ k: 'sfx', s: 'splash' });
    }
    if (k === 'donation') {
      const rare: Kind[] = ['powerbank', 'water', 'medicine', 'milk', 'water', 'noodle', 'powerbank', 'milk'];
      rare.forEach((kind, i) => {
        this.drop({
          kind,
          x: 800 + Math.cos(i * 0.8) * 30,
          y: 560,
          vx: Math.cos((i / rare.length) * Math.PI * 2) * 420,
          vy: Math.sin((i / rare.length) * Math.PI * 2) * 300,
        });
      });
      this.emit({ k: 'sfx', s: 'boing' });
    }
    if (k === 'cat') {
      const bags = this.stations.filter((s) => s.kind === 'pack' && s.bag?.length);
      const target = bags.length ? (bags[Math.floor(this.rand() * bags.length)] as Station).id : null;
      this.cat = { x: 800, y: 262, vx: 0, vy: 0, item: null, t: EVENT_LEN.cat, turn: 0, target, face: 1 };
      this.emit({ k: 'sfx', s: 'cluck' });
    }
    if (k === 'grumpy') {
      this.addEvacuee(0, GRUMPY, true);
      this.addEvacuee(1, GRUMPY, true);
    }
  }

  private endEvent(k: EventKind) {
    this.event = null;
    if (k === 'leak') for (const d of this.puddles) d.drip = false;
    if (k === 'cat' && this.cat) {
      if (this.cat.item) this.pop(this.cat.x, this.cat.y - 60, 'แมวหนีไปพร้อมของ!', 'bad');
      this.cat = null;
    }
  }

  private runCat(dt: number) {
    const c = this.cat;
    if (!c) return;
    const goal = c.target ? this.stations.find((s) => s.id === c.target) : null;
    if (goal && !c.item) {
      const gx = goal.x + goal.w / 2;
      const gy = goal.y + goal.h + 14;
      const d = Math.hypot(gx - c.x, gy - c.y);
      if (d < 20) {
        if (goal.bag?.length) {
          c.item = goal.bag.splice(Math.floor(this.rand() * goal.bag.length), 1)[0] ?? null;
          this.pop(c.x, c.y - 60, 'แมวคาบของไป!', 'bad');
          this.emit({ k: 'sfx', s: 'cluck' });
        }
        c.target = null;
      } else {
        c.vx = ((gx - c.x) / d) * 330;
        c.vy = ((gy - c.y) / d) * 330;
      }
    } else {
      c.turn -= dt;
      if (c.turn <= 0) {
        const a = this.rand() * Math.PI * 2;
        c.vx = Math.cos(a) * 250;
        c.vy = Math.sin(a) * 170;
        c.turn = 0.5 + this.rand() * 0.6;
      }
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.x < MIN_X + 20 || c.x > MAX_X - 20) c.vx = -c.vx;
    if (c.y < MIN_Y + 10 || c.y > MAX_Y - 10) c.vy = -c.vy;
    c.x = clamp(c.x, MIN_X + 20, MAX_X - 20);
    c.y = clamp(c.y, MIN_Y + 10, MAX_Y - 10);
    if (Math.abs(c.vx) > 10) c.face = c.vx > 0 ? 1 : -1;
    for (const p of this.players) {
      if (p.down > 0 || p.gone || Math.hypot(p.x - c.x, p.y - c.y) > 44) continue;
      this.score[p.team] += CAT_PTS;
      p.stats.points += CAT_PTS;
      this.pop(c.x, c.y - 80, `จับแมวได้ +${CAT_PTS}`);
      this.emit({ k: 'sfx', s: 'cluck' });
      if (c.item) {
        if (!p.hold) this.take(p, c.item);
        else this.drop({ kind: c.item, x: c.x, y: c.y, vx: 0, vy: 0 });
      }
      this.cat = null;
      if (this.event?.k === 'cat') this.event = null;
      return;
    }
  }

  winner(): Team | -1 {
    return this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1;
  }

  results(): Result[] {
    const list: Result[] = this.players.map((p) => ({
      id: p.id,
      name: p.name,
      look: p.look,
      team: p.team,
      points: p.stats.points,
      stats: p.stats,
      award: null,
    }));
    const give = (award: Award, k: keyof Stats) => {
      const best = list.filter((r) => !r.award && r.stats[k] > 0).sort((a, b) => b.stats[k] - a.stats[k])[0];
      if (best) best.award = award;
    };
    give('hero', 'bags');
    give('thief', 'steals');
    give('pass', 'passes');
    give('slip', 'falls');
    return list.sort((a, b) => b.points - a.points);
  }
}
