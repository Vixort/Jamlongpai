'use server';

import { gameRounds, getDb, type RoundPlayer } from '@jamlongpai/db';
import { hit } from '../../_lib/auth/rate-limit';
import { getCurrentUser } from '../../_lib/auth/session';
import { MAX_PLAYERS } from './_game/protocol';

export interface EvacRoundIn {
  people: number;
  bots: number;
  seconds: number;
  results: RoundPlayer[];
  /** The two teams' scores, orange first. */
  score: [number, number];
}

const int = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : min;
const str = (v: unknown, max: number) => (typeof v === 'string' ? [...v.trim()].slice(0, max).join('') : '');
const COLOR = /^#[0-9a-f]{6}$/i;

/**
 * Saves a finished round of ศูนย์อพยพป่วน! under the host's account. A failure only means the round
 * is not kept, so it never throws at the game.
 */
export async function saveEvacRound(input: EvacRoundIn): Promise<{ ok: boolean }> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false };
    // A round lasts two and a half minutes; more than a few a minute is not a real game.
    if (await hit(`evac-round:${me.id}`, 4, 60)) return { ok: false };
    const list = Array.isArray(input?.results) ? input.results.slice(0, MAX_PLAYERS) : [];
    if (!list.length) return { ok: false };
    const score = Array.isArray(input.score) ? input.score : [0, 0];
    const results: RoundPlayer[] = list.map((r, i) => {
      const stats: Record<string, number> = {};
      if (r?.stats && typeof r.stats === 'object')
        for (const [k, v] of Object.entries(r.stats).slice(0, 12))
          if (/^[a-z]{1,16}$/i.test(k)) stats[k] = int(v, -10_000, 10_000);
      stats.orange = int(score[0], -100_000, 100_000);
      stats.blue = int(score[1], -100_000, 100_000);
      return {
        place: i + 1,
        name: str(r?.name, 10) || 'ผู้เล่น',
        score: int(r?.score, -100_000, 100_000),
        color: typeof r?.color === 'string' && COLOR.test(r.color) ? r.color : '#f4f1ea',
        bot: r?.bot === true,
        // On the winning team.
        survived: r?.survived === true,
        stats,
      };
    });
    await getDb()
      .insert(gameRounds)
      .values({
        game: 'evac',
        hostId: me.id,
        people: int(input.people, 0, MAX_PLAYERS),
        bots: int(input.bots, 0, MAX_PLAYERS),
        seconds: int(input.seconds, 0, 600),
        results,
        highlight: null,
      });
    return { ok: true };
  } catch (e) {
    console.error('saveEvacRound', e);
    return { ok: false };
  }
}
