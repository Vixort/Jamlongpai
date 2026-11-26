'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { drillFor } from '../_lib/drills';
import { WIND_DIRS, windName } from '../_lib/fire';
import { type LoadedPlace, loadPlace } from '../_lib/model';
import { hoursMin, useReducedMotion } from '../_lib/useReducedMotion';
import { arrivalAt, burntRai, MAX_MIN, runWildfire, SEASONS, type WildfireParams } from '../_lib/wildfire';
import { HazardNav } from './HazardNav';
import { PlacePicker } from './PlacePicker';
import type { ScenePin } from './TerrainScene';

const TerrainScene = dynamic(() => import('./TerrainScene'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-[#C9D6D1]">กำลังสร้างภูเขา 3 มิติ…</p>,
});

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.62)] backdrop-blur-[16px] text-[#F2F6F4]';

/** Fire minutes played per real second. */
const SPEEDS = [10, 30, 60] as const;

type Pt = [number, number];
type Tool = 'start' | 'break';

const th = (n: number) => Math.round(n).toLocaleString('th-TH');

/** Wildfire explore mode: pick where it starts, the wind, the season and firebreaks; watch it climb. */
export function WildfireClient({ slug }: { slug: string }) {
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const [p, setP] = useState<WildfireParams>({
    start: [700, -400],
    season: 'peak',
    windKmh: 10,
    windFrom: 90,
    breaks: [],
  });
  const [tool, setTool] = useState<Tool>('start');
  const [pending, setPending] = useState<Pt | null>(null);
  /** Fire clock, minutes; −1 = not lit yet. */
  const [t, setT] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(30);
  const reduced = useReducedMotion();
  const live = useRef({ t: -1 });

  useEffect(() => {
    const ctrl = new AbortController();
    loadPlace(slug, ctrl.signal)
      .then(setPlace)
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  const run = useMemo(() => (place ? runWildfire(place, p) : null), [place, p]);
  // The same fire on a calm day, to show what the slope alone does.
  const calm = useMemo(() => (place ? runWildfire(place, { ...p, windKmh: 0, breaks: [] }) : null), [place, p]);
  const to = ((p.windFrom + 180) * Math.PI) / 180;
  const fire = useMemo(() => (run ? { run, live, windTo: [Math.sin(to), Math.cos(to)] as Pt } : undefined), [run, to]);

  useEffect(() => {
    live.current.t = t;
  }, [t]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let clock = Math.max(0, live.current.t);
    let shown = -1;
    const loop = (now: number) => {
      clock += Math.min(0.1, (now - last) / 1000) * speed;
      last = now;
      live.current.t = clock;
      const q = Math.floor(clock);
      if (q !== shown) {
        shown = q;
        setT(q);
      }
      if (clock >= MAX_MIN) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed]);

  const change = (patch: Partial<WildfireParams>) => {
    setP((v) => ({ ...v, ...patch }));
    setPlaying(false);
    setT(-1);
  };

  const onPick = (x: number, y: number) => {
    if (tool === 'start') change({ start: [x, y] });
    else if (!pending) setPending([x, y]);
    else {
      change({ breaks: [...p.breaks, [pending, [x, y]]] });
      setPending(null);
    }
  };

  // Landmarks other than the low spot (the main temple is both).
  const landmarks = (place?.city.landmarks ?? []).filter(
    (l) => place && !l.n.startsWith(place.city.lowSpot.name.slice(0, 12)),
  );
  const spots = place
    ? [
        { name: place.city.lowSpot.name, x: place.city.lowSpot.x, y: place.city.lowSpot.y },
        ...landmarks.map((l) => ({ name: l.n, x: l.x, y: l.y })),
      ]
    : [];
  const reach = place && run ? spots.map((s) => ({ ...s, min: arrivalAt(place, run, s.x, s.y) })) : [];
  const calmReach = place && calm ? spots.map((s) => arrivalAt(place, calm, s.x, s.y)) : [];
  const bNow = run && t >= 0 ? run.bArr.filter((a) => a <= t).length : 0;
  const bAll = run ? run.bArr.filter((a) => Number.isFinite(a)).length : 0;
  const season = SEASONS.find((s) => s.id === p.season);
  const drill = drillFor(slug, 'wildfire');
  const pins: ScenePin[] = [
    { x: p.start[0], y: p.start[1], text: 'จุดเริ่มไฟ', tone: 'warn' },
    ...landmarks.map((l) => ({ x: l.x, y: l.y, text: l.n, tone: 'info' as const })),
    ...(pending ? [{ x: pending[0], y: pending[1], text: 'แตะอีกจุดเพื่อจบแนว', tone: 'safe' as const }] : []),
  ];
  const lines = p.breaks.map((b) => ({ pts: b, color: '#F5D547', width: 5 }));

  return (
    <main className="relative h-dvh min-h-[600px] overflow-hidden bg-[#0E1F1D]">
      <section aria-label="ภูเขาจำลอง 3 มิติ ขณะเกิดไฟป่า" className="absolute inset-0">
        {place && fire ? (
          <TerrainScene
            place={place}
            fire={fire}
            onPick={onPick}
            cursor="crosshair"
            pins={pins}
            lines={lines}
            focus={[0, 100]}
            reducedMotion={reduced}
          />
        ) : (
          <p className="flex h-full items-center justify-center text-[#C9D6D1]">
            {error ? 'โหลดข้อมูลพื้นที่ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลภูเขา…'}
          </p>
        )}
      </section>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-2 p-3 md:gap-3 md:p-5">
        <PlacePicker current={slug} hazard="wildfire" />
        <HazardNav slug={slug} current="wildfire" />
        <nav aria-label="โหมด" className={`pointer-events-auto flex rounded-full p-1 text-[14px] ${glass}`}>
          <span aria-current="page" className="rounded-full bg-[#F2F6F4] px-4 py-2 font-semibold text-[#0E1F1D]">
            สำรวจ
          </span>
          {drill && (
            <Link
              href={`/practice/${drill.place}/wildfire`}
              className="rounded-full px-4 py-2 text-[#C9D6D1] hover:text-white"
            >
              ซ้อม
            </Link>
          )}
        </nav>
        {t >= 0 && run && (
          <div
            role="status"
            className={`pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2 md:mr-[440px] md:ml-auto ${glass}`}
          >
            <span className="font-bold font-mono text-[18px]">{hoursMin(t)}</span>
            <span className="text-[14px] text-[#C9D6D1]">
              ไหม้ไปแล้วราว {th(burntRai(run, t))} ไร่{bNow ? ` · ถึงอาคาร ${th(bNow)} หลัง` : ''}
            </span>
          </div>
        )}
      </header>

      <aside
        aria-label="ตั้งค่าไฟป่า"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 pb-8 md:inset-y-0 md:right-0 md:left-auto md:w-[420px] md:items-center md:p-5"
      >
        <div className="pointer-events-auto flex max-h-[min(58dvh,760px)] w-full flex-col overflow-hidden rounded-[22px] bg-surface text-ink shadow-[0_18px_48px_rgba(0,0,0,0.35)] md:max-h-[calc(100dvh-120px)]">
          <div className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain p-5">
            <div className="flex flex-col gap-1.5">
              <p className="font-semibold text-[14px] text-primary">ไฟป่า · ทดลองดูไฟลามบนภูเขาจริง</p>
              <h1 className="font-bold text-[22px] leading-tight">ไฟขึ้นเนินเร็วกว่าลงเนินแค่ไหน</h1>
              <p className="text-[14px] text-ink-2 leading-[1.6]">
                ความสูงพื้นดินจริงจากดาวเทียม ทิศตะวันตกคือยอดดอย ทิศตะวันออกลาดลงสู่ตัวเมืองเชียงใหม่
              </p>
            </div>

            <div className="flex gap-2" role="radiogroup" aria-label="แตะแผนที่เพื่อ">
              {(
                [
                  { id: 'start', name: 'ย้ายจุดเริ่มไฟ' },
                  { id: 'break', name: 'วาดแนวกันไฟ' },
                ] as const
              ).map((o) => (
                <label
                  key={o.id}
                  className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 p-2 text-[14px] ${tool === o.id ? 'border-primary bg-primary-tint font-semibold' : 'border-transparent bg-surface-muted'}`}
                >
                  <input
                    type="radio"
                    name="tool"
                    checked={tool === o.id}
                    onChange={() => {
                      setTool(o.id);
                      setPending(null);
                    }}
                    className="size-4 accent-[var(--jlp-primary)]"
                  />
                  {o.name}
                </label>
              ))}
            </div>
            {tool === 'break' && (
              <div className="-mt-3 flex items-center justify-between gap-2 text-[13px] text-ink-2 leading-[1.5]">
                <span>แตะสองจุดบนแผนที่ จะได้แนวกันไฟ (ถางเชื้อเพลิงออก) เป็นเส้นตรง</span>
                {p.breaks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => change({ breaks: [] })}
                    className="shrink-0 cursor-pointer rounded-full bg-surface-muted px-3 py-1.5 font-semibold text-ink"
                  >
                    ลบทั้งหมด
                  </button>
                )}
              </div>
            )}

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-semibold text-[15px]">ช่วงเวลาของปี</legend>
              {SEASONS.map((o) => (
                <label
                  key={o.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-[14px] border-2 p-3 text-[15px] leading-[1.5] ${p.season === o.id ? 'border-primary bg-primary-tint' : 'border-transparent bg-surface-muted hover:border-primary/40'}`}
                >
                  <input
                    type="radio"
                    name="season"
                    checked={p.season === o.id}
                    onChange={() => change({ season: o.id })}
                    className="mt-1 size-4 shrink-0 accent-[var(--jlp-primary)]"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold">
                      {o.label} <span className="font-normal text-ink-2">({o.month})</span>
                    </span>
                    <span className="text-[13px] text-ink-2">{o.note}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-semibold text-[15px]">ลมพัดมาจากทิศ{windName(p.windFrom)}</legend>
              <div className="grid grid-cols-4 gap-1.5">
                {WIND_DIRS.map((d) => (
                  <button
                    key={d.deg}
                    type="button"
                    aria-pressed={p.windFrom === d.deg}
                    onClick={() => change({ windFrom: d.deg })}
                    className={`flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-[10px] border-2 text-[13px] ${p.windFrom === d.deg ? 'border-primary bg-primary-tint font-semibold' : 'border-transparent bg-surface-muted hover:border-primary/40'}`}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      style={{ transform: `rotate(${d.deg + 180}deg)` }}
                    >
                      <path
                        d="M12 3v18M5 10l7-7 7 7"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </svg>
                    {d.name.replace('ตะวันออก', 'ตอ.').replace('ตะวันตก', 'ตต.').replace('เฉียง', '')}
                  </button>
                ))}
              </div>
              <label className="mt-1 flex flex-col gap-1 text-[15px]">
                <span className="flex justify-between">
                  <span>ความแรงลม</span>
                  <span className="font-mono font-semibold">{p.windKmh} กม./ชม.</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={2}
                  value={p.windKmh}
                  onChange={(e) => change({ windKmh: Number(e.target.value) })}
                  className="accent-[var(--jlp-primary)]"
                />
              </label>
            </fieldset>

            {run && (
              <section aria-labelledby="wf-result" className="flex flex-col gap-2 rounded-[14px] bg-surface-muted p-3">
                <h2 id="wf-result" className="font-semibold text-[15px]">
                  ผลโดยประมาณใน 12 ชั่วโมง: ไหม้ราว {th(burntRai(run, MAX_MIN))} ไร่
                </h2>
                <ul className="flex flex-col gap-1 text-[14px] text-ink-body leading-[1.6]">
                  {reach.map((r, i) => (
                    <li key={r.name}>
                      · {r.name}: {Number.isFinite(r.min) ? `ไฟถึงในราว ${hoursMin(r.min)}` : 'ไฟไปไม่ถึงใน 12 ชม.'}
                      {p.windKmh > 0 && Number.isFinite(calmReach[i] ?? Number.POSITIVE_INFINITY)
                        ? ` (ถ้าลมสงบ ${hoursMin(calmReach[i] as number)})`
                        : ''}
                    </li>
                  ))}
                  <li>· อาคารที่ไฟลามไปถึงขอบ {th(bAll)} หลัง</li>
                </ul>
                {season?.id === 'wet' && (
                  <p className="text-[14px] leading-[1.6]">หน้าฝนเชื้อเพลิงเปียก ไฟแทบไม่ลาม ลองเปลี่ยนเป็นหน้าแล้งเพื่อเทียบ</p>
                )}
              </section>
            )}

            <details className="text-[14px] text-ink-body leading-[1.65]">
              <summary className="cursor-pointer font-semibold text-ink">ทำไมไฟป่าขึ้นเนินเร็ว</summary>
              <div className="mt-2 flex flex-col gap-2">
                <p>
                  เปลวไฟเอนเข้าหาพื้นเนินด้านบน ความร้อนจึงอบใบไม้ข้างหน้าให้แห้งและติดไฟเร็ว ยิ่งชันยิ่งเร็ว ทุกๆ ความชัน 10 องศา
                  ไฟขึ้นเนินเร็วขึ้นราวเท่าตัว ส่วนลงเนินจะช้าลงราวครึ่งหนึ่ง
                </p>
                <p>
                  ถ้าคุณอยู่บนเนินเหนือไฟ อย่าวิ่งขึ้นเนินหนี ให้หลบออกด้านข้างไปทางถนน ลำห้วย หรือที่โล่งที่ไม่มีเชื้อเพลิง แล้วโทรแจ้ง 1362
                  (สายด่วนกรมอุทยานแห่งชาติฯ) หรือ 199
                </p>
                <p>
                  แบบจำลองนี้ใช้กฎง่ายๆ เรื่องความชัน ลม และเชื้อเพลิงตามความสูง ไม่มีลูกไฟปลิวข้ามแนวกันไฟ ไม่มีแผนที่เชื้อเพลิงจริง
                  และพื้นดินจากดาวเทียมรวมความสูงของต้นไม้ไว้ด้วย
                </p>
              </div>
            </details>
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-black/8 border-t bg-surface px-5 py-4">
            {t >= 0 && (
              <label className="flex flex-col gap-1 text-[14px]">
                <span className="flex justify-between">
                  <span>เลื่อนดูเวลา</span>
                  <span className="font-mono">
                    {hoursMin(t)} / {MAX_MIN / 60} ชม.
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={MAX_MIN}
                  step={5}
                  value={Math.min(t, MAX_MIN)}
                  onChange={(e) => {
                    setPlaying(false);
                    setT(Number(e.target.value));
                  }}
                  className="accent-[var(--jlp-primary)]"
                />
              </label>
            )}
            <div className="flex gap-2">
              {playing ? (
                <button
                  type="button"
                  onClick={() => setPlaying(false)}
                  className="min-h-12 flex-1 cursor-pointer rounded-full border-2 border-primary px-6 font-bold text-[16px] text-primary hover:bg-primary-tint"
                >
                  หยุดชั่วคราว
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!run}
                  onClick={() => {
                    if (t < 0 || t >= MAX_MIN) setT(0);
                    setPlaying(true);
                  }}
                  className="min-h-12 flex-1 cursor-pointer rounded-full bg-primary px-6 font-bold text-[16px] text-white hover:bg-primary-strong disabled:cursor-wait disabled:opacity-60"
                >
                  {t < 0 || t >= MAX_MIN ? 'เริ่มจุดไฟ' : 'เล่นต่อ'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSpeed((v) => SPEEDS[(SPEEDS.indexOf(v) + 1) % SPEEDS.length] ?? 30)}
                aria-label={`ความเร็ว ${speed} นาทีต่อวินาที`}
                className="min-h-12 cursor-pointer rounded-full bg-surface-muted px-4 font-semibold text-[14px]"
              >
                ×{speed}
              </button>
            </div>
          </div>
        </div>
      </aside>

      <p className="pointer-events-none absolute bottom-2 left-3 max-w-[60%] rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/90 backdrop-blur-[8px] md:bottom-3 md:left-5 md:max-w-[calc(100%-480px)]">
        ไฟลามตามกฎง่ายๆ ของความชัน ลม และฤดู ใช้ฝึกคิด ไม่ใช่การพยากรณ์ไฟป่าจริง · {place?.city.attribution ?? ''}
      </p>
    </main>
  );
}
