import type { Look } from './look';
import type { Moment, Result } from './sim';
import { BULL, SAVE } from './sim';

/** Everything the 3D highlight needs about one save. Travels to the featured player's phone. */
export interface Hl {
  pid: string;
  name: string;
  look: Look;
  color: string;
  rank: number;
  bull: boolean;
  air: boolean;
  late: boolean;
  dir: 1 | -1;
  /** Points the save was worth. */
  pts: number;
  /** The throw's id, to find the frozen frame on the big screen. */
  id: number;
}

/** How exciting a save is: a throw at a truck already pulling away beats a jump shot, which beats a bullseye. */
export const worth = (m: Moment) =>
  (m.late ? 400 : 0) + (m.air ? 250 : 0) + (m.bull ? 150 : 0) + m.far * 0.3 + m.flight * 40;

/**
 * The save shown before the results: the best one by 1st or 2nd place, or anyone's throw onto a
 * truck that was already driving off. Null when nobody saved anyone.
 */
export function pickHighlight(moments: Moment[], results: Result[]): Hl | null {
  let best: { m: Moment; r: Result; w: number } | null = null;
  for (const m of moments) {
    const r = results.find((x) => x.id === m.by);
    if (!r || (r.rank > 2 && !m.late)) continue;
    const w = worth(m) + (r.rank === 1 ? 20 : 0);
    if (!best || w > best.w) best = { m, r, w };
  }
  if (!best) return null;
  const { m, r } = best;
  return {
    pid: r.id,
    name: r.name,
    look: r.look,
    color: r.color,
    rank: r.rank,
    bull: m.bull,
    air: m.air,
    late: m.late,
    dir: m.dir,
    pts: SAVE + (m.bull ? BULL : 0),
    id: m.id,
  };
}
