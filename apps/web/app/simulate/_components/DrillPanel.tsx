import { useEffect, useRef, useState } from 'react';
import type { Drill, DrillChoice, DrillEvent, Verdict } from '../_lib/drills';
import { bodyLabel } from '../_lib/model';
import type { Phase } from './DrillClient';

type Pt = [number, number];

/** The safest walk found when the user chose to wade out; `path` null = no way through. */
export interface WalkResult {
  path: Pt[] | null;
  name: string;
  lengthM: number;
  maxCm: number;
}

export const VERDICT: Record<Verdict, { text: string; cls: string; dot: string }> = {
  good: { text: 'ทำได้ดี', cls: 'bg-primary-tint text-primary-strong', dot: 'bg-primary' },
  ok: { text: 'พอใช้ได้', cls: 'bg-[#FDF1DC] text-[#7A4B0B]', dot: 'bg-[#D98E1C]' },
  bad: { text: 'อันตราย / ไม่ควรทำ', cls: 'bg-alert-tint text-alert', dot: 'bg-alert' },
};

const card =
  'pointer-events-auto flex max-h-[min(70dvh,640px)] flex-col overflow-y-auto rounded-[22px] bg-surface text-ink shadow-[0_18px_48px_rgba(0,0,0,0.35)]';

/**
 * The drill's side card: the intro before starting, then each decision (pick, confirm) and what
 * came of it. Bottom sheet on phones, a column on the right on larger screens.
 */
