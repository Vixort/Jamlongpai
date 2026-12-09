import type { Look } from '../../flood/_game/look';
import { type ItemId, itemAt, itemIndex } from './items';
import { isMapId, type MapId } from './maps';
import { type Award, type DriverInput, PULL_SYNC, type RallySim, type Result, type ThrowerInput } from './sim';
import { at } from './track';

/**
 * What the big screen and the phones say to each other in ซิ่งกู้ภัย!.
 *
 * Lobby channel `rally-<code>` (everyone): phones say `hello` until welcomed, `ping` every few seconds,
 * `role` to swap seats with their partner, `bye` on leaving; the big screen says `room`.
 * Player channel `rally-<code>-<pid>` (one phone + the big screen): `st` (who you are, which course),
 * `sig` (setting up a direct WebRTC link), `in` (controls, only while there is no direct link),
 * `snap` (the race, slowly, only while there is no direct link), `rd` and `res`.
 * Over the direct link: the big screen sends the race 20 times a second, the phone sends its controls.
 */

export const MAX_TEAMS = 8;
export const MAX_PLAYERS = MAX_TEAMS * 2;

export type Role = 'driver' | 'thrower';
export const ROLE_NAMES: Record<Role, string> = { driver: 'คนขับ', thrower: 'คนโยนห่วง' };

export interface Hello {
  pid: string;
  name: string;
  look: Look;
}
export interface Welcome {
  pid: string;
  ok: boolean;
  why?: string;
}
export type RoomPhase = 'lobby' | 'play' | 'over';
export interface Room {
  phase: RoomPhase;
  map: MapId;
  /** Each team: [driver name, thrower name] ('' = empty seat). */
  teams: [string, string][];
  /** Each phone's team and role by pid. */
  seat: Record<string, [number, Role]>;
}

export interface StMsg {
  phase: 'play' | 'end';
  map: MapId;
  seed: number;
  team: number;
  role: Role;
  /** Team names [driver, thrower] for every boat, by team index. */
  teams: [string, string][];
  rdy: boolean;
}

export interface ResMsg {
  me: Result;
  results: Result[];
  names: [string, string][];
  awards: Award[];
  tips: string[];
}

export const isPid = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{6,16}$/.test(v);
export const isRole = (v: unknown): v is Role => v === 'driver' || v === 'thrower';

const num = (v: unknown, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;
const cnt = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) % 1_000_000 : 0);

/** Driver controls on the wire: [st×100, drift, brake, nitro#, item#, trick#, pull#]. */
export type DriverWire = [number, 0 | 1, 0 | 1, number, number, number, number];
/** Thrower controls on the wire: [item#, throw#, side, ahead, out, reel, grandma, pull#]. */
export type ThrowerWire = [number, number, -1 | 1, number, number, 0 | 1, number, number];

export const driverWire = (d: DriverInput): DriverWire => [
  Math.round(d.st * 100),
  d.dr ? 1 : 0,
  d.br ? 1 : 0,
  d.n,
  d.i,
  d.tr,
  d.pl,
];
export const throwerWire = (t: ThrowerInput): ThrowerWire => [
  t.i,
  t.th[0],
  t.th[1],
  Math.round(t.th[2] * 10) / 10,
  Math.round(t.th[3] * 10) / 10,
  t.re ? 1 : 0,
  t.th[4],
  t.pl,
];
export function cleanDriver(v: unknown): DriverInput | null {
  if (!Array.isArray(v) || v.length !== 7) return null;
  return {
    st: num(v[0], -100, 100) / 100,
    dr: v[1] === 1,
    br: v[2] === 1,
    n: cnt(v[3]),
    i: cnt(v[4]),
    tr: cnt(v[5]),
    pl: cnt(v[6]),
  };
}
export function cleanThrower(v: unknown): ThrowerInput | null {
  if (!Array.isArray(v) || v.length !== 8) return null;
  return {
    i: cnt(v[0]),
    th: [cnt(v[1]), v[2] === -1 ? -1 : 1, num(v[3], -8, 30), num(v[4], 3, 18), Math.round(num(v[6], -1, 999))],
    re: v[5] === 1,
    pl: cnt(v[7]),
  };
}

