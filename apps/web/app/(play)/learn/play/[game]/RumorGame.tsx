'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { StampArt } from '../../../../_components/games/Stamp';
import { PhotoCredit } from '../../../../_components/PhotoCredit';
import type { Photo } from '../../../../_lib/photos';
import { earnStamp } from '../../../../_lib/stamps';
import { EndButtons, GameName, GameShell, GotStamp, NewStamp } from './GameShell';

export interface Claim {
  text: string;
  real: boolean;
  why: string;
  photo: Photo;
}

const SAY = [
  { real: true, label: 'จริง', cls: 'bg-primary hover:bg-primary-strong', d: 'M4 12.500l5.500 5.500L20 6.500' },
  { real: false, label: 'ลือ', cls: 'bg-ink hover:bg-black', d: 'M5 5l14 14M19 5L5 19' },
];

/** One claim at a time: is it true, or only a rumour? */
export function RumorGame({ claims, stamp }: { claims: Claim[]; stamp: StampArt }) {
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState<boolean | null>(null);
  const [correct, setCorrect] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const c = claims[at];
  const told = said !== null;

  useEffect(() => {
    if (told) nextBtn.current?.focus({ preventScroll: true });
    else if (at > 0) heading.current?.focus();
  }, [told, at]);

  const say = (real: boolean) => {
    setSaid(real);
    if (real === c?.real) setCorrect(correct + 1);
  };
  const next = () => {
    if (at === claims.length - 1) earnStamp(stamp.id);
    setAt(at + 1);
    setSaid(null);
  };

  const top = (
    <>
      <GameName>จริงหรือลือ</GameName>
      {c && (
        <p className="pr-2 font-bold font-display text-[20px]">
          {at + 1} / {claims.length}
        </p>
      )}
    </>
  );

  if (!c)
    return (
      <GameShell className="bg-accent text-ink" top={top}>
        <div className="mx-auto flex w-full max-w-[980px] flex-1 flex-col items-center justify-center gap-8 px-4 pt-4 pb-10 md:flex-row md:gap-14">
          <NewStamp stamp={stamp} />
          <div className="flex w-full flex-col gap-5">
            <h1
              ref={heading}
              tabIndex={-1}
              className="text-balance font-bold text-[34px] leading-[1.25] outline-none md:text-[56px]"
            >
              แยกถูก {correct} จาก {claims.length} เรื่อง
            </h1>
            <p className="text-[19px]">ก่อนแชร์เรื่องภัย เช็กกับ ปภ. หรือกรมอุตุนิยมวิทยาก่อนทุกครั้ง</p>
            <GotStamp stamp={stamp} className="text-[19px]" />
            <EndButtons
              dark={false}
              again="เล่นอีกรอบ"
              onAgain={() => {
                setAt(0);
                setCorrect(0);
              }}
            />
          </div>
        </div>
      </GameShell>
    );

  return (
    <GameShell className="bg-accent text-ink" top={top}>
      <div className="flex flex-1 items-center justify-center px-4 pt-2 pb-5 md:px-12 md:pb-8">
        <article
          key={at}
          className="jlp-in flex w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl bg-surface md:min-h-[min(50vh,460px)] md:flex-row"
        >
          <div className="relative min-h-[210px] md:flex-1">
            <Image
              src={c.photo.src}
              alt={c.photo.alt}
              fill
              priority
              sizes="(min-width: 768px) 580px, 100vw"
              className="object-cover"
              style={{ objectPosition: c.photo.focus }}
            />
            <PhotoCredit
              photo={c.photo}
              className="absolute right-2 bottom-2 max-w-[calc(100%-1rem)] truncate rounded bg-black/60 px-1.5 text-[11px] text-white"
            />
          </div>
          <div className="flex flex-col justify-center gap-3.5 p-5 md:flex-1 md:p-10">
            <h1
              ref={heading}
              tabIndex={-1}
              className="text-pretty font-bold text-[25px] leading-[1.3] outline-none md:text-[36px]"
            >
              {c.text}
            </h1>
            <div aria-live="polite">
              {told && (
                <div className="flex flex-col items-start gap-3">
                  <p className={`jlp-stamped ${c.real ? 'text-primary' : 'text-[#B5371F]'}`}>
                    <span className="-rotate-3 inline-block rounded-lg border-4 border-current px-4 font-bold font-display text-[28px] leading-[1.45] md:text-[38px]">
                      {c.real ? 'จริง' : 'ลือ'}
                    </span>
                  </p>
                  <p className="text-[16px] leading-[1.6] md:text-[18px]">
                    <strong>{said === c.real ? 'คุณแยกถูก' : 'ข้อนี้พลาด'}</strong> {c.why}
                  </p>
                </div>
              )}
            </div>
          </div>
        </article>
      </div>
      {told ? (
        <button
          ref={nextBtn}
          type="button"
          onClick={next}
          className="min-h-[96px] cursor-pointer bg-ink font-bold font-display text-[24px] text-white hover:bg-black focus-visible:outline-white focus-visible:-outline-offset-8 md:min-h-[120px] md:text-[34px]"
        >
          {at === claims.length - 1 ? 'ดูผล' : 'เรื่องต่อไป'}
        </button>
      ) : (
        <div className="grid grid-cols-2">
          {SAY.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => say(s.real)}
              className={`flex min-h-[140px] cursor-pointer items-center justify-center gap-3 font-bold font-display text-[40px] text-white focus-visible:outline-white focus-visible:-outline-offset-8 md:min-h-[180px] md:gap-5 md:text-[72px] ${s.cls}`}
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-10 md:size-14"
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={s.d} />
              </svg>
              {s.label}
            </button>
          ))}
        </div>
      )}
    </GameShell>
  );
}
