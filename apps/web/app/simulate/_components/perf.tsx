'use client';

/**
 * Performance lab, shown only with `?perf=1`. Turns parts of the scene off one at a time and
 * measures the frame rate, so quality tiers can be built on numbers instead of guesses. The
 * automatic run gives a table that can be copied from a slow machine and pasted back to us.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';

export interface PerfFlags {
  buildings: boolean;
  /** Shophouse awnings, AC units and other close-range building clutter. */
  details: boolean;
  water: boolean;
  trees: boolean;
  /** Cars, poles and wires, stalls, shelters. */
  streetLife: boolean;
  rain: boolean;
  landmarks: boolean;
  shadows: boolean;
  /** Ambient occlusion (and bloom at night): the post-processing pass. */
  effects: boolean;
  dpr: number;
}

export const PERF_LABELS: Record<Exclude<keyof PerfFlags, 'dpr'>, string> = {
  buildings: 'ตึก',
  details: 'รายละเอียดตึก',
  water: 'น้ำ',
  trees: 'ต้นไม้',
  streetLife: 'รถ เสาไฟ แผงลอย',
  rain: 'เม็ดฝน',
  landmarks: 'ป้ายชื่อ',
  shadows: 'เงา',
  effects: 'เอฟเฟกต์ (AO/bloom)',
};

export const perfEnabled = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('perf') === '1';

export function fullFlags(): PerfFlags {
  const dpr = typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
  return {
    buildings: true,
    details: true,
    water: true,
    trees: true,
    streetLife: true,
    rain: true,
    landmarks: true,
    shadows: true,
    effects: true,
    dpr,
  };
}

/** Frame times and renderer counts, written by PerfMeter and read by the panel. */
export class PerfStore {
  frames: number[] = [];
  calls = 0;
  triangles = 0;
  reset() {
    this.frames = [];
  }
  /** Average fps, mean and 95th-percentile frame time in ms. */
  stats() {
    const f = this.frames;
    if (f.length === 0) return null;
    const sum = f.reduce((a, b) => a + b, 0);
    const sorted = [...f].sort((a, b) => a - b);
    return {
      fps: (f.length * 1000) / sum,
      ms: sum / f.length,
      p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
      calls: this.calls,
      triangles: this.triangles,
    };
  }
}

/** Inside the Canvas: records every frame's time and the draw calls of the whole frame. */
export function PerfMeter({ store }: { store: PerfStore }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    // Count every render of a frame (scene and post passes) instead of only the last one.
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
    };
  }, [gl]);
  useFrame((_, dt) => {
    store.calls = gl.info.render.calls;
    store.triangles = gl.info.render.triangles;
    gl.info.reset();
    if (dt > 0 && dt < 1) store.frames.push(dt * 1000);
    if (store.frames.length > 600) store.frames.splice(0, store.frames.length - 600);
  });
  return null;
}

