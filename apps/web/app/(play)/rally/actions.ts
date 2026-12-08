'use server';

import { gameRounds, getDb, type RoundPlayer } from '@jamlongpai/db';
import { hit } from '../../_lib/auth/rate-limit';
import { getCurrentUser } from '../../_lib/auth/session';
import { isMapId } from './_game/maps';
import { MAX_PLAYERS, MAX_TEAMS } from './_game/protocol';

export interface RallyRoundIn {
  map: string;
  people: number;
  bots: number;
  seconds: number;
  /** One entry per team, best place first. */
  results: {
    name: string;
    score: number;
    color: string;
    bot: boolean;
    finished: boolean;
    stats: Record<string, number>;
  }[];
}

const int = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : min;
const str = (v: unknown, max: number) => (typeof v === 'string' ? [...v.trim()].slice(0, max).join('') : '');
const COLOR = /^#[0-9a-f]{6}$/i;

/** Saves a finished round of ซิ่งกู้ภัย! under the host's account. A failure only means it is not kept. */
export async function saveRallyRound(input: RallyRoundIn): Promise<{ ok: boolean }> {
  try {
    const me = await getCurrentUser();
    if (!me) return { ok: false };
    if (await hit(`rally-round:${me.id}`, 4, 60)) return { ok: false };
    const list = Array.isArray(input?.results) ? input.results.slice(0, MAX_TEAMS) : [];
    if (!list.length) return { ok: false };
    const map = isMapId(input.map) ? input.map : 'flood';
    const results: RoundPlayer[] = list.map((r, i) => {
      const stats: Record<string, number> = {};
      if (r?.stats && typeof r.stats === 'object')
        for (const [k, v] of Object.entries(r.stats).slice(0, 12))
          if (/^[a-z]{1,16}$/i.test(k)) stats[k] = int(v, -10_000, 10_000);
      stats.map = map === 'flood' ? 0 : 1;
      return {
        place: i + 1,
        name: str(r?.name, 24) || 'ทีม',
        score: int(r?.score, -100_000, 100_000),
        color: typeof r?.color === 'string' && COLOR.test(r.color) ? r.color : '#f4f1ea',
        bot: r?.bot === true,
        // Reached the evacuation centre in time.
        survived: r?.finished === true,
        stats,
      };
    });
    await getDb()
      .insert(gameRounds)
      .values({
        game: 'rally',
        hostId: me.id,
        people: int(input.people, 0, MAX_PLAYERS),
        bots: int(input.bots, 0, MAX_PLAYERS),
        seconds: int(input.seconds, 0, 600),
        results,
        highlight: null,
      });
    return { ok: true };
  } catch (e) {
    console.error('saveRallyRound', e);
    return { ok: false };
  }
}
