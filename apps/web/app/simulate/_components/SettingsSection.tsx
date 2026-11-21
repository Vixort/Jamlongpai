import { patternShape } from '@jamlongpai/sim-core';
import type { Dispatch, ReactNode } from 'react';
import { presets, rainPatterns, type SimAction, type SimState } from '../_lib/model';

function Card({
  icon,
  title,
  value,
  children,
}: {
  icon: ReactNode;
  title: string;
  value?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-11 flex-none items-center justify-center rounded-[14px] bg-primary-tint text-primary"
        >
          {icon}
        </span>
        <h3 className="flex-1 font-semibold text-[18px]">{title}</h3>
        {value && <span className="font-semibold text-ink">{value}</span>}
      </div>
      {children}
    </div>
  );
}

function Cloud({ drops, storm }: { drops: number; storm: boolean }) {
  return (
    <svg width="64" height="52" viewBox="0 0 64 52" aria-hidden="true">
      <path d="M18 30a10 10 0 0 1 1-20 13 13 0 0 1 25 2 9 9 0 0 1 2 18z" fill={storm ? '#5A6B7A' : '#B9CFE0'} />
      {storm && <path d="M33 30l-5 9h5l-3 9 8-12h-5l3-6z" fill="#F0B45A" />}
      {Array.from({ length: drops }, (_, i) => (
        <rect
          // biome-ignore lint/suspicious/noArrayIndexKey: static decoration
          key={i}
          x={16 + i * 8}
          y="34"
          width="2.4"
          height="7"
          rx="1.2"
          fill="#4B8CC4"
          className="motion-safe:animate-[jlpdrip_1.2s_linear_infinite]"
          style={{ animationDelay: `${i * 0.27}s` }}
        />
      ))}
    </svg>
  );
}

/** Rain over the storm for one pattern, as little bars. */
function PatternBars({ pattern }: { pattern: SimState['pattern'] }) {
  const n = 12;
  return (
    <svg viewBox="0 0 120 34" aria-hidden="true" className="block h-8 w-full">
      {Array.from({ length: n }, (_, i) => {
        const v = patternShape(pattern, (i + 0.5) / n) / 1.8;
        const h = Math.max(2, v * 32);
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed bars
        return <rect key={i} x={i * 10 + 1} y={34 - h} width="8" height={h} rx="2" fill="#4B8CC4" />;
      })}
    </svg>
  );
}

const range = (value: number, min: number, max: number) =>
  ({ '--fill': `${((value - min) / (max - min)) * 100}%` }) as React.CSSProperties;

