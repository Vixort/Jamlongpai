'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PhotoCredit } from '../_components/PhotoCredit';
import type { Photo } from '../_lib/photos';
import type { HazardCard } from '../hazards';
import { HazardArt } from './HazardArt';

export interface Slide {
  kicker: string;
  title: string;
  cta: string;
  href: string;
  /** A picture from our own simulator (in /public/home)… */
  img?: string;
  imgAlt?: string;
  /** …or a real, credited photo… */
  photo?: Photo;
  /** …or a drawing of the hazard on a coloured card. */
  art?: { id: HazardCard['id']; bg: string };
}

const AUTOPLAY_MS = 6000;

/**
 * The home page's featured stories as a cover-flow carousel: one big card in the middle with the
 * neighbours peeking at the sides. Turns every 6 s unless paused, hovered, focused, or the visitor
 * prefers reduced motion. Swipe on phones; tap a side card to bring it to the middle.
 */
export function Spotlight({ slides }: { slides: Slide[] }) {
  const n = slides.length;
  const [cur, setCur] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hold, setHold] = useState(false);
  const [reduced, setReduced] = useState(false);
  const downX = useRef<number | null>(null);

  const go = useCallback((i: number) => setCur(((i % n) + n) % n), [n]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const playing = !paused && !hold && !reduced;
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setCur((c) => (c + 1) % n), AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [playing, n]);

  // Signed distance from the middle card, wrapping around: -1 left, 0 middle, 1 right.
  const offset = (i: number) => {
    let d = (i - cur + n) % n;
    if (d > n / 2) d -= n;
    return d;
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="เรื่องเด่น"
      className="flex flex-col gap-3"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHold(false);
      }}
    >
      <div
        aria-live={playing ? 'off' : 'polite'}
        className="relative h-[300px] touch-pan-y overflow-hidden sm:h-[360px] md:h-[420px] lg:h-[500px] xl:h-[560px]"
        onPointerDown={(e) => {
          downX.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (downX.current === null) return;
          const dx = e.clientX - downX.current;
          downX.current = null;
          if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1));
        }}
      >
        {slides.map((s, i) => {
          const off = offset(i);
          const near = Math.abs(off) <= 1;
          const mid = off === 0;
          return (
            // biome-ignore lint/a11y/useSemanticElements: the WAI-ARIA carousel pattern marks each slide as a group
            <div
              key={s.title}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} จาก ${n}: ${s.title}`}
              aria-hidden={!mid}
              className={`absolute inset-y-0 left-[7%] w-[86%] md:left-[14%] md:w-[72%] ${
                Math.abs(off) <= 1
                  ? 'transition-[transform,opacity] duration-500 ease-out motion-reduce:transition-none'
                  : ''
              }`}
              style={{
                transform: `translateX(${off * 102}%) scale(${mid ? 1 : 0.9})`,
                opacity: near ? (mid ? 1 : 0.55) : 0,
                zIndex: mid ? 2 : 1,
                pointerEvents: near ? 'auto' : 'none',
              }}
            >
              <SlideCard slide={s} active={mid} eager={i === 0} />
              {s.photo && mid && (
                // Outside the card's link so the credit can link to the photo's page.
                <PhotoCredit
                  photo={s.photo}
                  className="absolute top-3 right-4 z-10 max-w-[calc(100%-2rem)] truncate rounded bg-black/50 px-2 py-0.5 text-[12px] text-white/90"
                />
              )}
              {!mid && near && (
                // A side card: the whole card brings it to the middle instead of following its link.
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={() => go(i)}
                  className="absolute inset-0 z-10 cursor-pointer rounded-3xl"
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => go(cur - 1)}
          aria-label="เรื่องก่อนหน้า"
          className="hidden size-11 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-surface md:flex"
        >
          <Chevron dir="left" />
        </button>
        <ul className="flex items-center">
          {slides.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`ไปที่เรื่องที่ ${i + 1}: ${s.title}`}
                aria-current={i === cur ? 'true' : undefined}
                className="flex size-7 cursor-pointer items-center justify-center"
              >
                <span
                  className={`block h-2 rounded-full transition-[width,background] duration-300 ${
                    i === cur ? 'w-6 bg-primary' : 'w-2 bg-[#C9BFAE]'
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => go(cur + 1)}
          aria-label="เรื่องถัดไป"
          className="hidden size-11 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-surface md:flex"
        >
          <Chevron dir="right" />
        </button>
        {!reduced && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'เล่นสไลด์อัตโนมัติ' : 'หยุดสไลด์อัตโนมัติ'}
            className="ml-1 flex size-11 cursor-pointer items-center justify-center rounded-full text-ink hover:bg-surface"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="currentColor">
              {paused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
            </svg>
          </button>
        )}
      </div>
    </section>
  );
}

function SlideCard({ slide: s, active, eager }: { slide: Slide; active: boolean; eager: boolean }) {
  return (
    <Link
      href={s.href}
      tabIndex={active ? undefined : -1}
      draggable={false}
      className="group relative flex h-full overflow-hidden rounded-3xl text-white no-underline shadow-[0_18px_40px_rgba(29,27,24,0.18)]"
      style={{ background: s.art?.bg ?? '#0E1F1D' }}
    >
      {(s.photo || s.img) && (
        <Image
          src={s.photo?.src ?? s.img ?? ''}
          alt={s.photo?.alt ?? s.imgAlt ?? ''}
          style={{ objectPosition: s.photo?.focus }}
          fill
          priority={eager}
          sizes="(min-width: 768px) 72vw, 86vw"
          draggable={false}
          className="object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      )}
      {s.art && (
        <div
          aria-hidden="true"
          className="absolute top-1/2 right-[4%] hidden w-[44%] -translate-y-1/2 rounded-2xl bg-white/90 p-3 md:block"
        >
          <HazardArt id={s.art.id} />
        </div>
      )}
      {s.art && (
        <div aria-hidden="true" className="absolute inset-x-6 top-6 rounded-2xl bg-white/90 p-2 opacity-90 md:hidden">
          <HazardArt id={s.art.id} />
        </div>
      )}
      <div
        className={`relative mt-auto flex w-full flex-col items-start gap-2 p-5 md:p-8 ${
          s.img || s.photo ? 'bg-gradient-to-t from-black/80 via-black/45 to-transparent pt-16' : 'md:max-w-[52%]'
        }`}
      >
        <span className="rounded-full bg-white/18 px-3 py-1 font-semibold text-[13px] backdrop-blur-sm md:text-sm">
          {s.kicker}
        </span>
        <h2 className="text-balance font-bold text-[22px] leading-snug md:text-[30px]">{s.title}</h2>
        <span className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-5 font-semibold text-[#0E1F1D] text-[15px] group-hover:bg-paper">
          {s.cta}
          <Chevron dir="right" small />
        </span>
      </div>
    </Link>
  );
}

function Chevron({ dir, small }: { dir: 'left' | 'right'; small?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={small ? 'size-4' : 'size-6'}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}
