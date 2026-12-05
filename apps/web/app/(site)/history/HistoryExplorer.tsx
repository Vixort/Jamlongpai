'use client';

import type { EventDetails } from '@jamlongpai/db/events';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type MouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Reveal } from '../../_components/motion/Reveal';
import { useTyped } from '../../_components/motion/useTyped';
import { Marked } from '../../_components/news/Marked';
import type { Inline } from '../../_lib/article';

export interface HistoryItem extends Omit<EventDetails, 'photo'> {
  slug: string;
  kind: string;
  dot: string;
  year: string;
  place: string;
  title: string;
  text: Inline[];
  pic: { src: string; alt: string; focus?: string; page: string; credit: string };
}

const href = (e: HistoryItem) => `/history/${e.slug}`;

const Arrow = ({ back }: { back?: boolean }) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 22 22"
    aria-hidden="true"
    className={`flex-none ${back ? 'rotate-180' : ''}`}
  >
    <path
      d="M4 11h14M12 5l6 6-6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * One event open at a time under a band of photos. The address follows the open event, so any of them can
 * be shared. It is only written once someone stops on an event: holding an arrow key must stay instant.
 */
export function HistoryExplorer({ events }: { events: HistoryItem[] }) {
  const path = usePathname();
  const [slug, setSlug] = useState<string | undefined>(path.split('/')[2]);
  const now = events.find((e) => e.slug === slug) ?? events[0];
  const [pick, setPick] = useState<string | null>(null);
  // An event opened from elsewhere (search, a link) may not be of the chosen kind: then show them all.
  const kind = pick === now?.kind ? pick : null;
  const list = kind ? events.filter((e) => e.kind === kind) : events;
  const at = now ? list.indexOf(now) : -1;
  const prev = list[(at - 1 + list.length) % list.length];
  const next = list[(at + 1) % list.length];

  // The story below the photos is deleted and typed again, so it stays on the old event a moment longer.
  const { root: story, shown } = useTyped<HistoryItem | undefined, HTMLDivElement>(now, now?.slug);

  const top = useRef<HTMLElement>(null);
  const band = useRef<HTMLDivElement>(null);

  const open = useCallback((e: HistoryItem | undefined) => {
    if (e) setSlug(e.slug);
  }, []);

  useEffect(() => {
    if (!slug) return;
    const to = `/history/${slug}`;
    const t = setTimeout(() => {
      const { pathname } = window.location;
      if (pathname !== to && pathname.startsWith('/history')) window.history.replaceState(null, '', to);
    }, 250);
    return () => clearTimeout(t);
  }, [slug]);

  // Opened from the search box or a menu while already on this page. A late echo of our own change is skipped.
  useEffect(() => {
    if (window.location.pathname === path) setSlug(path.split('/')[2]);
  }, [path]);

  // Keep the open photo in view. Closed strips all have the same width, so its place is known before
  // the widths have finished changing. On wider screens the strip before it stays visible too.
  const place = useCallback(
    (behavior: ScrollBehavior) => {
      const el = band.current;
      if (!el) return;
      const step = Number.parseFloat(getComputedStyle(el).getPropertyValue('--strip')) + 4;
      const lead = el.clientWidth >= 768 ? 1 : 0;
      el.scrollTo({ left: Math.max(0, at - lead) * step, behavior });
    },
    [at],
  );
  const placeNow = useRef(place);
  useEffect(() => {
    placeNow.current = place;
    place(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
  }, [place]);
  // On opening the page, and whenever the window changes size.
  useEffect(() => {
    if (!band.current) return;
    const seen = new ResizeObserver(() => placeNow.current('instant'));
    seen.observe(band.current);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const step = { ArrowRight: next, ArrowLeft: prev }[ev.key];
      if (!step || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      if (ev.target instanceof Element && ev.target.closest('input, textarea, select, [role="menu"], [role="dialog"]'))
        return;
      ev.preventDefault();
      open(step);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, open]);

  if (!now || !prev || !next || !shown) return null;

  const kinds = [...new Set(events.map((e) => e.kind))];
  const choose = (k: string | null) => {
    setPick(k);
    if (k && now.kind !== k) open(events.find((e) => e.kind === k));
  };
  const jump = (ev: MouseEvent, e: HistoryItem) => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    ev.preventDefault();
    open(e);
    top.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className="flex flex-1 flex-col">
      <section ref={top} aria-labelledby="history-h" className="scroll-mt-[108px] md:scroll-mt-[120px]">
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center gap-x-10 gap-y-1 px-4 py-2.5 md:px-8 xl:px-12">
          <h1 id="history-h" className="font-bold text-[26px] leading-normal">
            ประวัติเหตุการณ์
          </h1>
          <fieldset className="-mx-4 flex min-w-0 max-w-[100vw] gap-x-5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:max-w-full md:flex-wrap md:px-0">
            <legend className="sr-only">เลือกประเภทภัย</legend>
            {[null, ...kinds].map((k) => (
              <button
                key={k ?? 'all'}
                type="button"
                aria-pressed={kind === k}
                onClick={() => choose(k)}
                className="min-h-11 flex-none cursor-pointer border-transparent border-b-[3px] font-semibold text-[16px] text-ink-body hover:text-ink aria-pressed:border-primary aria-pressed:text-primary"
              >
                {k ?? 'ทั้งหมด'}{' '}
                <span className="font-normal text-[14px] text-ink-2">
                  {k ? events.filter((e) => e.kind === k).length : events.length}
                </span>
              </button>
            ))}
          </fieldset>
        </div>

        <div
          ref={band}
          className="flex h-[250px] gap-1 overflow-x-auto bg-[#171512] [--strip:80px] [scrollbar-width:none] md:h-[clamp(240px,38vh,420px)] md:[--strip:104px]"
        >
          {list.map((e) => {
            const on = e === now;
            return (
              <button
                key={e.slug}
                type="button"
                aria-pressed={on}
                aria-label={`${e.year} ${e.short}`}
                onClick={() => open(e)}
                className={`group relative flex-none cursor-pointer overflow-hidden bg-[#27231E] text-left outline-offset-[-3px] transition-[width] duration-200 ease-out focus-visible:outline-[#FFB547] motion-reduce:transition-none ${
                  on ? 'w-[calc(100%-84px)] grow md:w-[46%]' : 'w-(--strip)'
                }`}
              >
                <Image
                  src={e.pic.src}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 46vw, 100vw"
                  priority={on}
                  className="object-cover"
                  style={{ objectPosition: e.pic.focus }}
                />
                <span
                  className={`absolute bottom-0 left-0 whitespace-nowrap ${
                    on
                      ? 'bg-[#FFB547] px-4 pt-1 pb-2 text-[#1A1206] text-[15px] md:px-6'
                      : 'right-0 bg-[#171512] px-2 pt-1.5 pb-2 text-[12px] text-surface group-hover:bg-[#3E3932] md:px-2.5 md:text-[14px]'
                  }`}
                >
                  <b
                    className={`block font-bold font-display leading-tight ${on ? 'text-[40px] md:text-[52px]' : 'text-[21px] md:text-[26px]'}`}
                  >
                    {e.year}
                  </b>
                  {e.kind}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-[96px_minmax(0,1fr)] bg-[#27231E] text-[#D9D2C4] md:grid-cols-[130px_minmax(0,1fr)_minmax(300px,400px)] xl:grid-cols-[200px_minmax(0,1fr)_minmax(300px,440px)]">
          <button
            type="button"
            onClick={() => open(prev)}
            aria-label={`เหตุการณ์ก่อนหน้า ${prev.year} ${prev.short}`}
            className="flex min-h-16 cursor-pointer items-center gap-3 pl-4 font-bold text-[17px] text-surface outline-offset-[-3px] hover:bg-[#3E3932] focus-visible:outline-[#FFB547] md:pl-8 xl:pl-12"
          >
            <Arrow back />
            {prev.year}
          </button>
          <p className="hidden items-center justify-center gap-6 text-[15px] md:flex">
            เหตุการณ์ที่ {at + 1} จาก {list.length}
            <span className="hidden text-[#B8AFA1] xl:inline">ใช้ปุ่มลูกศรซ้าย ขวา ได้</span>
          </p>
          <button
            type="button"
            onClick={() => open(next)}
            className="flex min-h-16 cursor-pointer items-center justify-between gap-3 bg-[#FFB547] px-4 text-left font-bold text-[#1A1206] text-[17px] leading-snug outline-offset-[-5px] hover:bg-[#FFC878] focus-visible:outline-[#1A1206] md:px-7"
          >
            <span>
              ถัดไป {next.year} {next.short}
            </span>
            <Arrow />
          </button>
        </div>

        <div
          ref={story}
          data-hold=""
          aria-live="polite"
          className="grid bg-[#171512] text-surface md:min-h-[392px] md:grid-cols-2 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,.9fr)_minmax(0,1fr)]"
        >
          <div className="flex flex-col gap-3 px-4 pt-7 pb-5 md:col-span-2 md:px-8 xl:col-span-1 xl:px-12">
            <p data-type="story" className="font-semibold text-[#D9D2C4] text-[16px]">
              {shown.when} · {shown.place}
            </p>
            <h2
              data-type="story"
              className="text-balance font-bold text-[27px] text-white leading-[1.35] xl:text-[34px]"
            >
              {shown.title}
            </h2>
            <p data-type="story" className="text-[18px] leading-[1.8]">
              <Marked inline={shown.text} />
            </p>
            {shown.link && (
              <Link
                data-fade=""
                href={shown.link.href}
                className="flex min-h-11 items-center self-start font-bold text-[#FFCF70] underline-offset-[5px]"
              >
                {shown.link.label}
              </Link>
            )}
            <p data-fade="" className="mt-auto flex flex-wrap gap-x-5 text-[#B8AFA1] text-[14px]">
              <span>
                ที่มา:{' '}
                {shown.sources.map(([name, url], i) => (
                  <span key={url}>
                    {i > 0 && ', '}
                    <a href={url} target="_blank" rel="noopener noreferrer" className="text-[#D9D2C4]">
                      {name}
                    </a>
                  </span>
                ))}
              </span>
              <a
                href={shown.pic.page}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#B8AFA1] no-underline hover:underline"
              >
                ภาพ: {shown.pic.credit}
              </a>
            </p>
          </div>
          <dl className="flex flex-col justify-center px-4 py-4 md:px-8 xl:px-6">
            {shown.facts.map(([figure, meaning]) => (
              <div
                key={meaning}
                data-fade=""
                className="grid grid-cols-[148px_minmax(0,1fr)] items-center gap-3.5 border-[#3E3932] border-t py-3 first:border-t-0"
              >
                <dt className="order-2 text-[#D9D2C4] text-[16px] leading-relaxed">{meaning}</dt>
                <dd
                  className={`whitespace-nowrap font-bold font-display text-white leading-tight ${figure.length > 10 ? 'text-[22px]' : 'text-[28px]'}`}
                >
                  {figure}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col justify-center gap-3 bg-[#0A403B] px-4 py-7 md:px-8 xl:px-10">
            <h3 className="font-semibold text-[#FFCF70] text-[20px]">ถ้าเกิดอีก</h3>
            <p
              data-type="todo"
              className="text-balance font-display font-semibold text-[23px] text-white leading-normal"
            >
              {shown.todo[0]}
            </p>
            <p data-type="todo" className="text-[#DCEBE6] text-[17px]">
              {shown.todo[1]}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="all-h" className="mx-auto w-full max-w-[1920px] px-4 pt-12 pb-16 md:px-8 xl:px-12">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-10">
          <h2 id="all-h" className="font-bold text-[26px] md:text-[32px]">
            แต่ละครั้งสอนอะไรเรา
          </h2>
          <p className="text-[16px] text-ink-body">
            {list.length} เหตุการณ์ พ.ศ. {list.at(-1)?.year} ถึง {list[0]?.year}
          </p>
        </div>
        <Reveal as="ul" className="border-[#C9BDA9] border-b">
          {list.map((e) => (
            <li key={e.slug} className="border-[#C9BDA9] border-t">
              <Link
                href={href(e)}
                prefetch={false}
                onClick={(ev) => jump(ev, e)}
                className="grid grid-cols-[84px_minmax(0,1fr)] items-start gap-x-4 py-3 text-ink no-underline hover:bg-surface md:grid-cols-[108px_72px_minmax(0,1.1fr)_minmax(0,1fr)] md:items-center md:gap-x-7 xl:grid-cols-[108px_72px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]"
              >
                <span className="relative row-span-4 h-[84px] overflow-hidden rounded-md bg-line md:row-span-1 md:h-16">
                  <Image
                    src={e.pic.src}
                    alt=""
                    fill
                    sizes="120px"
                    className="object-cover"
                    style={{ objectPosition: e.pic.focus }}
                  />
                </span>
                <strong className="font-bold font-display text-[22px] leading-tight md:text-[27px]">{e.year}</strong>
                <span className="text-[17px] leading-snug">
                  <span className="font-semibold">{e.short}</span>
                  <span className="block text-[15px] text-ink-2">{e.place}</span>
                </span>
                <span className="hidden text-[16px] text-ink-body xl:block">
                  <b className="font-bold font-display text-[20px] text-ink">{e.facts[0]?.[0]}</b> {e.facts[0]?.[1]}
                </span>
                <span className="pt-1 text-[16px] leading-relaxed md:pt-0 md:text-[17px]">{e.lesson}</span>
              </Link>
            </li>
          ))}
        </Reveal>
      </section>
    </div>
  );
}
