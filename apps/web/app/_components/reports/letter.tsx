import { CATEGORIES, type Category, type Status } from '../../_lib/reports/labels';
import { CategoryIcon } from './bits';

/* Reports as letters: stamps, postmarks and envelopes, shared by the report map and "my reports".
   No hooks here, so server pages and client forms can both use them. */

/** How far along the route a report is: sent, checked, forwarded, fixed. */
export const STOPS: Record<Status, number> = {
  pending: 0,
  needs_info: 1,
  verified: 1,
  rejected: 1,
  spam: 1,
  merged: 1,
  forwarded: 2,
  resolved: 3,
};

/** A stamp of one kind of report, or of the photo that came with it. */
export function ReportStamp({
  category,
  photo,
  className = '',
}: {
  category: Category;
  photo?: string | null;
  className?: string;
}) {
  return (
    <span
      className={`jlp-perf block h-[98px] w-[84px] flex-none p-[11px] ${className.includes('--perf') ? '' : '[--perf:#FBF8F2]'} ${className}`}
    >
      {photo ? (
        // biome-ignore lint/performance/noImgElement: a private photo behind a session check
        <img src={photo} alt="รูปที่แนบ" loading="lazy" className="size-full object-cover" />
      ) : (
        <span className="flex size-full items-center justify-center" style={{ background: CATEGORIES[category].color }}>
          <CategoryIcon category={category} size={38} color="#fff" />
        </span>
      )}
    </span>
  );
}

/** A stamp to choose or to filter by: the kind's picture with its name underneath. */
export function NamedStamp({ category, count, large }: { category: Category; count?: number; large?: boolean }) {
  return (
    <>
      <span
        className="flex min-h-0 w-full flex-1 items-center justify-center"
        style={{ background: CATEGORIES[category].color }}
      >
        <CategoryIcon category={category} size={large ? 60 : 28} color="#fff" />
      </span>
      <span
        className={`whitespace-nowrap text-center font-semibold ${large ? 'text-[18px]' : 'text-[14px]'} leading-6`}
      >
        {CATEGORIES[category].short}
        {count != null && ` ${count}`}
      </span>
    </>
  );
}

/** The round mark with the day it was sent, in the envelope's ink. */
export function Postmark({ date, ink }: { date: Date; ink: string }) {
  const part = (o: Intl.DateTimeFormatOptions) => date.toLocaleDateString('th-TH', { ...o, timeZone: 'Asia/Bangkok' });
  return (
    <time
      dateTime={date.toISOString()}
      className="-rotate-12 mt-[18px] flex size-[58px] flex-none flex-col items-center justify-center rounded-full border-2 font-semibold text-[13px] leading-[1.15] outline-1 -outline-offset-6"
      style={{ color: ink, borderColor: ink, outlineColor: ink }}
    >
      <span>{part({ day: 'numeric' })}</span>
      <span>{part({ month: 'short' })}</span>
    </time>
  );
}

/** The top of a letter: who it is for, what it is about, and its stamp (an empty place until one is chosen). */
export function LetterHead({
  category,
  title,
  children,
}: {
  category: Category | null;
  title?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-hand font-medium text-[18px]">ถึง ทีมงานจำลองภัย</p>
        {title && <h1 className="font-bold text-[26px] leading-[1.3] md:text-[34px]">{title}</h1>}
        {children}
      </div>
      {category ? (
        <ReportStamp category={category} className="rotate-3 [--perf:#E3D9C8]" />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-[98px] w-[84px] flex-none items-center justify-center border-2 border-[#A79A85] border-dashed text-center text-[14px] text-ink-2 leading-[1.4]"
        >
          ติด
          <br />
          แสตมป์
        </span>
      )}
    </header>
  );
}

/** Stamps to pick from, in rows. Each one is a `stampBtn`; `[--perf]` is amber when chosen. */
export const stampGrid =
  'grid grid-cols-[repeat(auto-fill,98px)] justify-between gap-x-1 gap-y-3.5 sm:grid-cols-[repeat(auto-fill,112px)] sm:gap-x-3.5';
export const stampBtn = (on: boolean) =>
  `jlp-perf relative flex h-[98px] w-[98px] flex-none cursor-pointer flex-col p-2.5 text-center text-ink transition-transform hover:-rotate-2 motion-reduce:transition-none has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-primary sm:w-[112px] ${
    on ? '[--perf:#FFB547]' : '[--perf:#E3D9C8]'
  }`;

export function MailIcon({
  paper = '#FFFDF8',
  ink,
  className = '',
}: {
  paper?: string;
  ink: string;
  className?: string;
}) {
  return (
    <svg aria-hidden="true" width="34" height="24" viewBox="0 0 34 24" className={`flex-none ${className}`}>
      <rect x="1" y="1" width="32" height="22" rx="3" fill={paper} stroke={ink} strokeWidth="2" />
      <path d="M2 3l15 11L32 3" fill="none" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** The dashed route along the bottom of an envelope; the status label says the same in words. */
export function Route({ status, category }: { status: Status; category: Category }) {
  const { ink, tint } = CATEGORIES[category];
  const at = STOPS[status];
  return (
    <span aria-hidden="true" className="relative mt-auto flex h-[26px] items-center justify-between">
      <span className="absolute inset-x-1 top-3 border-t-2 border-dashed" style={{ borderColor: ink }} />
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="relative flex h-full items-center px-[3px]" style={{ background: tint }}>
          {i === at ? (
            <MailIcon ink={ink} />
          ) : (
            <span
              className="size-3 rounded-full border-2"
              style={{ borderColor: ink, background: i < at ? ink : undefined }}
            />
          )}
        </span>
      ))}
    </span>
  );
}

