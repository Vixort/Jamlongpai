'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { drillFor } from '../_lib/drills';
import {
  defaultStart,
  type FireScenario,
  fireAt,
  fireCity,
  runFire,
  TRUCK_RANGE,
  TRUCKS,
  type TruckKind,
  WIND_DIRS,
  WIND_RANGE,
  windName,
} from '../_lib/fire';
import { type LoadedPlace, loadPlace } from '../_lib/model';
import { buildingAt } from '../_lib/quake';
import type { FireView } from './CityScene';
import { HazardNav } from './HazardNav';
import { PlacePicker } from './PlacePicker';

const CityScene = dynamic(() => import('./CityScene'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-[#C9D6D1]">กำลังสร้างเมือง 3 มิติ…</p>,
});

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.62)] backdrop-blur-[16px] text-[#F2F6F4]';

/** Fire minutes played per real second. */
const SPEEDS = [1, 3, 8] as const;

const th = (n: number) => Math.round(n).toLocaleString('th-TH');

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

/** Fire explore mode: pick where it starts, the wind and the engine, then watch it spread. */
export function FireClient({ slug }: { slug: string }) {
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const [s, setS] = useState<FireScenario>({
    windFrom: 45,
    windMs: 3,
    dry: true,
    truck: 'big',
    truckMin: 15,
    start: -1,
  });
  /** Fire clock in minutes; −1 = not lit yet. */
  const [t, setT] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(3);
  const [access, setAccess] = useState(true);
  const [night, setNight] = useState(true);
  const [focus, setFocus] = useState<[number, number] | undefined>(undefined);
  const reduced = useReducedMotion();
  const live = useRef({ t: -1, reach: 1 });

  useEffect(() => {
    const ctrl = new AbortController();
    loadPlace(slug, ctrl.signal)
      .then((p) => {
        const start = defaultStart(p.city);
        setS((v) => ({ ...v, start }));
        setFocus(fireCity(p.city).centre[start]);
        setPlace(p);
      })
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  const fc = useMemo(() => (place ? fireCity(place.city) : null), [place]);
  const run = useMemo(() => (place && s.start >= 0 ? runFire(place.city, s) : null), [place, s]);
  // The same fire with a small engine that comes quickly, to show what access and time are worth.
  const best = useMemo(
    () => (place && s.start >= 0 ? runFire(place.city, { ...s, truck: 'small', truckMin: TRUCK_RANGE[0] }) : null),
    [place, s],
  );
  const fire: FireView | undefined = useMemo(
    () => (fc && run ? { fc, run, live, truck: access ? s.truck : null } : undefined),
    [fc, run, access, s.truck],
  );
  const dry = useMemo(() => (place ? new Float32Array(place.meta.width * place.meta.height) : null), [place]);
  const end = run ? Math.ceil(run.endMin + 8) : 60;

  useEffect(() => {
    live.current.t = t;
  }, [t]);
  useEffect(() => {
    live.current.reach = access ? 1 : 0;
  }, [access]);

  // Playback: the clock is written to the scene every frame; React sees it four times a second.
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
      const q = Math.floor(clock * 4) / 4;
      if (q !== shown) {
        shown = q;
        setT(q);
      }
      if (clock >= end) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, end]);

  const change = (patch: Partial<FireScenario>) => {
    setS((v) => ({ ...v, ...patch }));
    setPlaying(false);
    setT(-1);
  };

  const now = run && t >= 0 ? fireAt(run, t) : { burning: 0, burnt: 0 };
  const total = run ? run.burnt.wood + run.burnt.concrete : 0;
  const bestTotal = best ? best.burnt.wood + best.burnt.concrete : 0;
  const startPt = fc && s.start >= 0 ? fc.centre[s.start] : undefined;
  const startB = place && s.start >= 0 ? place.city.buildings[s.start] : undefined;
  const drill = drillFor(slug, 'fire');
  const engineIn = t >= s.truckMin;

  return (
    <main className="relative h-dvh min-h-[600px] overflow-hidden bg-[#0E1F1D]">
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
            reducedMotion={reduced}
            night={night}
            fire={fire}
            noLowPin
            focus={focus}
            onPick={(x, y) => {
              const i = buildingAt(place.city, x, y);
              if (i >= 0) change({ start: i });
            }}
            cursor="crosshair"
            marker={
              startPt && startB ? { x: startPt[0], y: startPt[1], h: Math.max(3, startB.h), text: 'จุดเริ่มไฟ' } : null
            }
          />
        ) : (
          <p className="flex h-full items-center justify-center text-[#C9D6D1]">
            {error ? 'โหลดข้อมูลเมืองไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลชุมชน…'}
          </p>
        )}
      </section>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-2 p-3 md:gap-3 md:p-5">
        <PlacePicker current={slug} hazard="fire" />
        <HazardNav slug={slug} current="fire" />
        <nav aria-label="โหมด" className={`pointer-events-auto flex rounded-full p-1 text-[14px] ${glass}`}>
          <span aria-current="page" className="rounded-full bg-[#F2F6F4] px-4 py-2 font-semibold text-[#0E1F1D]">
            สำรวจ
          </span>
          {drill && (
            <Link
              href={`/practice/${drill.place}/fire`}
              className="rounded-full px-4 py-2 text-[#C9D6D1] hover:text-white"
            >
              ซ้อม
            </Link>
          )}
        </nav>
        {t >= 0 && (
          <div
            role="status"
            className={`pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2 md:mr-[440px] md:ml-auto ${glass}`}
          >
            <span className="font-bold font-mono text-[18px]">นาทีที่ {Math.floor(t)}</span>
            <span className="text-[14px] text-[#C9D6D1]">
              กำลังไหม้ {th(now.burning)} · มอดแล้ว {th(now.burnt)} หลัง
              {engineIn ? ' · รถดับเพลิงถึงแล้ว' : ''}
            </span>
          </div>
        )}
      </header>

      <aside
        aria-label="ตั้งค่าไฟไหม้"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 pb-8 md:inset-y-0 md:right-0 md:left-auto md:w-[420px] md:items-center md:p-5"
      >
        <div className="pointer-events-auto flex max-h-[min(58dvh,760px)] w-full flex-col overflow-hidden rounded-[22px] bg-surface text-ink shadow-[0_18px_48px_rgba(0,0,0,0.35)] md:max-h-[calc(100dvh-120px)]">
          <div className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain p-5">
            <div className="flex flex-col gap-1.5">
              <p className="font-semibold text-[14px] text-primary">ไฟไหม้ชุมชน · ทดลองดูไฟลาม</p>
              <h1 className="font-bold text-[22px] leading-tight">ไฟลามเร็วแค่ไหน และรถดับเพลิงเข้าถึงไหม</h1>
              <p className="text-[14px] text-ink-2 leading-[1.6]">แตะบ้านบนแผนที่เพื่อเปลี่ยนจุดเริ่มไฟ</p>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-semibold text-[15px]">ลมพัดมาจากทิศ{windName(s.windFrom)}</legend>
              <div className="grid grid-cols-4 gap-1.5">
                {WIND_DIRS.map((d) => (
                  <button
                    key={d.deg}
                    type="button"
                    aria-pressed={s.windFrom === d.deg}
                    onClick={() => change({ windFrom: d.deg })}
                    className={`flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-[10px] border-2 text-[13px] ${s.windFrom === d.deg ? 'border-primary bg-primary-tint font-semibold' : 'border-transparent bg-surface-muted hover:border-primary/40'}`}
                  >
                    {/* The arrow points where the wind blows to. */}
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
                  <span className="font-mono font-semibold">{s.windMs} ม./วินาที</span>
                </span>
                <input
                  type="range"
                  min={WIND_RANGE[0]}
                  max={WIND_RANGE[1]}
                  step={1}
                  value={s.windMs}
                  onChange={(e) => change({ windMs: Number(e.target.value) })}
                  className="accent-[var(--jlp-primary)]"
                />
              </label>
              <div className="flex gap-2" role="radiogroup" aria-label="ฤดู">
                {[
                  { v: true, name: 'หน้าแล้ง' },
                  { v: false, name: 'หน้าฝน' },
                ].map((o) => (
                  <label
                    key={o.name}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 p-2 text-[14px] ${s.dry === o.v ? 'border-primary bg-primary-tint font-semibold' : 'border-transparent bg-surface-muted'}`}
                  >
                    <input
                      type="radio"
                      name="season"
                      checked={s.dry === o.v}
                      onChange={() => change({ dry: o.v })}
                      className="size-4 accent-[var(--jlp-primary)]"
                    />
                    {o.name}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-semibold text-[15px]">รถดับเพลิง</legend>
              {(Object.keys(TRUCKS) as TruckKind[]).map((k) => (
                <label
                  key={k}
                  className={`flex cursor-pointer items-start gap-3 rounded-[14px] border-2 p-3 text-[15px] leading-[1.5] ${s.truck === k ? 'border-primary bg-primary-tint' : 'border-transparent bg-surface-muted hover:border-primary/40'}`}
                >
                  <input
                    type="radio"
                    name="truck"
                    checked={s.truck === k}
                    onChange={() => change({ truck: k })}
                    className="mt-1 size-4 shrink-0 accent-[var(--jlp-primary)]"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold">{TRUCKS[k].name}</span>
                    <span className="text-[13px] text-ink-2">{TRUCKS[k].note}</span>
                  </span>
                </label>
              ))}
              <label className="mt-1 flex flex-col gap-1 text-[15px]">
                <span className="flex justify-between">
                  <span>มาถึงหลังไฟเริ่ม</span>
                  <span className="font-mono font-semibold">{s.truckMin} นาที</span>
                </span>
                <input
                  type="range"
                  min={TRUCK_RANGE[0]}
                  max={TRUCK_RANGE[1]}
                  step={1}
                  value={s.truckMin}
                  onChange={(e) => change({ truckMin: Number(e.target.value) })}
                  className="accent-[var(--jlp-primary)]"
                />
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[14px]">
                <input
                  type="checkbox"
                  checked={access}
                  onChange={(e) => setAccess(e.target.checked)}
                  className="size-4 accent-[var(--jlp-primary)]"
                />
                แสดงถนนที่รถเข้าได้ (เขียว) / เข้าไม่ได้ (แดง) และบ้านที่สายดับเพลิงเอื้อมถึง (ฟ้า)
              </label>
            </fieldset>

            {run && (
              <section
                aria-labelledby="fire-result"
                className="flex flex-col gap-2 rounded-[14px] bg-surface-muted p-3"
              >
                <h2 id="fire-result" className="font-semibold text-[15px]">
                  ผลโดยประมาณ: ไหม้ {th(total)} หลัง
                </h2>
                <ul className="flex flex-col gap-1 text-[14px] text-ink-body leading-[1.6]">
                  <li>
                    · บ้านไม้ {th(run.burnt.wood)} หลัง อาคารปูน {th(run.burnt.concrete)} หลัง
                  </li>
                  <li>
                    · ตอนรถมาถึง ไฟกำลังไหม้ {th(run.burningAtTruck)} หลัง สายดับเพลิงเอื้อมได้ราว {th(run.hoseM)} ม.
                    จากถนนที่รถเข้าได้
                  </li>
                  <li>· ไฟหยุดลามราวนาทีที่ {th(run.containedMin)}</li>
                </ul>
                {(s.truck !== 'small' || s.truckMin > TRUCK_RANGE[0]) && bestTotal < total && (
                  <p className="text-[14px] leading-[1.6]">
                    <span className="font-semibold">ลองเทียบ:</span> ถ้ารถเล็กเข้าซอยได้ภายใน {TRUCK_RANGE[0]} นาที จะไหม้ราว{' '}
                    {th(bestTotal)} หลัง
                  </p>
                )}
              </section>
            )}

            <details className="text-[14px] text-ink-body leading-[1.65]">
              <summary className="cursor-pointer font-semibold text-ink">ทำไมไฟในชุมชนบ้านไม้ลามเร็ว</summary>
              <div className="mt-2 flex flex-col gap-2">
                <p>
                  บ้านไม้ที่ปลูกชิดกันห่างไม่ถึงเมตร ความร้อนจากหลังหนึ่งทำให้อีกหลังติดไฟได้ในไม่กี่นาที ลมพัดเปลวไฟให้เอนและพาลูกไฟไปไกลขึ้น
                  ไฟจึงลามไปทางใต้ลมเร็วกว่าทางอื่นมาก
                </p>
                <p>
                  รถดับเพลิงคันใหญ่เข้าซอยแคบไม่ได้ ต้องลากสายจากถนนใหญ่ ยิ่งรถมาช้าไฟยิ่งใหญ่ จนรถคันเดียวคุมได้แค่ส่วนที่อยู่ใกล้ถนน
                  ซอยที่มีของวางขวางทำให้ลากสายช้าลงอีก
                </p>
                <p>แบบจำลองนี้ไม่รู้วัสดุจริงของแต่ละหลัง ถือว่าบ้านเตี้ยหลังเล็กเป็นบ้านไม้ และยังไม่นับรถคันที่สองหรือแหล่งน้ำ</p>
              </div>
            </details>

            <label className="flex cursor-pointer items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                checked={night}
                onChange={(e) => setNight(e.target.checked)}
                className="size-4 accent-[var(--jlp-primary)]"
              />
              กลางคืน
            </label>
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-black/8 border-t bg-surface px-5 py-4">
            {t >= 0 && (
              <label className="flex flex-col gap-1 text-[14px]">
                <span className="flex justify-between">
                  <span>เลื่อนดูเวลา</span>
                  <span className="font-mono">
                    {Math.floor(t)} / {end} นาที
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={end}
                  step={0.5}
                  value={Math.min(t, end)}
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
                    if (t < 0 || t >= end) setT(0);
                    setPlaying(true);
                  }}
                  className="min-h-12 flex-1 cursor-pointer rounded-full bg-primary px-6 font-bold text-[16px] text-white hover:bg-primary-strong disabled:cursor-wait disabled:opacity-60"
                >
                  {t < 0 || t >= end ? 'เริ่มจุดไฟ' : 'เล่นต่อ'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSpeed((v) => SPEEDS[(SPEEDS.indexOf(v) + 1) % SPEEDS.length] ?? 3)}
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
        ค่าประมาณจากระยะห่างระหว่างบ้าน ลม และฤดูเท่านั้น ไม่รู้วัสดุจริงของแต่ละหลัง ใช้ฝึกคิด ไม่ใช่การประเมินความเสี่ยงของชุมชนจริง
      </p>
    </main>
  );
}
