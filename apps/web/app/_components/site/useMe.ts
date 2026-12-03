'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

export interface Me {
  username: string;
  displayName: string | null;
  role: string;
}

/** `undefined` while asking, `null` when signed out. */
export type MeState = Me | null | undefined;

// Shared by every header and drawer on the page, so one navigation asks once.
let last: { path: string; p: Promise<Me | null> } | undefined;
let known: MeState;

function ask(path: string): Promise<Me | null> {
  if (last?.path !== path)
    last = {
      path,
      p: fetch('/api/me', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { user: null }))
        .then((j: { user: Me | null }) => (known = j.user))
        .catch(() => (known = null)),
    };
  return last.p;
}

/** Shows everyone as signed out at once (on sign-out), before the server has answered. */
export function forgetMe() {
  known = null;
  last = undefined;
  window.dispatchEvent(new Event('jlp:signed-out'));
}

/** Asks again at once, after the person changes their own name. */
export function refreshMe() {
  last = undefined;
  window.dispatchEvent(new Event('jlp:me-changed'));
}

/** The signed-in person. Asked again on each page change, so signing in or out shows straight away. */
export function useMe(): MeState {
  const pathname = usePathname();
  const [me, setMe] = useState<MeState>(known);
  useEffect(() => {
    let live = true;
    ask(pathname).then((m) => live && setMe(m));
    const out = () => setMe(null);
    const changed = () => void ask(pathname).then((m) => live && setMe(m));
    window.addEventListener('jlp:me-changed', changed);
    window.addEventListener('jlp:signed-out', out);
    return () => {
      live = false;
      window.removeEventListener('jlp:me-changed', changed);
      window.removeEventListener('jlp:signed-out', out);
    };
  }, [pathname]);
  return me;
}
