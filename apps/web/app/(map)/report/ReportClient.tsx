'use client';

import Link from 'next/link';
import { startTransition, useActionState, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CategoryDot, CategoryIcon, StatusBadge } from '../../_components/reports/bits';
import { ReportFields } from '../../_components/reports/ReportFields';
import { FormError } from '../../_components/site/Field';
import { confirmReport, createReport, type ReportFormState } from '../../_lib/reports/actions';
import {
  CATEGORIES,
  CATEGORY_IDS,
  type Category,
  DUPLICATE_RADIUS_M,
  inBangkok,
  OPEN_STATUSES,
  thaiDateTime,
} from '../../_lib/reports/labels';
import type { MapReport } from '../../_lib/reports/queries';
import { PlaceSearch } from './PlaceSearch';
import { type FlyTarget, type MapApi, type Point, ReportMap } from './ReportMap';

/** Metres between two points (good enough at city scale). */
function distanceM(a: Point, b: Point) {
  const k = 111_320;
  const dx = (a.lon - b.lon) * k * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  const dy = (a.lat - b.lat) * k;
  return Math.hypot(dx, dy);
}

const isWide = () => window.matchMedia('(min-width: 1024px)').matches;

type Mode = 'idle' | 'placing' | 'form' | 'done';

const btn =
  'flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 font-semibold text-[16px] no-underline disabled:cursor-wait disabled:opacity-70';
const btnPrimary = `${btn} bg-primary text-white hover:bg-primary-strong`;
const btnQuiet = `${btn} border border-line bg-white text-ink hover:bg-paper`;
const iconBtn =
  'flex size-11 flex-none cursor-pointer items-center justify-center rounded-full text-ink-2 hover:bg-paper hover:text-ink';

