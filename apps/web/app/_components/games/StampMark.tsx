'use client';

import { STAMPS } from '../../_lib/games';
import { useStamps } from '../../_lib/stamps';

/** A tiny stamp with a tick, on the picture of a game whose stamp is already in the bag. */
export function StampMark({ id }: { id: string }) {
  if (!useStamps().has(id)) return null;
  return (
    <span className="jlp-perf absolute right-2 bottom-2 grid size-[42px] rotate-6 place-items-center text-primary">
      <svg
        viewBox="0 0 24 24"
        role="img"
        aria-label="ได้แสตมป์แล้ว"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.500l5 5L19.500 7" />
      </svg>
    </span>
  );
}

/** How many stamps are in the bag, beside its menu item. */
export function StampCount() {
  const have = useStamps();
  const count = STAMPS.filter((s) => have.has(s.id)).length;
  if (!count) return null;
  return (
    <span className="relative ml-2 min-w-6 rounded-full bg-[#FFB547] px-1.5 text-center text-[#1A1206] text-[14px] leading-6">
      {count}
      <span className="sr-only"> ดวง</span>
    </span>
  );
}