/** The red postbox. `posting`: with a letter going in; `flying`: with one on its way there. */
export function Postbox({
  posting = false,
  flying = false,
  className = '',
}: {
  posting?: boolean;
  flying?: boolean;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox={flying ? '0 0 480 270' : posting ? '70 28 400 242' : '292 20 190 250'}
      className={className}
    >
      {flying && (
        <>
          <path
            d="M6 246C70 250 60 150 128 132C190 116 214 60 262 70C300 78 306 104 326 112"
            fill="none"
            stroke="#FFB547"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="1 12"
          />
          <g transform="rotate(-11 150 110)">
            <rect x="92" y="72" width="116" height="78" rx="5" fill="#FBF8F2" />
            <path d="M93 76l57 42 57-42" fill="none" stroke="#C9BBA5" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="150" cy="118" r="11" fill="#C8432B" />
            <path
              d="M144 118l4 4 8-8"
              fill="none"
              stroke="#fff"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </>
      )}
      {posting && (
        <path
          d="M78 248C140 250 130 164 186 134C226 112 266 100 302 116"
          fill="none"
          stroke="#FFB547"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="1 12"
        />
      )}
      <path d="M366 206h24v64h-24Z" fill="#5E1E12" />
      <path d="M306 214V104a72 72 0 0 1 144 0V214Z" fill="#C8432B" />
      <path d="M298 208h160v14H298Z" fill="#8F2C1A" />
      <rect x="322" y="104" width="112" height="13" rx="6.5" fill="#5E1E12" />
      {posting && (
        <g className="motion-safe:animate-[jlppost_0.9s_0.15s_ease-out_backwards]">
          <path d="M336 111V60h84v51Z" fill="#FBF8F2" />
          <path d="M337 62l41 30 41-30" fill="none" stroke="#C9BBA5" strokeWidth="3" strokeLinejoin="round" />
        </g>
      )}
      <rect x="340" y="137" width="76" height="50" rx="5" fill="#FBF8F2" />
      <path
        d="M352 174h52M352 162h12l7-14 9 25 7-11h17"
        fill="none"
        stroke="#1A1206"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M458 150V82h18v20h-12v48Z" fill="#FFB547" />
    </svg>
  );
}

/** A photo taped to the letter. */
export function TapedPhoto({ src, alt, large = false }: { src: string; alt: string; large?: boolean }) {
  return (
    <figure className="-rotate-2 relative mt-3 w-fit bg-white p-2.5 pb-6 shadow-[0_4px_14px_rgba(29,27,24,0.2)]">
      <span aria-hidden="true" className="-top-3 -translate-x-1/2 absolute left-1/2 h-6 w-[84px] bg-[#FFB547]/75" />
      {/* biome-ignore lint/performance/noImgElement: a local preview (blob URL) or a private photo behind a session check */}
      <img
        src={src}
        alt={alt}
        className={large ? 'max-h-80 max-w-full object-contain' : 'h-[140px] w-[208px] object-cover'}
      />
    </figure>
  );
}
