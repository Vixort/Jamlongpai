'use client';

import Link from 'next/link';
import { startTransition, useActionState, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  LetterHead,
  MailIcon,
  NamedStamp,
  Postbox,
  Postmark,
  ReportStamp,
  stampBtn,
  stampGrid,
  TapedPhoto,
} from '../../_components/reports/letter';
import { ReportFields, showFirstError } from '../../_components/reports/ReportFields';
import { FormError } from '../../_components/site/Field';
import { confirmReport, createReport, type ReportFormState } from '../../_lib/reports/actions';
import {
  CATEGORIES,
  CATEGORY_IDS,
  type Category,
  DUPLICATE_RADIUS_M,
  inBangkok,
  OPEN_STATUSES,
  STATUSES,
  thaiDateTime,
} from '../../_lib/reports/labels';
import type { MapReport } from '../../_lib/reports/queries';
import { PlaceSearch } from './PlaceSearch';
import { CENTER, type FlyTarget, type MapApi, PIN_SRC, type Point, ReportMap } from './ReportMap';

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
const LOCATE = 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v3M12 19v3M2 12h3M19 12h3';
const CLOSE = 'M6 6l12 12M18 6 6 18';

export function ReportClient({
  reports,
  focusId,
  startKind,
  from,
}: {
  reports: MapReport[];
  focusId: string | null;
  /** A stamp chosen on another page: start writing straight away. */
  startKind: Category | null;
  /** The name under the letter. */
  from: string;
}) {
  const byId = useMemo(() => new Map(reports.map((r) => [r.id, r])), [reports]);
  const focus = focusId ? byId.get(focusId) : undefined;
  const [mode, setMode] = useState<Mode>('idle');
  const [selectedId, setSelectedId] = useState<string | null>(focus?.id ?? null);
  const [draft, setDraft] = useState<Point | null>(null);
  const [fly, setFly] = useState<FlyTarget | null>(focus ? { lon: focus.lon, lat: focus.lat, key: 1 } : null);
  const [filter, setFilter] = useState<Category | null>(null);
  const [locErr, setLocErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ category: Category; confirmed: boolean } | null>(null);
  const [kind, setKind] = useState(startKind);
  const [padding, setPadding] = useState<{ left?: number; bottom?: number }>({});
  const api = useRef<MapApi | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  const selected = selectedId ? byId.get(selectedId) : undefined;
  const counts = useMemo(() => {
    const c: Partial<Record<Category, number>> = {};
    for (const r of reports) c[r.category] = (c[r.category] ?? 0) + 1;
    return c;
  }, [reports]);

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
  // biome-ignore lint/correctness/useExhaustiveDependencies: only once, for the stamp in the link
  useEffect(() => {
    if (!startKind) return;
    if (isWide()) startForm({ lon: CENTER[0], lat: CENTER[1] });
    else newReport();
  }, []);
  function cancel() {
    setKind(null);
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
          {/* biome-ignore lint/performance/noImgElement: an inline drawing */}
          <img src={PIN_SRC} alt="" width={60} height={76} className="-translate-y-[35px] drop-shadow-lg" />
        </div>
      )}

      <PlaceSearch
        onPick={onFound}
        className={`absolute top-3 right-14 left-3 z-20 lg:top-6 lg:right-auto ${
          mode === 'form'
            ? 'lg:left-[568px] lg:w-[min(340px,calc(100%-640px))]'
            : 'lg:left-[488px] lg:w-[min(340px,calc(100%-560px))]'
        } ${mode === 'done' ? 'hidden lg:block' : ''}`}
      />

      {selected && mode === 'idle' && (
        <div className="absolute top-24 right-16 hidden max-h-[calc(100%-120px)] w-[370px] overflow-y-auto p-1 lg:block">
          <ReportCard r={selected} onClose={() => setSelectedId(null)} />
        </div>
      )}

      <div
        ref={panel}
        className={`absolute inset-x-0 bottom-0 z-10 flex flex-col overflow-hidden rounded-t-2xl bg-[#FFFDF8] shadow-[0_-8px_24px_rgba(29,27,24,0.18)] lg:inset-x-auto lg:top-6 lg:bottom-auto lg:left-6 lg:max-h-[calc(100%-48px)] lg:rounded-lg lg:shadow-[0_14px_36px_rgba(29,27,24,0.28)] ${
          mode === 'form' ? 'top-[26%] lg:w-[520px]' : 'max-h-[75%] lg:w-[440px]'
        }`}
      >
        {locErr && (
          <div className="px-5 py-3">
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
            startKind={kind}
            from={from}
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
              setKind(null);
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
            <div className="overflow-y-auto lg:hidden">
              <ReportCard r={selected} onClose={() => setSelectedId(null)} />
            </div>
            <div className="hidden min-h-0 flex-1 lg:flex">
              <Intro counts={counts} filter={filter} setFilter={setFilter} onNew={newReport} />
            </div>
          </>
        ) : (
          <Intro counts={counts} filter={filter} setFilter={setFilter} onNew={newReport} />
        )}
      </div>
    </div>
  );
}

