'use client';

import { FloodSandbox } from '@jamlongpai/sim-core';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { WaveDivider } from '../../_components/WaveDivider';
import { Ambience } from '../_lib/ambience';
import { drillFor, drills } from '../_lib/drills';
import { findMission, judge, type Mission, onMission } from '../_lib/missions';
import {
  describeSetup,
  initialState,
  type LoadedPlace,
  loadPlace,
  MAX_TOOLS,
  reducer,
  type SimState,
  statusOf,
  timelineEnd,
  toScenario,
} from '../_lib/model';
import { decodeShare, encodeShare } from '../_lib/share';
import { STEP_H, useFloodTimeline } from '../_lib/useFloodTimeline';
import { AnalysisSection } from './AnalysisSection';
import { ComparePanel } from './ComparePanel';
import { ControlBand } from './ControlBand';
import { HazardNav } from './HazardNav';
import { MissionSection } from './MissionSection';
import { PlacePicker } from './PlacePicker';
import { type Probe, ProbeCard, type ProbeRoute } from './ProbeCard';
import { QualityMenu } from './QualityMenu';
import { loadPref, type QualityPref, savePref } from './quality';
import { SceneMenu } from './SceneMenu';
import { SettingsSection } from './SettingsSection';
import { Suggest2D } from './Suggest2D';
import { type ToolMode, ToolPalette } from './ToolPalette';

const POI_KIND = { hospital: 'โรงพยาบาล', school: 'โรงเรียน', station: 'สถานีรถไฟฟ้า' } as const;

const FloodMap2D = dynamic(() => import('./FloodMap2D'), {
  ssr: false,
  loading: () => <StageMessage text="กำลังวาดแผนที่…" />,
});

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

