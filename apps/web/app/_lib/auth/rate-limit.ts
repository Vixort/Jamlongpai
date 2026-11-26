import 'server-only';

/**
 * A small fixed-window counter kept in this server's memory, to slow down password guessing and
 * mass sign-ups. Enough for one server; a second server or a restart starts from zero, so move it to
 * the database or Redis before running more than one instance.
 */
interface Window {
  count: number;
  resetAt: number;
}

const g = globalThis as unknown as { __jlpRate?: Map<string, Window> };
if (!g.__jlpRate) g.__jlpRate = new Map();
const buckets = g.__jlpRate;

/** Counts one hit on `key`. Returns the seconds to wait if it is over `limit` in `windowSec`, else 0. */
export function hit(key: string, limit: number, windowSec: number): number {
  const now = Date.now();
  let w = buckets.get(key);
  if (!w || w.resetAt <= now) {
    w = { count: 0, resetAt: now + windowSec * 1000 };
    buckets.set(key, w);
  }
  w.count += 1;
  if (buckets.size > 10_000) sweep(now);
  return w.count > limit ? Math.ceil((w.resetAt - now) / 1000) : 0;
}

/** Whether `key` is already over `limit`, without counting. */
export function blocked(key: string, limit: number): number {
  const w = buckets.get(key);
  if (!w || w.resetAt <= Date.now()) return 0;
  return w.count >= limit ? Math.ceil((w.resetAt - Date.now()) / 1000) : 0;
}

export function clear(key: string) {
  buckets.delete(key);
}

function sweep(now: number) {
  for (const [k, w] of buckets) if (w.resetAt <= now) buckets.delete(k);
}

export function waitText(sec: number): string {
  return sec >= 60 ? `${Math.ceil(sec / 60)} นาที` : `${sec} วินาที`;
}