function Icon({ d, className = 'size-5' }: { d: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`flex-none ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}
const PIN_PLUS = 'M12 21s-7-6-7-11a7 7 0 1 1 14 0c0 5-7 11-7 11ZM12 7v6M9 10h6';
const LOCATE = 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v3M12 19v3M2 12h3M19 12h3';
const BACK = 'M15 5l-7 7 7 7';
const CLOSE = 'M6 6l12 12M18 6 6 18';

export function ReportClient({ reports, focusId }: { reports: MapReport[]; focusId: string | null }) {
  const byId = useMemo(() => new Map(reports.map((r) => [r.id, r])), [reports]);
  const focus = focusId ? byId.get(focusId) : undefined;
  const [mode, setMode] = useState<Mode>('idle');
  const [selectedId, setSelectedId] = useState<string | null>(focus?.id ?? null);
  const [draft, setDraft] = useState<Point | null>(null);
  const [fly, setFly] = useState<FlyTarget | null>(focus ? { lon: focus.lon, lat: focus.lat, key: 1 } : null);
  const [filter, setFilter] = useState<Category | null>(null);
  const [locErr, setLocErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ category: Category; confirmed: boolean } | null>(null);
  const [padding, setPadding] = useState<{ left?: number; bottom?: number }>({});
  const api = useRef<MapApi | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  const selected = selectedId ? byId.get(selectedId) : undefined;
  const counts = useMemo(() => {
    const c: Partial<Record<Category, number>> = {};
    for (const r of reports) c[r.category] = (c[r.category] ?? 0) + 1;
    return c;
  }, [reports]);
  const myPending = reports.filter((r) => r.mine && r.status === 'pending').length;

  // Keep the map's middle in the part the panel doesn't cover: left of it on wide screens, above the
  // bottom sheet on phones.
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    const update = () =>
      setPadding(isWide() ? { left: el.offsetWidth + 24, bottom: 0 } : { left: 0, bottom: el.offsetHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  function startForm(p: Point) {
    setSelectedId(null);
    setDraft(p);
    setMode('form');
    // The sheet grows over the map on a phone: bring the pin into the part still showing.
    setTimeout(() => setFly({ ...p, key: Date.now() }), 60);
  }
  function newReport() {
    setLocErr(null);
    setSelectedId(null);
    if (isWide()) {
      const c = api.current?.center();
      if (c) startForm(c);
    } else {
      setDraft(null);
      setMode('placing');
    }
  }
  function cancel() {
    setDraft(null);
    setMode('idle');
  }
  function onPick(lon: number, lat: number) {
    if (mode === 'placing') return; // the centre pin decides; a tap just moves the map
    if (mode === 'form') setDraft({ lon, lat });
    else startForm({ lon, lat });
  }
  /** A place found by name: go there; while filling a report the pin goes there too. */
  function onFound(p: Point) {
    setLocErr(null);
    if (mode === 'form') setDraft(p);
    setFly({ ...p, zoom: 17, key: Date.now() });
  }
  function onSelect(id: string) {
    if (mode === 'form' || mode === 'placing') return;
    setMode('idle');
    setSelectedId(id);
  }

  return (
    <div className="absolute inset-0">
      <ReportMap
        reports={reports}
        filter={filter}
        selectedId={selectedId}
        draft={mode === 'form' ? draft : null}
        fly={fly}
        padding={padding}
        apiRef={api}
        onPick={onPick}
        onSelect={onSelect}
        onLocate={setLocErr}
      />

      {mode === 'placing' && (
        // The fixed pin in the middle of the visible map: move the map under it.
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center justify-center"
          style={{ bottom: padding.bottom ?? 0 }}
        >
          <p className="absolute top-[72px] rounded-full bg-ink px-4 py-2 text-[14px] text-white shadow-lg">
            เลื่อนแผนที่ให้หมุดอยู่ตรงจุดที่พบ
          </p>
          <svg
            aria-hidden="true"
            width="44"
            height="56"
            viewBox="0 0 44 56"
            className="-translate-y-[26px] drop-shadow"
          >
            <path
              d="M22 54S4 34 4 21a18 18 0 1 1 36 0c0 13-18 33-18 33Z"
              fill="#0F5C55"
              stroke="#fff"
              strokeWidth="3"
            />
            <circle cx="22" cy="21" r="7" fill="#fff" />
          </svg>
        </div>
      )}

      <PlaceSearch
        onPick={onFound}
        className={`absolute top-3 right-14 left-3 z-20 lg:top-6 lg:right-auto lg:left-[468px] lg:w-[min(380px,calc(100%-560px))] ${
          mode === 'done' ? 'hidden lg:block' : ''
        }`}
      />

      {selected && mode === 'idle' && (
        <div className="absolute top-24 right-16 hidden w-[340px] lg:block">
          <ReportCard r={selected} onClose={() => setSelectedId(null)} />
        </div>
      )}

      <div
        ref={panel}
        className={`absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-[24px] bg-surface shadow-[0_-8px_24px_rgba(29,27,24,0.14)] lg:inset-x-auto lg:top-6 lg:left-6 lg:w-[420px] lg:rounded-[20px] lg:shadow-[0_12px_32px_rgba(29,27,24,0.16)] ${
          mode === 'form'
            ? 'top-[26%] lg:bottom-6'
            : mode === 'done'
              ? 'max-h-[75%] lg:bottom-auto lg:max-h-[calc(100%-48px)]'
              : 'max-h-[75%] lg:bottom-6 lg:max-h-none'
        }`}
      >
        <span
          aria-hidden="true"
          className="mx-auto mt-2.5 mb-1 h-[5px] w-10 flex-none rounded-full bg-line lg:hidden"
        />
        {locErr && (
          <div className="px-5 pt-3">
            <FormError>{locErr}</FormError>
          </div>
        )}
        {mode === 'placing' ? (
          <Placing
            onUse={() => {
              const c = api.current?.center();
              if (c) startForm(c);
            }}
            onLocate={() => api.current?.locate()}
            onCancel={cancel}
          />
        ) : mode === 'form' && draft ? (
          <NewReport
            at={draft}
            nearby={reports.filter(
              (r) => !r.mine && OPEN_STATUSES.includes(r.status) && distanceM(r, draft) <= DUPLICATE_RADIUS_M * 2,
            )}
            onCancel={cancel}
            onOpen={(id) => {
              setDraft(null);
              setMode('idle');
              setSelectedId(id);
            }}
            onDone={(category, confirmed) => {
              setDraft(null);
              setDone({ category, confirmed });
              setMode('done');
            }}
          />
        ) : mode === 'done' && done ? (
          <Done
            done={done}
            onAgain={() => {
              setDone(null);
              newReport();
            }}
            onClose={() => {
              setDone(null);
              setMode('idle');
            }}
          />
        ) : selected ? (
          <>
            <div className="overflow-y-auto px-5 pt-2 pb-6 lg:hidden">
              <ReportCard r={selected} onClose={() => setSelectedId(null)} flat />
            </div>
            <div className="hidden min-h-0 flex-1 lg:flex">
              <Intro
                counts={counts}
                total={reports.length}
                filter={filter}
                setFilter={setFilter}
                myPending={myPending}
                onNew={newReport}
                onLocate={() => api.current?.locate()}
              />
            </div>
          </>
        ) : (
          <Intro
            counts={counts}
            total={reports.length}
            filter={filter}
            setFilter={setFilter}
            myPending={myPending}
            onNew={newReport}
            onLocate={() => api.current?.locate()}
          />
        )}
      </div>
    </div>
  );
}

function Intro({
  counts,
  total,
  filter,
  setFilter,
  myPending,
  onNew,
  onLocate,
}: {
  counts: Partial<Record<Category, number>>;
  total: number;
  filter: Category | null;
  setFilter: (c: Category | null) => void;
  myPending: number;
  onNew: () => void;
  onLocate: () => void;
}) {
  const chipBase =
    'flex min-h-10 flex-none cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[14px] whitespace-nowrap';
  return (
    <section
      aria-labelledby="report-title"
      className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pt-1 pb-5 lg:gap-4 lg:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h1 id="report-title" className="whitespace-nowrap font-bold text-[22px] leading-tight lg:text-[30px]">
          แจ้งจุดเสี่ยง
        </h1>
        <Link
          href="/reports/mine"
          className="flex min-h-11 flex-none items-center gap-1.5 rounded-full border border-line bg-white px-3.5 font-semibold text-[14px] text-ink no-underline hover:bg-paper"
        >
          <span>
            <span className="hidden sm:inline">รายงาน</span>ของฉัน
          </span>
          {myPending > 0 && (
            <span className="rounded-full bg-[#FCE9C8] px-2 text-[12.5px] text-[#7A4D0B]">{myPending} รอตรวจ</span>
          )}
        </Link>
      </div>
      <p className="hidden text-[16px] text-ink-body leading-relaxed lg:block">
        เห็นน้ำขัง ท่ออุดตัน หรือสายไฟห้อยใกล้บ้าน ปักหมุดบอกทีมงาน เราตรวจก่อนส่งต่อหน่วยงาน และไม่แสดงชื่อคุณ
      </p>
      <div className="flex flex-col gap-2.5">
        <button type="button" onClick={onNew} className={`${btnPrimary} min-h-14 text-[17px]`}>
          <Icon d={PIN_PLUS} className="size-[22px]" />
          ปักหมุดจุดใหม่
        </button>
        <p className="text-center text-[13px] text-ink-2 lg:hidden">
          เหตุฉุกเฉิน โทร <b className="text-ink">199</b> หรือ <b className="text-ink">1555</b> ก่อน
        </p>
        <button type="button" onClick={onLocate} className={`${btnQuiet} hidden lg:flex`}>
          <Icon d={LOCATE} />
          ไปที่ตำแหน่งของฉัน
        </button>
      </div>

      <div className="hidden h-px flex-none bg-line lg:block" />

      <div className="flex flex-col gap-2.5">
        <div className="hidden items-baseline justify-between gap-3 lg:flex">
          <h2 className="font-semibold text-[17px]">บนแผนที่ตอนนี้</h2>
          <span className="text-[14px] text-ink-2">{total ? `${total} จุด` : 'ยังไม่มีจุดที่ยืนยันแล้ว'}</span>
        </div>
        <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
          <li>
            <button
              type="button"
              aria-pressed={filter === null}
              onClick={() => setFilter(null)}
              className={`${chipBase} ${filter === null ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink'}`}
            >
              ทั้งหมด
            </button>
          </li>
          {CATEGORY_IDS.filter((c) => counts[c]).map((c) => (
            <li key={c}>
              <button
                type="button"
                aria-pressed={filter === c}
                onClick={() => setFilter(filter === c ? null : c)}
                className={`${chipBase} ${filter === c ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink'}`}
              >
                <CategoryDot category={c} className="size-2.5" />
                {CATEGORIES[c].short} {counts[c]}
              </button>
            </li>
          ))}
        </ul>
        <p className="hidden items-center gap-2 text-[14px] text-ink-2 lg:flex">
          <span
            aria-hidden="true"
            className="inline-block size-2.5 rounded-full border-[2.5px] border-ink-2 bg-white"
          />
          วงโปร่ง = ของคุณที่รอตรวจ
        </p>
      </div>

      <div className="mt-auto hidden gap-3 rounded-[14px] bg-alert-tint lg:flex px-4 py-3.5 text-[#7D2A19] text-[14px] leading-relaxed">
        <Icon d="M12 3 2 20h20L12 3ZM12 10v4M12 17h.01" className="mt-0.5 size-5" />
        <span>
          เหตุฉุกเฉิน เช่น ไฟช็อต มีคนติดน้ำ โทร <b>199</b> หรือ <b>1555</b> ก่อน ที่นี่ไม่ใช่ช่องทางขอความช่วยเหลือทันที
        </span>
      </div>
    </section>
  );
}

function Placing({ onUse, onLocate, onCancel }: { onUse: () => void; onLocate: () => void; onCancel: () => void }) {
  return (
    <section aria-labelledby="placing-title" className="flex flex-col gap-3.5 px-5 pt-2 pb-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="placing-title" className="font-semibold text-[19px]">
          ตรงนี้ใช่ไหม
        </h2>
        <button type="button" onClick={onCancel} aria-label="ยกเลิก" className={`${iconBtn} -mr-2`}>
          <Icon d={CLOSE} />
        </button>
      </div>
      <p className="text-[15px] text-ink-2">เลื่อนแผนที่ให้ปลายหมุดชี้ตรงจุดที่พบ</p>
      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={onLocate}
          aria-label="ไปที่ตำแหน่งของฉัน"
          className={`${btnQuiet} w-14 flex-none px-0`}
        >
          <Icon d={LOCATE} className="size-[22px] text-primary" />
        </button>
        <button type="button" onClick={onUse} className={`${btnPrimary} min-h-14 flex-1 text-[17px]`}>
          ใช้ตำแหน่งนี้
        </button>
      </div>
    </section>
  );
}

function ConfirmButton({ r }: { r: MapReport }) {
  const [state, setState] = useState<{ error?: string; done?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const done = r.confirmedByMe || state.done;
  if (r.mine || !OPEN_STATUSES.includes(r.status)) return null;
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy || done}
        onClick={async () => {
          setBusy(true);
          const res = await confirmReport(r.id);
          setBusy(false);
          setState(res.error ? { error: res.error } : { done: true });
        }}
        className={`flex min-h-11 cursor-pointer items-center rounded-full px-4 font-semibold text-[15px] disabled:cursor-default ${
          done ? 'bg-primary-tint text-primary-strong' : 'bg-primary text-white hover:bg-primary-strong'
        }`}
      >
        {done ? '✓ คุณเจอเหมือนกัน' : busy ? 'กำลังบันทึก…' : 'ฉันก็เจอ'}
      </button>
      {state.error && <p className="font-medium text-[13px] text-alert">{state.error}</p>}
    </div>
  );
}