export function SimulateClient({ slug }: { slug: string }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const reducedMotion = useReducedMotion();
  const zoomRef = useRef<((dir: 1 | -1) => void) | null>(null);
  const [night, setNight] = useState(false);
  const [mode, setMode] = useState<ToolMode>('probe');
  const [probe, setProbe] = useState<Probe | null>(null);
  /** A saved setup to compare against (dashed line and the side-by-side numbers). */
  const [saved, setSaved] = useState<SimState | null>(null);
  const [missionId, setMissionId] = useState<string | null>(null);
  const mission = findMission(missionId);
  const [sound, setSound] = useState(false);
  const [copied, setCopied] = useState(false);
  /** Graphics quality: the user's choice, and the tier the scene draws now. */
  const [qualityPref, setQualityPref] = useState<QualityPref>('auto');
  /** 3D city or the light 2D map; kept in the shared link. */
  const [view, setView] = useState<'3d' | '2d'>('3d');
  useEffect(() => setQualityPref(loadPref()), []);
  const pickQuality = useCallback((p: QualityPref) => {
    setQualityPref(p);
    savePref(p);
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setPlace(null);
    setError(false);
    setProbe(null);
    setSaved(null);
    setMissionId(null);
    dispatch({ type: 'set', patch: { tools: [] } });
    loadPlace(slug, ctrl.signal)
      .then((p) => {
        // A shared link: start from its setup, moment and probe.
        const shared = decodeShare(window.location.search, p.city.sizeM, MAX_TOOLS);
        const m = findMission(shared.mission);
        if (m) {
          setMissionId(m.id);
          dispatch({ type: 'set', patch: { ...m.setup, tools: [], preset: -1 } });
        }
        if (Object.keys(shared.patch).length) dispatch({ type: 'set', patch: shared.patch });
        if (shared.probe) setProbe(shared.probe);
        setView(shared.view);
        setPlace(p);
      })
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  // Kept on this thread only to measure impact (buildings, roads, POIs) on the frames the worker sends.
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

  const { rain, duration, drain, canal, barrier, pattern, tools } = state;
  const scenario = useMemo(
    () => toScenario({ ...initialState, rain, duration, drain, canal, barrier, pattern, tools }),
    [rain, duration, drain, canal, barrier, pattern, tools],
  );
  const end = timelineEnd(state);
  // Compare against: the mission's storm with nothing placed, else a saved setup, else (null) the barrier flipped.
  const compare = useMemo(
    () => (mission ? toScenario({ ...initialState, ...mission.setup, tools: [] }) : saved ? toScenario(saved) : null),
    [mission, saved],
  );
  const timeline = useFloodTimeline(place, scenario, end, compare);
  const frameIndex = Math.round(state.hours / STEP_H);
  const depth = timeline.frame(frameIndex);
  const stats = timeline.statsAt(frameIndex);
  const dry = useMemo(() => (place ? new Float32Array(place.meta.width * place.meta.height) : null), [place]);
  const shown = depth ?? dry;
  const impact = useMemo(() => (sandbox && shown ? sandbox.impactOf(shown) : null), [sandbox, shown]);
  const version = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: bump once per new depth array
  const depthVersion = useMemo(() => ++version.current, [shown]);
  const computing = timeline.ready < timeline.total;
  // Playback waits for the model rather than running ahead of it.
  const limitH = computing ? Math.max(0, timeline.ready - 1) * STEP_H : end;
  const limitRef = useRef(limitH);
  limitRef.current = limitH;

  // Playback loop.
  useEffect(() => {
    if (!state.playing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      dispatch({ type: 'tick', dtSec: Math.min(0.1, (t - last) / 1000), limitH: limitRef.current });
      last = t;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [state.playing]);

  const maxTools = mission?.maxTools ?? MAX_TOOLS;
  const missionValid = mission ? onMission(mission, state) : false;
  // biome-ignore lint/correctness/useExhaustiveDependencies: recomputed as frames arrive (version)
  const missionResult = useMemo(
    () => (mission ? judge(mission, timeline.series, timeline.ghost, timeline.total) : null),
    [mission, timeline.version, timeline.total],
  );
  const ghostDepth = saved && !mission ? timeline.ghostFrame(frameIndex) : undefined;
  const savedImpact = useMemo(
    () => (sandbox && ghostDepth ? sandbox.impactOf(ghostDepth) : null),
    [sandbox, ghostDepth],
  );
  const savedLowCm = timeline.ghost[frameIndex]?.cm;

  // Keep the address bar in step with the scene, so copying it shares exactly this.
  useEffect(() => {
    if (!place) return;
    const t = setTimeout(() => {
      const q = new URLSearchParams(encodeShare(state, probe, missionId, view));
      // Developer switches are not part of the scene but must survive the rewrite.
      const now = new URLSearchParams(window.location.search);
      for (const k of ['perf', 'quality']) {
        const v = now.get(k);
        if (v) q.set(k, v);
      }
      window.history.replaceState(null, '', `${window.location.pathname}?${q}`);
    }, 400);
    return () => clearTimeout(t);
  }, [place, state, probe, missionId, view]);
  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}?${encodeShare(state, probe, missionId, view)}`;
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: document.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The user closed the share sheet, or the clipboard is blocked: nothing to do.
    }
  };

  // Rain and thunder, once the user turns the sound on.
  const ambience = useRef<Ambience | null>(null);
  useEffect(() => {
    if (!sound) return;
    const a = new Ambience();
    void a.resume();
    ambience.current = a;
    return () => {
      a.close();
      ambience.current = null;
    };
  }, [sound]);

  // Safe places to walk to: hospitals, schools and stations, and the tall landmark buildings.
  const shelters = useMemo(() => {
    if (!place) return [];
    const { pois, landmarks = [] } = place.city;
    return [
      ...pois.map((p) => ({ x: p.x, y: p.y, name: p.name ?? POI_KIND[p.kind], kind: POI_KIND[p.kind] })),
      ...landmarks.filter((l) => l.h >= 30).map((l) => ({ x: l.x, y: l.y, name: l.n, kind: 'อาคารสูง' })),
    ];
  }, [place]);
  const probeCell = probe && sandbox ? sandbox.cellAt(probe.x, probe.y) : -1;
  const probeCm = probeCell >= 0 && shown ? (shown[probeCell] ?? 0) * 100 : 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: recomputed as frames arrive (version)
  const probeSeries = useMemo(
    () => (probeCell >= 0 ? timeline.cellSeries(probeCell) : []),
    [probeCell, timeline.version],
  );
  const route = useMemo(() => {
    if (!probe || !sandbox || !shown) return null;
    return sandbox.route(
      shown,
      [probe.x, probe.y],
      shelters.map((s) => [s.x, s.y]),
    );
  }, [probe, sandbox, shown, shelters]);
  const probeRoute: ProbeRoute | null | undefined = !probe
    ? undefined
    : route
      ? { ...(shelters[route.target] ?? { name: '', kind: '' }), lengthM: route.lengthM, maxCm: route.maxCm }
      : null;

  const onPick = useCallback(
    (x: number, y: number) => {
      const half = (place?.city.sizeM ?? 0) / 2;
      if (Math.abs(x) > half || Math.abs(y) > half) return;
      if (mode === 'probe') {
        setProbe({ x, y });
        return;
      }
      if (mode === 'erase') {
        let best = -1;
        let bestD = 40;
        tools.forEach((t, i) => {
          const d = Math.hypot(t.x - x, t.y - y);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        if (best >= 0) dispatch({ type: 'set', patch: { tools: tools.filter((_, i) => i !== best) } });
        return;
      }
      if (tools.length >= maxTools) return;
      dispatch({ type: 'set', patch: { tools: [...tools, { kind: mode, x: Math.round(x), y: Math.round(y) }] } });
    },
    [mode, tools, place, maxTools],
  );

  const lowCm = Math.round(stats?.lowCm ?? 0);
  const rainNow = stats?.rainMmH ?? 0;
  const drainNow = stats?.drainMmH ?? 0;
  const excess = Math.max(0, rainNow - drainNow);
  const status = statusOf(excess, lowCm);
  const raining = state.hours < state.duration;
  const rainIntensity = raining ? Math.min(1, rainNow / 160) : 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `sound` re-applies the rain to a fresh Ambience
  useEffect(() => {
    ambience.current?.setRain(rainIntensity);
  }, [rainIntensity, sound]);

  const startMission = (m: Mission) => {
    setMissionId(m.id);
    setSaved(null);
    setMode('pump');
    dispatch({ type: 'set', patch: { ...m.setup, tools: [], preset: -1, hours: 0, playing: false } });
  };
  const chartLabels = mission
    ? { now: 'ที่คุณวาง (ตอนนี้)', ghost: 'ถ้าไม่ทำอะไรเลย', ghostShort: 'ไม่ทำอะไร' }
    : saved
      ? { now: 'ตอนนี้', ghost: 'ฉากที่บันทึกไว้', ghostShort: 'ที่บันทึก' }
      : state.barrier
        ? { now: 'มีคันกั้นน้ำ (ตอนนี้)', ghost: 'ถ้าไม่มีคันกั้นน้ำ', ghostShort: 'ไม่มีคัน' }
        : { now: 'ไม่มีคันกั้นน้ำ (ตอนนี้)', ghost: 'ถ้ามีคันกั้นน้ำ', ghostShort: 'มีคัน' };

  return (
    <main className="flex min-h-dvh flex-col bg-[#0E1F1D]">
      <section
        aria-label={view === '2d' ? 'แผนที่น้ำท่วม 2 มิติ' : 'ฉากเมือง 3 มิติ'}
        className="relative h-[62vh] min-h-[420px] md:h-[min(78vh,760px)]"
      >
        {place && shown && impact && view === '2d' ? (
          <FloodMap2D
            city={place.city}
            meta={place.meta}
            depth={shown}
            depthVersion={depthVersion}
            barrier={state.barrier}
            peakCm={impact.peak}
            zoomRef={zoomRef}
            onPick={onPick}
            cursor={mode === 'probe' ? 'pointer' : 'crosshair'}
            probe={probe ? { ...probe, cm: probeCm } : null}
            tools={tools}
            route={route?.path ?? null}
          />
        ) : place && shown && impact ? (
          <CityScene
            city={place.city}
            meta={place.meta}
            depth={shown}
            depthVersion={depthVersion}
            barrier={state.barrier}
            rain={rainIntensity}
            peakCm={impact.peak}
            reducedMotion={reducedMotion}
            zoomRef={zoomRef}
            night={night}
            onPick={onPick}
            cursor={mode === 'probe' ? 'pointer' : 'crosshair'}
            probe={probe ? { ...probe, cm: probeCm } : null}
            tools={tools}
            route={route?.path ?? null}
            quality={qualityPref}
          />
        ) : (
          <StageMessage text={error ? 'โหลดข้อมูลเมืองไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลเมือง…'} />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 md:gap-3 md:p-6">
          <PlacePicker current={slug} />
          <nav
            aria-label="โหมด"
            className="pointer-events-auto flex shrink-0 rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] p-1 backdrop-blur-[16px]"
          >
            <span
              aria-current="page"
              className="rounded-full bg-[#F2F6F4] px-3 py-2 font-semibold text-[#0E1F1D] text-[14px] md:px-4"
            >
              สำรวจ
            </span>
            <Link
              href={`/practice/${(drillFor(slug) ?? drills[0])?.place}`}
              className="rounded-full px-3 py-2 font-semibold text-[#F2F6F4] text-[14px] hover:bg-white/10 md:px-4"
            >
              ซ้อม
            </Link>
          </nav>
          <button
            type="button"
            onClick={() => setView((v) => (v === '2d' ? '3d' : '2d'))}
            aria-label={view === '2d' ? 'ดูเมือง 3 มิติ' : 'ดูแผนที่ 2 มิติ'}
            title={view === '2d' ? 'ดูเมือง 3 มิติ' : 'ดูแผนที่ 2 มิติ (ลื่นกว่า)'}
            className="pointer-events-auto ml-auto flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] px-3 font-semibold text-[#F2F6F4] text-[14px] backdrop-blur-[16px] hover:bg-[rgba(14,31,29,0.75)] md:px-4"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="hidden size-4 md:block"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
            >
              {view === '2d' ? (
                <path d="M12 3 3 8l9 5 9-5-9-5ZM3 8v8l9 5 9-5V8M12 13v8" />
              ) : (
                <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5ZM9 4v13.5M15 6.5V20" />
              )}
            </svg>
            <span className="font-mono">{view === '2d' ? '3D' : '2D'}</span>
          </button>
          <button
            type="button"
            onClick={share}
            aria-label="แชร์ฉากนี้"
            className="pointer-events-auto flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] px-3 font-semibold text-[#F2F6F4] text-[14px] backdrop-blur-[16px] hover:bg-[rgba(14,31,29,0.75)] md:px-4"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <circle cx="18" cy="5" r="2.5" />
              <circle cx="6" cy="12" r="2.5" />
              <circle cx="18" cy="19" r="2.5" />
              <path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4" />
            </svg>
            <span aria-live="polite" className="sr-only md:not-sr-only">
              {copied ? 'คัดลอกลิงก์แล้ว' : 'แชร์'}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={sound}
            aria-label="เสียงฝน"
            onClick={() => setSound((v) => !v)}
            className="pointer-events-auto hidden min-h-11 min-w-11 shrink-0 cursor-pointer md:flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] px-3 font-semibold text-[#F2F6F4] text-[14px] backdrop-blur-[16px] hover:bg-[rgba(14,31,29,0.75)] md:px-4"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M4 9h4l5-4v14l-5-4H4z" strokeLinejoin="round" />
              {sound ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="m17 9 5 6M22 9l-5 6" />}
            </svg>
            <span className="sr-only md:not-sr-only">{sound ? 'เสียงเปิด' : 'เสียงปิด'}</span>
          </button>
          {view === '3d' && (
            <button
              type="button"
              aria-pressed={night}
              onClick={() => setNight((n) => !n)}
              className="pointer-events-auto hidden min-h-11 min-w-11 shrink-0 cursor-pointer md:flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] px-3 font-semibold md:px-4 text-[#F2F6F4] text-[14px] backdrop-blur-[16px] hover:bg-[rgba(14,31,29,0.75)]"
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
          )}
          {view === '3d' && (
            <div className="hidden md:contents">
              <QualityMenu pref={qualityPref} onPref={pickQuality} />
            </div>
          )}
          <SceneMenu
            sound={sound}
            onSound={() => setSound((v) => !v)}
            night={view === '3d' ? night : null}
            onNight={() => setNight((n) => !n)}
            quality={view === '3d' ? qualityPref : null}
            onQuality={pickQuality}
          />
          <HazardNav slug={slug} current="flood" className="hidden md:flex" />
        </div>
        {place && view === '3d' && <Suggest2D active={qualityPref === 'auto'} onSwitch={() => setView('2d')} />}
        {place && (
          <ToolPalette
            mode={mode}
            onMode={setMode}
            count={tools.length}
            max={maxTools}
            onClear={() => dispatch({ type: 'set', patch: { tools: [] } })}
          />
        )}
        {place && probe && (
          <ProbeCard
            cm={probeCm}
            building={probeCell >= 0 && !!sandbox?.isBuilding(probeCell)}
            series={probeSeries}
            hours={state.hours}
            end={end}
            duration={state.duration}
            route={probeRoute}
            onClose={() => setProbe(null)}
          />
        )}
        {place && computing && (
          <p
            role="status"
            className="absolute bottom-9 left-3 flex items-center gap-2 rounded-full border border-white/16 bg-[rgba(14,31,29,0.7)] px-3 py-1.5 text-[13px] text-[#F2F6F4] backdrop-blur-[16px] md:bottom-10 md:left-6"
          >
            <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-[#8DBBE0]" />
            กำลังคำนวณน้ำ {Math.round((timeline.ready / Math.max(1, timeline.total)) * 100)}%
          </p>
        )}
        {place && (
          <p className="absolute right-3 bottom-9 text-[12px] text-white/70 md:bottom-10">{place.city.attribution}</p>
        )}
      </section>

      <ControlBand state={state} dispatch={dispatch} status={status} onZoom={(d) => zoomRef.current?.(d)} />
      <MissionSection
        active={mission}
        result={missionResult}
        valid={missionValid}
        used={tools.length}
        onStart={startMission}
        onStop={() => setMissionId(null)}
      />
      <div className="bg-surface">
        <WaveDivider fill="var(--jlp-surface-muted)" />
      </div>
      <SettingsSection
        state={state}
        dispatch={dispatch}
        compare={
          <ComparePanel
            saved={saved ? describeSetup(saved) : null}
            disabled={!!mission}
            onSave={() => setSaved(state)}
            onClear={() => setSaved(null)}
            rows={
              saved && impact && savedImpact && savedLowCm !== undefined
                ? [
                    {
                      label: `น้ำที่${place?.city.lowSpot.name ?? 'จุดต่ำ'}`,
                      unit: 'ซม.',
                      now: lowCm,
                      was: Math.round(savedLowCm),
                    },
                    {
                      label: 'ตึกที่น้ำเกิน 30 ซม.',
                      unit: 'หลัง',
                      now: impact.buildingsOver30cm,
                      was: savedImpact.buildingsOver30cm,
                    },
                    {
                      label: 'ถนนที่รถเก๋งผ่านไม่ได้',
                      unit: 'กม.',
                      now: impact.roadKmImpassable,
                      was: savedImpact.roadKmImpassable,
                      digits: 1,
                    },
                  ]
                : null
            }
          />
        }
      />
      <div className="bg-surface-muted">
        <WaveDivider fill="#0E1F1D" />
      </div>
      {place && impact && (
        <AnalysisSection
          city={place.city}
          impact={impact}
          lowCm={lowCm}
          rain={rainNow}
          drain={drainNow}
          excess={excess}
          networkPct={stats?.networkPct ?? canal}
          chart={{
            series: timeline.series,
            ghost: timeline.ghost,
            labels: chartLabels,
            duration: state.duration,
            end,
            hours: state.hours,
          }}
        />
      )}
    </main>
  );
}
