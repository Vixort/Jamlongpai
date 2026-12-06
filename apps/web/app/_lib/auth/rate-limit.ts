import 'server-only';
import { getDb } from '@jamlongpai/db';
import { sql } from 'drizzle-orm';
import { headers } from 'next/headers';

/**
 * Fixed-window request limits, to slow down password guessing, mass sign-ups and request floods.
 *
 * The count that matters lives in Postgres (`rate_hit`, migration 0008), so every Netlify function
 * instance shares it. A copy is also kept in this instance's memory: it can only count lower than the
 * shared one, so when it already says "too many" the database is not asked at all, and a flood stops
 * costing queries. If the database cannot be reached, the memory copy alone decides.
 */
interface Window {
  count: number;
  resetAt: number;
}

const g = globalThis as unknown as { __jlpRate?: Map<string, Window> };
if (!g.__jlpRate) g.__jlpRate = new Map();
const buckets = g.__jlpRate;

/** Counts one hit on `key`. Resolves to the seconds to wait if it is over `limit` in `windowSec`, else 0. */
export async function hit(key: string, limit: number, windowSec: number): Promise<number> {
  const local = localHit(key, limit, windowSec);
  if (local) return local;
  try {
    const db = getDb();
    const rows = await db.execute<{ wait: number }>(sql`select rate_hit(${key}, ${limit}, ${windowSec}) as wait`);
    // Now and then, drop windows that ended long ago. The longest window is an hour.
    if (Math.random() < 0.01)
      void db.execute(sql`delete from rate_hits where window_start < now() - interval '1 day'`).catch(() => {});
    return Number(rows[0]?.wait) || 0;
  } catch (e) {
    console.warn('[rate-limit] shared counter unavailable:', e instanceof Error ? e.message : e);
    return 0;
  }
}

/** Whether `key` is already at `limit` in its `windowSec` window, without counting. */
export async function blocked(key: string, limit: number, windowSec: number): Promise<number> {
  const w = buckets.get(key);
  if (w && w.resetAt > Date.now() && w.count >= limit) return Math.ceil((w.resetAt - Date.now()) / 1000);
  try {
    const rows = await getDb().execute<{ wait: number }>(sql`
      select greatest(1, ceil(extract(epoch from window_start + make_interval(secs => ${windowSec}) - now())))::int as wait
      from rate_hits
      where key = ${key} and count >= ${limit} and window_start + make_interval(secs => ${windowSec}) > now()`);
    return Number(rows[0]?.wait) || 0;
  } catch {
    return 0;
  }
}

/** Forgets the count on `key` (after a good sign-in). */
export async function clear(key: string) {
  buckets.delete(key);
  await getDb()
    .execute(sql`delete from rate_hits where key = ${key}`)
    .catch(() => {});
}

function localHit(key: string, limit: number, windowSec: number): number {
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

function sweep(now: number) {
  for (const [k, w] of buckets) if (w.resetAt <= now) buckets.delete(k);
}

/**
 * The visitor's address. On Netlify `x-nf-client-connection-ip` is set by Netlify itself; the first
 * entry of `x-forwarded-for` is whatever the client sent, so it is only a fallback for local runs.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get('x-nf-client-connection-ip') ||
    h.get('x-real-ip') ||
    h.get('x-forwarded-for')?.split(',').at(-1)?.trim() ||
    'local'
  );
}

export function clientIpFrom(req: Request): string {
  const h = req.headers;
  return (
    h.get('x-nf-client-connection-ip') ||
    h.get('x-real-ip') ||
    h.get('x-forwarded-for')?.split(',').at(-1)?.trim() ||
    'local'
  );
}

export function waitText(sec: number): string {
  return sec >= 60 ? `${Math.ceil(sec / 60)} นาที` : `${sec} วินาที`;
}