function ReportCard({ r, onClose, flat }: { r: MapReport; onClose: () => void; flat?: boolean }) {
  return (
    <article
      aria-label="รายงานที่เลือก"
      className={`flex flex-col gap-2.5 ${flat ? '' : 'rounded-2xl bg-surface p-4.5 shadow-[0_10px_28px_rgba(29,27,24,0.16)]'}`}
    >
      <div className="flex items-center gap-2.5">
        <CategoryIcon category={r.category} />
        <h2 className="flex-1 font-semibold text-[18px]">{CATEGORIES[r.category].label}</h2>
        <button type="button" onClick={onClose} aria-label="ปิด" className={`${iconBtn} -mr-2`}>
          <Icon d={CLOSE} />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-ink-2">
        <StatusBadge status={r.status} />
        <span>
          พบ {thaiDateTime(new Date(r.observedAt))}
          {r.depthCm != null && ` · ลึกราว ${r.depthCm} ซม.`}
        </span>
      </div>
      {r.photoUrl && (
        // biome-ignore lint/performance/noImgElement: a private photo behind a session check, not for next/image
        <img src={r.photoUrl} alt="รูปที่ผู้แจ้งแนบมา" className="max-h-52 w-full rounded-[12px] object-cover" />
      )}
      {r.detail && <p className="whitespace-pre-line text-[15px] text-ink-body leading-relaxed">{r.detail}</p>}
      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-[14px] text-ink-2">
          {r.confirmCount ? `เจอเหมือนกัน ${r.confirmCount} คน` : 'ยังไม่มีคนยืนยัน'}
        </span>
        <ConfirmButton r={r} />
        {r.mine && (
          <Link href={`/reports/mine/${r.id}`} className="font-semibold text-[15px]">
            {r.status === 'pending' ? 'แก้ไข' : 'ดูรายละเอียด'} ›
          </Link>
        )}
      </div>
    </article>
  );
}

