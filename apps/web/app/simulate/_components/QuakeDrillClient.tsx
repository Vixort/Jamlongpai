'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LogoMark } from '../../_components/site/Logo';
import { clockAt, drillFor, type QuakeDrill } from '../_lib/drills';
import { type LoadedPlace, loadPlace } from '../_lib/model';
import { buildingAt, envelope, feltAt, LEVEL_INFO, shakeCity } from '../_lib/quake';
import type { QuakeView } from './CityScene';
import type { Phase } from './DrillClient';
import { DrillDebrief } from './DrillDebrief';
import { DrillPanel } from './DrillPanel';
import { LevelChip } from './QuakeClient';

const CityScene = dynamic(() => import('./CityScene'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-[#C9D6D1]">กำลังสร้างเมือง 3 มิติ…</p>,
});

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.62)] backdrop-blur-[16px] text-[#F2F6F4]';

/** After the second decision the long wait for the shaking to end runs this many times faster. */
const FAST = 4;

/**
 * The earthquake drill: the city sways while the user, on a high floor of an office tower,
 * decides what to do during and after the shaking. The shaking story is measured in seconds
 * since the waves arrived; choices made after it ends add minutes to the clock.
 */
export function QuakeDrillClient({ slug }: { slug: string }) {
  const drill = drillFor(slug, 'quake') as QuakeDrill;
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<Phase>('intro');
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  /** Seconds since the shaking began, and minutes spent on actions afterwards. */
  const [sec, setSec] = useState(0);
  const [spentMin, setSpentMin] = useState(0);
  const live = useRef({ env: 0, mix: 0 });

  useEffect(() => {
    const ctrl = new AbortController();
    loadPlace(slug, ctrl.signal)
      .then(setPlace)
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  const shake = useMemo(() => (place ? shakeCity(place.city, drill.quake) : null), [place, drill]);
  const quake: QuakeView | undefined = useMemo(
    () => (shake ? { shake, bearing: drill.quake.bearing, live } : undefined),
    [shake, drill],
  );
  const dry = useMemo(() => (place ? new Float32Array(place.meta.width * place.meta.height) : null), [place]);
  const office = useMemo(() => (place ? buildingAt(place.city, drill.home.x, drill.home.y) : -1), [place, drill]);
  const tower = place && office >= 0 ? place.city.buildings[office] : undefined;
  const felt = tower ? feltAt(drill.quake, tower, drill.floor) : 1;

  const duration = shake?.durationS ?? 60;
  const env = envelope(sec, duration);
  const event = drill.events[at];
  const trigger = event && 'atSec' in event.trigger ? event.trigger.atSec : Number.POSITIVE_INFINITY;

  const reached = sec >= trigger;

  // The shaking keeps going (frozen in story time) while the user decides: the room is still moving.
  useEffect(() => {
    live.current.env = phase === 'intro' || phase === 'done' ? 0 : env;
  }, [env, phase]);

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
    const loop = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      setSec((s) => Math.min(trigger, s + dt * (at >= 2 ? FAST : 1)));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, event, reached, trigger, at]);

  const chosen = useMemo(() => new Set(Object.values(picks).flat()), [picks]);

  const choose = (ids: string[]) => {
    if (!event) return;
    setPicks((p) => ({ ...p, [event.id]: ids }));
    const minutes = event.choices.filter((c) => ids.includes(c.id)).reduce((s, c) => s + c.costMin, 0);
    setSpentMin((m) => m + minutes);
    setPhase('feedback');
  };

  const next = () => {
    setAt((i) => i + 1);
    setPhase('running');
  };

  const restart = () => {
    setAt(0);
    setPicks({});
    setSec(0);
    setSpentMin(0);
    setPhase('intro');
  };

  const clock = clockAt(drill, sec / 3600 + spentMin / 60);
  const shaking = phase !== 'intro' && env > 0.02;
  const status = shaking ? (
    <span className="flex flex-wrap items-center gap-2">
      แรงสั่นที่ชั้น {drill.floor}: <LevelChip level={felt} /> {LEVEL_INFO[felt].text}
    </span>
  ) : (
    'หยุดสั่นแล้ว แต่อาจมีอาฟเตอร์ช็อกตามมา'
  );

  return (
    <main className="relative h-dvh min-h-[560px] overflow-hidden bg-[#0E1F1D]">
      <section aria-label="เมืองจำลอง 3 มิติ ขณะเกิดแผ่นดินไหว" className="absolute inset-0">
        {place && dry && quake ? (
          <CityScene
            city={place.city}
            meta={place.meta}
            depth={dry}
            depthVersion={1}
            barrier={false}
            rain={0}
            peakCm={0}
            reducedMotion={false}
            quake={quake}
            noLowPin
            focus={[drill.home.x, drill.home.y]}
            marker={{ x: drill.home.x, y: drill.home.y, h: tower ? Math.max(3, tower.h) : 60, text: drill.home.label }}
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
            href={`/simulate/${slug}/quake`}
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
              {shaking ? `กำลังสั่น · วินาทีที่ ${Math.floor(sec)}` : 'หยุดสั่นแล้ว'}
            </span>
          </div>
        )}
      </header>

      {phase === 'done' ? (
        <DrillDebrief drill={drill} picks={picks} chosen={chosen} walk={null} slug={slug} onRestart={restart} />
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
          ready={!!place && !!quake}
          step={at + 1}
          steps={drill.events.length}
          onBegin={() => setPhase('running')}
          onChoose={choose}
          onNext={next}
        />
      )}

      <p className="pointer-events-none absolute bottom-2 left-3 max-w-[60%] rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/90 backdrop-blur-[8px] md:bottom-3 md:left-5">
        แรงสั่นเป็นค่าประมาณจากความสูงของตึก ภาพขยายการโยกให้เห็นชัดกว่าจริง ใช้ฝึกคิด ไม่ใช่การประเมินอาคาร
      </p>
      {place && (
        <p className="pointer-events-none absolute right-3 bottom-2 hidden rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/85 backdrop-blur-[8px] md:bottom-3 md:block">
          {place.city.attribution}
        </p>
      )}
    </main>
  );
}
