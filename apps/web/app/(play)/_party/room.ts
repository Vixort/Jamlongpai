/**
 * What every multiplayer game shares: a 6-digit room code, and one channel per room, `room-<code>`,
 * where a phone asks "who is here?" before it knows which game the room plays. The big screen answers
 * with its game, phase and players; after that the phone talks on the game's own channels.
 */
import type { Realtime } from './realtime';

export type GameId = 'flood' | 'evac' | 'rally';
export type RoomPhase = 'lobby' | 'play' | 'over';

export interface Here {
  game: GameId;
  phase: RoomPhase;
  /** Up to 8 names of the players in the room, people and bots. */
  names: string[];
  n: number;
}

export const GAME_IDS: readonly GameId[] = ['flood', 'evac', 'rally'];
export const isCode = (v: string) => /^\d{6}$/.test(v);
export const roomName = (code: string) => `room-${code}`;
/** "482913" → "482 913", as the big screen shows it. */
export const spaced = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;

export function cleanHere(v: unknown): Here | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!GAME_IDS.includes(o.game as GameId)) return null;
  if (o.phase !== 'lobby' && o.phase !== 'play' && o.phase !== 'over') return null;
  const names = Array.isArray(o.names)
    ? o.names
        .filter((x): x is string => typeof x === 'string')
        .slice(0, 8)
        .map((x) => x.slice(0, 16))
    : [];
  return { game: o.game as GameId, phase: o.phase, names, n: Math.max(0, Math.min(99, Number(o.n) || 0)) };
}

/** For a big screen: answers every "who" on the room's channel with what `now()` says. */
export function answerWho(rt: Realtime, code: string, now: () => Here) {
  const ch = rt.channel(roomName(code), (event) => {
    if (event === 'who') ch.send('here', now());
  });
  return ch;
}
