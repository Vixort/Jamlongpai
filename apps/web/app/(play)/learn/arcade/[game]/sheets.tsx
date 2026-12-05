'use client';

import Link from 'next/link';
import { type ReactNode, useEffect, useRef } from 'react';
import type { StampArt } from '../../../../_components/games/Stamp';
import type { ArcadeGame } from '../../../../_lib/games';
import { useRecords } from '../../../../_lib/records';
import { GotStamp } from '../../play/[game]/GameShell';
import type { Ask, End, Reply, Sim } from './games/sim';

const MEDALS = ['ทองแดง', 'เงิน', 'ทอง'];
const MEDAL_COLORS = ['#B4662E', '#8494A0', '#E0A21B'];
const LEVELS = ['ง่าย', 'กลาง', 'ยาก'];
/** 0 to 3 medals. */
const medalsFor = (score: number, steps: number[]) => steps.filter((s) => score >= s).length;
const fmt = (n: number) => n.toLocaleString('th-TH');

const YELLOW = 'bg-[#FFB547] text-[#1A1206] hover:bg-[#FFC875]';
const PLAIN = 'border-2 border-ink bg-transparent text-ink hover:bg-ink/10';
const BUTTON =
  'flex min-h-14 cursor-pointer items-center justify-center rounded-xl px-5 py-2 text-center font-bold text-[19px] leading-snug no-underline disabled:cursor-wait disabled:opacity-60';