function Intro({
  counts,
  filter,
  setFilter,
  onNew,
}: {
  counts: Partial<Record<Category, number>>;
  filter: Category | null;
  setFilter: (c: Category | null) => void;
  onNew: () => void;
}) {
  const kinds = CATEGORY_IDS.filter((c) => counts[c]);
  return (
    <section aria-labelledby="report-title" className="jlp-in min-h-0 flex-1 overflow-y-auto">
      <div className="relative flex flex-col items-start gap-2.5 bg-primary px-5 pt-4 pb-5 text-white lg:px-6 lg:pt-6 lg:pb-[26px]">
        <Postbox className="absolute right-3 bottom-0 w-[84px] lg:w-[104px]" />
        <h1 id="report-title" className="font-bold text-[26px] leading-tight lg:text-[34px]">
          แจ้งจุดเสี่ยง
        </h1>
        <p className="hidden max-w-[15.5em] text-[#E1EEEA] lg:block">เห็นอะไรน่าเป็นห่วงใกล้บ้าน เขียนบอกทีมงานได้เลย</p>
        <button
          type="button"
          onClick={onNew}
          className="flex min-h-[52px] cursor-pointer items-center rounded-full bg-[#FFB547] px-6 font-semibold text-[#1A1206] text-[17px] hover:bg-[#FFC46B] lg:mt-1.5"
        >
          เขียนแจ้งจุดใหม่
        </button>
      </div>
      <div className="flex flex-col gap-3 px-5 pt-3.5 pb-5 lg:gap-4 lg:pt-5">
        <h2 className="font-bold text-[17px] lg:text-[19px]">{kinds.length ? 'แสตมป์บนแผนที่' : 'ยังไม่มีแสตมป์บนแผนที่'}</h2>
        {kinds.length > 0 && (
          // One row to swipe on phones, so the map stays in view.
          <ul
            className={`${stampGrid} max-lg:-mx-5 max-lg:flex max-lg:justify-start max-lg:gap-2.5 max-lg:overflow-x-auto max-lg:px-5 max-lg:py-1`}
          >
            {kinds.map((c) => (
              <li key={c} className="flex-none">
                <button
                  type="button"
                  aria-pressed={filter === c}
                  onClick={() => setFilter(filter === c ? null : c)}
                  className={stampBtn(filter === c)}
                >
                  <NamedStamp category={c} count={counts[c]} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="hidden text-[14px] text-ink-2 lg:block">แตะแสตมป์เพื่อดูเฉพาะเรื่องนั้น ดวงสีอ่อนบนแผนที่คือเรื่องที่รอตรวจ</p>
        <p className="rounded-md bg-alert-tint px-4 py-2.5 text-[#7D2A19] text-[15px]">
          เหตุฉุกเฉิน โทร <strong>199</strong> หรือ <strong>1555</strong> ก่อน
          <span className="hidden lg:inline"> จดหมายไปถึงช้ากว่าโทรศัพท์</span>
        </p>
      </div>
    </section>
  );
}

function Placing({ onUse, onLocate, onCancel }: { onUse: () => void; onLocate: () => void; onCancel: () => void }) {
  return (
    <section aria-labelledby="placing-title" className="jlp-in flex flex-col gap-3.5 px-5 pt-5 pb-4">
      <h2 id="placing-title" className="font-bold text-[23px]">
        เขียนถึงจุดนี้ใช่ไหม
      </h2>
      <p className="text-ink-body">เลื่อนแผนที่ให้ปลายหมุดชี้ตรงจุดที่พบ</p>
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
      <button type="button" onClick={onCancel} className="min-h-11 cursor-pointer font-semibold text-ink-body">
        ยกเลิก
      </button>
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

/** The envelope of the chosen stamp. */
function ReportCard({ r, onClose }: { r: MapReport; onClose: () => void }) {
  const kind = CATEGORIES[r.category];
  const seen = new Date(r.observedAt);
  return (
    <article
      aria-label="จดหมายที่เลือก"
      className="jlp-in flex flex-col gap-2 px-5 pt-[18px] pb-5 lg:rounded-md lg:shadow-[0_4px_12px_rgba(29,27,24,0.28)]"
      style={{ background: kind.tint }}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex flex-col items-start gap-1.5">
          <span className="rounded-full bg-[#FFFDF8] px-3 py-0.5 font-semibold text-[14px]">
            {STATUSES[r.status].label}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="-ml-1 flex min-h-11 cursor-pointer items-center gap-1.5 px-1 font-semibold text-[15px]"
          >
            <Icon d={CLOSE} className="size-[18px]" />
            ปิด
          </button>
        </div>
        <div className="flex items-start gap-1.5">
          <Postmark date={seen} ink={kind.ink} />
          <ReportStamp category={r.category} />
        </div>
      </div>
      <h2 className="font-bold text-[21px] leading-[1.4]">{kind.label}</h2>
      {r.detail && <p className="whitespace-pre-line break-words font-hand text-[17px] leading-[1.65]">{r.detail}</p>}
      <p className="text-[14px]">
        พบ {thaiDateTime(seen)}
        {r.depthCm != null && ` น้ำลึกราว ${r.depthCm} ซม.`}
      </p>
      {r.photoUrl && <TapedPhoto src={r.photoUrl} alt="รูปที่ผู้แจ้งแนบมา" />}
      <div className="flex items-center justify-between gap-3 pt-2">
        <span>{r.confirmCount ? `เจอเหมือนกัน ${r.confirmCount} คน` : 'ยังไม่มีคนเจอเหมือนกัน'}</span>
        <ConfirmButton r={r} />
        {r.mine && (
          <Link href={`/reports/mine/${r.id}`} className="flex min-h-11 items-center font-semibold text-ink">
            เปิดจดหมาย
          </Link>
        )}
      </div>
    </article>
  );
}

function NewReport({
  at,
  startKind,
  from,
  nearby,
  onCancel,
  onOpen,
  onDone,
}: {
  at: Point;
  startKind: Category | null;
  from: string;
  nearby: MapReport[];
  onCancel: () => void;
  onOpen: (id: string) => void;
  onDone: (category: Category, confirmed: boolean) => void;
}) {
  const [state, action, pending] = useActionState<ReportFormState, FormData>(createReport, {});
  const [category, setCategory] = useState(startKind);
  const [photo, setPhoto] = useState<File | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const outside = !inBangkok(at.lon, at.lat);
  const v = state.values ?? {};
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const sentCategory = useRef<Category>('other');

  useEffect(() => {
    if (state.savedId) doneRef.current(sentCategory.current, false);
    else showFirstError(form.current);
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
      className="jlp-in flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pt-4 pb-7 sm:px-8"
    >
      <h2 id="new-title" className="sr-only">
        เขียนแจ้งจุดใหม่
      </h2>
      <div className="flex flex-col">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 w-fit cursor-pointer font-semibold text-primary hover:underline"
        >
          ‹ กลับไปที่แผนที่
        </button>
        <LetterHead category={category}>
          <p className="text-[14px] text-ink-2">
            {at.lat.toFixed(5)}, {at.lon.toFixed(5)}
            <br />
            ลากหมุดหรือแตะแผนที่เพื่อขยับ
          </p>
        </LetterHead>
      </div>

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
          <div className="flex flex-col gap-2.5 rounded-md bg-[#D5E5F3] p-4">
            <p className="font-semibold text-[15px] leading-snug">
              ห่างไป {Math.round(distanceM(near, at))} ม. มีคนเขียนเรื่อง{CATEGORIES[near.category].short}ไว้แล้ว
            </p>
            <p className="text-[14px] text-ink-body leading-relaxed">
              ถ้าเป็นที่เดียวกัน เปิดดูแล้วกด “ฉันก็เจอ” แทนการแจ้งซ้ำ ช่วยให้ทีมงานรู้ว่าเรื่องนี้สำคัญ
            </p>
            <button type="button" onClick={() => onOpen(near.id)} className={`${btnQuiet} min-h-11 w-fit text-[15px]`}>
              เปิดดู
            </button>
          </div>
        )
      )}

      <ReportFields
        category={category}
        onCategory={setCategory}
        defaults={v}
        errors={state.fields}
        photo={photo}
        onPhoto={setPhoto}
      />

      {!state.duplicate && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3.5 border-line border-t pt-4">
            <p className="flex flex-col">
              <span className="font-hand font-medium text-[19px]">จาก {from}</span>
              <span className="text-[14px] text-ink-2">คนอื่นไม่เห็นชื่อคุณ</span>
            </p>
            <button
              type="submit"
              disabled={pending || outside}
              className={`${btnPrimary} min-h-[52px] px-7 text-[17px]`}
            >
              {pending ? 'กำลังส่ง…' : 'ส่งให้ทีมงาน'}
            </button>
          </div>
          <p className="text-[14px] text-ink-2">
            ส่งแล้วถือว่ายอมรับ <Link href="/terms">ข้อตกลง</Link> และ <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link>
          </p>
        </>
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
    <div role="alert" className="jlp-in flex flex-col gap-3 rounded-md bg-[#D5E5F3] p-4">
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
  return (
    <section aria-labelledby="done-title" className="jlp-in min-h-0 overflow-y-auto">
      <div className="bg-primary px-6 pt-4">
        <Postbox posting className="mx-auto block w-full max-w-[280px] lg:max-w-[392px]" />
      </div>
      <div className="flex flex-col gap-[18px] px-5 py-6 lg:px-6">
        <div className="flex flex-col gap-0.5">
          <h2 id="done-title" ref={heading} tabIndex={-1} className="font-bold text-[28px] leading-[1.35] outline-none">
            {done.confirmed ? 'บันทึกแล้ว ขอบคุณ' : 'ส่งแล้ว ขอบคุณ'}
          </h2>
          <p className="text-ink-body">
            {done.confirmed
              ? 'เราเพิ่มคุณเป็นอีกคนที่เจอจุดนี้ ทีมงานจะเห็นว่าเรื่องนี้สำคัญขึ้น'
              : `เรื่อง${CATEGORIES[done.category].label} อยู่ในตู้จดหมายของทีมงานแล้ว`}
          </p>
        </div>
        {!done.confirmed && (
          <ol className="flex flex-col gap-2.5">
            <li className="flex items-center gap-3.5">
              <MailIcon paper="#FFB547" ink="#1A1206" />
              <span>
                <strong>รอตรวจ</strong> ยังแก้ข้อความได้
              </span>
            </li>
            <li className="flex items-center gap-3.5">
              <span aria-hidden="true" className="mx-2.5 size-3.5 flex-none rounded-full border-2 border-primary" />
              <span>
                <strong>ยืนยันแล้ว</strong> แสตมป์ของคุณขึ้นบนแผนที่
              </span>
            </li>
            <li className="flex items-center gap-3.5">
              <span aria-hidden="true" className="mx-2.5 size-3.5 flex-none rounded-full border-2 border-primary" />
              <strong>ส่งต่อหน่วยงานแล้ว</strong>
            </li>
          </ol>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <Link href="/reports/mine" className={btnPrimary}>
            รายงานของฉัน
          </Link>
          <button type="button" onClick={onAgain} className={btnQuiet}>
            แจ้งอีกจุด
          </button>
        </div>
        <button type="button" onClick={onClose} className="min-h-11 cursor-pointer font-semibold text-ink-body">
          กลับไปที่แผนที่
        </button>
      </div>
    </section>
  );
}
