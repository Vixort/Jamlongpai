import type { Look } from '../look';
import type { Moment, Result } from '../sim';
import { BULL, SAVE } from '../sim';

/**
 * The Play of the Game. It always goes to 1st place, and is not found in the round: it is one of
 * four ready-made scenes, taken in turn from a shuffled bag. This file has no three.js, so the game can import it.
 */
export const SCENES = [1, 2, 3, 4] as const;
export type SceneId = (typeof SCENES)[number];

/** Everything a scene needs about the winner. */
export interface Hl {
  pid: string;
  name: string;
  look: Look;
  color: string;
  rank: number;
  /** Which of the four scenes plays. */
  scene: SceneId;
  /** About the winner's best save, which the first scene replays. All false when they made none. */
  bull: boolean;
  air: boolean;
  late: boolean;
  dir: 1 | -1;
  /** Points the save was worth. */
  pts: number;
  /** The throw's id, to find the frozen frame on the big screen; −1 when there is none. */
  id: number;
}

/** How exciting a save is: a throw at a truck already pulling away beats a jump shot, which beats a bullseye. */
export const worth = (m: Moment) =>
  (m.late ? 400 : 0) + (m.air ? 250 : 0) + (m.bull ? 150 : 0) + m.far * 0.3 + m.flight * 40;

export const isScene = (v: unknown): v is SceneId => SCENES.includes(Number(v) as SceneId);

const BAG = 'flood-potg-bag';
let memBag: SceneId[] = [];

/**
 * The next scene, drawn from a shuffled bag so every scene plays once before any repeats (a plain
 * random draw kept showing the same one). The bag lives in localStorage so it carries over reloads.
 */
export function nextScene(): SceneId {
  let bag = memBag;
  try {
    const saved = JSON.parse(localStorage.getItem(BAG) ?? '[]');
    if (Array.isArray(saved)) bag = saved.filter(isScene);
  } catch {}
  if (!bag.length) {
    bag = [...SCENES];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j] as SceneId, bag[i] as SceneId];
    }
  }
  const [next, ...rest] = bag as [SceneId, ...SceneId[]];
  memBag = rest;
  try {
    localStorage.setItem(BAG, JSON.stringify(rest));
  } catch {}
  return next;
}

/** The winner's Play of the Game, in the next scene from the bag unless one is asked for. Null with no players. */
export function pickPotg(moments: Moment[], results: Result[], scene?: SceneId): Hl | null {
  const r = results.find((x) => x.rank === 1) ?? results[0];
  if (!r) return null;
  let m: Moment | undefined;
  for (const x of moments) if (x.by === r.id && (!m || worth(x) > worth(m))) m = x;
  return {
    pid: r.id,
    name: r.name,
    look: r.look,
    color: r.color,
    rank: r.rank,
    scene: scene ?? nextScene(),
    bull: m?.bull ?? false,
    air: m?.air ?? false,
    late: m?.late ?? false,
    dir: m?.dir ?? 1,
    pts: SAVE + (m?.bull ? BULL : 0),
    id: m?.id ?? -1,
  };
}
