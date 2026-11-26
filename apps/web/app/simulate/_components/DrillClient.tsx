'use client';

import { FloodSandbox } from '@jamlongpai/sim-core';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { LogoMark } from '../../_components/site/Logo';
import {
  clockAt,
  drillChanges,
  drillFor,
  due,
  type FloodDrill,
  floodEffects,
  jitterRain,
  outcomeLine,
} from '../_lib/drills';
import { bodyLabel, initialState, type LoadedPlace, loadPlace, reducer, timelineEnd, toScenario } from '../_lib/model';
import { STEP_H, useFloodTimeline } from '../_lib/useFloodTimeline';
import { DrillDebrief } from './DrillDebrief';
import { DrillPanel, type WalkResult } from './DrillPanel';

const CityScene = dynamic(() => import('./CityScene'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-[#C9D6D1]">กำลังสร้างเมือง 3 มิติ…</p>,
});

export type Phase = 'intro' | 'running' | 'deciding' | 'feedback' | 'done';

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.62)] backdrop-blur-[16px] text-[#F2F6F4]';

/** Night falls about an hour and three quarters after a 17:00 start. */
const DUSK = 18.75;

export function DrillClient({ slug }: { slug: string }) {
  const drill = drillFor(slug) as FloodDrill;
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  /** This play's rain: the drill's, varied a little on each play when the drill asks for it. */
  const [rain, setRain] = useState(drill.storm.rain);
  const start = useMemo(
    () => ({ ...initialState, ...drill.storm, rain, tools: [], hours: 0, speed: 10, playing: false, preset: -1 }),
    [drill, rain],
  );
  const [sim, dispatch] = useReducer(reducer, start);
  const [phase, setPhase] = useState<Phase>('intro');
  /** Index of the next event to fire (or the one on screen). */
  const [at, setAt] = useState(0);
  /** Choice ids picked so far, per event id. */
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  const [walk, setWalk] = useState<WalkResult | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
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
      { city, origin: meta.origin, scenario: toScenario(start) },
    );
    return sb;
  }, [place, start]);

  // What the user did before the rain (cleared grates, a pump) changes the storm the model runs.
  const effects = useMemo(() => floodEffects(drill, picks), [drill, picks]);
  const scenario = useMemo(
    () => toScenario({ ...start, drain: start.drain + effects.drain, tools: effects.tools }),
    [start, effects],
  );
  // The comparison run: doing nothing if the user did something, else doing everything on offer.
  const changes = drillChanges(drill);
  const compare = useMemo(() => {
    if (!changes) return null;
    const other = effects.any ? { drain: 0, tools: [] } : floodEffects(drill, null);
    return toScenario({ ...start, drain: start.drain + other.drain, tools: other.tools });
  }, [changes, drill, effects.any, start]);
  const end = timelineEnd(start);
  const timeline = useFloodTimeline(place, scenario, end, compare);
  const frameIndex = Math.round(sim.hours / STEP_H);
  const dry = useMemo(() => (place ? new Float32Array(place.meta.width * place.meta.height) : null), [place]);
  const shown = timeline.frame(frameIndex) ?? dry;
  const stats = timeline.statsAt(frameIndex);
  const impact = useMemo(() => (sandbox && shown ? sandbox.impactOf(shown) : null), [sandbox, shown]);
  const version = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: bump once per new depth array
  const depthVersion = useMemo(() => ++version.current, [shown]);
  const computing = timeline.ready < timeline.total;
  const limitRef = useRef(end);
  limitRef.current = computing ? Math.max(0, timeline.ready - 1) * STEP_H : end;

  const homeCell = sandbox ? sandbox.cellAt(drill.home.x, drill.home.y) : -1;
  const homeCm = homeCell >= 0 && shown ? (shown[homeCell] ?? 0) * 100 : 0;
  // The warning comes an hour before the rain: no rain yet, and the clock reads an hour earlier.
  const early = !!drill.events[at]?.before && phase !== 'running' && sim.hours === 0;
  const rainNow = !early && sim.hours < sim.duration ? (stats?.rainMmH ?? 0) : 0;
  const clock = clockAt(drill, early ? -1 : sim.hours);

  // Playback.
  useEffect(() => {
    if (!sim.playing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      dispatch({ type: 'tick', dtSec: Math.min(0.1, (t - last) / 1000), limitH: limitRef.current });
      last = t;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sim.playing]);

  // Stop the storm when the next event happens; show the summary once the last one is answered.
  const event = drill.events[at];
  useEffect(() => {
    if (phase !== 'running') return;
    if (event && (due(event, sim.hours, homeCm) || sim.hours >= end)) {
      dispatch({ type: 'set', patch: { playing: false } });
      setPhase('deciding');
    } else if (!event) {
      dispatch({ type: 'set', patch: { playing: false } });
      setPhase('done');
    } else if (!sim.playing && sim.hours < end) {
      dispatch({ type: 'set', patch: { playing: true } });
    }
  }, [phase, event, sim.hours, sim.playing, homeCm, end]);

  const chosen = useMemo(() => new Set(Object.values(picks).flat()), [picks]);

  const begin = () => {
    if (drill.rainJitter) setRain(jitterRain(drill));
    setPhase('running');
  };

  const choose = (ids: string[]) => {
    if (!event || !shown || !sandbox || !place) return;
    setPicks((p) => ({ ...p, [event.id]: ids }));
    const picked = event.choices.filter((c) => ids.includes(c.id));
    if (picked.some((c) => c.route)) {
      const to = drill.routeTo ?? { kind: 'hospital', name: 'โรงพยาบาล' };
      const targets = place.city.pois.filter((p) => p.kind === to.kind);
      const r = sandbox.route(
        shown,
        [drill.home.x, drill.home.y],
        targets.map((h) => [h.x, h.y]),
        1.2,
      );
      setWalk(
        r
          ? {
              path: r.path,
              name: targets[r.target]?.name
                ? `${to.kind === 'station' ? 'สถานี' : ''}${targets[r.target]?.name}`
                : to.name,
              lengthM: r.lengthM,
              maxCm: r.maxCm,
            }
          : { path: null, name: to.name, lengthM: 0, maxCm: 0 },
      );
    }
    // Time spent while the storm is on lets the water keep rising.
    const minutes = event.before ? 0 : picked.reduce((s, c) => s + c.costMin, 0);
    if (minutes > 0) dispatch({ type: 'set', patch: { hours: Math.min(limitRef.current, sim.hours + minutes / 60) } });
    setPhase('feedback');
  };

  const next = () => {
    setAt((i) => i + 1);
    setPhase('running');
  };

  const restart = () => {
    dispatch({ type: 'set', patch: { hours: 0, playing: false } });
    setAt(0);
    setPicks({});
    setWalk(null);
    setPhase('intro');
    setRain(drill.storm.rain);
  };

  const night = drill.startClock + sim.hours >= DUSK;

  return (
    <main className="relative h-dvh min-h-[560px] overflow-hidden bg-[#0E1F1D]">
      <section aria-label="เมืองจำลอง 3 มิติ" className="absolute inset-0">
        {place && shown && impact ? (
          <CityScene
            city={place.city}
            meta={place.meta}
            depth={shown}
            depthVersion={depthVersion}
            barrier={false}
            rain={Math.min(1, rainNow / 160)}
            peakCm={impact.peak}
            reducedMotion={false}
            night={night}
            probe={{ ...drill.home, cm: homeCm }}
            probeLabel={drill.home.label}
            route={walk?.path ?? null}
            tools={effects.tools}
          />
        ) : (
          <p className="flex h-full items-center justify-center text-[#C9D6D1]">
            {error ? 'โหลดข้อมูลเมืองไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลเมือง…'}
          </p>
        )}
      </section>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-2 p-3 md:gap-3 md:p-5">
        <Link
          href="/"
          aria-label="หน้าแรก"
          className={`pointer-events-auto flex min-h-11 items-center gap-2 rounded-full px-3 ${glass}`}
        >
          <LogoMark />
          <span className="hidden font-semibold text-[14px] sm:inline">ซ้อมรับมือ · {drill.title}</span>
        </Link>
        <nav aria-label="โหมด" className={`pointer-events-auto flex rounded-full p-1 ${glass}`}>
          <Link
            href={`/simulate/${slug}`}
            className="rounded-full px-4 py-2 text-[#C9D6D1] text-[14px] hover:text-white"
          >
            สำรวจ
          </Link>
          <span
            aria-current="page"
            className="rounded-full bg-[#F2F6F4] px-4 py-2 font-semibold text-[#0E1F1D] text-[14px]"
          >
            ซ้อม
          </span>
        </nav>
        {phase !== 'intro' && (
          <div
            role="status"
            className={`pointer-events-auto ml-auto flex items-center gap-3 rounded-full px-4 py-2 ${glass}`}
          >
            <span className="font-bold font-mono text-[18px]">{clock}</span>
            <span className="text-[14px] text-[#C9D6D1]">
              {rainNow > 1 ? `ฝน ${Math.round(rainNow)} มม./ชม.` : sim.hours < 0.05 ? 'ฝนยังไม่ตก' : 'ฝนหยุดแล้ว'}
            </span>
            <span className="hidden text-[14px] sm:inline">
              {drill.home.label} <span className="font-mono font-semibold">{Math.round(homeCm)}</span> ซม. ·{' '}
              {bodyLabel(homeCm)}
            </span>
          </div>
        )}
      </header>

      {phase === 'done' ? (
        <DrillDebrief
          drill={drill}
          picks={picks}
          chosen={chosen}
          walk={walk}
          slug={slug}
          onRestart={restart}
          outcome={changes ? outcomeLine(drill, rain, effects.any, timeline.series, timeline.ghost) : null}
        />
      ) : (
        <DrillPanel
          drill={drill}
          phase={phase}
          event={phase === 'deciding' || phase === 'feedback' ? event : undefined}
          picked={event ? picks[event.id] : undefined}
          chosen={chosen}
          walk={walk}
          status={
            <>
              น้ำที่{drill.home.label}ตอนนี้ <span className="font-mono font-semibold text-ink">{Math.round(homeCm)}</span>{' '}
              ซม. ({bodyLabel(homeCm)})
            </>
          }
          clock={clock}
          ready={!!place && !!impact}
          step={at + 1}
          steps={drill.events.length}
          onBegin={begin}
          onChoose={choose}
          onNext={next}
        />
      )}

      <p className="pointer-events-none absolute bottom-2 left-3 max-w-[60%] rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/90 backdrop-blur-[8px] md:bottom-3 md:left-5">
        ความลึกเป็นค่าประมาณจากแบบจำลองอย่างง่าย ใช้ฝึกคิด ไม่ใช่การพยากรณ์
      </p>
      {place && (
        <p className="pointer-events-none absolute right-3 bottom-2 hidden rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/85 backdrop-blur-[8px] md:bottom-3 md:block">
          {place.city.attribution}
        </p>
      )}
    </main>
  );
}
