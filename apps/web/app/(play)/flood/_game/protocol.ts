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
  tip: string;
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
export const TIPS = [
  'เวลาน้ำมา ให้ขึ้นที่สูงก่อน และอย่าเดินลุยน้ำที่ไหลเชี่ยว',
  'ผู้สูงอายุและเด็กต้องได้รับความช่วยเหลือก่อน ช่วยกันพาไปที่ปลอดภัย',
  'เตรียมกระเป๋าฉุกเฉินไว้ใกล้ประตู มีไฟฉาย ยา น้ำดื่ม และเอกสารสำคัญ',
  'ตัดไฟที่เบรกเกอร์ก่อนน้ำเข้าบ้าน และอย่าแตะปลั๊กตอนตัวเปียก',
  'ติดตามประกาศเตือนภัยจากหน่วยงานในพื้นที่ และโทรแจ้ง 1784 เมื่อต้องการความช่วยเหลือ',
];

/** The room's shared channel, and one channel per phone with only the big screen on it. */
export const lobbyName = (code: string) => `flood-${code}`;
export const playerName = (code: string, pid: string) => `flood-${code}-${pid}`;
