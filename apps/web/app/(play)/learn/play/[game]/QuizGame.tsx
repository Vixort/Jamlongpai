'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { AnswerTiles, letterOf } from '../../../../_components/games/AnswerTiles';
import type { StampArt } from '../../../../_components/games/Stamp';
import { PhotoCredit } from '../../../../_components/PhotoCredit';
import type { Photo } from '../../../../_lib/photos';
import { earnStamp } from '../../../../_lib/stamps';
import { EndButtons, GameShell, GotStamp, NewStamp } from './GameShell';

export interface Question {
  text: string;
  choices: [string, string, string, string];
  answer: number;
  why: string;
  photo: Photo;
}

const SECONDS = 20;

/**
 * Four big answers against the clock. The first question is never timed, so people can see how it works,
 * and the clock can be switched off for the rest.
 */
export function QuizGame({ questions, stamp }: { questions: Question[]; stamp: StampArt }) {
  const [at, setAt] = useState(0);
  /** The answer given to each question so far; -1 when time ran out. */
  const [picks, setPicks] = useState<number[]>([]);
  const [points, setPoints] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [timed, setTimed] = useState(true);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const q = questions[at];
  const told = picks.length > at;
  const clock = timed && at > 0;
  const running = !!q && !told && clock;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (running && left <= 0) setPicks((p) => [...p, -1]);
  }, [running, left]);

  // Follow the game with the keyboard and screen reader: to "next" after an answer, then to the new question.
  useEffect(() => {
    if (told) nextBtn.current?.focus({ preventScroll: true });
    else if (at > 0) heading.current?.focus();
  }, [told, at]);

  const answer = (i: number) => {
    if (!q || told) return;
    setPicks([...picks, i]);
    if (i === q.answer) setPoints(points + 100 + (clock ? left * 5 : 0));
  };
  const next = () => {
    if (at === questions.length - 1) earnStamp(stamp.id);
    setAt(at + 1);
    setLeft(SECONDS);
  };
  const again = () => {
    setAt(0);
    setPicks([]);
    setPoints(0);
    setLeft(SECONDS);
  };

  const top = (
    <>
      <div
        role="img"
        aria-label={q ? `ข้อ ${at + 1} จาก ${questions.length}` : `ครบ ${questions.length} ข้อ`}
        className="flex flex-1 gap-1.5"
      >
        {questions.map((x, i) => (
          <span
            key={x.text}
            className={`h-2.5 flex-1 rounded-full transition-colors ${
              i < picks.length
                ? picks[i] === x.answer
                  ? 'bg-[#FFB547]'
                  : 'bg-[#A8BFBA]'
                : i === at
                  ? 'bg-white'
                  : 'bg-[#2F6D66]'
            }`}
          />
        ))}
      </div>
      <p className="min-w-[92px] flex-none pr-2 text-right font-bold font-display text-[20px] tabular-nums">
        {points.toLocaleString('en-US')} แต้ม
      </p>
    </>
  );

  if (!q) {
    const correct = questions.filter((x, i) => picks[i] === x.answer).length;
    return (
      <GameShell className="bg-primary-strong text-white" top={top}>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pt-3 pb-8 md:flex-row md:gap-16 md:px-12">
          <NewStamp stamp={stamp} className="h-[224px] w-[168px] lg:h-[448px] lg:w-[336px]" />
          <div className="flex w-full max-w-[580px] flex-col gap-4">
            <div>
              <h1 ref={heading} tabIndex={-1} className="font-bold text-[32px] outline-none md:text-[52px]">
                ตอบถูก {correct} จาก {questions.length} ข้อ
              </h1>
              <GotStamp stamp={stamp} className="text-[18px] text-primary-tint" />
            </div>
            <ul className="flex flex-col">
              {questions.map((x, i) => (
                <li key={x.text} className="flex gap-3 border-[#2F6D66] border-t py-2 text-[16px] leading-[1.55]">
                  <span
                    className={`min-w-[46px] flex-none font-semibold ${picks[i] === x.answer ? 'text-[#FFB547]' : 'text-[#D9D2C4]'}`}
                  >
                    {picks[i] === x.answer ? 'ถูก' : 'พลาด'}
                  </span>
                  <span>
                    {x.text}: <strong>{x.choices[x.answer]}</strong>
                  </span>
                </li>
              ))}
            </ul>
            <EndButtons onAgain={again} again="เล่นอีกรอบ" />
          </div>
        </div>
      </GameShell>
    );
  }

  const pick = picks[at];
  return (
    <GameShell className="bg-primary-strong text-white" top={top}>
      <h1
        ref={heading}
        tabIndex={-1}
        className="mx-auto max-w-[1200px] text-balance px-4 pt-1 pb-4 text-center font-bold text-[25px] leading-[1.28] outline-none md:px-12 md:pb-6 md:text-[40px] xl:text-[48px]"
      >
        {q.text}
      </h1>
      <div className="relative min-h-[260px] flex-1 overflow-hidden bg-[#12211F]">
        {/* The next picture loads behind this one, so it is there when the question changes. */}
        {questions.slice(at, at + 2).map((x, i) => (
          <Image
            key={x.photo.src}
            src={x.photo.src}
            alt={i === 0 ? x.photo.alt : ''}
            fill
            priority={i === 0}
            loading={i === 0 ? undefined : 'eager'}
            sizes="100vw"
            className={`object-cover ${i === 0 ? '' : 'opacity-0'}`}
            style={{ objectPosition: x.photo.focus }}
          />
        ))}
        <PhotoCredit
          photo={q.photo}
          className="absolute top-2 right-2 max-w-[calc(100%-1rem)] truncate rounded bg-black/60 px-1.5 text-[11px] text-white"
        />
        {told ? (
          <div className="jlp-in absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 bg-surface px-4 pt-4 pb-5 text-ink md:px-12">
            <div aria-live="polite" className="max-w-[800px] flex-[1_1_280px]">
              <p className="font-bold font-display text-[23px] leading-[1.35] md:text-[30px]">
                {pick === q.answer ? 'ถูกต้อง' : `${pick === -1 ? 'หมดเวลา' : 'ยังไม่ใช่'} ข้อที่ถูกคือ ${letterOf(q.answer)}`}
              </p>
              <p className="text-[16px] leading-[1.6] md:text-[19px]">{q.why}</p>
            </div>
            <button
              ref={nextBtn}
              type="button"
              onClick={next}
              className="min-h-[54px] flex-none cursor-pointer rounded-xl bg-primary px-8 font-semibold text-[19px] text-white hover:bg-primary-strong"
            >
              {at === questions.length - 1 ? 'ดูผล' : 'ข้อต่อไป'}
            </button>
          </div>
        ) : (
          <div className="absolute inset-x-0 bottom-0">
            <div className="flex items-center gap-2 px-4 pb-3">
              <p className="rounded-lg bg-ink px-3.5 py-2 font-semibold text-[16px] tabular-nums leading-normal">
                {at === 0 ? 'ข้อแรกไม่จับเวลา' : timed ? `เหลือ ${left} วินาที` : 'ไม่จับเวลา'}
              </p>
              {at > 0 && (
                <button
                  type="button"
                  onClick={() => setTimed(!timed)}
                  className="min-h-11 cursor-pointer rounded-lg bg-surface px-3.5 font-semibold text-[16px] text-ink hover:bg-white"
                >
                  {timed ? 'ปิดจับเวลา' : 'จับเวลา'}
                </button>
              )}
            </div>
            {clock && (
              <div
                aria-hidden="true"
                className="h-2.5 bg-[#FFB547] transition-[width] duration-1000 ease-linear"
                style={{ width: `${(left / SECONDS) * 100}%` }}
              />
            )}
          </div>
        )}
      </div>
      <AnswerTiles choices={q.choices} answer={q.answer} picked={told ? (pick ?? null) : null} onPick={answer} />
    </GameShell>
  );
}
