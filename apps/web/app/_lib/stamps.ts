'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useMe } from '../_components/site/useMe';

/**
 * The stamps of the signed-in person, kept on their account (`/api/stamps`). Someone signed out can
 * still play everything, but earns no stamps: their bag stays empty until they sign in.
 */
interface Bag {
  /** `undefined` while asking. */
  signedIn: boolean | undefined;
  /** id → date (`2026-12-04`), oldest first. */
  have: Map<string, string>;
}

const EMPTY: Bag = { signedIn: undefined, have: new Map() };
let bag: Bag = EMPTY;
/** The signed-in username the bag was asked for, so a different sign-in asks again. */
let askedFor: string | null | undefined;
const listeners = new Set<() => void>();

function set(next: Bag) {
  bag = next;
  for (const fn of listeners) fn();
}

function fromServer(j: { signedIn: boolean; stamps: { id: string; date: string }[] }): Bag {
  return { signedIn: j.signedIn, have: new Map(j.stamps.map((s) => [s.id, s.date])) };
}

function load(user: string | null) {
  askedFor = user;
  if (user === null) return set({ signedIn: false, have: new Map() });
  fetch('/api/stamps', { cache: 'no-store' })
    .then((r) => r.json())
    .then((j) => askedFor === user && set(fromServer(j)))
    .catch(() => askedFor === user && set({ signedIn: true, have: new Map() }));
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Puts a stamp in the bag, if someone is signed in. Signed out, nothing happens. */
export function earnStamp(id: string) {
  if (bag.signedIn === false || bag.have.has(id)) return;
  fetch('/api/stamps', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  })
    .then((r) => (r.status === 400 ? null : r.json()))
    .then((j) => j && set(fromServer(j)))
    .catch(() => {});
}

/** The bag, and whether anyone is signed in to keep it. */
export function useStampBag(): Bag {
  const me = useMe();
  const user = me === undefined ? undefined : (me?.username ?? null);
  useEffect(() => {
    if (user !== undefined && user !== askedFor) load(user);
  }, [user]);
  return useSyncExternalStore(
    subscribe,
    () => bag,
    () => EMPTY,
  );
}

/** The earned stamps: id → date (`2026-12-04`), oldest first. Empty when signed out. */
export function useStamps(): Map<string, string> {
  return useStampBag().have;
}

/** "4 ธ.ค. 69" */
export const stampDate = (date: string) =>
  new Date(`${date}T00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