interface Row {
  name: string;
  fps: number;
  ms: number;
  p95: number;
  calls: number;
  triangles: number;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The benchmark: everything on, then each part off on its own, then everything off. */
function steps(): { name: string; flags: PerfFlags }[] {
  const full = fullFlags();
  const out = [{ name: 'เปิดทุกอย่าง', flags: full }];
  for (const k of Object.keys(PERF_LABELS) as (keyof typeof PERF_LABELS)[])
    out.push({ name: `ปิด${PERF_LABELS[k]}`, flags: { ...full, [k]: false } });
  if (full.dpr > 1) out.push({ name: 'ความละเอียดจอ 1×', flags: { ...full, dpr: 1 } });
  out.push({ name: 'ความละเอียดจอ 0.75×', flags: { ...full, dpr: 0.75 } });
  const none = Object.fromEntries(Object.keys(full).map((k) => [k, false])) as unknown as PerfFlags;
  out.push({ name: 'ปิดทุกอย่าง (1×)', flags: { ...none, dpr: 1 } });
  return out;
}

export function PerfPanel({
  flags,
  onFlags,
  store,
}: {
  flags: PerfFlags;
  onFlags: (f: PerfFlags) => void;
  store: PerfStore;
}) {
  const [live, setLive] = useState<ReturnType<PerfStore['stats']>>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const cancel = useRef(false);

  useEffect(() => {
    const id = setInterval(() => {
      if (running) return;
      setLive(store.stats());
      store.reset();
    }, 1000);
    return () => clearInterval(id);
  }, [store, running]);

  const run = async () => {
    cancel.current = false;
    const out: Row[] = [];
    setRows([]);
    for (const s of steps()) {
      if (cancel.current) break;
      setRunning(s.name);
      onFlags(s.flags);
      await wait(1500); // shaders compile, shadow map redraws
      store.reset();
      await wait(3000);
      const st = store.stats();
      if (st) out.push({ name: s.name, ...st });
      setRows([...out]);
    }
    onFlags(fullFlags());
    setRunning(null);
  };

  const base = rows[0];
  const table = rows
    .map(
      (r) =>
        `${r.name}\t${r.fps.toFixed(1)} fps\t${r.ms.toFixed(1)} ms\tp95 ${r.p95.toFixed(1)} ms\t${r.calls} calls\t${Math.round(r.triangles / 1000)}k tris`,
    )
    .join('\n');
  const info = `${navigator.userAgent}\ncores ${navigator.hardwareConcurrency} · จอ ${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}`;

  return (
    <div className="fixed right-3 bottom-3 z-50 w-[340px] max-w-[calc(100%-24px)] rounded-[14px] border border-white/16 bg-[rgba(14,31,29,0.92)] p-3 font-mono text-[#F2F6F4] text-[12px] shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <strong className="font-sans text-[13px]">วัดความลื่น (perf)</strong>
        <button type="button" className="cursor-pointer px-2 text-[#C9D6D1]" onClick={() => setOpen(!open)}>
          {open ? 'ย่อ' : 'ขยาย'}
        </button>
      </div>
      {live && (
        <p className="mt-1">
          {live.fps.toFixed(0)} fps · {live.ms.toFixed(1)} ms · p95 {live.p95.toFixed(1)} · {live.calls} calls ·{' '}
          {Math.round(live.triangles / 1000)}k tris
        </p>
      )}
      {running && <p className="mt-1 text-[#F0B45A]">กำลังวัด: {running}</p>}
      {open && (
        <>
          <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 font-sans">
            {(Object.keys(PERF_LABELS) as (keyof typeof PERF_LABELS)[]).map((k) => (
              <label key={k} className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={flags[k]}
                  disabled={!!running}
                  onChange={(e) => onFlags({ ...flags, [k]: e.target.checked })}
                />
                {PERF_LABELS[k]}
              </label>
            ))}
            <label className="col-span-2 flex items-center gap-1.5">
              ความละเอียดจอ
              <select
                className="rounded bg-white/10 px-1"
                value={flags.dpr}
                disabled={!!running}
                onChange={(e) => onFlags({ ...flags, dpr: Number(e.target.value) })}
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((d) => (
                  <option key={d} value={d} className="text-black">
                    {d}×
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-2 flex gap-2 font-sans">
            {running ? (
              <button
                type="button"
                className="cursor-pointer rounded-full border border-white/20 px-3 py-1"
                onClick={() => {
                  cancel.current = true;
                }}
              >
                หยุด
              </button>
            ) : (
              <button type="button" className="cursor-pointer rounded-full bg-[#2E8B7A] px-3 py-1" onClick={run}>
                วัดอัตโนมัติ (~1 นาที)
              </button>
            )}
            {rows.length > 0 && !running && (
              <button
                type="button"
                className="cursor-pointer rounded-full border border-white/20 px-3 py-1"
                onClick={() => void navigator.clipboard?.writeText(`${info}\n${table}`)}
              >
                คัดลอกผล
              </button>
            )}
          </div>
          {rows.length > 0 && (
            <table className="mt-2 w-full">
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name} className="border-white/10 border-t">
                    <td className="py-0.5 pr-1 font-sans">{r.name}</td>
                    <td className="text-right">{r.fps.toFixed(0)}</td>
                    <td className="text-right">{r.ms.toFixed(1)}</td>
                    <td className="text-right text-[#C9D6D1]">
                      {base && r !== base
                        ? `${base.ms - r.ms >= 0 ? '−' : '+'}${Math.abs(base.ms - r.ms).toFixed(1)}`
                        : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-1 font-sans text-[#A9BDB6] text-[11px]">ตัวเลข: fps · ms ต่อเฟรม · ms ที่ประหยัดได้เมื่อปิด</p>
        </>
      )}
    </div>
  );
}