function NewReport({
  at,
  nearby,
  onCancel,
  onOpen,
  onDone,
}: {
  at: Point;
  nearby: MapReport[];
  onCancel: () => void;
  onOpen: (id: string) => void;
  onDone: (category: Category, confirmed: boolean) => void;
}) {
  const [state, action, pending] = useActionState<ReportFormState, FormData>(createReport, {});
  const [photo, setPhoto] = useState<File | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const outside = !inBangkok(at.lon, at.lat);
  const v = state.values ?? {};
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const sentCategory = useRef<Category>('other');

  useEffect(() => {
    if (state.savedId) doneRef.current(sentCategory.current, false);
  }, [state]);

  function send(force: boolean) {
    if (!form.current) return;
    const fd = new FormData(form.current);
    sentCategory.current = (fd.get('category') as Category | null) ?? 'other';
    fd.set('lon', String(at.lon));
    fd.set('lat', String(at.lat));
    if (photo) fd.set('photo', photo);
    if (force) fd.set('force', '1');
    startTransition(() => action(fd));
  }

  const near = nearby[0];
  return (
    <form
      ref={form}
      noValidate
      aria-labelledby="new-title"
      onSubmit={(e) => {
        e.preventDefault();
        send(false);
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex items-center gap-2 border-[#ECE4D6] border-b px-3 pt-1 pb-3 lg:px-4 lg:pt-4">
        <button type="button" onClick={onCancel} aria-label="ยกเลิก กลับไปที่แผนที่" className={iconBtn}>
          <Icon d={BACK} />
        </button>
        <div className="min-w-0 flex-1">
          <h2 id="new-title" className="font-bold text-[21px] leading-tight">
            แจ้งจุดใหม่
          </h2>
          <p className="truncate text-[13px] text-ink-2">
            {at.lat.toFixed(5)}, {at.lon.toFixed(5)} · ลากหมุดหรือแตะแผนที่เพื่อขยับ
          </p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
        {outside && <FormError>ตอนนี้รับแจ้งเฉพาะในกรุงเทพฯ ขยับหมุดให้อยู่ในเขตกรุงเทพฯ</FormError>}
        <FormError>{state.error}</FormError>

        {state.duplicate ? (
          <Duplicate
            d={state.duplicate}
            busy={pending}
            onSendAnyway={() => send(true)}
            onConfirmed={() => onDone(state.duplicate?.category ?? 'other', true)}
          />
        ) : (
          near && (
            <div className="flex flex-col gap-2.5 rounded-[14px] border border-[#E8C988] bg-[#FDF4E3] p-4">
              <p className="font-semibold text-[15px] leading-snug">
                ห่างไป {Math.round(distanceM(near, at))} ม. มีคนแจ้ง “{CATEGORIES[near.category].short}” ไว้แล้ว
              </p>
              <p className="text-[14px] text-ink-body leading-relaxed">
                ถ้าเป็นที่เดียวกัน เปิดดูแล้วกด “ฉันก็เจอ” แทนการแจ้งซ้ำ ช่วยให้ทีมงานรู้ว่าเรื่องนี้สำคัญ
              </p>
              <button
                type="button"
                onClick={() => onOpen(near.id)}
                className={`${btnQuiet} min-h-11 w-fit text-[15px]`}
              >
                เปิดดูรายงานนั้น
              </button>
            </div>
          )
        )}

        <ReportFields defaults={v} errors={state.fields} photo={photo} onPhoto={setPhoto} />
      </div>

      {!state.duplicate && (
        <div className="flex flex-col gap-2 border-[#ECE4D6] border-t px-5 pt-3.5 pb-5">
          <button type="submit" disabled={pending || outside} className={`${btnPrimary} min-h-[52px] text-[17px]`}>
            {pending ? 'กำลังส่ง…' : 'ส่งรายงาน'}
          </button>
          <p className="text-center text-[12.5px] text-ink-2">
            ไม่แสดงชื่อคุณต่อคนอื่น · ส่งแล้วถือว่ายอมรับ <Link href="/terms">ข้อตกลง</Link> และ{' '}
            <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link>
          </p>
        </div>
      )}
    </form>
  );
}

function Duplicate({
  d,
  busy,
  onSendAnyway,
  onConfirmed,
}: {
  d: NonNullable<ReportFormState['duplicate']>;
  busy: boolean;
  onSendAnyway: () => void;
  onConfirmed: () => void;
}) {
  const [err, setErr] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-[14px] border border-[#E8C988] bg-[#FDF4E3] p-4">
      <p className="font-semibold text-[15px] leading-snug">
        ห่างไป {d.distanceM} ม. มีคนแจ้ง “{CATEGORIES[d.category].short}” ไว้แล้ว (
        {d.status === 'pending' ? 'รอตรวจ' : 'ยืนยันแล้ว'})
      </p>
      <p className="text-[14px] text-ink-body leading-relaxed">
        ถ้าเป็นที่เดียวกัน กด “ฉันก็เจอ” แทนการแจ้งซ้ำ ถ้าเป็นคนละเรื่อง ส่งต่อได้เลย
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={confirming || d.confirmedByMe}
          onClick={async () => {
            setConfirming(true);
            const res = await confirmReport(d.id);
            setConfirming(false);
            if (res.error) setErr(res.error);
            else onConfirmed();
          }}
          className={`${btnPrimary} min-h-11 text-[15px]`}
        >
          {d.confirmedByMe ? 'คุณยืนยันไปแล้ว' : confirming ? 'กำลังบันทึก…' : 'ฉันก็เจอ'}
        </button>
        <button type="button" disabled={busy} onClick={onSendAnyway} className={`${btnQuiet} min-h-11 text-[15px]`}>
          {busy ? 'กำลังส่ง…' : 'คนละเรื่อง ส่งต่อ'}
        </button>
      </div>
      {err && <p className="font-medium text-[14px] text-alert">{err}</p>}
    </div>
  );
}

function Done({
  done,
  onAgain,
  onClose,
}: {
  done: { category: Category; confirmed: boolean };
  onAgain: () => void;
  onClose: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const steps = done.confirmed
    ? null
    : [
        { title: 'รอตรวจ', body: 'ตอนนี้ แก้ไขได้ คนอื่นยังไม่เห็น', now: true },
        { title: 'ทีมงานยืนยัน', body: 'ขึ้นบนแผนที่ โดยไม่แสดงชื่อคุณ', now: false },
        { title: 'ส่งต่อหน่วยงาน', body: 'ติดตามได้ในรายงานของฉัน', now: false },
      ];
  return (
    <section aria-labelledby="done-title" className="flex flex-col gap-5 px-5 pt-3 pb-6 lg:p-6">
      <div className="flex items-center gap-3.5">
        <span
          aria-hidden="true"
          className="flex size-[52px] flex-none items-center justify-center rounded-full bg-primary-tint"
        >
          <Icon d="M5 12.5l4.5 4.5L19 7.5" className="size-[26px] text-primary" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="done-title" ref={heading} tabIndex={-1} className="font-bold text-[22px] outline-none">
            {done.confirmed ? 'บันทึกแล้ว ขอบคุณ' : 'ส่งแล้ว ขอบคุณ'}
          </h2>
          <p className="text-[14px] text-ink-2">
            {done.confirmed ? 'เราเพิ่มคุณเป็นอีกคนที่เจอจุดนี้ ทีมงานจะเห็นว่าเรื่องนี้สำคัญขึ้น' : CATEGORIES[done.category].label}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="ปิด" className={`${iconBtn} -mr-2 self-start`}>
          <Icon d={CLOSE} />
        </button>
      </div>
      {steps && (
        <ol className="flex flex-col">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="flex flex-col items-center">
                <span
                  aria-hidden="true"
                  className={`mt-1 size-3.5 flex-none rounded-full ${s.now ? 'bg-accent' : 'border-2 border-[#C9BFAE]'}`}
                />
                {i < steps.length - 1 && <span aria-hidden="true" className="min-h-6 w-0.5 flex-1 bg-line" />}
              </span>
              <span className="pb-3 text-[15px]">
                <b className="font-semibold">{s.title}</b> <span className="text-ink-2">· {s.body}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <Link href="/reports/mine" className={btnQuiet}>
          รายงานของฉัน
        </Link>
        <button type="button" onClick={onAgain} className={btnPrimary}>
          แจ้งอีกจุด
        </button>
      </div>
    </section>
  );
}
