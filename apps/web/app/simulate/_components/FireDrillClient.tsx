'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LogoMark } from '../../_components/site/Logo';
import { clockAt, drillFor, type FireDrill } from '../_lib/drills';
import { fireCity, nearestFireM, runFire } from '../_lib/fire';
import { type LoadedPlace, loadPlace } from '../_lib/model';
import { buildingAt } from '../_lib/quake';
import type { FireView } from './CityScene';
import type { Phase } from './DrillClient';
import { DrillDebrief } from './DrillDebrief';
import { DrillPanel } from './DrillPanel';

const CityScene = dynamic(() => import('./CityScene'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-[#C9D6D1]">กำลังสร้างเมือง 3 มิติ…</p>,
});

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.62)] backdrop-blur-[16px] text-[#F2F6F4]';

/** Fire minutes per real second while the story runs; faster for the long wait before the last event. */
const PACE = 0.7;
const FAST = 5;

/**
 * The fire drill: a fire starts in the community at 2 a.m. and spreads house to house while the
 * user, at home with family, decides what to do. Every action takes minutes and the fire keeps
 * spreading meanwhile.
 */
export function FireDrillClient({ slug }: { slug: string }) {
  const drill = drillFor(slug, 'fire') as FireDrill;
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<Phase>('intro');
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  /** Fire clock, minutes since the first flame. */
  const [t, setT] = useState(0);
  const live = useRef({ t: -1, reach: 0 });

  useEffect(() => {
    const ctrl = new AbortController();
    loadPlace(slug, ctrl.signal)
      .then(setPlace)
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  const fc = useMemo(() => (place ? fireCity(place.city) : null), [place]);
  const start = useMemo(() => (place ? buildingAt(place.city, drill.origin.x, drill.origin.y) : -1), [place, drill]);
  const home = useMemo(() => (place ? buildingAt(place.city, drill.home.x, drill.home.y) : -1), [place, drill]);
  const run = useMemo(
    () => (place && start >= 0 ? runFire(place.city, { ...drill.fire, start }) : null),
    [place, drill, start],
  );
  const fire: FireView | undefined = useMemo(() => (fc && run ? { fc, run, live, truck: null } : undefined), [fc, run]);
  const dry = useMemo(() => (place ? new Float32Array(place.meta.width * place.meta.height) : null), [place]);
  const homeB = place && home >= 0 ? place.city.buildings[home] : undefined;
  const homeIgn = run && home >= 0 ? (run.ign[home] as number) : Number.POSITIVE_INFINITY;

  const event = drill.events[at];
  const trigger = event && 'atMin' in event.trigger ? event.trigger.atMin : Number.POSITIVE_INFINITY;
  const reached = t >= trigger;

  useEffect(() => {
    live.current.t = phase === 'intro' ? -1 : t;
  }, [t, phase]);

  // Story clock: runs until the next event is due.
  useEffect(() => {
    if (phase !== 'running') return;
    if (!event) {
      setPhase('done');
      return;
    }
    if (reached) {
      setPhase('deciding');
      return;
    }
    let raf = 0;
    let last = performance.now();
    const pace = at >= 5 ? FAST : PACE;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setT((v) => Math.min(trigger, v + dt * pace));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, event, reached, trigger, at]);

  const chosen = useMemo(() => new Set(Object.values(picks).flat()), [picks]);

  const choose = (ids: string[]) => {
    if (!event) return;
    setPicks((p) => ({ ...p, [event.id]: ids }));
    // What you do takes time; the fire does not wait.
    const minutes = event.choices.filter((c) => ids.includes(c.id)).reduce((s, c) => s + c.costMin, 0);
    setT((v) => v + minutes);
    setPhase('feedback');
  };

  const next = () => {
    setAt((i) => i + 1);
    setPhase('running');
  };

  const restart = () => {
    setAt(0);
    setPicks({});
    setT(0);
    setPhase('intro');
  };

  const clock = clockAt(drill, t / 60);
  const near = place && run ? nearestFireM(place.city, run, t, drill.home.x, drill.home.y) : Number.POSITIVE_INFINITY;
  const homeOut = run && home >= 0 ? (run.out[home] as number) : Number.POSITIVE_INFINITY;
  const status =
    t >= homeOut ? (
      <span className="font-semibold text-alert">บ้านคุณไหม้ไปแล้ว</span>
    ) : t >= homeIgn ? (
      <span className="font-semibold text-alert">ไฟลามถึงบ้านคุณแล้ว</span>
    ) : Number.isFinite(near) ? (
      <span>
        ไฟอยู่ห่างบ้านคุณราว <span className="font-mono font-semibold">{Math.max(5, Math.round(near / 5) * 5)}</span> ม.
      </span>
    ) : (
      'ยังไม่เห็นไฟใกล้บ้าน'
    );
  const outcome =
    run && Number.isFinite(homeIgn)
      ? `ในแบบจำลองครั้งนี้ ไฟลามถึงบ้านคุณราวนาทีที่ ${Math.round(homeIgn)} หลังไฟเริ่ม และไหม้ทั้งหมดราว ${(run.burnt.wood + run.burnt.concrete).toLocaleString('th-TH')} หลัง เวลาช่วงแรกจึงเป็นเวลาที่มีค่าที่สุด`
      : null;

  return (
    <main className="relative h-dvh min-h-[560px] overflow-hidden bg-[#0E1F1D]">
      <section aria-label="ชุมชนจำลอง 3 มิติ ขณะเกิดไฟไหม้" className="absolute inset-0">
        {place && dry && fire ? (
          <CityScene
            city={place.city}
            meta={place.meta}
            depth={dry}
            depthVersion={1}
            barrier={false}
            rain={0}
            peakCm={0}
            reducedMotion={false}
            night
            fire={fire}
            noLowPin
            focus={[drill.home.x, drill.home.y]}
            marker={{ x: drill.home.x, y: drill.home.y, h: homeB ? Math.max(3, homeB.h) : 8, text: drill.home.label }}
          />
        ) : (
          <p className="flex h-full items-center justify-center text-[#C9D6D1]">
            {error ? 'โหลดข้อมูลเมืองไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลชุมชน…'}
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
            href={`/simulate/${slug}/fire`}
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
            <span className="text-[14px] text-[#C9D6D1]">ไฟเริ่มมาแล้ว {Math.floor(t)} นาที</span>
          </div>
        )}
      </header>

      {phase === 'done' ? (
        <DrillDebrief
          drill={drill}
          picks={picks}
          chosen={chosen}
          walk={null}
          slug={slug}
          onRestart={restart}
          outcome={outcome}
        />
      ) : (
        <DrillPanel
          drill={drill}
          phase={phase}
          event={phase === 'deciding' || phase === 'feedback' ? event : undefined}
          picked={event ? picks[event.id] : undefined}
          chosen={chosen}
          walk={null}
          status={status}
          clock={clock}
          ready={!!fire}
          step={at + 1}
          steps={drill.events.length}
          onBegin={() => setPhase('running')}
          onChoose={choose}
          onNext={next}
        />
      )}

      <p className="pointer-events-none absolute bottom-2 left-3 max-w-[60%] rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/90 backdrop-blur-[8px] md:bottom-3 md:left-5">
        ไฟลามตามแบบจำลองอย่างง่าย ไม่รู้วัสดุจริงของแต่ละหลัง ใช้ฝึกคิด ไม่ใช่การประเมินความเสี่ยงของชุมชนจริง
      </p>
      {place && (
        <p className="pointer-events-none absolute right-3 bottom-2 hidden rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/85 backdrop-blur-[8px] md:bottom-3 md:block">
          {place.city.attribution}
        </p>
      )}
    </main>
  );
}
