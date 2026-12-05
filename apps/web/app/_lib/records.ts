'use client';

import { useSyncExternalStore } from 'react';
import type { ArcadeId } from './games';

/** The best score of each arcade level, kept in the player's own browser as `rising.0:2150,rising.1:900`. */
const KEY = 'jlp-arcade-best';
/** Used when the browser refuses storage. */
let memory = '';
const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const parse = (saved: string) =>
  new Map(
    saved.split(',').flatMap((x) => {
      const [id, score] = x.split(':');
      return id && score ? [[id, Number(score)] as const] : [];
    }),
  );

/** Keeps the score if it beats the old one. */
export function saveRecord(id: ArcadeId, level: number, score: number) {
  const all = parse(read());
  const key = `${id}.${level}`;
  if (score <= (all.get(key) ?? 0)) return;
  all.set(key, score);
  memory = [...all].map((x) => x.join(':')).join(',');
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    // Kept in `memory` instead.
  }
  for (const fn of listeners) fn();
}

/** The best score of each level. 0: not finished yet. */
export function useRecords(id: ArcadeId) {
  const all = parse(useSyncExternalStore(subscribe, read, () => ''));
  return [0, 1, 2].map((level) => all.get(`${id}.${level}`) ?? 0);
}