/** A panel over the game: at the bottom on a phone, where the thumb is, and in the middle elsewhere. */
function Sheet({ title, children }: { title: ReactNode; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus(), []);
  return (
    <div className="absolute inset-0 flex items-end justify-center bg-ink/35 md:items-center md:p-6">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        tabIndex={-1}
        className="flex max-h-[88dvh] w-full max-w-[560px] touch-pan-y flex-col gap-4 overflow-y-auto rounded-t-3xl bg-surface px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] text-ink outline-none motion-safe:animate-[jlpin_.3s_ease-out] md:rounded-3xl md:px-8 md:py-7"
      >
        <h2 id="sheet-title" className="font-bold text-[26px] leading-tight md:text-[32px]">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

const Medal = ({ n }: { n: number }) =>
  n > 0 && (
    <span
      className="rounded-full px-2.5 font-bold text-[14px] text-white leading-[1.7]"
      style={{ background: MEDAL_COLORS[n - 1], color: n === 1 ? '#fff' : '#1d1b18' }}
    >
      {MEDALS[n - 1]}
    </span>
  );

export function Intro({
  game,
  ready,
  onStart,
  onTeach,
}: {
  game: ArcadeGame;
  ready: boolean;
  onStart: (level: number) => void;
  onTeach: () => void;
}) {
  const best = useRecords(game.id);
  // The first level not finished yet is the one to press.
  const next = Math.max(0, best.indexOf(0));
  return (
    <Sheet title={game.title}>
      <p className="text-pretty font-medium text-[19px] leading-relaxed">{game.how}</p>
      <ul className="grid grid-cols-3 gap-2.5">
        {LEVELS.map((name, i) => {
          const record = best[i] ?? 0;
          return (
            <li key={name}>
              <button
                type="button"
                disabled={!ready}
                onClick={() => onStart(i)}
                className={`flex min-h-[104px] w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl px-1 font-bold disabled:cursor-wait disabled:opacity-60 ${i === next ? YELLOW : 'bg-surface-muted ring-2 ring-line ring-inset hover:bg-line'}`}
              >
                <span className="text-[22px] leading-snug">{name}</span>
                {record ? (
                  <>
                    <span className="font-semibold text-[15px] tabular-nums">{fmt(record)}</span>
                    <Medal n={medalsFor(record, game.medals[i] ?? [])} />
                  </>
                ) : (
                  <span className="font-semibold text-[15px]">{i === next ? 'เริ่มเล่น' : 'ยังไม่ผ่าน'}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" disabled={!ready} onClick={onTeach} className={`${BUTTON} ${PLAIN}`}>
        สอนเล่น
      </button>
    </Sheet>
  );
}

/** After the practice round. */
export function Ready({
  game,
  level,
  onStart,
  onTeach,
}: {
  game: ArcadeGame;
  level: number;
  onStart: (level: number) => void;
  onTeach: () => void;
}) {
  return (
    <Sheet title="เล่นเป็นแล้ว">
      <p className="text-pretty font-medium text-[19px] leading-relaxed">{game.goal}</p>
      <button type="button" onClick={() => onStart(level)} className={`${BUTTON} ${YELLOW}`}>
        เริ่มด่าน{LEVELS[level]}
      </button>
      <button type="button" onClick={onTeach} className={`${BUTTON} ${PLAIN}`}>
        สอนอีกรอบ
      </button>
    </Sheet>
  );
}

export function Paused({
  onResume,
  onAgain,
  onLevels,
}: {
  onResume: () => void;
  onAgain: () => void;
  onLevels: () => void;
}) {
  return (
    <Sheet title="หยุดพัก">
      <button type="button" onClick={onResume} className={`${BUTTON} ${YELLOW}`}>
        เล่นต่อ
      </button>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={onAgain} className={`${BUTTON} ${PLAIN}`}>
          เริ่มด่านใหม่
        </button>
        <button type="button" onClick={onLevels} className={`${BUTTON} ${PLAIN}`}>
          เลือกด่าน
        </button>
      </div>
    </Sheet>
  );
}

export function Choice({
  ask,
  reply,
  onPick,
  onNext,
}: {
  ask: Ask;
  reply?: Reply;
  onPick: (i: number) => void;
  onNext: () => void;
}) {
  if (reply)
    return (
      <Sheet key="reply" title={reply.right ? 'ถูกต้อง' : 'ยังไม่ปลอดภัย'}>
        <p className="text-pretty font-medium text-[19px] leading-relaxed">{reply.why}</p>
        <button type="button" onClick={onNext} className={`${BUTTON} ${YELLOW}`}>
          ไปต่อ
        </button>
      </Sheet>
    );
  return (
    <Sheet key="ask" title={ask.q}>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {ask.options.map((o, i) => (
          <button
            key={o}
            type="button"
            onClick={() => onPick(i)}
            className={`${BUTTON} min-h-[76px] bg-primary text-white hover:bg-primary-strong`}
          >
            {o}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function Result({
  game,
  stamp,
  sim,
  end,
  onStart,
  onLevels,
}: {
  game: ArcadeGame;
  stamp: StampArt;
  sim: Sim;
  end: End;
  onStart: (level: number) => void;
  onLevels: () => void;
}) {
  const { score, level, rows } = sim;
  const steps = game.medals[level] ?? [];
  const medals = end.won ? medalsFor(score, steps) : 0;
  const toNext = steps[medals];
  const last = level === LEVELS.length - 1;
  return (
    <Sheet title={end.title}>
      <div className="flex items-center justify-between gap-4">
        <p className="font-bold text-[60px] tabular-nums leading-none md:text-[76px]">{fmt(score)}</p>
        {medals > 0 && (
          <p
            className="jlp-stamped grid size-[92px] flex-none -rotate-6 place-items-center rounded-full border-[5px] text-center font-bold text-[19px] leading-tight outline-2 outline-dashed outline-offset-[-14px]"
            style={{ color: medals === 1 ? '#8a4717' : medals === 2 ? '#56646f' : '#8a5d00' }}
          >
            {MEDALS[medals - 1]}
          </p>
        )}
      </div>
      {end.won && toNext && (
        <p className="font-semibold text-[17px]">
          อีก {fmt(toNext - score)} แต้ม ได้เหรียญ{MEDALS[medals]}
        </p>
      )}
      <p className="text-pretty rounded-2xl bg-primary-tint px-4 py-3 font-medium text-[18px] leading-relaxed">
        {end.tip}
      </p>
      {rows.length > 0 && (
        <ul className="flex flex-col font-medium text-[17px] leading-relaxed">
          {rows.map((r) => (
            <li key={r.text} className="flex justify-between gap-4">
              <span>
                {r.text}
                {r.n > 1 && ` ${r.n} ครั้ง`}
              </span>
              <span className="font-bold tabular-nums">
                {r.pts < 0 ? '−' : '+'}
                {fmt(Math.abs(r.pts))}
              </span>
            </li>
          ))}
        </ul>
      )}
      {end.won && <GotStamp stamp={stamp} className="font-medium text-[17px]" />}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onStart(end.won && !last ? level + 1 : level)}
          className={`${BUTTON} col-span-2 ${YELLOW}`}
        >
          {end.won && !last ? 'ด่านต่อไป' : 'เล่นอีกรอบ'}
        </button>
        {end.won && !last ? (
          <button type="button" onClick={() => onStart(level)} className={`${BUTTON} ${PLAIN}`}>
            เล่นด่านนี้อีก
          </button>
        ) : (
          <button type="button" onClick={onLevels} className={`${BUTTON} ${PLAIN}`}>
            เลือกด่าน
          </button>
        )}
        <Link href="/learn" className={`${BUTTON} ${PLAIN}`}>
          เกมอื่น
        </Link>
      </div>
    </Sheet>
  );
}
