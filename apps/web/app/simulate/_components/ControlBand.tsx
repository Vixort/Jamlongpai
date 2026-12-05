import type { Dispatch } from 'react';
import { formatHours, type SimAction, type SimState, speeds, timelineEnd } from '../_lib/model';

const speedLabel: Record<number, string> = { 1: '1 นาที/วิ', 10: '10 นาที/วิ', 60: '1 ชม./วิ' };

export function ControlBand({
  state,
  dispatch,
  status,
  onZoom,
}: {
  state: SimState;
  dispatch: Dispatch<SimAction>;
  status: { text: string; tone: 'ok' | 'warn' | 'alert' };
  onZoom: (dir: 1 | -1) => void;
}) {
  const end = timelineEnd(state);
  const raining = state.hours < state.duration;
  const toneClass = {
    ok: 'bg-primary-tint text-primary-strong',
    warn: 'bg-[#FDF1DC] text-[#7A4B0B]',
    alert: 'bg-alert-tint text-alert',
  }[status.tone];

  return (
    <div className="jlp-in relative z-10 -mt-6 rounded-t-[26px] bg-surface px-4 pt-4 pb-5 shadow-[0_-12px_32px_rgba(0,0,0,0.18)] md:px-8">
      <div className="mx-auto grid max-w-[1920px] grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 lg:grid-cols-[auto_minmax(220px,300px)_1fr_auto]">
        <button
          type="button"
          onClick={() => dispatch({ type: 'togglePlay' })}
          aria-label={state.playing ? 'หยุดชั่วคราว' : 'เริ่มจำลอง'}
          className="flex size-14 cursor-pointer items-center justify-center rounded-full bg-primary text-white shadow-[0_6px_16px_rgba(15,92,85,0.35)] hover:bg-primary-strong"
        >
          {state.playing ? (
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
              <rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
            </svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
            </svg>
          )}
        </button>

        <label className="flex flex-col gap-1">
          <span className="flex items-baseline justify-between gap-2 text-ink-2 text-sm">
            <span>ฝนตกหนัก</span>
            <span className="font-semibold text-ink">
              <span className="font-mono">{state.rain}</span> มม./ชม.
            </span>
          </span>
          <input
            type="range"
            min={10}
            max={150}
            step={5}
            value={state.rain}
            onChange={(e) => dispatch({ type: 'set', patch: { rain: Number(e.target.value) } })}
            className="jlp-range"
            style={{ '--fill': `${((state.rain - 10) / 140) * 100}%` } as React.CSSProperties}
          />
        </label>

        <div className="col-span-2 flex flex-col gap-1 lg:col-span-1">
          <span className="flex items-baseline justify-between gap-2 text-ink-2 text-sm">
            <span>
              เวลาหลังฝนเริ่มตก{' '}
              <span
                className={`ml-1 rounded-full px-2 py-0.5 font-semibold text-[13px] ${raining ? 'bg-[#E1EEF8] text-[#1F5A92]' : 'bg-surface-muted text-ink-2'}`}
              >
                {raining ? 'ฝนกำลังตก' : 'ฝนหยุดแล้ว'}
              </span>
            </span>
            <span className="font-mono font-semibold text-ink">{formatHours(state.hours)} ชม.</span>
          </span>
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute top-1/2 left-0 h-2 -translate-y-1/2 rounded-full bg-[#CFE3F3]"
              style={{ width: `${(state.duration / end) * 100}%` }}
            />
            <input
              type="range"
              min={0}
              max={end}
              step={0.05}
              value={state.hours}
              aria-label="เวลาหลังฝนเริ่มตก"
              aria-valuetext={`${formatHours(state.hours)} ชั่วโมง`}
              onChange={(e) => dispatch({ type: 'set', patch: { hours: Number(e.target.value), playing: false } })}
              className="jlp-range relative"
              style={{ '--fill': `${(state.hours / end) * 100}%` } as React.CSSProperties}
            />
          </div>
        </div>

        <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 lg:col-span-1 lg:justify-end">
          <fieldset aria-label="ความเร็วการจำลอง" className="min-w-0 flex rounded-full border border-line bg-paper p-1">
            {speeds.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={state.speed === s}
                onClick={() => dispatch({ type: 'set', patch: { speed: s } })}
                className={`min-h-10 cursor-pointer rounded-full px-3 font-semibold text-[13px] ${
                  state.speed === s ? 'bg-ink text-white' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {speedLabel[s]}
              </button>
            ))}
          </fieldset>
          <div className="hidden gap-1 md:flex">
            {([1, -1] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onZoom(d)}
                aria-label={d > 0 ? 'ซูมเข้า' : 'ซูมออก'}
                className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-line bg-paper font-bold text-ink text-xl hover:bg-surface-muted"
              >
                {d > 0 ? '+' : '−'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <p
        aria-live="polite"
        className={`mx-auto mt-3 flex w-fit max-w-[1920px] items-center gap-2 rounded-full px-4 py-1.5 font-semibold text-[15px] ${toneClass}`}
      >
        <span aria-hidden="true" className="size-2 rounded-full bg-current" />
        {status.text}
      </p>
    </div>
  );
}
