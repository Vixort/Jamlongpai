import type { Look } from '../../flood/_game/look';
import type { Award, Input, Result, Status, Team } from './sim';
import type { Kind } from './supplies';

/**
 * What the big screen and the phones say to each other in ศูนย์อพยพป่วน!.
 *
 * Lobby channel `evac-<code>` (everyone): phones say `hello` until the big screen answers `welcome`
 * with their team, and `team` to change sides while the room waits; the big screen says `room` with the
 * phase and both teams' names when anything changes and every few seconds.
 * Player channel `evac-<code>-<pid>` (one phone + the big screen): the phone sends `in` when the stick
 * or a button changes and `rd` once its buttons are open; the big screen sends `st` and, at the end, `res`.
 */

export const MAX_PLAYERS = 8;
export const MAX_TEAM = 4;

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
  n: number;
  /** Names on each side, bots included, and each phone's side by pid. */
  teams: [string[], string[]];
  side: Record<string, Team>;
}
/** The stick as whole numbers −100..100, so a message only goes out when it really moved. */
export interface InMsg {
  x: number;
  y: number;
  a: boolean;
  b: boolean;
  c: boolean;
  s: number;
}
export type StMsg = Status & { rdy: boolean };
export interface ResMsg {
  me: Result;
  win: Team | -1;
  score: [number, number];
  award: Award | null;
  tips: { kind: Kind; text: string }[];
}

export const isPid = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{6,16}$/.test(v);
export const isTeam = (v: unknown): v is Team => v === 0 || v === 1;

const axis = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-100, Math.min(100, v)) / 100 : 0);
export function cleanInput(v: unknown): Input | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  return { x: axis(o.x), y: axis(o.y), a: o.a === true, b: o.b === true, c: o.c === true };
}

/** Safety tips for after the round, each with the thing it is about. Not yet checked with any agency. */
export const TIPS: { kind: Kind; text: string }[] = [
  { kind: 'medicine', text: 'แยกยาประจำตัวของคนในบ้านใส่ถุงไว้ หยิบได้ทันที' },
  { kind: 'docs', text: 'ใส่บัตรประชาชนและเอกสารสำคัญในซองกันน้ำ' },
  { kind: 'flashlightOn', text: 'ลองเปิดไฟฉายและเปลี่ยนถ่านสำรองก่อนหน้าฝน' },
  { kind: 'water', text: 'เก็บน้ำดื่มไว้อย่างน้อยคนละ 3 ลิตรต่อวัน พอสำหรับ 3 วัน' },
  { kind: 'powerbank', text: 'ชาร์จโทรศัพท์และพาวเวอร์แบงก์ให้เต็มเมื่อได้ยินประกาศเตือน' },
  { kind: 'whistle', text: 'พกนกหวีดไว้ เป่าเรียกคนช่วยได้ไกลกว่าตะโกนและไม่เปลืองแรง' },
  { kind: 'milk', text: 'บ้านที่มีเด็กเล็ก เตรียมนมผง ผ้าอ้อม และขวดนมสำรองไว้ในถุงเดียวกัน' },
  { kind: 'catfood', text: 'อย่าลืมสัตว์เลี้ยง เตรียมอาหาร สายจูง และกรงไว้พาไปศูนย์อพยพด้วย' },
  { kind: 'raincoat', text: 'เสื้อกันฝนกับรองเท้าหุ้มส้นช่วยกันของมีคมใต้น้ำและกันหนาว' },
];

/** Three tips, started at a different place for each player so the phones in a room differ. */
export const tipsFor = (seed: number) =>
  [0, 1, 2].map((i) => TIPS[(seed * 3 + i) % TIPS.length] as (typeof TIPS)[number]);

export const newPid = () => Math.random().toString(36).slice(2, 12).padEnd(8, '0');
export const newCode = () => String(100000 + Math.floor(Math.random() * 900000));
export const lobbyName = (code: string) => `evac-${code}`;
export const playerName = (code: string, pid: string) => `evac-${code}-${pid}`;