export function SettingsSection({
  state,
  dispatch,
  compare,
}: {
  state: SimState;
  dispatch: Dispatch<SimAction>;
  /** The compare-with-a-saved-setup panel, shown under the header. */
  compare?: ReactNode;
}) {
  const set = (patch: Partial<SimState>) => dispatch({ type: 'set', patch });
  return (
    <section aria-labelledby="settings-h" className="bg-surface-muted px-4 py-12 md:px-8 md:py-16">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h2 id="settings-h" className="font-bold text-[26px] md:text-[32px]">
            ตั้งค่าอย่างละเอียด
          </h2>
          <p className="text-ink-2">ลองเปลี่ยนทีละอย่าง แล้วดูว่าน้ำในเมืองและกราฟด้านล่างเปลี่ยนไปอย่างไร</p>
        </header>
        {compare}

        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {presets.map((p, i) => {
            const on = state.preset === i;
            return (
              <button
                key={p.label}
                type="button"
                aria-pressed={on}
                onClick={() => dispatch({ type: 'preset', index: i })}
                className={`flex min-w-[220px] flex-none cursor-pointer snap-start items-center gap-4 rounded-[20px] border-2 p-4 text-left md:min-w-0 ${
                  on ? 'border-primary bg-primary-tint' : 'border-line bg-surface hover:border-[#C9BBA4]'
                }`}
              >
                <Cloud drops={p.drops} storm={p.storm} />
                <span className="flex flex-col">
                  <span className="font-display font-semibold text-[18px]">{p.label}</span>
                  <span className="text-ink-2 text-sm">
                    <span className="font-mono">{p.rain}</span> มม./ชม.
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <fieldset
          aria-labelledby="pattern-h"
          className="flex min-w-0 flex-col gap-3 rounded-[20px] border border-line bg-surface p-5"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 id="pattern-h" className="font-semibold text-[18px]">
              ฝนตกแบบไหน
            </h3>
            <p className="text-ink-2 text-sm">ปริมาณฝนรวมเท่ากันทุกแบบ ต่างกันแค่ช่วงที่ตกหนัก</p>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {rainPatterns.map((p) => {
              const on = state.pattern === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ pattern: p.id })}
                  className={`flex cursor-pointer flex-col gap-2 rounded-[14px] border-2 p-3 text-left ${
                    on ? 'border-primary bg-primary-tint' : 'border-line bg-paper hover:border-[#C9BBA4]'
                  }`}
                >
                  <PatternBars pattern={p.id} />
                  <span className="font-semibold">{p.label}</span>
                  <span className="text-ink-2 text-sm">{p.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card
            title="ฝนตกนานเท่าไร"
            value={
              <>
                <span className="font-mono">{state.duration}</span> ชม.
              </>
            }
            icon={
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
                <circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M12 9v4l3 2M9 2h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
              </svg>
            }
          >
            <fieldset aria-label="ระยะเวลาฝนตก" className="min-w-0 grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={state.duration === h}
                  aria-label={`${h} ชั่วโมง`}
                  onClick={() => set({ duration: h })}
                  className={`flex min-h-11 cursor-pointer items-end justify-center rounded-[10px] pb-1 font-mono font-semibold text-sm ${
                    h <= state.duration ? 'bg-[#4B8CC4] text-white' : 'bg-paper text-ink-2 hover:bg-line'
                  }`}
                >
                  {h}
                </button>
              ))}
            </fieldset>
          </Card>

          <Card
            title="ท่อระบายน้ำรับได้"
            value={
              <>
                <span className="font-mono">{state.drain}</span> มม./ชม.
              </>
            }
            icon={
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
                <path d="M3 8h12a4 4 0 0 1 4 4v8" fill="none" stroke="currentColor" strokeWidth="2.4" />
                <path d="M3 12h10a2 2 0 0 1 2 2v6" fill="none" stroke="currentColor" strokeWidth="2.4" />
              </svg>
            }
          >
            <div aria-hidden="true" className="relative h-5 overflow-hidden rounded-full bg-paper">
              <div
                className="absolute inset-y-1 left-0 motion-safe:animate-[jlpflow_1.4s_linear_infinite] rounded-full bg-[repeating-linear-gradient(90deg,#4B8CC4_0_10px,#8DBBE0_10px_20px)] bg-[length:20px_100%]"
                style={{ width: `${(state.drain / 120) * 100}%` }}
              />
            </div>
            <input
              type="range"
              min={20}
              max={120}
              step={5}
              value={state.drain}
              aria-label="ท่อระบายน้ำรับได้ มิลลิเมตรต่อชั่วโมง"
              onChange={(e) => set({ drain: Number(e.target.value) })}
              className="jlp-range"
              style={range(state.drain, 20, 120)}
            />
            <p className="text-ink-2 text-sm">กรุงเทพฯ ส่วนใหญ่ออกแบบท่อให้รับได้ราว 60 มม./ชม.</p>
          </Card>

          <Card
            title="น้ำในคลองตอนเริ่ม"
            value={
              <>
                <span className="font-mono">{state.canal}</span>%
              </>
            }
            icon={
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
                <path
                  d="M2 6l4 12h12l4-12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path d="M5 13h14" stroke="currentColor" strokeWidth="2.2" />
              </svg>
            }
          >
            <svg viewBox="0 0 200 56" aria-hidden="true" className="block h-14 w-full">
              <path d="M10 6l24 46h132l24-46" fill="none" stroke="#C9BBA4" strokeWidth="3" strokeLinejoin="round" />
              <clipPath id="canal-clip">
                <path d="M10 6l24 46h132l24-46z" />
              </clipPath>
              <rect
                clipPath="url(#canal-clip)"
                x="0"
                y={52 - (state.canal / 100) * 46}
                width="200"
                height="56"
                fill="#4B8CC4"
                opacity="0.8"
              />
            </svg>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={state.canal}
              aria-label="น้ำในคลองตอนเริ่ม เปอร์เซ็นต์"
              onChange={(e) => set({ canal: Number(e.target.value) })}
              className="jlp-range"
              style={range(state.canal, 0, 100)}
            />
            <p className="text-ink-2 text-sm">คลองยิ่งเต็ม ท่อยิ่งระบายน้ำลงคลองได้ช้า</p>
          </Card>

          <Card
            title="คันกั้นน้ำ"
            icon={
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
                <rect x="3" y="10" width="18" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <path d="M8 10v8M13 10v8M18 10v8" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            }
          >
            <button
              type="button"
              role="switch"
              aria-checked={state.barrier}
              onClick={() => set({ barrier: !state.barrier })}
              className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-[14px] border-2 px-4 text-left font-semibold ${
                state.barrier ? 'border-alert bg-alert-tint text-alert' : 'border-line bg-paper text-ink-2'
              }`}
            >
              {state.barrier ? 'วางคันกั้นน้ำแล้ว' : 'ยังไม่วางคันกั้นน้ำ'}
              <span
                aria-hidden="true"
                className={`relative h-7 w-12 flex-none rounded-full transition-colors ${state.barrier ? 'bg-alert' : 'bg-line'}`}
              >
                <span
                  className={`absolute top-1 size-5 rounded-full bg-white shadow transition-[left] ${state.barrier ? 'left-6' : 'left-1'}`}
                />
              </span>
            </button>
            <p className="text-ink-2 text-sm">คันสีแดงในเมืองกันน้ำที่ไหลบ่ามาจากถนนรอบๆ ดูเส้นประในกราฟเพื่อเทียบ</p>
          </Card>
        </div>
      </div>
    </section>
  );
}
