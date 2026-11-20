'use client';

import { depthSeries, effectiveDrain, excessRain, FloodSandbox } from '@jamlongpai/sim-core';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { WaveDivider } from '../../_components/WaveDivider';
import { initialState, type LoadedPlace, loadPlace, reducer, statusOf, timelineEnd, toScenario } from '../_lib/model';
import { AnalysisSection } from './AnalysisSection';
import { ControlBand } from './ControlBand';
import { PlacePicker } from './PlacePicker';
import { SettingsSection } from './SettingsSection';

const CityScene = dynamic(() => import('./CityScene'), {
  ssr: false,
  loading: () => <StageMessage text="กำลังสร้างเมือง 3 มิติ…" />,
});

function StageMessage({ text }: { text: string }) {
  return <div className="flex h-full items-center justify-center text-[#C9D6D1]">{text}</div>;
}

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

/** The sandbox recomputes the flood at most every 3 simulated minutes. */
const STEP_H = 0.05;

export function SimulateClient({ slug }: { slug: string }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const reducedMotion = useReducedMotion();
  const zoomRef = useRef<((dir: 1 | -1) => void) | null>(null);
  const [night, setNight] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    setPlace(null);
    setError(false);
    loadPlace(slug, ctrl.signal)
      .then(setPlace)
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  const sandbox = useMemo(() => {
    if (!place) return null;
    const sb = new FloodSandbox();
    const { meta, elevation, city } = place;
    sb.init(
      { width: meta.width, height: meta.height, cellSize: meta.cellSize, elevation },
      { city, origin: meta.origin, scenario: toScenario(initialState) },
    );
    return sb;
  }, [place]);

  const { rain, duration, drain, canal, barrier } = state;
  const scenario = useMemo(
    () => toScenario({ ...initialState, rain, duration, drain, canal, barrier }),
    [rain, duration, drain, canal, barrier],
  );
  const qHours = Math.round(state.hours / STEP_H) * STEP_H;

  const sim = useMemo(() => {
    if (!sandbox) return null;
    sandbox.setScenario(scenario);
    sandbox.setTime(qHours);
    return { depth: sandbox.getState(), impact: sandbox.getImpact() };
  }, [sandbox, scenario, qHours]);
  const version = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: bump once per new depth array
  const depthVersion = useMemo(() => ++version.current, [sim]);

  // Playback loop.
  useEffect(() => {
    if (!state.playing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      dispatch({ type: 'tick', dtSec: Math.min(0.1, (t - last) / 1000) });
      last = t;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [state.playing]);

  const end = timelineEnd(state);
  const series = useMemo(() => depthSeries(scenario, end, 120), [scenario, end]);
  const ghost = useMemo(() => depthSeries(scenario, end, 120, !scenario.barrier), [scenario, end]);
  const lowCm = Math.round(series[Math.round((state.hours / end) * 120)]?.cm ?? 0);
  const excess = excessRain(scenario);
  const status = statusOf(excess, lowCm);
  const raining = state.hours < state.duration;
  const rainIntensity = raining ? Math.min(1, state.rain / 130) : 0;

  return (
    <main className="flex min-h-dvh flex-col bg-[#0E1F1D]">
      <section aria-label="ฉากเมือง 3 มิติ" className="relative h-[62vh] min-h-[420px] md:h-[min(78vh,760px)]">
        {place && sim ? (
          <CityScene
            city={place.city}
            meta={place.meta}
            depth={sim.depth}
            depthVersion={depthVersion}
            barrier={state.barrier}
            rain={rainIntensity}
            peakCm={sim.impact.peak}
            reducedMotion={reducedMotion}
            zoomRef={zoomRef}
            night={night}
          />
        ) : (
          <StageMessage text={error ? 'โหลดข้อมูลเมืองไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลเมือง…'} />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 md:p-6">
          <PlacePicker current={slug} />
          <button
            type="button"
            aria-pressed={night}
            onClick={() => setNight((n) => !n)}
            className="pointer-events-auto ml-auto flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] px-3 font-semibold md:px-4 text-[#F2F6F4] text-[14px] backdrop-blur-[16px] hover:bg-[rgba(14,31,29,0.75)]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              {night ? (
                <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" strokeLinejoin="round" />
              ) : (
                <>
                  <circle cx="12" cy="12" r="4" />
                  <path
                    d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
                    strokeLinecap="round"
                  />
                </>
              )}
            </svg>
            <span className="sr-only md:not-sr-only">{night ? 'กลางคืน' : 'กลางวัน'}</span>
          </button>
          <div
            className="pointer-events-auto hidden rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] p-1 backdrop-blur-[16px] md:flex"
            aria-hidden="true"
          >
            <span className="rounded-full bg-[#F2F6F4] px-4 py-2 font-semibold text-[#0E1F1D]">น้ำท่วม</span>
            <span className="px-4 py-2 text-[#C9D6D1]">ไฟไหม้ · เร็วๆ นี้</span>
          </div>
        </div>
        {place && (
          <p className="absolute right-3 bottom-9 text-[12px] text-white/70 md:bottom-10">{place.city.attribution}</p>
        )}
      </section>

      <ControlBand state={state} dispatch={dispatch} status={status} onZoom={(d) => zoomRef.current?.(d)} />
      <div className="bg-surface">
        <WaveDivider fill="var(--jlp-surface-muted)" />
      </div>
      <SettingsSection state={state} dispatch={dispatch} />
      <div className="bg-surface-muted">
        <WaveDivider fill="#0E1F1D" />
      </div>
      {place && sim && (
        <AnalysisSection
          city={place.city}
          impact={sim.impact}
          lowCm={lowCm}
          rain={state.rain}
          drain={effectiveDrain(scenario)}
          excess={excess}
          chart={{ series, ghost, barrier: state.barrier, duration: state.duration, end, hours: state.hours }}
        />
      )}
    </main>
  );
}