// ——— the race as seen from outside ———

/** One boat: x, z, heading, height, drawn yaw (spins), drift side, drift level, speed, deck, cap, flags. */
export type BoatWire = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];
export const F_NITRO = 1;
export const F_BOOST = 2;
export const F_SHIELD = 4;
export const F_PROP = 8;
export const F_STUN = 16;
export const F_MANGO = 32;
export const F_MEGA = 64;
export const F_DONE = 128;
export const F_SPIN = 256;
/** In a narrow shortcut: the chase camera comes in close under the roof. */
export const F_CUT = 512;

export interface BoatView {
  x: number;
  z: number;
  h: number;
  /** Height above the ground (in the air), and the ground's height and the nose's pitch there. */
  y: number;
  gy: number;
  pt: number;
  yaw: number;
  drift: number;
  lv: number;
  spd: number;
  deck: number;
  cap: number;
  f: number;
}
/** A grandma who is not where the course put her: [id, state 1 rope 3 float 4 drone, x, y, z]. */
export type LooseWire = [number, number, number, number, number];
export interface View {
  t: number;
  boats: BoatView[];
  /** Grandmas no longer on their roof. */
  gone: number[];
  loose: LooseWire[];
  /** Rope: [team, grandma id]. */
  ropes: [number, number][];
  /** Ring in the air: [from x, from z, to x, to z, 0..1, big]. */
  rings: [number, number, number, number, number, 0 | 1][];
  /** Big wave: [x, z, heading]. */
  waves: [number, number, number][];
  anchors: [number, number][];
  /** Boxes that have been taken and are not back yet. */
  off: number[];
}
/** The heads-up numbers for one team. */
export interface Hud {
  rank: number;
  n: number;
  deck: number;
  cap: number;
  ch: number;
  nitro: number;
  d: number;
  ti: number;
  big: number;
  toast: string;
  fog: number;
  rev: number;
  place: number;
  lv: number;
  wrong: number;
  rope: number;
  /** 1 while the driver's / the thrower's last good pull still counts for pulling together. */
  pd: number;
  pt: number;
  spd: number;
  s: number;
  len: number;
  /** Seconds since the start (negative during the countdown). */
  t: number;
  shield: number;
  mango: number;
  mega: number;
  prop: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const r1 = (v: number) => Math.round(v * 10) / 10;
const GSTATE = { roof: 0, rope: 1, deck: 2, float: 3, drone: 4 } as const;

export function viewOf(sim: RallySim): View {
  const LV = [0.7, 1.5, 2.4];
  const boats = sim.boats.map((b) => {
    let f = 0;
    if (b.nitro > 0) f |= F_NITRO;
    if (b.boost > 0) f |= F_BOOST;
    if (b.shield > 0) f |= F_SHIELD;
    if (b.prop > 0) f |= F_PROP;
    if (b.stun > 0) f |= F_STUN;
    if (b.mango > 0) f |= F_MANGO;
    if (b.mega > 0) f |= F_MEGA;
    if (b.place > 0) f |= F_DONE;
    if (b.spin > 0) f |= F_SPIN;
    if (b.sc >= 0) f |= F_CUT;
    let lv = 0;
    if (b.drift !== 0) for (const v of LV) if (b.charge >= v) lv++;
    return {
      x: b.x,
      z: b.z,
      h: b.h,
      y: b.y,
      gy: b.gy,
      pt: b.pt,
      yaw: b.h,
      drift: b.drift,
      lv,
      spd: b.spd,
      deck: b.deck.length,
      cap: b.cap,
      f,
    };
  });
  const gone: number[] = [];
  const loose: LooseWire[] = [];
  for (const g of sim.grandmas) {
    if (g.st === 'roof') continue;
    gone.push(g.id);
    if (g.st !== 'deck') loose.push([g.id, GSTATE[g.st], g.x, g.y, g.z]);
  }
  return {
    t: sim.t,
    boats,
    gone,
    loose,
    ropes: sim.ropes.map((r) => [r.team, r.g]),
    rings: sim.rings.map((r) => [r.fx, r.fz, r.tx, r.tz, 1 - r.t / 0.55, r.big ? 1 : 0]),
    waves: sim.waves.map((w) => {
      const p = at(sim.track, w.s, w.lat);
      return [p.x, p.z, p.h];
    }),
    anchors: sim.anchors.map((a) => [a.x, a.z]),
    off: sim.boxT.flatMap((t, i) => (t > 0 ? [i] : [])),
  };
}

export function hudOf(sim: RallySim, team: number): Hud | null {
  const b = sim.boats[team];
  if (!b) return null;
  const rope = sim.ropes.find((r) => r.team === team);
  const g = rope ? sim.grandmas[rope.g] : undefined;
  let lv = 0;
  if (b.drift !== 0) for (const v of [0.7, 1.5, 2.4]) if (b.charge >= v) lv++;
  return {
    rank: sim.rank(b),
    n: sim.boats.length,
    deck: b.deck.length,
    cap: b.cap,
    ch: r1(b.charges),
    nitro: r1(b.nitro),
    d: itemIndex(b.dItem),
    ti: itemIndex(b.tItem),
    big: b.bigRing,
    toast: b.toastT > 0 ? b.toast : '',
    fog: r1(b.fog),
    rev: r1(b.rev),
    place: b.place,
    lv,
    wrong: b.wrong > 0.8 ? 1 : 0,
    rope: g ? r1(Math.hypot(g.x - b.x, g.z - b.z)) : 0,
    pd: b.pullD > sim.t - PULL_SYNC ? 1 : 0,
    pt: b.pullT > sim.t - PULL_SYNC ? 1 : 0,
    spd: Math.round(b.spd * 3.6),
    s: Math.round(b.s),
    len: Math.round(sim.track.finish),
    t: r1(sim.t),
    shield: r1(b.shield),
    mango: r1(b.mango),
    mega: r1(b.mega),
    prop: r1(b.prop),
  };
}

/** Rounded and flattened, for the wire. */
export function packView(v: View) {
  return {
    t: r2(v.t),
    b: v.boats.map(
      (b): BoatWire => [
        r2(b.x),
        r2(b.z),
        r2(b.h),
        r2(b.y),
        r2(b.yaw),
        b.drift,
        b.lv,
        r1(b.spd),
        b.deck,
        b.cap,
        b.f,
        r2(b.gy),
        r2(b.pt),
      ],
    ),
    g: v.gone,
    l: v.loose.map((l) => [l[0], l[1], r2(l[2]), r2(l[3]), r2(l[4])]),
    r: v.ropes,
    i: v.rings.map((x) => [r2(x[0]), r2(x[1]), r2(x[2]), r2(x[3]), r2(x[4]), x[5]]),
    w: v.waves.map((x) => [r2(x[0]), r2(x[1]), r2(x[2])]),
    a: v.anchors.map((x) => [r2(x[0]), r2(x[1])]),
    o: v.off,
  };
}
export type PackedView = ReturnType<typeof packView>;

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const nums = (v: unknown, n: number) => {
  const a = arr(v);
  if (a.length !== n) return null;
  const out: number[] = [];
  for (const x of a) {
    if (typeof x !== 'number' || !Number.isFinite(x)) return null;
    out.push(x);
  }
  return out;
};

export function unpackView(p: unknown): View | null {
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>;
  if (typeof o.t !== 'number') return null;
  const boats: BoatView[] = [];
  for (const raw of arr(o.b).slice(0, MAX_TEAMS)) {
    const b = nums(raw, 13);
    if (!b) return null;
    boats.push({
      x: b[0]!,
      z: b[1]!,
      h: b[2]!,
      y: b[3]!,
      yaw: b[4]!,
      drift: b[5]!,
      lv: b[6]!,
      spd: b[7]!,
      deck: b[8]!,
      cap: b[9]!,
      f: b[10]!,
      gy: b[11]!,
      pt: b[12]!,
    });
  }
  const list = <T>(v: unknown, n: number, max: number) =>
    arr(v)
      .slice(0, max)
      .map((x) => nums(x, n))
      .filter((x): x is number[] => !!x) as unknown as T[];
  return {
    t: o.t,
    boats,
    gone: arr(o.g)
      .filter((x): x is number => typeof x === 'number')
      .slice(0, 200),
    loose: list<LooseWire>(o.l, 5, 200),
    ropes: list<[number, number]>(o.r, 2, 16),
    rings: list<View['rings'][number]>(o.i, 6, 32),
    waves: list<[number, number, number]>(o.w, 3, 16),
    anchors: list<[number, number]>(o.a, 2, 32),
    off: arr(o.o)
      .filter((x): x is number => typeof x === 'number')
      .slice(0, 100),
  };
}

export function cleanHud(v: unknown): Hud | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const n = (k: string) => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : 0);
  return {
    rank: n('rank'),
    n: n('n'),
    deck: n('deck'),
    cap: n('cap'),
    ch: n('ch'),
    nitro: n('nitro'),
    d: n('d'),
    ti: n('ti'),
    big: n('big'),
    toast: typeof o.toast === 'string' ? o.toast.slice(0, 60) : '',
    fog: n('fog'),
    rev: n('rev'),
    place: n('place'),
    lv: n('lv'),
    wrong: n('wrong'),
    rope: n('rope'),
    pd: n('pd'),
    pt: n('pt'),
    spd: n('spd'),
    s: n('s'),
    len: n('len'),
    t: n('t'),
    shield: n('shield'),
    mango: n('mango'),
    mega: n('mega'),
    prop: n('prop'),
  };
}
export const hudItem = (i: number): ItemId | null => itemAt(i);

