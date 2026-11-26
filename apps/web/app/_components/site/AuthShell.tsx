import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Photo } from '../../_lib/photos';
import { PhotoCredit } from '../PhotoCredit';
import { LogoMark, Wordmark } from './Logo';

/**
 * The sign-in and sign-up pages: on their own, without the site header and footer, over a full-screen
 * photo. Wide screens put a headline and a strip of real-event photos beside the card; phones show
 * the card alone over the photo. Every photo on the page is credited at the bottom.
 */
export function AuthShell({
  photo,
  kicker,
  headline,
  strip,
  title,
  lead,
  children,
}: {
  photo: Photo;
  kicker: string;
  headline: string;
  strip: Photo[];
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <div className="relative isolate min-h-dvh overflow-hidden bg-[#0E1F1D] text-white">
      <Image src={photo.src} alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
      <div
        aria-hidden="true"
        className="-z-10 absolute inset-0 bg-[linear-gradient(180deg,rgba(14,31,29,0.55)_0%,rgba(14,31,29,0.35)_40%,rgba(14,31,29,0.85)_100%)] lg:bg-[linear-gradient(90deg,rgba(14,31,29,0.88)_0%,rgba(14,31,29,0.55)_55%,rgba(14,31,29,0.35)_100%)]"
      />

      <div className="mx-auto flex min-h-dvh w-full max-w-[1920px] flex-col px-4 md:px-8 xl:px-12">
        <header className="flex items-center justify-between gap-4 py-4 md:py-6">
          <Link href="/" className="flex items-center gap-3 text-white no-underline">
            <LogoMark />
            <Wordmark onDark />
          </Link>
          <Link
            href="/"
            className="flex min-h-11 items-center gap-1 rounded-full border border-white/25 bg-white/10 px-4 font-semibold text-[15px] text-white no-underline backdrop-blur-md hover:bg-white/20"
          >
            <span aria-hidden="true">‹</span> กลับหน้าแรก
          </Link>
        </header>

        <main
          id="main"
          className="grid flex-1 items-center gap-10 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(400px,480px)] lg:gap-16 xl:gap-24"
        >
          <div className="hidden max-w-[720px] flex-col gap-6 lg:flex">
            <p className="font-semibold text-[15px] text-accent uppercase tracking-wide">{kicker}</p>
            <p className="text-balance font-bold font-display text-[44px] leading-[1.15] xl:text-[56px]">{headline}</p>
            <ul className="grid grid-cols-3 gap-3 pt-4">
              {strip.map((p) => (
                <li
                  key={p.src}
                  className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-white/15 shadow-[0_18px_40px_rgba(0,0,0,0.35)]"
                >
                  <Image src={p.src} alt={p.alt} fill sizes="220px" className="object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pt-8 pb-2.5 font-semibold text-[13px] leading-snug">
                    {p.caption}
                    {p.year && <span className="block font-mono font-normal text-white/75">{p.year}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mx-auto flex w-full max-w-[480px] flex-col gap-6 rounded-[28px] bg-surface p-6 text-ink shadow-[0_30px_80px_rgba(0,0,0,0.45)] md:p-9">
            <div className="flex flex-col gap-2">
              <h1 className="font-bold text-[30px]">{title}</h1>
              <p className="text-ink-body">{lead}</p>
            </div>
            {children}
          </div>
        </main>

        <footer className="flex flex-col gap-2 py-5 text-[13px] text-white/75 md:flex-row md:items-end md:justify-between">
          <p className="flex flex-wrap gap-x-3 gap-y-1">
            {[photo, ...strip].map((p, i) => (
              <PhotoCredit key={p.src} photo={p} className={`text-white/75 ${i > 0 ? 'hidden lg:inline' : ''}`} />
            ))}
          </p>
          <nav aria-label="นโยบาย" className="flex gap-4">
            <Link href="/privacy" className="text-white/75 no-underline hover:underline">
              ความเป็นส่วนตัว
            </Link>
            <Link href="/terms" className="text-white/75 no-underline hover:underline">
              ข้อตกลงการใช้งาน
            </Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
