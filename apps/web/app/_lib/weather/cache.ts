import 'server-only';

/** What one source gave us: the data (maybe the last good copy), when it was fetched, and whether it failed. */
export interface Feed<T> {
  data: T | null;
  /** When `data` was fetched (ms since epoch), or null if we never got any. */
  at: number | null;
  /** The latest try failed; `data` is an older copy (or null). */
  failed: boolean;
  /** Not configured (no key), so we never asked. */
  off?: boolean;
}

interface Slot {
  data: unknown;
  at: number;
  /** A fetch in flight, so a burst of visitors makes one request. */
  pending?: Promise<void>;
  failedAt?: number;
}

const slots = new Map<string, Slot>();

/**
 * Keeps each source's answer in memory for `ttlMs`, so visitors never hit the agencies directly and we stay
 * well under their limits. Some answers are megabytes (ThaiWater's rain list), too big for Next's fetch cache.
 * When a refresh fails, the last good copy is served and marked `failed`.
 */
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<Feed<T>> {
  const now = Date.now();
  let slot = slots.get(key);
  const fresh = slot && slot.at > 0 && now - slot.at < ttlMs;
  // After a failure, wait a minute before trying again.
  const resting = slot?.failedAt && now - slot.failedAt < 60_000;

  if (!fresh && !resting) {
    if (!slot) {
      slot = { data: null, at: 0 };
      slots.set(key, slot);
    }
    const s = slot;
    s.pending ??= load()
      .then((data) => {
        s.data = data;
        s.at = Date.now();
        s.failedAt = undefined;
      })
      .catch((e: unknown) => {
        s.failedAt = Date.now();
        console.warn(`[weather] ${key} failed:`, e instanceof Error ? e.message : e);
      })
      .finally(() => {
        s.pending = undefined;
      });
    await s.pending;
  }

  const s = slots.get(key);
  if (!s || s.at === 0) return { data: null, at: null, failed: true };
  return { data: s.data as T, at: s.at, failed: Boolean(s.failedAt) };
}

/**
 * fetch with a timeout and a plain error on a bad status. No `cache` option: Next's default does not
 * keep the answer, and unlike `no-store` it lets /weather be rebuilt on a timer and served from the CDN.
 */
export async function get(url: string, init: RequestInit = {}, timeoutMs = 12_000): Promise<Response> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res;
}
