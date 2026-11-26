'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LogoMark } from '../../_components/site/Logo';
import { clockAt, drillFor, type WildfireDrill } from '../_lib/drills';
import { type LoadedPlace, loadPlace } from '../_lib/model';
import { hoursMin, useReducedMotion } from '../_lib/useReducedMotion';
import { arrivalAt, burntRai, nearestFlameM, runWildfire } from '../_lib/wildfire';
import type { Phase } from './DrillClient';
import { DrillDebrief } from './DrillDebrief';
import { DrillPanel } from './DrillPanel';
import type { SceneLine, ScenePin, TerrainSceneProps } from './TerrainScene';

const TerrainScene = dynamic(() => import('./TerrainScene'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-[#C9D6D1]">กำลังสร้างภูเขา 3 มิติ…</p>,
});

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.62)] backdrop-blur-[16px] text-[#F2F6F4]';

type Pt = [number, number];

/** Fire minutes per real second while the story runs; faster for the long wait before the last event. */
const PACE = 1;
const FAST = 8;

const th = (n: number) => Math.round(n).toLocaleString('th-TH');

/**
 * The wildfire drill: a hiker on Doi Suthep sees smoke below on a dry March afternoon. The fire
 * runs uphill with the wind while the user decides where to go; where they go is where the model
 * checks whether the fire reaches them.
 */
export function WildfireDrillClient({ slug }: { slug: string }) {
  const drill = drillFor(slug, 'wildfire') as WildfireDrill;
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<Phase>('intro');
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  /** Fire clock, minutes since the first flame. */
  const [t, setT] = useState(0);
  /** Where the user has been, in order; the last one is where they are. */
  const [trail, setTrail] = useState<{ pt: Pt; label: string; leftAt: number; arriveAt: number }[]>([]);
  const live = useRef({ t: -1 });
  const reduced = useReducedMotion();

  useEffect(() => {
    const ctrl = new AbortController();
    loadPlace(slug, ctrl.signal)
      .then(setPlace)
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  const run = useMemo(
    () => (place ? runWildfire(place, { ...drill.fire, start: [drill.origin.x, drill.origin.y], breaks: [] }) : null),
    [place, drill],
  );
  const fire: TerrainSceneProps['fire'] = useMemo(() => {
    if (!run) return undefined;
    const to = ((drill.fire.windFrom + 180) * Math.PI) / 180;
    return { run, live, windTo: [Math.sin(to), Math.cos(to)] as Pt };
  }, [run, drill]);

  const homePt: Pt = useMemo(() => [drill.home.x, drill.home.y], [drill]);
  const here = trail.length ? trail[trail.length - 1] : undefined;
  const pos: Pt = here ? here.pt : homePt;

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
    const pace = at >= 4 ? FAST : PACE;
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
    const picked = event.choices.filter((c) => ids.includes(c.id));
    const dest = picked.find((c) => c.goTo)?.goTo;
    // You leave now and get there by the time the choice has taken; the fire does not wait.
    const cost = picked.reduce((s, c) => s + c.costMin, 0);
    if (dest) setTrail((tr) => [...tr, { pt: [dest.x, dest.y], label: dest.label, leftAt: t, arriveAt: t + cost }]);
    setT((v) => v + cost);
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
    setTrail([]);
    setPhase('intro');
  };

  const clock = clockAt(drill, t / 60);
  const hereArr = place && run ? arrivalAt(place, run, pos[0], pos[1]) : Number.POSITIVE_INFINITY;
  const near = place && run ? nearestFlameM(place, run, t, pos[0], pos[1]) : Number.POSITIVE_INFINITY;
  const status =
    t >= hereArr ? (
      <span className="font-semibold text-alert">ไฟลามมาถึงจุดที่คุณอยู่แล้ว</span>
    ) : Number.isFinite(near) ? (
      <span>
        แนวไฟอยู่ห่างคุณราว <span className="font-mono font-semibold">{th(Math.max(10, Math.round(near / 10) * 10))}</span>{' '}
        ม.{here ? ` · คุณอยู่ที่${here.label}` : ''}
      </span>
    ) : (
      'ยังไม่เห็นไฟ'
    );

  // Was the user still standing somewhere when the fire got there?
  const caught = useMemo(() => {
    if (!place || !run) return null;
    const stops = [{ pt: homePt, label: 'จุดที่เห็นควัน' }, ...trail];
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i] as { pt: Pt; label: string };
      const left = i + 1 < stops.length ? (trail[i] as { leftAt: number }).leftAt : t;
      const a = arrivalAt(place, run, s.pt[0], s.pt[1]);
      if (a <= left) return { label: s.label, at: a };
    }
    return null;
  }, [place, run, trail, t, homePt]);

  const outcome = (() => {
    if (!place || !run) return null;
    const homeArr = arrivalAt(place, run, homePt[0], homePt[1]);
    const parts = [
      `ในแบบจำลองครั้งนี้ ไฟจากเชิงเนินลามขึ้นมาถึงจุดที่คุณเห็นควันราวนาทีที่ ${th(homeArr)} และไหม้ป่าไปราว ${th(burntRai(run, t))} ไร่ ภายในเวลาที่ซ้อม`,
    ];
    if (caught) parts.push(`ไฟมาถึง${caught.label}ราวนาทีที่ ${th(caught.at)} ขณะที่คุณยังอยู่ตรงนั้น`);
    else if (here)
      parts.push(
        Number.isFinite(hereArr)
          ? `ส่วน${here.label}ที่คุณไปอยู่ ไฟมาถึงหลังคุณไปถึงราว ${hoursMin(hereArr - here.arriveAt)} ซึ่งเป็นเวลาพอให้ออกจากพื้นที่ได้`
          : `ส่วน${here.label}ที่คุณไปอยู่ ไฟไม่ลามไปถึงภายใน 12 ชั่วโมง`,
      );
    return parts.join(' ');
  })();

  const pins: ScenePin[] = [{ x: pos[0], y: pos[1], text: drill.home.label, tone: caught ? 'warn' : 'you' }];
  if (at >= 1 && phase !== 'intro') pins.push({ x: drill.origin.x, y: drill.origin.y, text: 'จุดที่ไฟเริ่ม', tone: 'info' });
  const lines: SceneLine[] = trail.length
    ? [{ pts: [homePt, ...trail.map((s) => s.pt)], color: '#4B8CC4', width: 4, dashed: true }]
    : [];

  return (
    <main className="relative h-dvh min-h-[560px] overflow-hidden bg-[#0E1F1D]">
      <section aria-label="ดอยสุเทพจำลอง 3 มิติ ขณะเกิดไฟป่า" className="absolute inset-0">
        {place && fire ? (
          <TerrainScene
            place={place}
            fire={fire}
            pins={pins}
            lines={lines}
            focus={[drill.home.x, drill.home.y]}
            lowPin={false}
            reducedMotion={reduced}
          />
        ) : (
          <p className="flex h-full items-center justify-center text-[#C9D6D1]">
            {error ? 'โหลดข้อมูลพื้นที่ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลภูเขา…'}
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
            href={`/simulate/${slug}/wildfire`}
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
        ไฟลามตามกฎง่ายๆ ของความชัน ลม และฤดู ใช้ฝึกคิด ไม่ใช่การพยากรณ์ไฟป่าจริง
      </p>
      {place && (
        <p className="pointer-events-none absolute right-3 bottom-2 hidden rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/85 backdrop-blur-[8px] md:bottom-3 md:block">
          {place.city.attribution}
        </p>
      )}
    </main>
  );
}