export function cleanSt(v: unknown): StMsg | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!isMapId(o.map) || !isRole(o.role)) return null;
  const teams = arr(o.teams)
    .slice(0, MAX_TEAMS)
    .map((t) => {
      const a = arr(t);
      return [String(a[0] ?? '').slice(0, 16), String(a[1] ?? '').slice(0, 16)] as [string, string];
    });
  return {
    phase: o.phase === 'end' ? 'end' : 'play',
    map: o.map,
    seed: Math.floor(Number(o.seed) || 1),
    team: Math.max(0, Math.min(MAX_TEAMS - 1, Math.floor(Number(o.team) || 0))),
    role: o.role,
    teams,
    rdy: o.rdy === true,
  };
}

/** Safety tips after the round. Not yet checked with any agency. */
export const TIPS = [
  'น้ำท่วมสูงแค่ระดับเข่าก็พัดคนล้มได้ อย่าเดินลุยน้ำไหลแรง',
  'ถ้าติดอยู่บนหลังคา โบกผ้าสีสด เป่านกหวีด หรือใช้ไฟฉายส่งสัญญาณ',
  'ขึ้นเรือกู้ภัยให้นั่งนิ่ง ๆ กลางลำ อย่าลุกยืนหรือโน้มตัวออกนอกเรือ',
  'จำเบอร์สายด่วนสาธารณภัย 1784 และแจ้งตำแหน่งบ้านให้ชัด',
  'ผู้สูงอายุในบ้าน ควรมีคนรับผิดชอบพาออกก่อนน้ำมาถึง',
  'ห่วงชูชีพโยนให้ตกเลยตัวคนเล็กน้อย แล้วค่อยดึงเข้ามาหาเขา',
  'ถ้าได้ยินประกาศเตือน ให้ย้ายผู้สูงอายุและยาประจำตัวขึ้นที่สูงทันที',
];
export const tipsFor = (seed: number) => [0, 1, 2].map((i) => TIPS[(seed * 3 + i) % TIPS.length] as string);

export const newPid = () => Math.random().toString(36).slice(2, 12).padEnd(8, '0');
export const newCode = () => String(100000 + Math.floor(Math.random() * 900000));
export const lobbyName = (code: string) => `rally-${code}`;
export const playerName = (code: string, pid: string) => `rally-${code}-${pid}`;
