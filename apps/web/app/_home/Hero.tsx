'use client';

import { depthAtLowSpot, FloodSandbox, type RainScenario } from '@jamlongpai/sim-core';
import dynamic from 'next/dynamic';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type LoadedPlace, loadPlace, statusOf } from '../simulate/_lib/model';

const CityScene = dynamic(() => import('../simulate/_components/CityScene'), { ssr: false });

const PLACE = 'dindaeng-ratchathewi';

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** Same knobs as the simulate page's defaults, minus the canal, so "drains take 60" holds. */
const scenario = (rain: number): RainScenario => ({
  rainMmH: rain,
  durationH: 3,
  drainMmH: 60,
  canalPct: 0,
  barrier: false,
});

const PERIOD = 14;
const autoRain = (t: number) => 20 + 120 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / PERIOD));
const dot = { ok: '#7FD69A', warn: '#FFB547', alert: '#FF7A59' } as const;

export function Hero({ header, places }: { header: ReactNode; places: ReactNode }) {
  const [t, setT] = useState(5);
  const [manual, setManual] = useState<number | null>(null);
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const reducedMotion = useReducedMotion();
  // Resume the auto rain from where it was, without restarting the timer on every tick.
  const phase = useRef(t);
  phase.current = t;

  useEffect(() => {
    const ctrl = new AbortController();
    loadPlace(PLACE, ctrl.signal)
      .then(setPlace)
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    if (manual !== null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now() - phase.current * 1000;
    const id = window.setInterval(() => setT(((performance.now() - start) / 1000) % PERIOD), 150);
    return () => window.clearInterval(id);
  }, [manual]);

  const rain = Math.round(manual ?? autoRain(t));
  const s = scenario(rain);
  const cm = Math.round(depthAtLowSpot(s, s.durationH));
  const excess = Math.max(0, rain - 60);
  const status = statusOf(excess, cm);

  const sandbox = useMemo(() => {
    if (!place) return null;
    const sb = new FloodSandbox();
    const { meta, elevation, city } = place;
    sb.init(
      { width: meta.width, height: meta.height, cellSize: meta.cellSize, elevation },
      { city, origin: meta.origin, scenario: scenario(0) },
    );
    return sb;
  }, [place]);
  // Recompute the flood map in 4 mm/h steps; the headline number stays exact.
  const qRain = Math.round(rain / 4) * 4;
  const depth = useMemo(() => {
    if (!sandbox) return null;
    sandbox.setScenario(scenario(qRain));
    sandbox.setTime(3);
    return sandbox.getState();
  }, [sandbox, qRain]);
  const version = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: bump once per new depth array
  const depthVersion = useMemo(() => ++version.current, [depth]);

  return (
    <section aria-label="แนะนำเว็บไซต์" className="relative overflow-hidden bg-[#0E1F1D] text-[#EEF3F1]">
      {/* The real city: OpenStreetMap buildings of Din Daeng, flooded by the slider's rain */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 transition-opacity duration-700 ${place && depth ? 'opacity-100' : 'opacity-0'}`}
      >
        {place && depth && (
          <CityScene
            variant="hero"
            label="ดินแดง · น้ำลึก"
            city={place.city}
            meta={place.meta}
            depth={depth}
            depthVersion={depthVersion}
            barrier={false}
            rain={Math.min(1, rain / 150)}
            peakCm={cm}
            reducedMotion={reducedMotion}
          />
        )}
      </div>

      {/* Keep the text readable over the city */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(14,31,29,0.97)_0%,rgba(14,31,29,0.93)_52%,rgba(14,31,29,0.3)_72%,rgba(14,31,29,0)_100%)] md:right-auto md:w-[62%] md:min-w-[420px] md:bg-[linear-gradient(90deg,rgba(14,31,29,0.97)_0%,rgba(14,31,29,0.94)_55%,rgba(14,31,29,0.6)_80%,rgba(14,31,29,0)_100%)]"
      />
      {place && <p className="absolute right-3 bottom-3 z-10 text-[12px] text-white/70">{place.city.attribution}</p>}

      <div className="relative flex min-h-[820px] flex-col">
        {header}
        <div className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-5 px-4 pt-10 md:px-6 md:pt-16">
          <p className="font-semibold text-[#FFB547] [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]">ลองเล่นได้เลย ไม่ต้องสมัคร</p>
          <h1 className="max-w-[720px] font-bold text-[34px] text-white leading-[1.3] md:text-[54px] md:leading-[1.25]">
            ฝนตก <span className="font-medium font-mono text-[#FFB547]">{rain}</span> มม./ชม.
            <br />
            กลางกรุงเทพฯ <span className="whitespace-nowrap">จะท่วมแค่ไหน?</span>
          </h1>
          <p className="max-w-[27em] text-[#F2F6F4] text-[17px] leading-[1.75] [text-shadow:0_1px_2px_rgba(0,0,0,0.6)] md:text-[19px]">
            เลื่อนแถบปริมาณฝน แล้วดูน้ำค่อยๆ ขึ้นในเมืองจำลอง ตัวเลขคือความลึกที่ดินแดงหลังฝนตกต่อเนื่อง 3 ชั่วโมง
          </p>

          <div className="mt-1 flex max-w-[520px] flex-col gap-2">
            <label htmlFor="hero-rain" className="font-semibold text-[15px] text-white">
              ปริมาณฝน
            </label>
            <input
              id="hero-rain"
              type="range"
              min={0}
              max={150}
              step={1}
              value={rain}
              aria-valuetext={`${rain} มิลลิเมตรต่อชั่วโมง`}
              onChange={(e) => setManual(Number(e.target.value))}
              className="jlp-range"
              style={
                {
                  '--fill': `${(rain / 150) * 100}%`,
                  '--range': '#FFB547',
                  '--range-track': 'rgba(255,255,255,0.22)',
                } as React.CSSProperties
              }
            />
            <div className="flex justify-between text-[#D3E2DA] text-sm">
              <span>ฝนปรอย</span>
              <span>ท่อรับได้ 60</span>
              <span>พายุ 150</span>
            </div>
            <p aria-live="polite" className="mt-1 flex items-center gap-2.5 font-medium text-white">
              <span
                aria-hidden="true"
                className="size-2.5 flex-none rounded-full"
                style={{ background: dot[status.tone] }}
              />
              {status.text}
            </p>
          </div>

          <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-7 pb-[300px] md:pb-[104px]">{places}</div>
        </div>
      </div>
    </section>
  );
}
