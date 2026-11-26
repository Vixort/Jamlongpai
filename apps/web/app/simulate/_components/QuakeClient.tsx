'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { drillFor } from '../_lib/drills';
import { type LoadedPlace, loadPlace } from '../_lib/model';
import {
  buildingAt,
  centreOf,
  DIST_RANGE,
  envelope,
  feltAt,
  LEVEL_INFO,
  MAG_RANGE,
  QUAKE_PRESETS,
  type QuakeLevel,
  type QuakeScenario,
  shakeCity,
  shakeOf,
  storeysOf,
} from '../_lib/quake';
import type { QuakeView } from './CityScene';
import { HazardNav } from './HazardNav';
import { PlacePicker } from './PlacePicker';

const CityScene = dynamic(() => import('./CityScene'), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-[#C9D6D1]">กำลังสร้างเมือง 3 มิติ…</p>,
});

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.62)] backdrop-blur-[16px] text-[#F2F6F4]';

const USE_LABEL: Record<string, string> = {
  home: 'บ้าน',
  flat: 'คอนโด / อพาร์ตเมนต์',
  shop: 'ตึกแถว / ร้านค้า',
  office: 'สำนักงาน',
  civic: 'อาคารราชการ / โรงเรียน / โรงพยาบาล',
  temple: 'วัด',
  industry: 'โรงงาน / โกดัง',
  other: 'อาคารอื่น',
};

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

export function LevelChip({ level, className = '' }: { level: QuakeLevel; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold text-[#14120E] text-[13px] ${className}`}
      style={{ background: LEVEL_INFO[level].color }}
    >
      {LEVEL_INFO[level].name}
    </span>
  );
}

/** Earthquake explore mode: pick a fault, shake the city, see which buildings sway hardest and why. */
export function QuakeClient({ slug }: { slug: string }) {
  const [place, setPlace] = useState<LoadedPlace | null>(null);
  const [error, setError] = useState(false);
  const [preset, setPreset] = useState<string>(QUAKE_PRESETS[0]?.id ?? '');
  const [scenario, setScenario] = useState<QuakeScenario>(QUAKE_PRESETS[0] as QuakeScenario);
  const [colours, setColours] = useState(true);
  const [picked, setPicked] = useState(-1);
  /** Seconds since the waves arrived, or null when still. */
  const [shakingAt, setShakingAt] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const live = useRef({ env: 0, mix: 1 });

  useEffect(() => {
    const ctrl = new AbortController();
    loadPlace(slug, ctrl.signal)
      .then(setPlace)
      .catch((e) => e.name !== 'AbortError' && setError(true));
    return () => ctrl.abort();
  }, [slug]);

  const shake = useMemo(() => (place ? shakeCity(place.city, scenario) : null), [place, scenario]);
  const quake: QuakeView | undefined = useMemo(
    () => (shake ? { shake, bearing: scenario.bearing, live } : undefined),
    [shake, scenario.bearing],
  );
  const dry = useMemo(() => (place ? new Float32Array(place.meta.width * place.meta.height) : null), [place]);

  useEffect(() => {
    live.current.mix = colours ? 1 : 0;
  }, [colours]);

  // Shaking: the envelope is written straight to the scene every frame; React only sees the
  // seconds counter, four times a second.
  const running = shakingAt !== null;
  const duration = shake?.durationS ?? 60;
  useEffect(() => {
    if (!running) return;
    const t0 = performance.now();
    let raf = 0;
    let shown = -1;
    const loop = () => {
      const t = (performance.now() - t0) / 1000;
      const env = envelope(t, duration);
      live.current.env = reduced ? 0 : env;
      const q = Math.floor(t * 4) / 4;
      if (q !== shown) {
        shown = q;
        setShakingAt(q);
      }
      if (t > duration + 12) {
        live.current.env = 0;
        setShakingAt(null);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      live.current.env = 0;
    };
  }, [running, duration, reduced]);

  const choose = (s: QuakeScenario, id: string) => {
    setPreset(id);
    setScenario(s);
    setShakingAt(null);
  };

  const b = place && picked >= 0 ? place.city.buildings[picked] : undefined;
  const bInfo = b ? shakeOf(scenario, b) : null;
  const bTop = b ? Math.max(3, b.h) : 0;
  const [bx, by] = b ? centreOf(b) : [0, 0];
  const floors = b ? storeysOf(b) : 0;
  const drill = drillFor(slug, 'quake');
  const total = shake ? shake.count.reduce((a, c) => a + c, 0) : 0;

  return (
    <main className="relative h-dvh min-h-[600px] overflow-hidden bg-[#0E1F1D]">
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
            reducedMotion={reduced}
            quake={quake}
            noLowPin
            onPick={(x, y) => setPicked(buildingAt(place.city, x, y))}
            cursor="pointer"
            marker={b ? { x: bx, y: by, h: bTop, text: `${floors} ชั้น` } : null}
          />
        ) : (
          <p className="flex h-full items-center justify-center text-[#C9D6D1]">
            {error ? 'โหลดข้อมูลเมืองไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง' : 'กำลังโหลดข้อมูลเมือง…'}
          </p>
        )}
      </section>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-2 p-3 md:gap-3 md:p-5">
        <PlacePicker current={slug} hazard="quake" />
        <HazardNav slug={slug} current="quake" />
        <nav aria-label="โหมด" className={`pointer-events-auto flex rounded-full p-1 ${glass}`}>
          <span
            aria-current="page"
            className="rounded-full bg-[#F2F6F4] px-4 py-2 font-semibold text-[#0E1F1D] text-[14px]"
          >
            สำรวจ
          </span>
          <Link
            href={`/practice/${drill?.place ?? 'pathumwan-siam'}/quake`}
            className="rounded-full px-4 py-2 text-[#C9D6D1] text-[14px] hover:text-white"
          >
            ซ้อม
          </Link>
        </nav>
      </header>

      <aside
        aria-label="ตั้งค่าแผ่นดินไหว"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 pb-8 md:inset-y-0 md:right-0 md:left-auto md:w-[420px] md:items-center md:p-5"
      >
        <div className="pointer-events-auto flex max-h-[min(58dvh,760px)] w-full flex-col overflow-hidden rounded-[22px] bg-surface text-ink shadow-[0_18px_48px_rgba(0,0,0,0.35)] md:max-h-[calc(100dvh-120px)]">
          <div className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain p-5">
            <div className="flex flex-col gap-1.5">
              <p className="font-semibold text-[14px] text-primary">แผ่นดินไหว · ทดลองดูแรงสั่น</p>
              <h1 className="font-bold text-[22px] leading-tight">ตึกไหนโยกแรง และเพราะอะไร</h1>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-semibold text-[15px]">เลือกรอยเลื่อน</legend>
              {QUAKE_PRESETS.map((p) => (
                <label
                  key={p.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-[14px] border-2 p-3 text-[15px] leading-[1.5] ${preset === p.id ? 'border-primary bg-primary-tint' : 'border-transparent bg-surface-muted hover:border-primary/40'}`}
                >
                  <input
                    type="radio"
                    name="quake-preset"
                    checked={preset === p.id}
                    onChange={() => choose(p, p.id)}
                    className="mt-1 size-4 shrink-0 accent-[var(--jlp-primary)]"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold">{p.name}</span>
                    <span className="text-[13px] text-ink-2">{p.note}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-[15px]">
                <span className="flex justify-between">
                  <span>ขนาด</span>
                  <span className="font-mono font-semibold">{scenario.mag.toFixed(1)}</span>
                </span>
                <input
                  type="range"
                  min={MAG_RANGE[0]}
                  max={MAG_RANGE[1]}
                  step={0.1}
                  value={scenario.mag}
                  onChange={(e) => choose({ ...scenario, mag: Number(e.target.value) }, 'custom')}
                  className="accent-[var(--jlp-primary)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-[15px]">
                <span className="flex justify-between">
                  <span>ระยะจากกรุงเทพฯ</span>
                  <span className="font-mono font-semibold">{scenario.distKm.toLocaleString('th-TH')} กม.</span>
                </span>
                <input
                  type="range"
                  min={DIST_RANGE[0]}
                  max={DIST_RANGE[1]}
                  step={10}
                  value={scenario.distKm}
                  onChange={(e) => choose({ ...scenario, distKm: Number(e.target.value) }, 'custom')}
                  className="accent-[var(--jlp-primary)]"
                />
              </label>
            </div>

            <section aria-labelledby="levels-h" className="flex flex-col gap-2">
              <h2 id="levels-h" className="font-semibold text-[15px]">
                ผลต่ออาคาร {total.toLocaleString('th-TH')} หลังในพื้นที่
              </h2>
              <ul className="flex flex-col gap-1.5">
                {([3, 2, 1, 0] as QuakeLevel[]).map((l) => (
                  <li key={l} className="flex items-center gap-3 text-[14px]">
                    <span
                      aria-hidden="true"
                      className="size-3.5 shrink-0 rounded-[4px]"
                      style={{ background: LEVEL_INFO[l].color }}
                    />
                    <span className="flex-1">
                      <span className="font-semibold">{LEVEL_INFO[l].name}</span>{' '}
                      <span className="text-ink-2">{LEVEL_INFO[l].text}</span>
                    </span>
                    <span className="font-mono font-semibold">{(shake?.count[l] ?? 0).toLocaleString('th-TH')}</span>
                  </li>
                ))}
              </ul>
              <label className="mt-1 flex cursor-pointer items-center gap-2 text-[14px]">
                <input
                  type="checkbox"
                  checked={colours}
                  onChange={(e) => setColours(e.target.checked)}
                  className="size-4 accent-[var(--jlp-primary)]"
                />
                ระบายสีตึกตามระดับ
              </label>
            </section>

            {b && bInfo ? (
              <section aria-labelledby="bld-h" className="flex flex-col gap-2 rounded-[14px] bg-surface-muted p-3">
                <div className="flex items-start justify-between gap-2">
                  <h2 id="bld-h" className="font-semibold text-[15px]">
                    ตึกที่เลือก: {floors} ชั้น ·{' '}
                    {b.u === 'shop' && floors > 5 ? 'อาคารพาณิชย์ / ห้าง' : (USE_LABEL[b.u ?? 'other'] ?? 'อาคาร')}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPicked(-1)}
                    className="cursor-pointer text-[13px] text-ink-2 underline"
                  >
                    ปิด
                  </button>
                </div>
                <p className="text-[14px] text-ink-body leading-[1.6]">
                  สูงราว {Math.round(b.h)} ม. โยกไปกลับรอบละราว {bInfo.period.toFixed(1)} วินาที ยอดตึกอาจโยกจริงราว{' '}
                  {Math.max(1, Math.round(bInfo.roofM * 100))} ซม.
                </p>
                <ul className="flex flex-col gap-1 text-[14px]">
                  {[
                    { name: 'ชั้นล่าง', f: 1 },
                    ...(floors >= 6 ? [{ name: `ชั้น ${Math.round(floors / 2)}`, f: Math.round(floors / 2) }] : []),
                    ...(floors >= 2 ? [{ name: `ชั้นบนสุด (${floors})`, f: floors }] : []),
                  ].map((r) => (
                    <li key={r.name} className="flex items-center justify-between gap-2">
                      <span>{r.name}</span>
                      <LevelChip level={feltAt(scenario, b, r.f)} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <p className="rounded-[14px] bg-surface-muted p-3 text-[14px] text-ink-2 leading-[1.6]">
                แตะที่ตึกบนแผนที่เพื่อดูว่าแต่ละชั้นรู้สึกแรงแค่ไหน
              </p>
            )}

            <details className="text-[14px] text-ink-body leading-[1.65]">
              <summary className="cursor-pointer font-semibold text-ink">ทำไมแผ่นดินไหวไกลๆ ทำให้ตึกสูงโยกแรง</summary>
              <div className="mt-2 flex flex-col gap-2">
                <p>
                  คลื่นสั่นแบบเร็วจะหมดแรงระหว่างทาง ส่วนคลื่นแบบช้าเดินทางได้ไกลกว่ามาก แผ่นดินไหวที่อยู่ไกลจึงมาถึงกรุงเทพฯ
                  เป็นคลื่นช้าเป็นส่วนใหญ่
                </p>
                <p>
                  ดินเหนียวอ่อนใต้กรุงเทพฯ ขยายคลื่นช้าให้แรงขึ้นอีก ตึกสูงโยกช้าตามธรรมชาติ (ราว 0.1 วินาทีต่อชั้น) จึงโยกรับจังหวะคลื่นพอดี
                  ส่วนตึกเตี้ยโยกเร็ว คนที่อยู่ข้างล่างจึงอาจแทบไม่รู้สึก
                </p>
                <p>ถ้ารอยเลื่อนอยู่ใกล้ คลื่นเร็วยังมีแรงเหลือ ตึกเตี้ยและตึกแถวเก่าจะเสี่ยงขึ้นมาก</p>
              </div>
            </details>
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-black/8 border-t bg-surface px-5 py-4">
            {running ? (
              <button
                type="button"
                onClick={() => setShakingAt(null)}
                className="min-h-12 cursor-pointer rounded-full border-2 border-primary px-6 font-bold text-[16px] text-primary hover:bg-primary-tint"
              >
                หยุด · สั่นมาแล้ว {Math.floor(shakingAt ?? 0)} จาก {duration} วินาที
              </button>
            ) : (
              <button
                type="button"
                disabled={!place}
                onClick={() => setShakingAt(0)}
                className="min-h-12 cursor-pointer rounded-full bg-primary px-6 font-bold text-[16px] text-white hover:bg-primary-strong disabled:cursor-wait disabled:opacity-60"
              >
                เริ่มเขย่า
              </button>
            )}
            {reduced && <p className="text-[13px] text-ink-2">เครื่องนี้ตั้งให้ลดภาพเคลื่อนไหว จึงแสดงเฉพาะสี ไม่แสดงการโยก</p>}
          </div>
        </div>
      </aside>

      <p className="pointer-events-none absolute bottom-2 left-3 max-w-[60%] rounded-lg bg-[rgba(14,31,29,0.6)] px-2.5 py-1 text-[12px] text-white/90 backdrop-blur-[8px] md:bottom-3 md:left-5 md:max-w-[calc(100%-480px)]">
        ค่าประมาณจากความสูงของตึกเท่านั้น ไม่รู้ปีที่สร้างและโครงสร้างจริง ใช้ฝึกคิด ไม่ใช่การประเมินอาคาร
        ภาพขยายการโยกให้เห็นชัดกว่าจริงหลายสิบเท่า
      </p>
    </main>
  );
}
