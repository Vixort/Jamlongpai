'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { LogoMark } from '../../_components/site/Logo';
import { clockAt, drillFor, type TsunamiDrill } from '../_lib/drills';
import { type LoadedPlace, loadPlace } from '../_lib/model';
import { evacPath, FRAME_S, seaLevel, tCell, WALK_MS } from '../_lib/tsunami';
import { useReducedMotion } from '../_lib/useReducedMotion';
import { depthAt, useTsunami } from '../_lib/useTsunami';
import type { Phase } from './DrillClient';
import { DrillDebrief } from './DrillDebrief';
import { DrillPanel } from './DrillPanel';
import type { SceneLine, ScenePin } from './TerrainScene';

const TerrainScene = dynamic(() => import('./TerrainScene'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-[#C9D6D1]">กำลังสร้างชายฝั่ง 3 มิติ…</p>,
});

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.62)] backdrop-blur-[16px] text-[#F2F6F4]';

type Pt = [number, number];

/** Model minutes per real second while the story runs; faster for the long wait before the last event. */
const PACE = 0.6;
const FAST = 3;
/** Water this deep and flowing knocks an adult over, metres. */
const KNOCK_M = 0.3;

const th = (n: number, d = 0) => n.toLocaleString('th-TH', { maximumFractionDigits: d, minimumFractionDigits: d });

/** A walk the user started: along `pts` at walking pace from minute `t0`, ending upstairs or on high ground. */
interface Move {
  t0: number;
  pts: Pt[];
  cum: number[];
  end: 'tall' | 'high';
  endZ: number;
}
type Where = 'ground' | 'tall' | 'high';

function moveOf(t0: number, pts: Pt[], end: Move['end'], endZ: number): Move {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Pt;
    const b = pts[i] as Pt;
    cum.push((cum[i - 1] as number) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { t0, pts, cum, end, endZ };
}

/** Where the user is at minute `time`, given the walks they started. */
function posAt(moves: Move[], home: Pt, time: number): { pt: Pt; where: Where; move?: Move; leftM: number } {
  let m: Move | undefined;
  for (const mv of moves) if (mv.t0 <= time) m = mv;
  if (!m) return { pt: home, where: 'ground', leftM: 0 };
  const total = m.cum[m.cum.length - 1] as number;
  const d = Math.max(0, (time - m.t0) * 60 * WALK_MS);
  if (d >= total) return { pt: m.pts[m.pts.length - 1] as Pt, where: m.end, move: m, leftM: 0 };
  let i = 1;
  while ((m.cum[i] as number) < d) i++;
  const a = m.pts[i - 1] as Pt;
  const b = m.pts[i] as Pt;
  const u = (d - (m.cum[i - 1] as number)) / Math.max(1e-6, (m.cum[i] as number) - (m.cum[i - 1] as number));
  return { pt: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], where: 'ground', move: m, leftM: total - d };
}

/** Water depth (m) in one cell at minute t. */
function cellDepth(frames: Int16Array[], t: number, c: number): number {
  if (!frames.length || c < 0) return 0;
  const f = Math.max(0, Math.min(frames.length - 1, (t * 60) / FRAME_S));
  const i = Math.floor(f);
  const a = (frames[i] as Int16Array)[c] as number;
  const b = (frames[Math.min(frames.length - 1, i + 1)] as Int16Array)[c] as number;
  return (a + (b - a) * (f - i)) / 100;
}

/**
 * The tsunami drill: a tourist on Patong beach on a December morning. The sea draws back, the
 * siren sounds, and the waves come in on the model's clock while the user walks where they chose,
 * at walking pace. The summary reports the deepest water they met on the ground.
 */
export function TsunamiDrillClient({ slug }: { slug: string }) {
  const drill = drillFor(slug, 'tsunami') as TsunamiDrill;
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<Phase>('intro');
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  /** Model clock, minutes since the earthquake far out at sea. */
  const [t, setT] = useState(0);
  const [moves, setMoves] = useState<Move[]>([]);
  const reduced = useReducedMotion();

  useEffect(() => {
    const ctrl = new AbortController();
    loadPlace(slug, ctrl.signal)
      .then(setPlace)
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  const tl = useTsunami(place, drill.amp);
  const buf = useMemo(() => (tl.grid ? new Float32Array(tl.grid.n * tl.grid.n) : null), [tl.grid]);
  const [version, setVersion] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: refill the same buffer for each new time or frame batch
  useEffect(() => {
    if (!buf) return;
    depthAt(tl.frames, phase === 'intro' ? 0 : t, buf);
    setVersion((v) => v + 1);
  }, [buf, t, phase, tl.frames.length]);
  const sea = useMemo(
    () => (tl.grid && buf ? { tg: tl.grid, depth: buf, version } : undefined),
    [tl.grid, buf, version],
  );

  const home: Pt = useMemo(() => [drill.home.x, drill.home.y], [drill]);
  const signRoute = useMemo(
    () => (tl.grid && place ? evacPath(tl.grid, place.city, home) : null),
    [tl.grid, place, home],
  );

  const event = drill.events[at];
  const trigger = event && 'atMin' in event.trigger ? event.trigger.atMin : Number.POSITIVE_INFINITY;
  const reached = t >= trigger;

  // Story clock: runs until the next event is due (and never past what the worker has computed).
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
      setT((v) => Math.min(trigger, tl.readyMin, v + dt * pace));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, event, reached, trigger, at, tl.readyMin]);

  const chosen = useMemo(() => new Set(Object.values(picks).flat()), [picks]);

  const choose = (ids: string[]) => {
    if (!event) return;
    setPicks((p) => ({ ...p, [event.id]: ids }));
    const picked = event.choices.filter((c) => ids.includes(c.id));
    const cost = picked.reduce((s, c) => s + c.costMin, 0);
    const go = picked.find((c) => c.go)?.go;
    // What you do first takes time; you set off after that, and the sea does not wait.
    const t0 = t + cost;
    const cur = posAt(moves, home, t0);
    if (go && tl.grid && place && cur.where !== 'high' && !(go === 'tall' && cur.where === 'tall')) {
      if (go === 'tall') {
        setMoves((m) => [...m, moveOf(t0, [cur.pt, [drill.tall.x, drill.tall.y]], 'tall', 0)]);
      } else {
        const p = evacPath(tl.grid, place.city, cur.pt);
        if (p) setMoves((m) => [...m, moveOf(t0, [cur.pt, ...p.pts.slice(1)], 'high', p.endZ)]);
      }
    }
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
    setMoves([]);
    setPhase('intro');
  };

  const clock = clockAt(drill, t / 60);
  const now = posAt(moves, home, t);
  const nowCell = tl.grid ? tCell(tl.grid, now.pt[0], now.pt[1]) : -1;
  const nowDepth = now.where === 'ground' ? cellDepth(tl.frames, t, nowCell) : 0;

  // The deepest water the user stood or walked in, sampled every frame of the model.
  const exposure = useMemo(() => {
    let max = 0;
    let when = 0;
    if (!tl.grid) return { max, when };
    for (let s = 0; s <= t; s += FRAME_S / 60) {
      const p = posAt(moves, home, s);
      if (p.where !== 'ground') continue;
      const d = cellDepth(tl.frames, s, tCell(tl.grid, p.pt[0], p.pt[1]));
      if (d > max) {
        max = d;
        when = s;
      }
    }
    return { max, when };
  }, [tl.grid, tl.frames, moves, home, t]);

  const status =
    now.where === 'tall' ? (
      <span>
        คุณอยู่ชั้น 4 ของ{drill.tall.label}
        {cellDepth(tl.frames, t, nowCell) > 0.05 && (
          <>
            {' '}
            · น้ำข้างล่างลึก <span className="font-mono font-semibold">{th(cellDepth(tl.frames, t, nowCell), 1)}</span> ม.
          </>
        )}
      </span>
    ) : now.where === 'high' ? (
      <span className="font-semibold text-primary">คุณถึงที่สูง {Math.round(now.move?.endZ ?? 15)} ม. แล้ว</span>
    ) : nowDepth > KNOCK_M ? (
      <span className="font-semibold text-alert">
        น้ำตรงที่คุณอยู่ลึก <span className="font-mono">{th(nowDepth, 1)}</span> ม. และไหลแรง
      </span>
    ) : now.move ? (
      <span>
        กำลังเดินไป{now.move.end === 'tall' ? drill.tall.label : 'ที่สูง'} อีกราว{' '}
        <span className="font-mono font-semibold">{th(Math.round(now.leftM / 10) * 10)}</span> ม.
      </span>
    ) : nowDepth > 0.05 ? (
      <span className="font-semibold text-alert">น้ำเริ่มท่วมตรงที่คุณอยู่</span>
    ) : (
      'ยังไม่มีน้ำตรงที่คุณอยู่'
    );

  const outcome = (() => {
    if (!tl.grid || !tl.arr || !tl.maxH) return null;
    const hc = tCell(tl.grid, home[0], home[1]);
    const parts = [
      `ในแบบจำลองครั้งนี้ คลื่นลูกแรกขึ้นถึงตรงที่คุณนั่งบนชายหาดราวนาทีที่ ${th(tl.arr[hc] as number)} และน้ำตรงนั้นลึกสุดราว ${th(tl.maxH[hc] as number, 1)} ม.`,
    ];
    if (exposure.max > KNOCK_M)
      parts.push(
        `คุณเจอน้ำลึกราว ${th(exposure.max, 1)} ม. ตอนนาทีที่ ${th(exposure.when)} ขณะยังอยู่บนพื้น น้ำที่ไหลแรงลึกเพียงครึ่งเมตรก็ทำให้ล้มและถูกพัดไปพร้อมเศษซากได้`,
      );
    else if (now.where === 'tall') parts.push(`คุณขึ้นไปอยู่ชั้นบนของ${drill.tall.label}ได้ก่อนน้ำมาถึง`);
    else if (now.where === 'high') parts.push('คุณเดินถึงที่สูงได้ก่อนน้ำมาถึง');
    else parts.push('คุณไม่ได้เจอน้ำลึก แต่ยังไม่ได้อยู่ในที่ปลอดภัย');
    return parts.join(' ');
  })();

  const pins: ScenePin[] = [
    { x: now.pt[0], y: now.pt[1], text: drill.home.label, tone: nowDepth > KNOCK_M ? 'warn' : 'you' },
  ];
  const lines: SceneLine[] = [];
  if (at >= 1 && phase !== 'intro') {
    pins.push({ x: drill.tall.x, y: drill.tall.y, text: drill.tall.label, tone: 'info' });
    if (signRoute) {
      const end = signRoute.pts[signRoute.pts.length - 1] as Pt;
      pins.push({ x: end[0], y: end[1], text: `ที่สูง ${Math.round(signRoute.endZ)} ม.`, tone: 'safe' });
      lines.push({ pts: signRoute.pts, color: '#22C55E', width: 3, dashed: true });
    }
  }
  for (const m of moves) lines.push({ pts: m.pts, color: '#4B8CC4', width: 5 });

  return (
    <main className="relative h-dvh min-h-[560px] overflow-hidden bg-[#0E1F1D]">
      <section aria-label="หาดป่าตองจำลอง 3 มิติ ขณะเกิดสึนามิ" className="absolute inset-0">
        {place && sea ? (
          <TerrainScene
            place={place}
            sea={sea}
            pins={pins}
            lines={lines}
            focus={[-170, -110]}
            lowPin={false}
            reducedMotion={reduced}
          />
        ) : (
          <p className="flex h-full items-center justify-center text-[#C9D6D1]">
            {error ? 'โหลดข้อมูลพื้นที่ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลชายฝั่ง…'}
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
            href={`/simulate/${slug}/tsunami`}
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
              ระดับทะเล {seaLevel(drill.amp, t) >= 0 ? '+' : ''}
              {th(seaLevel(drill.amp, t), 1)} ม.
            </span>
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
          ready={!!sea && tl.done}
          step={at + 1}
          steps={drill.events.length}
          onBegin={() => setPhase('running')}
          onChoose={choose}
          onNext={next}
        />
      )}

      <p className="pointer-events-none absolute bottom-2 left-3 max-w-[60%] rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/90 backdrop-blur-[8px] md:bottom-3 md:left-5">
        พื้นทะเลเป็นค่าสมมุติ เวลาและความลึกเป็นค่าประมาณ ใช้ฝึกคิด ดูแผนที่อพยพจริงของจังหวัด
      </p>
      {place && (
        <p className="pointer-events-none absolute right-3 bottom-2 hidden rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/85 backdrop-blur-[8px] md:bottom-3 md:block">
          {place.city.attribution}
        </p>
      )}
    </main>
  );
}
