import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { SignInForStamps } from '../../_components/games/SignInForStamps';
import { STAMPS } from '../../_lib/games';
import { earnStamp, useStampBag } from '../../_lib/stamps';
import { type Drill, LEVEL_LABEL, type Level, levelOf, maxPoints, SCORE_LABEL, type Score } from '../_lib/drills';
import { ChoiceResult, VERDICT, type WalkResult } from './DrillPanel';

const LEVEL_CLS: Record<Level, string> = {
  good: 'bg-primary text-white',
  fair: 'bg-[#D98E1C] text-[#1A1206]',
  more: 'bg-alert text-white',
};

const EXPLORE: Record<Drill['hazard'], string> = {
  flood: 'ไปสำรวจน้ำท่วมแบบอิสระ',
  quake: 'ไปสำรวจแผ่นดินไหวแบบอิสระ',
  fire: 'ไปสำรวจไฟลามแบบอิสระ',
  wildfire: 'ไปสำรวจไฟป่าแบบอิสระ',
  tsunami: 'ไปสำรวจสึนามิแบบอิสระ',
};

/** The end of a drill: a level per score, every decision with why, and the numbers to call. */
export function DrillDebrief({
  drill,
  picks,
  chosen,
  walk,
  slug,
  onRestart,
  outcome,
}: {
  drill: Drill;
  picks: Record<string, string[]>;
  chosen: Set<string>;
  walk: WalkResult | null;
  slug: string;
  onRestart: () => void;
  /** One line on what happened in the model, e.g. when the fire reached home. */
  outcome?: string | null;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  // Finishing a drill earns its own stamp, whatever the result.
  const { signedIn } = useStampBag();
  useEffect(() => earnStamp(drill.id), [drill.id]);

  const max = maxPoints(drill);
  const got: Record<Score, number> = { safety: 0, property: 0, prep: 0 };
  for (const ev of drill.events)
    for (const c of ev.choices)
      if (picks[ev.id]?.includes(c.id)) for (const k of Object.keys(got) as Score[]) got[k] += c.points[k] ?? 0;
  // A drill where belongings are not at stake (an earthquake) has no property score to show.
  const scores = (['safety', 'prep', 'property'] as Score[])
    .filter((k) => max[k] > 0)
    .map((k) => ({
      k,
      got: Math.max(0, got[k]),
      max: max[k],
      level: levelOf(Math.max(0, got[k]), max[k]),
    }));
  // People first: a dangerous choice caps the overall result whatever else went well.
  const anyBad = drill.events.some((ev) =>
    ev.choices.some((c) => picks[ev.id]?.includes(c.id) && c.verdict === 'bad' && (c.points.safety ?? 0) < 0),
  );
  const safety = scores.find((s) => s.k === 'safety')?.level ?? 'more';
  const overall: Level =
    anyBad || safety === 'more' ? 'more' : scores.every((s) => s.level === 'good') ? 'good' : 'fair';

  return (
    <div className="absolute inset-0 z-30 flex items-start justify-center bg-[rgba(8,18,17,0.55)] p-3 pt-20 backdrop-blur-[2px] md:p-8 md:pt-24">
      {/* Only the summary scrolls; the buttons stay pinned at the bottom of the card. */}
      <article className="flex max-h-full w-full max-w-[860px] flex-col overflow-hidden rounded-[26px] bg-surface text-ink shadow-[0_24px_64px_rgba(0,0,0,0.4)]">
        <div className="flex min-h-0 flex-col gap-6 overflow-y-auto overscroll-contain p-5 md:p-8">
          <header className="flex flex-col gap-3">
            <p className="font-semibold text-[14px] text-primary">สรุปผลการซ้อม · {drill.title}</p>
            <h1 ref={heading} tabIndex={-1} className="font-bold text-[28px] leading-tight outline-none md:text-[34px]">
              ผลรวม: <span className={`rounded-full px-3 py-0.5 ${LEVEL_CLS[overall]}`}>{LEVEL_LABEL[overall]}</span>
            </h1>
            {anyBad && (
              <p className="text-[16px] text-alert leading-[1.6]">
                มีการตัดสินใจที่อาจทำให้มีคนบาดเจ็บ ผลรวมจึงอยู่ที่ "ควรฝึกเพิ่ม" แม้ด้านอื่นจะทำได้ดี
              </p>
            )}
            {outcome && <p className="text-[16px] text-ink-body leading-[1.6]">{outcome}</p>}
          </header>

          <ul className={`grid gap-3 ${scores.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            {scores.map((s, i) => (
              <li
                key={s.k}
                style={{ animationDelay: `${0.15 + i * 0.12}s` }}
                className="jlp-in flex flex-col gap-2 rounded-[16px] bg-surface-muted p-4"
              >
                <span className="text-[14px] text-ink-2">{SCORE_LABEL[s.k]}</span>
                <span className={`self-start rounded-full px-3 py-0.5 font-bold text-[15px] ${LEVEL_CLS[s.level]}`}>
                  {LEVEL_LABEL[s.level]}
                </span>
                <span
                  className="h-2 overflow-hidden rounded-full bg-black/10"
                  role="img"
                  aria-label={`${s.got} จาก ${s.max} คะแนน`}
                >
                  <span
                    className="jlp-grow block h-full rounded-full bg-primary"
                    style={{ width: `${s.max ? Math.min(100, (s.got / s.max) * 100) : 100}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>

          <section aria-labelledby="steps-h" className="flex flex-col gap-4">
            <h2 id="steps-h" className="font-bold text-[22px]">
              ทุกการตัดสินใจของคุณ
            </h2>
            <ol className="flex flex-col gap-5">
              {drill.events.map((ev, i) => {
                const mine = ev.choices.filter((c) => picks[ev.id]?.includes(c.id));
                const better = ev.choices.filter((c) => c.verdict === 'good' && !picks[ev.id]?.includes(c.id));
                const worst = mine.some((c) => c.verdict === 'bad')
                  ? 'bad'
                  : mine.some((c) => c.verdict === 'ok')
                    ? 'ok'
                    : 'good';
                return (
                  <li key={ev.id} className="flex flex-col gap-2">
                    <h3 className="flex items-center gap-2 font-bold text-[17px]">
                      <span aria-hidden="true" className={`size-2.5 rounded-full ${VERDICT[worst].dot}`} />
                      {i + 1}. {ev.title}
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {mine.map((c) => (
                        <ChoiceResult key={c.id} choice={c} chosen={chosen} walk={c.route ? walk : null} />
                      ))}
                    </ul>
                    {worst !== 'good' && better.length > 0 && (
                      <p className="text-[15px] text-ink-body leading-[1.6]">
                        <span className="font-semibold">ควรทำแทน:</span> {better.map((c) => c.label).join(' / ')}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          <section
            aria-labelledby="call-h"
            className="flex flex-col gap-3 rounded-[16px] bg-[#0E1F1D] p-4 text-[#F2F6F4] md:p-5"
          >
            <h2 id="call-h" className="font-bold text-[18px]">
              เบอร์ที่ควรจดไว้
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {drill.hotlines.map((h) => (
                <li key={h.n} className="flex items-baseline gap-3">
                  <span className="font-bold font-mono text-[#FFB547] text-[22px]">{h.n}</span>
                  <span className="text-[15px]">{h.who}</span>
                </li>
              ))}
            </ul>
          </section>

          <p className="text-[14px] text-ink-2 leading-[1.6]">{drill.disclaimer}</p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3 border-black/8 border-t bg-surface px-5 py-4 md:px-8">
          <button
            type="button"
            onClick={onRestart}
            className="min-h-12 cursor-pointer rounded-full bg-primary px-6 font-bold text-[16px] text-white hover:bg-primary-strong"
          >
            ซ้อมอีกครั้ง
          </button>
          <Link
            href={drill.hazard === 'flood' ? `/simulate/${slug}` : `/simulate/${slug}/${drill.hazard}`}
            className="flex min-h-12 items-center rounded-full border-2 border-primary px-6 font-bold text-[16px] text-primary hover:bg-primary-tint"
          >
            {EXPLORE[drill.hazard]}
          </Link>
          {signedIn ? (
            <Link
              href="/stamps"
              className="flex min-h-12 items-center px-2 font-bold text-[16px] text-primary underline hover:text-primary-strong"
            >
              ได้แสตมป์ "{STAMPS.find((x) => x.id === drill.id)?.name}" ดูในกระเป๋า
            </Link>
          ) : (
            signedIn === false && (
              <SignInForStamps
                className="px-2 font-bold text-[16px] text-primary"
                link="underline hover:text-primary-strong"
              />
            )
          )}
        </div>
      </article>
    </div>
  );
}
