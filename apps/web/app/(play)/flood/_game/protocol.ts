import type { Hl } from './highlight';
import type { Look } from './look';
import type { Input, Result, Status } from './sim';

/**
 * What the big screen and the phones say to each other.
 *
 * Lobby channel `flood-<code>` (everyone): phones say `hello` until the big screen answers `welcome`;
 * the big screen says `room` when the phase changes and every few seconds.
 * Player channel `flood-<code>-<pid>` (one phone + the big screen): the phone sends `in` when a button
 * changes; the big screen sends `st` when that player's status changes, and `res` at the end.
 */

export const MAX_PLAYERS = 8;

export interface Hello {
  pid: string;
  name: string;
  look: Look;
}
export interface Welcome {
  pid: string;
  ok: boolean;
  why?: string;
  /** The player's colour on the big screen, by their place in the lobby. */
  color?: string;
}
export type RoomPhase = 'lobby' | 'play' | 'over';
export interface Room {
  phase: RoomPhase;
  n: number;
}
export type InMsg = Input & { s: number };
/** `rdy` tells the phone the big screen has heard it is ready, so it can stop saying so. */
export type StMsg = Status & { rdy: boolean };
export interface ResMsg {
  me: Result;
  top: { name: string; score: number; color: string }[];
  /** Three safety tips, the first about what happened to this player. */
  tips: string[];
  /** Only on the phone of the player whose save is the highlight: what it needs to make the video. */
  hl?: Hl;
}

export const isPid = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{6,16}$/.test(v);

export function cleanInput(v: unknown): Input | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  return { l: o.l === true, r: o.r === true, j: o.j === true, u: o.u === true, d: o.d === true };
}

export const newPid = () => Math.random().toString(36).slice(2, 12).padEnd(8, '0');
export const newCode = () => String(100000 + Math.floor(Math.random() * 900000));

/** A safety tip for the end of the round. Not yet checked with any agency. */
/** Safety tips for after the round. Each one is short enough to read on a phone in a few seconds. */
export const TIPS = {
  high: 'น้ำมาให้ขึ้นที่สูงก่อน อย่าลุยน้ำที่ไหลเชี่ยว น้ำลึกแค่ระดับข้อเท้าก็พัดคนล้มได้',
  elders: 'ผู้สูงอายุ เด็ก คนป่วย และผู้พิการต้องออกก่อน ในเกมโยนคุณยายได้ แต่ชีวิตจริงต้องประคองพาเดินหรือรอเรือ',
  holes: 'น้ำขุ่นซ่อนหลุมและฝาท่อที่เปิดอยู่ ถ้าต้องเดินในน้ำ ใช้ไม้ยาวจิ้มทางข้างหน้าก่อนก้าว',
  rumor: 'ตอนน้ำท่วมอย่าแชร์ข่าวที่ยังไม่แน่ใจ ดูประกาศจากหน่วยงานในพื้นที่ก่อน ข่าวลือทำให้คนหนีผิดทาง',
  bag: 'เตรียมกระเป๋าฉุกเฉินไว้ใกล้ประตู มีไฟฉาย ยา น้ำดื่ม นกหวีด และเอกสารสำคัญใส่ถุงกันน้ำ',
  power: 'ตัดไฟที่เบรกเกอร์ก่อนน้ำเข้าบ้าน อย่าแตะปลั๊กตอนตัวเปียก และอยู่ห่างเสาไฟกับสายไฟที่ตกในน้ำ',
  car: 'อย่าขับรถผ่านน้ำที่ไหล น้ำลึกระดับเข่าก็พัดรถเล็กลอยได้ ถ้ารถดับกลางน้ำให้ออกไปที่สูง',
  call: 'โทร 1784 สายด่วนนิรภัย เมื่อต้องการความช่วยเหลือ และ 1669 เมื่อมีคนเจ็บป่วยฉุกเฉิน',
  animals: 'งู ตะขาบ และแมงป่องหนีน้ำเข้าบ้านได้ ดูให้ดีก่อนหยิบของในมุมมืดหรือกองผ้า',
  wash: 'หลังลุยน้ำให้ล้างเท้าด้วยสบู่และเช็ดให้แห้ง ถ้ามีแผลอย่าแช่น้ำ เพื่อป้องกันโรคฉี่หนูและน้ำกัดเท้า',
  meet: 'ตกลงจุดนัดพบกับคนในบ้านไว้ก่อน และจดเบอร์โทรสำคัญไว้ในกระดาษ เผื่อโทรศัพท์แบตหมด',
  lift: 'ยกของมีค่า ยา และเอกสารขึ้นชั้นบนก่อนน้ำมา จอดรถไว้ที่สูงตั้งแต่ได้ยินประกาศเตือน',
} as const;
export type TipKey = keyof typeof TIPS;

/** Ones that matter for anyone, in the order a host would most like them read. */
const GENERAL: TipKey[] = ['high', 'power', 'call', 'bag', 'car', 'animals', 'wash', 'meet', 'lift', 'holes'];

/**
 * Three tips for one player: first the ones about what happened to them this round, then general ones,
 * started at a different place for each player so a room of phones does not all show the same three.
 */
export function tipsFor(stats: Result['stats'], seed: number): string[] {
  const keys: TipKey[] = [];
  if (stats.caught) keys.push('high');
  if (stats.elders || stats.misses) keys.push('elders');
  if (stats.slips) keys.push('holes');
  if (stats.pranks >= 3) keys.push('rumor');
  for (let i = 0; keys.length < 3 && i < GENERAL.length; i++) {
    const k = GENERAL[(seed * 3 + i) % GENERAL.length] as TipKey;
    if (!keys.includes(k)) keys.push(k);
  }
  return keys.slice(0, 3).map((k) => TIPS[k]);
}

/** Three general tips for the big screen after a round, a different set each round. */
export function roomTips(round: number): string[] {
  return [0, 1, 2].map((i) => TIPS[GENERAL[(round * 3 + i) % GENERAL.length] as TipKey]);
}

/** The room's shared channel, and one channel per phone with only the big screen on it. */
export const lobbyName = (code: string) => `flood-${code}`;
export const playerName = (code: string, pid: string) => `flood-${code}-${pid}`;
