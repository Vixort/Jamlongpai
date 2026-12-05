'use client';

import { useState } from 'react';
import { pmBand } from '../../_lib/weather/levels';
import type { Hour } from '../../_lib/weather/sources';

type Mode = 'rain' | 'temp' | 'pm';

const MODES: { id: Mode; label: string }[] = [
  { id: 'rain', label: 'ฝน' },
  { id: 'temp', label: 'อุณหภูมิ' },
  { id: 'pm', label: 'ฝุ่น' },
];

/** The next 24 hours as bars: rain (mm, orange where the chance is over 60%), temperature, or PM2.5. */
export function HourlyStrip({ hours }: { hours: Hour[] }) {
  const [mode, setMode] = useState<Mode>('rain');
  const hasPm = hours.some((h) => h.pm25 != null);

  if (!hours.length) {
    return (
      <>
        <h2 className="font-bold text-[30px] md:text-[36px]">24 ชั่วโมงข้างหน้า</h2>
        <p className="mt-3 text-white/85">ยังดึงพยากรณ์รายชั่วโมงไม่ได้ ลองใหม่ในอีกสักครู่</p>
      </>
    );
  }

  const temps = hours.map((h) => h.temp);
  const tMin = Math.min(...temps) - 2;
  const tMax = Math.max(...temps) + 1;
  const rMax = Math.max(4, ...hours.map((h) => h.rain));
  const pMax = Math.max(50, ...hours.map((h) => h.pm25 ?? 0));

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-bold text-[30px] md:text-[36px]">24 ชั่วโมงข้างหน้า</h2>
        <fieldset aria-label="เลือกข้อมูล" className="m-0 min-w-0 border-0 flex gap-1.5 rounded-full bg-white/10 p-1">
          {MODES.filter((m) => m.id !== 'pm' || hasPm).map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`min-h-11 rounded-full px-4 font-semibold ${mode === m.id ? 'bg-surface text-primary-strong' : 'text-white hover:bg-white/10'}`}
            >
              {m.label}
            </button>
          ))}
        </fieldset>
      </div>

      <div className="overflow-x-auto pb-2">
        <ol className="grid min-w-[1300px] grid-cols-[repeat(24,minmax(52px,1fr))] items-end gap-1">
          {hours.map((h, i) => {
            const v = mode === 'rain' ? h.rain : mode === 'temp' ? h.temp : (h.pm25 ?? 0);
            const frac = mode === 'rain' ? v / rMax : mode === 'temp' ? (v - tMin) / (tMax - tMin) : v / pMax;
            const color =
              mode === 'rain'
                ? h.rainChance > 60
                  ? '#E89B2D'
                  : '#8DBBE0'
                : mode === 'temp'
                  ? '#E89B2D'
                  : pmBand(v).color;
            const label =
              mode === 'rain'
                ? v >= 10
                  ? v.toFixed(0)
                  : v.toFixed(1)
                : mode === 'temp'
                  ? `${Math.round(v)}°`
                  : String(Math.round(v));
            return (
              <li
                key={h.time}
                className={`flex flex-col items-center gap-2 rounded-xl px-1 py-3 ${i === 0 ? 'bg-white/12' : ''}`}
                aria-label={`${h.time.slice(11, 16)} น. ${mode === 'rain' ? `ฝน ${label} มม. โอกาส ${h.rainChance}%` : mode === 'temp' ? `อุณหภูมิ ${label}` : `PM2.5 ${label}`}`}
              >
                <span className="text-[13px] text-white/85">{i === 0 ? 'ตอนนี้' : h.time.slice(11, 16)}</span>
                <div className="flex h-[120px] w-full items-end justify-center">
                  <div
                    className="w-7 rounded-t-md rounded-b-sm"
                    style={{ height: `${Math.max(4, Math.round(frac * 116))}px`, background: color }}
                  />
                </div>
                <span className="font-display font-semibold text-[17px]">{label}</span>
                {mode === 'rain' && <span className="text-[12px] text-white/70">{h.rainChance}%</span>}
              </li>
            );
          })}
        </ol>
      </div>
      <p className="mt-5 text-[14px] text-white/80">
        {mode === 'rain'
          ? 'แท่งคือปริมาณฝน (มม.) ตัวเลขล่างคือโอกาสฝน แท่งสีส้มคือชั่วโมงที่โอกาสฝนเกิน 60%'
          : mode === 'pm'
            ? 'ค่าคาดการณ์ PM2.5 (มคก./ลบ.ม.) สีตามเกณฑ์ของกรมควบคุมมลพิษ'
            : 'อุณหภูมิ (องศาเซลเซียส)'}{' '}
        · ข้อมูล: Open-Meteo
      </p>
    </>
  );
}
