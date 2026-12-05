import Link from 'next/link';
import type { ReactNode } from 'react';
import { Reveal } from '../_components/motion/Reveal';

/**
 * A titled row of cards with "ดูทั้งหมด ›". Phones scroll it sideways (cards snap, the next one
 * peeks so it's clear there's more); wider screens lay the cards out as a grid.
 */
export function Rail({
  id,
  title,
  sub,
  more,
  cols = 4,
  children,
}: {
  id: string;
  title: string;
  sub?: string;
  more?: { href: string; label?: string };
  cols?: 3 | 4 | 5;
  children: ReactNode;
}) {
  const grid = { 3: 'md:grid-cols-3', 4: 'md:grid-cols-2 lg:grid-cols-4', 5: 'md:grid-cols-3 lg:grid-cols-5' }[cols];
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex scroll-mt-32 flex-col gap-4">
      <div className="flex items-end justify-between gap-4 px-4 md:px-0">
        <div className="flex flex-col gap-1">
          <h2 id={`${id}-h`} className="text-balance font-bold text-[22px] md:text-[26px]">
            {title}
          </h2>
          {sub && <p className="text-[15px] text-ink-2">{sub}</p>}
        </div>
        {more && (
          <Link
            href={more.href}
            className="flex min-h-11 flex-none items-center gap-0.5 font-semibold text-[15px] text-primary no-underline hover:underline"
          >
            {more.label ?? 'ดูทั้งหมด'}
            <span aria-hidden="true">›</span>
          </Link>
        )}
      </div>
      <Reveal
        as="ul"
        className={`flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:grid md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden [&>li]:w-[78%] [&>li]:flex-none [&>li]:snap-start sm:[&>li]:w-[46%] md:[&>li]:w-auto ${grid}`}
      >
        {children}
      </Reveal>
    </section>
  );
}
