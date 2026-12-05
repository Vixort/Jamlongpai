'use client';

import { useSyncExternalStore } from 'react';

/**
 * The stamps a visitor has earned, kept in their own browser: no account needed to play.
 * Saved as `id:date` pairs, e.g. `rumor:2026-12-04,home-dindaeng:2026-12-05`.
 */
const KEY = 'jlp-stamp-bag';
/** Used when the browser refuses storage (a private window), so the stamps at least last the visit. */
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
  window.addEventListener('storage', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', fn);
  };
}

const parse = (saved: string) =>
  new Map(saved.split(',').flatMap((x) => (x ? [x.split(':') as [string, string]] : [])));

/** Keeps the date it was first earned. */
export function earnStamp(id: string) {
  const saved = read();
  if (parse(saved).has(id)) return;
  const today = new Date().toLocaleDateString('en-CA');
  memory = `${saved && `${saved},`}${id}:${today}`;
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    // Kept in `memory` instead.
  }
  for (const fn of listeners) fn();
}

/** The earned stamps: id → date (`2026-12-04`), oldest first. */
export function useStamps(): Map<string, string> {
  return parse(useSyncExternalStore(subscribe, read, () => ''));
}

/** "4 ธ.ค. 69" */
export const stampDate = (date: string) =>
  new Date(`${date}T00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
