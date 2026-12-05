'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { AnswerTiles, letterOf } from '../../_components/games/AnswerTiles';
import { PhotoCredit } from '../../_components/PhotoCredit';
import { gameHref } from '../../_lib/games';
import type { Photo } from '../../_lib/photos';

const CHOICES = ['30 เซนติเมตร', '60 เซนติเมตร', '1 เมตร', '1 เมตรครึ่ง'];
const ANSWER = 0;

/** The top of the library: one question, playable straight away. */
export function WarmUp({ photo }: { photo: Photo }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <section aria-labelledby="learn-title">
      <div className="relative isolate flex min-h-[400px] bg-[#12211F] text-white lg:min-h-[clamp(400px,31vw,600px)]">
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          priority
          sizes="100vw"
          className="-z-10 object-cover"
          style={{ objectPosition: '50% 62%' }}
        />
        <div className="absolute inset-0 -z-10 bg-[rgba(10,26,24,0.62)]" />
        <div className="mx-auto flex w-full max-w-[1920px] flex-col justify-between gap-8 px-4 py-6 md:px-8 md:py-10 xl:px-12">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <h1 id="learn-title" className="font-bold text-[24px] md:text-[32px]">
              คลังเกมเรียนรู้
            </h1>
            <PhotoCredit photo={photo} className="rounded bg-black/45 px-2 text-[11px] text-white" />
          </div>
          <div className="flex flex-col gap-3.5">
            <h2 className="max-w-[15em] text-balance font-bold text-[32px] leading-[1.22] md:text-[48px] xl:text-[64px]">
              {'น้ำเชี่ยวลึกแค่ไหน ก็\u2060พัดรถเก๋งคันเล็กไปได้'}
            </h2>
            <div aria-live="polite" className="flex min-h-[52px] flex-wrap items-center gap-x-8 gap-y-3 md:text-[19px]">
              {picked === null ? (
                <p>เลือกคำตอบด้านล่าง ลองข้อเดียวก่อนก็ได้</p>
              ) : (
                <>
                  <p className="jlp-in max-w-[38em]">
                    <strong>{picked === ANSWER ? 'ถูกต้อง' : `ข้อที่ถูกคือ ${letterOf(ANSWER)}`}</strong> น้ำเชี่ยวลึกราว 30 ซม.
                    ก็พัดรถคันเล็กไปได้ เห็นน้ำข้ามถนนให้กลับรถ
                  </p>
                  <Link
                    href={gameHref('flood')}
                    className="jlp-in flex min-h-[52px] items-center rounded-xl bg-[#FFB547] px-6 font-semibold text-[#1A1206] text-[18px] no-underline hover:bg-[#FFC875] focus-visible:outline-white"
                  >
                    เล่นต่ออีก 5 ข้อ
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <AnswerTiles choices={CHOICES} answer={ANSWER} picked={picked} onPick={setPicked} className="lg:grid-cols-4" />
    </section>
  );
}
