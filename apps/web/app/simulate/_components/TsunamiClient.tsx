'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { drillFor } from '../_lib/drills';
import { type LoadedPlace, loadPlace } from '../_lib/model';
import { END_MIN, evacPath, MOMENTS, seaLevel, tCell, WALK_MS, WAVES } from '../_lib/tsunami';
import { useReducedMotion } from '../_lib/useReducedMotion';
import { depthAt, useTsunami } from '../_lib/useTsunami';
import { HazardNav } from './HazardNav';
import { PlacePicker } from './PlacePicker';
import type { SceneLine, ScenePin } from './TerrainScene';

const TerrainScene = dynamic(() => import('./TerrainScene'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-[#C9D6D1]">กำลังสร้างชายฝั่ง 3 มิติ…</p>,
});

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.62)] backdrop-blur-[16px] text-[#F2F6F4]';

/** Model minutes per real second. */
const SPEEDS = [0.5, 1, 2] as const;
type Pt = [number, number];

const th = (n: number, d = 0) => n.toLocaleString('th-TH', { maximumFractionDigits: d, minimumFractionDigits: d });
const mmss = (min: number) => {
  const s = Math.max(0, Math.round(min * 60));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Tsunami explore mode: pick a wave size, watch it come in, and see how far high ground is. */
export function TsunamiClient({ slug }: { slug: string }) {
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const [amp, setAmp] = useState(4);
  /** Model clock, minutes. */
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [you, setYou] = useState<Pt | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const ctrl = new AbortController();
    loadPlace(slug, ctrl.signal)
      .then((p) => {
        setPlace(p);
        setYou([p.city.lowSpot.x, p.city.lowSpot.y]);
      })
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  const tl = useTsunami(place, amp);
  const buf = useMemo(() => (tl.grid ? new Float32Array(tl.grid.n * tl.grid.n) : null), [tl.grid]);
  const [version, setVersion] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: refill the same buffer for each new time or frame batch
  useEffect(() => {
    if (!buf) return;
    depthAt(tl.frames, t, buf);
    setVersion((v) => v + 1);
  }, [buf, t, tl.frames.length]);

  // `t` only seeds the loop; restarting it on every tick would stutter.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let clock = t;
    const loop = (now: number) => {
      clock = Math.min(clock + Math.min(0.1, (now - last) / 1000) * speed, tl.readyMin);
      last = now;
      setT(Math.round(clock * 12) / 12);
      if (clock >= END_MIN - 1e-6) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, tl.readyMin]);

  const path = useMemo(
    () => (tl.grid && place && you ? evacPath(tl.grid, place.city, you) : null),
    [tl.grid, place, you],
  );
  const youCell = tl.grid && you ? tCell(tl.grid, you[0], you[1]) : -1;
  const youArr = tl.arr && youCell >= 0 ? (tl.arr[youCell] as number) : Number.POSITIVE_INFINITY;
  const youMax = tl.maxH && youCell >= 0 ? (tl.maxH[youCell] as number) : 0;
  const youNow = buf && youCell >= 0 ? (buf[youCell] as number) : 0;
  const walkMin = path ? path.lengthM / WALK_MS / 60 : Number.POSITIVE_INFINITY;
  const floodedRai = useMemo(() => {
    if (!tl.maxH || !tl.grid) return 0;
    let n = 0;
    for (let c = 0; c < tl.maxH.length; c++) if (!tl.grid.sea[c] && (tl.maxH[c] as number) > 0.1) n++;
    return (n * tl.grid.cell * tl.grid.cell) / 1600;
  }, [tl.maxH, tl.grid]);
  const eta = seaLevel(amp, t);
  const drill = drillFor(slug, 'tsunami');
  const sea = useMemo(
    () => (tl.grid && buf ? { tg: tl.grid, depth: buf, version } : undefined),
    [tl.grid, buf, version],
  );
  const pins: ScenePin[] = you ? [{ x: you[0], y: you[1], text: 'คุณอยู่ตรงนี้', tone: 'you' }] : [];
  if (path) {
    const end = path.pts[path.pts.length - 1] as Pt;
    pins.push({ x: end[0], y: end[1], text: `ที่สูง ${Math.round(path.endZ)} ม.`, tone: 'safe' });
  }
  const lines: SceneLine[] = path ? [{ pts: path.pts, color: '#22C55E', width: 5 }] : [];
  const phase =
    t < 3
      ? 'ทะเลยังปกติ'
      : t < MOMENTS.recede + 4
        ? 'น้ำทะเลลดลงผิดปกติ'
        : t < MOMENTS.first + 5
          ? 'คลื่นลูกแรก'
          : t < MOMENTS.second - 5
            ? 'น้ำลดลงชั่วคราว'
            : t < MOMENTS.second + 6
              ? 'คลื่นลูกที่สอง (ใหญ่ที่สุด)'
              : t < MOMENTS.third + 6
                ? 'คลื่นลูกถัดไป'
                : 'น้ำค่อยๆ ลด';

  return (
    <main className="relative h-dvh min-h-[600px] overflow-hidden bg-[#0E1F1D]">
      <section aria-label="ชายฝั่งจำลอง 3 มิติ ขณะเกิดสึนามิ" className="absolute inset-0">
        {place && sea ? (
          <TerrainScene
            place={place}
            sea={sea}
            onPick={(x, y) => setYou([x, y])}
            cursor="crosshair"
            pins={pins}
            lines={lines}
            reducedMotion={reduced}
            lowPin={false}
          />
        ) : (
          <p className="flex h-full items-center justify-center text-[#C9D6D1]">
            {error ? 'โหลดข้อมูลพื้นที่ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลชายฝั่ง…'}
          </p>
        )}
      </section>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-2 p-3 md:gap-3 md:p-5">
        <PlacePicker current={slug} hazard="tsunami" />
        <HazardNav slug={slug} current="tsunami" />
        <nav aria-label="โหมด" className={`pointer-events-auto flex rounded-full p-1 text-[14px] ${glass}`}>
          <span aria-current="page" className="rounded-full bg-[#F2F6F4] px-4 py-2 font-semibold text-[#0E1F1D]">
            สำรวจ
          </span>
          {drill && (
            <Link
              href={`/practice/${drill.place}/tsunami`}
              className="rounded-full px-4 py-2 text-[#C9D6D1] hover:text-white"
            >
              ซ้อม
            </Link>
          )}
        </nav>
        <div
          role="status"
          className={`pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2 md:mr-[440px] md:ml-auto ${glass}`}
        >
          <span className="font-bold font-mono text-[18px]">นาทีที่ {Math.floor(t)}</span>
          <span className="text-[14px] text-[#C9D6D1]">
            {phase} · ระดับทะเล {eta >= 0 ? '+' : ''}
            {th(eta, 1)} ม.
          </span>
        </div>
      </header>

      <aside
        aria-label="ตั้งค่าสึนามิ"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 pb-8 md:inset-y-0 md:right-0 md:left-auto md:w-[420px] md:items-center md:p-5"
      >
        <div className="pointer-events-auto flex max-h-[min(58dvh,760px)] w-full flex-col overflow-hidden rounded-[22px] bg-surface text-ink shadow-[0_18px_48px_rgba(0,0,0,0.35)] md:max-h-[calc(100dvh-120px)]">
          <div className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain p-5">
            <div className="flex flex-col gap-1.5">
              <p className="font-semibold text-[14px] text-primary">สึนามิ · ทดลองดูคลื่นขึ้นฝั่ง</p>
              <h1 className="font-bold text-[22px] leading-tight">คลื่นขึ้นฝั่งไกลแค่ไหน และที่สูงอยู่ไกลเท่าไร</h1>
              <p className="text-[14px] text-ink-2 leading-[1.6]">
                แตะแผนที่เพื่อย้ายตำแหน่งของคุณ เส้นสีเขียวคือทางเดินไปที่สูงอย่างน้อย 15 ม.
              </p>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-semibold text-[15px]">ขนาดคลื่น</legend>
              {WAVES.map((w) => (
                <label
                  key={w.amp}
                  className={`flex cursor-pointer items-start gap-3 rounded-[14px] border-2 p-3 text-[15px] leading-[1.5] ${amp === w.amp ? 'border-primary bg-primary-tint' : 'border-transparent bg-surface-muted hover:border-primary/40'}`}
                >
                  <input
                    type="radio"
                    name="wave"
                    checked={amp === w.amp}
                    onChange={() => {
                      setAmp(w.amp);
                      setPlaying(false);
                      setT(0);
                    }}
                    className="mt-1 size-4 shrink-0 accent-[var(--jlp-primary)]"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold">{w.label}</span>
                    <span className="text-[13px] text-ink-2">{w.note}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <section aria-labelledby="ts-you" className="flex flex-col gap-2 rounded-[14px] bg-surface-muted p-3">
              <h2 id="ts-you" className="font-semibold text-[15px]">
                ตรงที่คุณอยู่
              </h2>
              {!tl.done ? (
                <p className="text-[14px] text-ink-2">กำลังคำนวณคลื่น…</p>
              ) : (
                <ul className="flex flex-col gap-1 text-[14px] text-ink-body leading-[1.6]">
                  <li>
                    ·{' '}
                    {Number.isFinite(youArr)
                      ? `น้ำมาถึงราวนาทีที่ ${mmss(youArr)} ลึกสุดราว ${th(youMax, 1)} ม.`
                      : 'น้ำไม่ถึงในแบบจำลองนี้'}
                  </li>
                  <li>
                    ·{' '}
                    {path
                      ? `เดินไปที่สูง ${th(path.lengthM)} ม. ใช้เวลาราว ${Math.ceil(walkMin)} นาที (เดินกับครอบครัว)`
                      : 'ไม่พบทางเดินไปที่สูงจากตรงนี้'}
                  </li>
                  {path && Number.isFinite(youArr) && (
                    <li className="font-semibold">
                      {walkMin + 5 < youArr
                        ? '· ถ้าออกทันทีที่น้ำลดผิดปกติ (ราวนาทีที่ 5) ยังเดินไปทัน'
                        : '· เดินไปที่สูงไม่ทันถ้ารอจนน้ำลด ให้ขึ้นอาคารคอนกรีตแข็งแรงชั้น 3–4 ขึ้นไปที่ใกล้ที่สุด'}
                    </li>
                  )}
                  <li>· น้ำตรงนี้ตอนนี้ {youNow > 0.05 ? `ลึก ${th(youNow, 1)} ม.` : 'ยังแห้ง'}</li>
                </ul>
              )}
              {tl.done && (
                <p className="text-[13px] text-ink-2">
                  ทั้งแบบจำลอง น้ำขึ้นบกราว {th(floodedRai)} ไร่ (เฉพาะในกรอบ 3 × 3 กม.)
                </p>
              )}
            </section>

            <details className="text-[14px] text-ink-body leading-[1.65]">
              <summary className="cursor-pointer font-semibold text-ink">สึนามิต่างจากคลื่นธรรมดาอย่างไร</summary>
              <div className="mt-2 flex flex-col gap-2">
                <p>
                  สึนามิเกิดจากพื้นทะเลยกตัวหรือยุบตัวอย่างรวดเร็ว เช่น แผ่นดินไหวใต้ทะเล คลื่นยาวหลายสิบกิโลเมตร เมื่อเข้าฝั่ง
                  ทะเลจึงดูเหมือนยกตัวขึ้นทั้งแผ่นแล้วไหลเข้าเมืองหลายนาที ไม่ใช่คลื่นม้วนลูกเดียว
                </p>
                <p>
                  บางครั้งน้ำทะเลลดลงก่อนคลื่นมาถึง ซึ่งเป็นสัญญาณเตือนตามธรรมชาติ คลื่นมาหลายลูก และลูกหลังมักใหญ่กว่า
                  เมื่อได้ยินเสียงเตือนหรือเห็นน้ำลดผิดปกติ ให้ไปที่สูงหรือขึ้นอาคารสูงที่แข็งแรงทันที และอยู่จนกว่าทางการประกาศว่าปลอดภัย
                </p>
                <p>
                  แบบจำลองนี้ใช้คลื่นรูปร่างคล้ายปี 2547 ที่ขอบแผนที่ พื้นทะเลเป็นค่าสมมุติ และพื้นดินจากดาวเทียมกรองความสูงอาคารออกคร่าวๆ
                  ใช้ดูภาพรวม ไม่ใช่แผนที่เสี่ยงภัยจริง
                </p>
              </div>
            </details>
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-black/8 border-t bg-surface px-5 py-4">
            <label className="flex flex-col gap-1 text-[14px]">
              <span className="flex justify-between">
                <span>เลื่อนดูเวลา</span>
                <span className="font-mono">
                  {mmss(t)} / {END_MIN}:00
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={END_MIN}
                step={1 / 6}
                value={t}
                onChange={(e) => {
                  setPlaying(false);
                  setT(Math.min(tl.readyMin, Number(e.target.value)));
                }}
                className="accent-[var(--jlp-primary)]"
              />
            </label>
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
                  disabled={!tl.frames.length}
                  onClick={() => {
                    if (t >= END_MIN - 0.1) setT(0);
                    setPlaying(true);
                  }}
                  className="min-h-12 flex-1 cursor-pointer rounded-full bg-primary px-6 font-bold text-[16px] text-white hover:bg-primary-strong disabled:cursor-wait disabled:opacity-60"
                >
                  {t <= 0 || t >= END_MIN - 0.1 ? 'เริ่มคลื่น' : 'เล่นต่อ'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSpeed((v) => SPEEDS[(SPEEDS.indexOf(v) + 1) % SPEEDS.length] ?? 1)}
                aria-label={`ความเร็ว ${speed} นาทีต่อวินาที`}
                className="min-h-12 cursor-pointer rounded-full bg-surface-muted px-4 font-semibold text-[14px]"
              >
                ×{speed * 60}
              </button>
            </div>
          </div>
        </div>
      </aside>

      <p className="pointer-events-none absolute bottom-2 left-3 max-w-[60%] rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/90 backdrop-blur-[8px] md:bottom-3 md:left-5 md:max-w-[calc(100%-480px)]">
        พื้นทะเลเป็นค่าสมมุติ เวลาและความลึกเป็นค่าประมาณ ดูแผนที่อพยพจริงของจังหวัด · {place?.city.attribution ?? ''}
      </p>
    </main>
  );
}
