import { type FloodTool, RAIN_PATTERNS, type RainPattern } from '@jamlongpai/sim-core';
import type { SimState } from './model';

/** What a shared link carries: the scenario, the moment, and the probed point. */
export interface Shared {
  patch: Partial<SimState>;
  probe: { x: number; y: number } | null;
  mission: string | null;
  /** '2d' = the flat map instead of the 3D city. */
  view: '3d' | '2d';
}

const KIND: Record<string, FloodTool['kind']> = { s: 'sandbag', p: 'pump', c: 'clog' };
const CODE: Record<FloodTool['kind'], string> = { sandbag: 's', pump: 'p', clog: 'c' };

/** Short query string, e.g. `r=80&d=3&dr=60&c=40&p=early&t=p:12,-40;s:100,20&h=2.1&q=10,20`. */
export function encodeShare(
  s: SimState,
  probe: { x: number; y: number } | null,
  mission: string | null,
  view: '3d' | '2d' = '3d',
): string {
  const q = new URLSearchParams();
  q.set('r', String(s.rain));
  q.set('d', String(s.duration));
  q.set('dr', String(s.drain));
  q.set('c', String(s.canal));
  if (s.barrier) q.set('b', '1');
  if (s.pattern !== 'peak') q.set('p', s.pattern);
  if (s.tools.length) q.set('t', s.tools.map((t) => `${CODE[t.kind]}:${Math.round(t.x)},${Math.round(t.y)}`).join(';'));
  q.set('h', s.hours.toFixed(2));
  if (probe) q.set('q', `${Math.round(probe.x)},${Math.round(probe.y)}`);
  if (mission) q.set('m', mission);
  if (view === '2d') q.set('v', '2d');
  return q.toString();
}

const num = (v: string | null, min: number, max: number) => {
  if (v == null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined;
};

/** Reads a shared link; anything missing or out of range is left at its default. */
export function decodeShare(search: string, sizeM: number, maxTools: number): Shared {
  const q = new URLSearchParams(search);
  const patch: Partial<SimState> = {};
  const half = sizeM / 2;
  const set = <K extends keyof SimState>(k: K, v: SimState[K] | undefined) => {
    if (v !== undefined) patch[k] = v;
  };
  set('rain', num(q.get('r'), 10, 150));
  set('duration', num(q.get('d'), 1, 6));
  set('drain', num(q.get('dr'), 20, 120));
  set('canal', num(q.get('c'), 0, 100));
  if (q.get('b') === '1') patch.barrier = true;
  const p = q.get('p') as RainPattern | null;
  if (p && RAIN_PATTERNS.includes(p)) patch.pattern = p;
  const tools: FloodTool[] = [];
  for (const part of (q.get('t') ?? '').split(';')) {
    const m = /^([spc]):(-?\d+),(-?\d+)$/.exec(part);
    const kind = m && KIND[m[1] as string];
    if (!m || !kind) continue;
    const x = Number(m[2]);
    const y = Number(m[3]);
    if (Math.abs(x) <= half && Math.abs(y) <= half && tools.length < maxTools) tools.push({ kind, x, y });
  }
  if (tools.length) patch.tools = tools;
  if (Object.keys(patch).length) patch.preset = -1;
  const h = num(q.get('h'), 0, 9);
  if (h !== undefined) patch.hours = h;
  const pr = /^(-?\d+),(-?\d+)$/.exec(q.get('q') ?? '');
  const probe =
    pr && Math.abs(Number(pr[1])) <= half && Math.abs(Number(pr[2])) <= half
      ? { x: Number(pr[1]), y: Number(pr[2]) }
      : null;
  return { patch, probe, mission: q.get('m'), view: q.get('v') === '2d' ? '2d' : '3d' };
}