export function DrillPanel({
  drill,
  phase,
  event,
  picked,
  chosen,
  walk,
  status,
  clock,
  ready,
  step,
  steps,
  onBegin,
  onChoose,
  onNext,
}: {
  drill: Drill;
  phase: Phase;
  event: DrillEvent | undefined;
  picked: string[] | undefined;
  chosen: Set<string>;
  walk: WalkResult | null;
  /** One line on the situation now, e.g. the water at home; hidden before the event starts. */
  status: React.ReactNode;
  clock: string;
  ready: boolean;
  step: number;
  steps: number;
  onBegin: () => void;
  onChoose: (ids: string[]) => void;
  onNext: () => void;
}) {
  const [sel, setSel] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  // A new event: clear the selection and move focus to it, so keyboard and screen-reader users follow.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the event or phase changes
  useEffect(() => {
    setSel([]);
    heading.current?.focus();
  }, [event?.id, phase]);

  if (phase === 'running') return null;

  const wrap = (body: React.ReactNode) => (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-3 pb-8 md:inset-y-0 md:right-0 md:left-auto md:w-[440px] md:items-center md:p-5">
      <div className={`${card} w-full`}>{body}</div>
    </div>
  );

  if (phase === 'intro')
    return wrap(
      <div className="flex flex-col gap-4 p-5 md:p-6">
        <p className="font-semibold text-[14px] text-primary">ซ้อมรับมือ · บทบาท{drill.role}</p>
        <h1 ref={heading} tabIndex={-1} className="font-bold text-[24px] leading-tight outline-none">
          {drill.title}
        </h1>
        <p className="text-[16px] text-ink-body leading-[1.7]">{drill.intro}</p>
        <p className="rounded-[14px] bg-surface-muted p-3 text-[15px] leading-[1.6]">
          <span className="font-semibold">เป้าหมาย:</span> {drill.goal}
        </p>
        <ul className="flex flex-col gap-1.5 text-[14px] text-ink-2 leading-[1.6]">
          {drill.hazard === 'flood' ? (
            <>
              <li>· ฝนจะตกตามเวลา แบบจำลองจะหยุดให้คุณตัดสินใจ {steps} ครั้ง</li>
              <li>· สิ่งที่คุณทำใช้เวลา ระหว่างนั้นน้ำขึ้นต่อ</li>
            </>
          ) : drill.hazard === 'quake' ? (
            <>
              <li>· แผ่นดินไหวจะเกิดขึ้นเมื่อกดเริ่ม แบบจำลองจะหยุดให้คุณตัดสินใจ {steps} ครั้ง</li>
              <li>· ตึกบนแผนที่โยกตามแรงสั่นโดยประมาณ ภาพขยายให้เห็นชัดกว่าจริง</li>
            </>
          ) : drill.hazard === 'tsunami' ? (
            <>
              <li>· เรื่องเริ่มเมื่อกดเริ่ม แบบจำลองจะหยุดให้คุณตัดสินใจ {steps} ครั้ง</li>
              <li>· เมื่อคุณเลือกเดินไปที่ไหน ตัวคุณบนแผนที่จะเดินไปจริงด้วยความเร็วเดิน ระหว่างนั้นคลื่นก็มาตามเวลา</li>
            </>
          ) : (
            <>
              <li>· ไฟเริ่มเมื่อกดเริ่ม แบบจำลองจะหยุดให้คุณตัดสินใจ {steps} ครั้ง</li>
              <li>· สิ่งที่คุณทำใช้เวลา ระหว่างนั้นไฟลามต่อ</li>
            </>
          )}
          <li>· จบแล้วจะสรุปว่าทำอะไรได้ดี และควรทำอะไรแทน</li>
        </ul>
        <button
          type="button"
          onClick={onBegin}
          disabled={!ready}
          className="min-h-12 cursor-pointer rounded-full bg-primary px-6 font-bold text-[16px] text-white hover:bg-primary-strong disabled:cursor-wait disabled:opacity-60"
        >
          {ready ? 'เริ่มซ้อม' : 'กำลังเตรียมเมือง…'}
        </button>
      </div>,
    );

  if (!event) return null;
  const limit = event.pick;
  const toggle = (c: DrillChoice) => {
    setSel((s) => {
      if (s.includes(c.id)) return s.filter((x) => x !== c.id);
      if (c.alone || limit === 1) return [c.id];
      const rest = s.filter((x) => !event.choices.find((o) => o.id === x)?.alone);
      return rest.length >= limit ? [...rest.slice(1), c.id] : [...rest, c.id];
    });
  };

  const header = (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-2 font-semibold text-[14px] text-ink-2">
        <span className="font-bold font-mono text-ink">{clock}</span>
        <span>
          · จุดตัดสินใจ {step}/{steps}
        </span>
      </p>
      <h2 ref={heading} tabIndex={-1} className="font-bold text-[22px] leading-tight outline-none">
        {event.title}
      </h2>
      <p className="text-[16px] text-ink-body leading-[1.7]">{event.text}</p>
      {!event.before && status && <p className="text-[14px] text-ink-2">{status}</p>}
    </div>
  );

  if (phase === 'deciding')
    return wrap(
      <div className="flex flex-col gap-4 p-5 md:p-6">
        {header}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold text-[15px]">
            {limit > 1 ? `เลือกได้ไม่เกิน ${limit} อย่าง` : 'เลือก 1 อย่าง'}
          </legend>
          {event.choices.map((c) => {
            const on = sel.includes(c.id);
            return (
              <label
                key={c.id}
                className={`flex cursor-pointer items-start gap-3 rounded-[14px] border-2 p-3 text-[15px] leading-[1.55] transition-colors ${on ? 'border-primary bg-primary-tint' : 'border-transparent bg-surface-muted hover:border-primary/40'}`}
              >
                <input
                  type={limit > 1 ? 'checkbox' : 'radio'}
                  name={event.id}
                  checked={on}
                  onChange={() => toggle(c)}
                  className="mt-1 size-4 shrink-0 accent-[var(--jlp-primary)]"
                />
                <span className="flex flex-col gap-0.5">
                  <span>{c.label}</span>
                  {c.costMin > 0 && !event.before && (
                    <span className="text-[13px] text-ink-2">ใช้เวลาราว {c.costMin} นาที</span>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>
        <button
          type="button"
          disabled={sel.length === 0}
          onClick={() => onChoose(sel)}
          className="min-h-12 cursor-pointer rounded-full bg-primary px-6 font-bold text-[16px] text-white hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50"
        >
          ตัดสินใจ
        </button>
      </div>,
    );

  // Feedback on what was just chosen.
  const mine = event.choices.filter((c) => picked?.includes(c.id));
  const better = event.choices.filter((c) => c.verdict === 'good' && !picked?.includes(c.id));
  const allGood = mine.every((c) => c.verdict === 'good');
  return wrap(
    <div className="flex flex-col gap-4 p-5 md:p-6">
      <p className="font-semibold text-[14px] text-ink-2">
        <span className="font-bold font-mono text-ink">{clock}</span> · ผลการตัดสินใจ {step}/{steps}
      </p>
      <h2 ref={heading} tabIndex={-1} className="font-bold text-[22px] leading-tight outline-none">
        {event.title}
      </h2>
      <ul className="flex flex-col gap-3">
        {mine.map((c) => (
          <ChoiceResult key={c.id} choice={c} chosen={chosen} walk={c.route ? walk : null} />
        ))}
      </ul>
      {!allGood && better.length > 0 && (
        <div className="rounded-[14px] bg-surface-muted p-3 text-[15px] leading-[1.6]">
          <p className="font-semibold">ทางที่ดีกว่า</p>
          <ul className="mt-1 flex flex-col gap-1">
            {better.map((c) => (
              <li key={c.id}>· {c.label}</li>
            ))}
          </ul>
        </div>
      )}
      <button
        type="button"
        onClick={onNext}
        className="min-h-12 cursor-pointer rounded-full bg-primary px-6 font-bold text-[16px] text-white hover:bg-primary-strong"
      >
        {step >= steps ? 'ดูสรุปผล' : 'ไปต่อ'}
      </button>
    </div>,
  );
}

export function ChoiceResult({
  choice,
  chosen,
  walk,
}: {
  choice: DrillChoice;
  chosen: Set<string>;
  walk: WalkResult | null;
}) {
  const v = VERDICT[choice.verdict];
  const note = choice.note?.(chosen);
  return (
    <li className="flex flex-col gap-1.5 rounded-[14px] border border-black/8 p-3">
      <span className={`self-start rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${v.cls}`}>{v.text}</span>
      <p className="font-semibold text-[15px] leading-[1.5]">{choice.label}</p>
      <p className="text-[15px] text-ink-body leading-[1.65]">{choice.why}</p>
      {note && <p className="text-[15px] text-ink-body leading-[1.65]">{note}</p>}
      {walk && (
        <p className="rounded-[10px] bg-[#E8F7EE] p-2 text-[#145A32] text-[14px] leading-[1.6]">
          {walk.path
            ? `เส้นสีเขียวบนแผนที่คือทางเดินที่น้ำตื้นที่สุดไป${walk.name} ระยะ ${Math.round(walk.lengthM)} ม. น้ำลึกสุดตามทาง ${Math.round(walk.maxCm)} ซม. (${bodyLabel(walk.maxCm)})`
            : `ไม่มีทางเดินไป${walk.name || 'โรงพยาบาล'}ที่น้ำไม่ลึกเกินไปแล้ว ถ้าจำเป็นต้องไปจริงให้โทร 1669 ขอความช่วยเหลือ`}
        </p>
      )}
    </li>
  );
}
