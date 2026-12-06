/**
 * A very small client for Supabase Realtime Broadcast, spoken straight over a WebSocket (the Phoenix
 * protocol, version 1.0.0), so the game needs no extra package. It only does what the game uses:
 * join public channels, send broadcasts, receive them, keep the line alive and reconnect.
 *
 * Free plan limits (checked 2026-12-06): 100 messages a second for the whole project, 2 million a
 * month; a broadcast counts once sent plus once for every client that receives it. So each phone gets
 * its own channel with only the big screen on it, and nothing is sent unless it changed.
 */

type Handler = (event: string, payload: unknown) => void;

interface Joined {
  topic: string;
  joinRef: string;
  on: Handler;
  ready: boolean;
  onReady?: () => void;
}

export type NetState = 'connecting' | 'open' | 'closed';

export class Realtime {
  private ws: WebSocket | null = null;
  private ref = 0;
  private channels = new Map<string, Joined>();
  private beat: ReturnType<typeof setInterval> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private tries = 0;
  private closed = false;
  state: NetState = 'connecting';
  onState?: (s: NetState) => void;

  constructor(
    private readonly url: string,
    private readonly key: string,
  ) {
    this.open();
  }

  static fromEnv() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return null;
    return new Realtime(url, key);
  }

  private open() {
    const ws = new WebSocket(
      `${this.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(this.key)}&vsn=1.0.0`,
    );
    this.ws = ws;
    this.set('connecting');
    ws.onopen = () => {
      this.tries = 0;
      this.set('open');
      for (const ch of this.channels.values()) this.join(ch);
      this.beat = setInterval(() => this.push('phoenix', 'heartbeat', {}), 25_000);
    };
    ws.onmessage = (m) => {
      let msg: { topic?: string; event?: string; payload?: Record<string, unknown>; ref?: string | null };
      try {
        msg = JSON.parse(String(m.data));
      } catch {
        return;
      }
      const ch = msg.topic ? this.channels.get(msg.topic) : undefined;
      if (!ch) return;
      if (msg.event === 'phx_reply' && msg.ref === ch.joinRef) {
        const ok = (msg.payload as { status?: string } | undefined)?.status === 'ok';
        ch.ready = ok;
        if (ok) ch.onReady?.();
        else console.warn('realtime join refused', msg.payload);
        return;
      }
      if (msg.event === 'broadcast') {
        const p = msg.payload as { event?: string; payload?: unknown } | undefined;
        if (p?.event) ch.on(p.event, p.payload);
      }
      if (msg.event === 'phx_error' || msg.event === 'phx_close') {
        ch.ready = false;
        if (!this.closed) setTimeout(() => this.join(ch), 1000);
      }
    };
    ws.onclose = () => {
      if (this.beat) clearInterval(this.beat);
      this.beat = null;
      for (const ch of this.channels.values()) ch.ready = false;
      if (this.closed) return;
      this.set('closed');
      this.tries++;
      this.retry = setTimeout(() => this.open(), Math.min(8000, 500 * 2 ** this.tries));
    };
    ws.onerror = () => ws.close();
  }

  private set(s: NetState) {
    this.state = s;
    this.onState?.(s);
  }

  /** `joinRef` 'self' marks a join: the server only keeps later messages whose join_ref matches it. */
  private push(topic: string, event: string, payload: unknown, joinRef?: string | 'self') {
    if (this.ws?.readyState !== WebSocket.OPEN) return null;
    const ref = String(++this.ref);
    this.ws.send(JSON.stringify({ topic, event, payload, ref, join_ref: joinRef === 'self' ? ref : joinRef }));
    return ref;
  }

  private join(ch: Joined) {
    const ref = this.push(
      ch.topic,
      'phx_join',
      {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: '', enabled: false },
          postgres_changes: [],
          private: false,
        },
      },
      'self',
    );
    if (ref) ch.joinRef = ref;
  }

  /** Joins `name` and calls `on` for every broadcast on it. */
  channel(name: string, on: Handler, onReady?: () => void) {
    const topic = `realtime:${name}`;
    const ch: Joined = { topic, joinRef: '', on, ready: false, onReady };
    this.channels.set(topic, ch);
    if (this.ws?.readyState === WebSocket.OPEN) this.join(ch);
    return {
      send: (event: string, payload: unknown) => {
        if (!ch.ready) return false;
        this.push(topic, 'broadcast', { type: 'broadcast', event, payload }, ch.joinRef);
        return true;
      },
      get ready() {
        return ch.ready;
      },
      leave: () => {
        this.push(topic, 'phx_leave', {}, ch.joinRef);
        this.channels.delete(topic);
      },
    };
  }

  close() {
    this.closed = true;
    if (this.retry) clearTimeout(this.retry);
    if (this.beat) clearInterval(this.beat);
    this.ws?.close();
  }
}

export type Channel = ReturnType<Realtime['channel']>;

export const lobbyName = (code: string) => `flood-${code}`;
export const playerName = (code: string, pid: string) => `flood-${code}-${pid}`;
