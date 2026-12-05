'use client';

import { type ReactNode, useState } from 'react';
import { Reveal } from '../motion/Reveal';
import { TypeText } from '../motion/TypeText';

/** The news grid with a button for each kind of story it holds. The cards are rendered on the server. */
export function NewsFilter({ items }: { items: { key: string; kind: string; card: ReactNode }[] }) {
  const [pick, setPick] = useState<string | null>(null);
  const kinds = [...new Set(items.map((i) => i.kind))];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4">
        <TypeText id="all-h" className="font-bold text-[26px] md:text-[32px]" text={pick ?? 'ข่าวและเรื่องน่ารู้'} inView />
        {kinds.length > 1 && (
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">เลือกประเภท</legend>
            {[null, ...kinds].map((k) => (
              <button
                key={k ?? 'all'}
                type="button"
                aria-pressed={pick === k}
                onClick={() => setPick(k)}
                className="min-h-11 cursor-pointer rounded-lg border border-[#C9BDA9] px-4 font-semibold text-[16px] text-ink-body hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-surface"
              >
                {k ?? 'ทั้งหมด'}
              </button>
            ))}
          </fieldset>
        )}
      </div>
      <Reveal as="ul" replay={pick} className="grid gap-x-7 gap-y-6 sm:grid-cols-2 sm:gap-y-11 lg:grid-cols-3">
        {items
          .filter((i) => !pick || i.kind === pick)
          .map((i) => (
            <li key={i.key}>{i.card}</li>
          ))}
      </Reveal>
    </>
  );
}
