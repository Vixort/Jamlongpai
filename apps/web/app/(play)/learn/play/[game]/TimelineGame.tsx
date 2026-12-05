'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { StampArt } from '../../../../_components/games/Stamp';
import { PhotoCredit } from '../../../../_components/PhotoCredit';
import type { Photo } from '../../../../_lib/photos';
import { earnStamp } from '../../../../_lib/stamps';
import { EndButtons, GameName, GameShell, GotStamp } from './GameShell';

export interface Happening {
  slug: string;
  year: string;
  title: string;
  photo: Photo;
}

const ROUND = 5;

/** Five events with different years, in no particular order. */
function deal(pool: Happening[]): Happening[] {
  const left = [...pool];
  const out: Happening[] = [];
  while (out.length < ROUND && left.length) {
    const [e] = left.splice(Math.floor(Math.random() * left.length), 1);
    if (e && !out.some((o) => o.year === e.year)) out.push(e);
  }
  return out;
}

/** Tap real events from the oldest to the newest. The first round is always the same; later ones are dealt. */
export function TimelineGame({ pool, first, stamp }: { pool: Happening[]; first: Happening[]; stamp: StampArt }) {
  const [round, setRound] = useState(first);
  const [seq, setSeq] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);

  // After checking, or a new deal, start from the heading again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `done` and `round` are what it waits for
  useEffect(() => {
    if (started.current) heading.current?.focus();
  }, [done, round]);

  const right = [...round].sort((a, b) => Number(a.year) - Number(b.year));
  const score = right.filter((e, i) => seq[i] === e.slug).length;
  const missing = round.length - seq.length;

  return (
    <GameShell className="bg-[#4D3470] text-white" top={<GameName>เรียงปีภัยไทย</GameName>}>
      <div className="px-4 pb-4 text-center md:pb-6">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-balance font-bold text-[24px] leading-[1.28] outline-none md:text-[44px]"
        >
          {done ? `วางถูก ${score} จาก ${round.length} เหตุการณ์` : 'แตะเรียงจากเหตุการณ์ที่เกิดก่อน'}
        </h1>
        {done && (
          <div className="flex flex-wrap items-center justify-center gap-x-6 text-[17px] text-[#E4DAF2]">
            <p>แตะรูปเพื่ออ่านเรื่องจริง</p>
            <GotStamp stamp={stamp} />
          </div>
        )}
      </div>
      <ol className="grid flex-1 auto-rows-[minmax(108px,1fr)] gap-1 lg:auto-cols-fr lg:grid-flow-col lg:auto-rows-auto">
        {(done ? right : round).map((e, i) => {
          const at = seq.indexOf(e.slug);
          const ok = done && at === i;
          const inside = (
            <>
              <Image
                src={e.photo.src}
                alt=""
                fill
                sizes="(min-width: 1024px) 20vw, 100vw"
                className={`object-cover ${at >= 0 && !done ? 'opacity-50' : ''}`}
                style={{ objectPosition: e.photo.focus }}
              />
              <span
                className={`relative min-w-[52px] self-start px-3 text-center font-bold text-[24px] text-ink leading-normal lg:text-[34px] ${at >= 0 && (!done || ok) ? 'bg-[#FFB547]' : 'bg-surface'}`}
              >
                {done ? (
                  <>
                    {e.year}
                    <span className="pl-2 text-[17px] lg:text-[20px]">{ok ? 'ถูก' : 'พลาด'}</span>
                  </>
                ) : at >= 0 ? (
                  at + 1
                ) : (
                  '?'
                )}
              </span>
              <span className="relative w-full bg-ink px-4 pt-2 pb-2.5 font-semibold text-[17px] leading-[1.35] lg:min-h-[86px] lg:text-[20px]">
                {e.title}
              </span>
            </>
          );
          const cls =
            'relative flex h-full w-full cursor-pointer flex-col justify-between overflow-hidden bg-ink text-left font-display text-white no-underline focus-visible:outline-[#FFB547] focus-visible:-outline-offset-4';
          return (
            <li key={e.slug} className={`relative ${done ? 'jlp-in' : ''}`} style={{ animationDelay: `${i * 0.08}s` }}>
              {done ? (
                <Link href={`/history/${e.slug}`} className={cls}>
                  {inside}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-pressed={at >= 0}
                  onClick={() => setSeq(at >= 0 ? seq.filter((s) => s !== e.slug) : [...seq, e.slug])}
                  className={cls}
                >
                  {inside}
                </button>
              )}
              <PhotoCredit
                photo={e.photo}
                className="absolute top-2 right-2 max-w-[55%] truncate rounded bg-black/60 px-1.5 text-[11px] text-white"
              />
            </li>
          );
        })}
      </ol>
      <div className="mx-auto w-full max-w-[520px] p-3.5">
        {done ? (
          <EndButtons
            again="เล่นชุดใหม่"
            onAgain={() => {
              setRound(deal(pool));
              setSeq([]);
              setDone(false);
            }}
          />
        ) : (
          <button
            type="button"
            disabled={missing > 0}
            onClick={() => {
              started.current = true;
              earnStamp(stamp.id);
              setDone(true);
            }}
            className="min-h-14 w-full rounded-xl bg-[#FFB547] font-semibold text-[#1A1206] text-[19px] enabled:cursor-pointer enabled:hover:bg-[#FFC875] disabled:bg-hz-quake disabled:text-white"
          >
            {missing > 0 ? `เหลืออีก ${missing} เหตุการณ์` : 'ตรวจคำตอบ'}
          </button>
        )}
      </div>
    </GameShell>
  );
}
