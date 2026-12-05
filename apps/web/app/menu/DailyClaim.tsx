'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { PhotoCredit } from '../_components/PhotoCredit';
import { gameHref } from '../_lib/games';
import type { Claim } from '../(play)/learn/play/[game]/RumorGame';

const SAY = [
  { real: true, label: 'จริง', cls: 'bg-primary hover:bg-primary-strong' },
  { real: false, label: 'ลือ', cls: 'bg-ink hover:bg-black' },
];

/** One claim from the rumour game, answered right here on the page. `count`: how many the whole game has. */
export function DailyClaim({ claim, count }: { claim: Claim; count: number }) {
  const [said, setSaid] = useState<boolean | null>(null);
  return (
    <section aria-labelledby="claim-h" className="grid bg-accent text-ink lg:grid-cols-2">
      <div className="relative min-h-[240px] lg:min-h-[460px]">
        <Image
          src={claim.photo.src}
          alt={claim.photo.alt}
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
          style={{ objectPosition: claim.photo.focus }}
        />
        <PhotoCredit
          photo={claim.photo}
          className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded bg-black/60 px-1.5 text-[11px] text-white"
        />
      </div>
      <div className="flex flex-col justify-center gap-5 px-4 py-9 md:px-8 lg:px-12 lg:py-12 xl:px-16">
        <h2 id="claim-h" className="font-semibold text-[18px] md:text-[20px]">
          วันนี้มีคนแชร์มาว่า
        </h2>
        <p className="text-pretty font-bold font-display text-[28px] leading-[1.3] md:text-[42px]">{claim.text}</p>
        {said === null && (
          <div className="grid max-w-[560px] grid-cols-2 gap-3">
            {SAY.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setSaid(s.real)}
                className={`min-h-[84px] cursor-pointer rounded-2xl font-bold font-display text-[32px] text-white md:min-h-[104px] md:text-[42px] ${s.cls}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
        <div aria-live="polite">
          {said !== null && (
            <div className="jlp-in flex flex-col items-start gap-4">
              <p className="max-w-[34em] text-[18px] leading-[1.6] md:text-[20px]">
                <strong>
                  {said === claim.real ? 'คุณแยกถูก' : 'ข้อนี้พลาด'} เรื่องนี้{claim.real ? 'จริง' : 'เป็นข่าวลือ'}
                </strong>{' '}
                {claim.why}
              </p>
              <Link
                // The pressed button is gone, so a keyboard user carries on from here.
                ref={(el) => el?.focus({ preventScroll: true })}
                href={gameHref('rumor')}
                className="flex min-h-[52px] items-center rounded-xl bg-ink px-6 font-semibold text-[18px] text-white no-underline hover:bg-black"
              >
                เล่นจริงหรือลือ ครบ {count} เรื่อง
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
