'use server';

import { gameRounds, getDb, type RoundPlayer } from '@jamlongpai/db';
import { hit } from '../../_lib/auth/rate-limit';
import { getCurrentUser } from '../../_lib/auth/session';
import { MAX_PLAYERS } from './_game/protocol';

export interface RoundIn {
  people: number;
  bots: number;
  seconds: number;
  results: RoundPlayer[];
  highlight: string | null;
}

const int = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : min;
const str = (v: unknown, max: number) => (typeof v === 'string' ? [...v.trim()].slice(0, max).join('') : '');
const COLOR = /^#[0-9a-f]{6}$/i;

/**
 * Saves a finished round of น้ำมา! under the host's account. The big screen calls it once per round;
 * a failure only means the round is not kept, so it never throws at the game.
 */
export async function saveFloodRound(input: RoundIn): Promise<{ ok: boolean }> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false };
    // A round lasts 90 seconds; more than a few a minute is not a real game.
    if (await hit(`flood-round:${me.id}`, 6, 60)) return { ok: false };
    const list = Array.isArray(input?.results) ? input.results.slice(0, MAX_PLAYERS) : [];
    if (!list.length) return { ok: false };
    const results: RoundPlayer[] = list.map((r, i) => {
      const stats: Record<string, number> = {};
      if (r?.stats && typeof r.stats === 'object')
        for (const [k, v] of Object.entries(r.stats).slice(0, 12))
          if (/^[a-z]{1,16}$/i.test(k)) stats[k] = int(v, 0, 10_000);
      return {
        place: i + 1,
        name: str(r?.name, 10) || 'ผู้เล่น',
        score: int(r?.score, 0, 100_000),
        color: typeof r?.color === 'string' && COLOR.test(r.color) ? r.color : '#f4f1ea',
        bot: r?.bot === true,
        survived: r?.survived === true,
        stats,
      };
    });
    await getDb()
      .insert(gameRounds)
      .values({
        game: 'flood',
        hostId: me.id,
        people: int(input.people, 0, MAX_PLAYERS),
        bots: int(input.bots, 0, MAX_PLAYERS),
        seconds: int(input.seconds, 0, 600),
        results,
        highlight: str(input.highlight, 10) || null,
      });
    return { ok: true };
  } catch (e) {
    console.error('saveFloodRound', e);
    return { ok: false };
  }
}
