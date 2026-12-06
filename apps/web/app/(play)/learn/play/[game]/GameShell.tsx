'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { SignInForStamps } from '../../../../_components/games/SignInForStamps';
import { Stamp, type StampArt } from '../../../../_components/games/Stamp';
import { useStampBag } from '../../../../_lib/stamps';

/** A game fills the screen: no site header, only a way out and whatever the game keeps at the top. */
export function GameShell({ className, top, children }: { className: string; top: ReactNode; children: ReactNode }) {
  return (
    <main id="main" className={`flex min-h-dvh flex-col ${className}`}>
      <div className="flex items-center gap-3 px-2 py-2 md:px-7">
        <Link
          href="/learn"
          aria-label="ออกจากเกม กลับคลังเกม"
          className="grid size-12 flex-none place-items-center rounded-xl text-inherit hover:bg-black/15 focus-visible:outline-current"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
          >
            <path d="M5 5l14 14M19 5L5 19" />
          </svg>
        </Link>
        {top}
      </div>
      {children}
    </main>
  );
}

export const GameName = ({ children }: { children: ReactNode }) => (
  <p className="min-w-0 flex-1 font-bold font-display text-[20px]">{children}</p>
);

/** The stamp just earned, landing on the page. */
export function NewStamp({ stamp, className = 'h-[224px] w-[168px]' }: { stamp: StampArt; className?: string }) {
  // Signed out, no stamp is earned, so none is shown.
  if (!useStampBag().signedIn) return null;
  return (
    <div className="jlp-stamped flex-none">
      <Stamp stamp={stamp} className={`-rotate-3 ${className}`} />
    </div>
  );
}

/** The two ways on from a finished game. `dark`: on a dark background. */
export function EndButtons({ onAgain, again, dark = true }: { onAgain: () => void; again: string; dark?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      <Link
        href="/learn"
        className={`flex min-h-14 flex-[1_1_180px] items-center justify-center rounded-xl px-5 font-semibold text-[18px] no-underline focus-visible:outline-current ${
          dark ? 'bg-[#FFB547] text-[#1A1206] hover:bg-[#FFC875]' : 'bg-ink text-white hover:bg-black'
        }`}
      >
        เลือกเกมต่อไป
      </Link>
      <button
        type="button"
        onClick={onAgain}
        className="min-h-14 flex-[1_1_130px] cursor-pointer rounded-xl border-2 border-current px-5 font-semibold text-[18px] hover:bg-black/15 focus-visible:outline-current"
      >
        {again}
      </button>
    </div>
  );
}

/** "You got the stamp", with the way to the bag it went into. Signed out: the way to sign in instead. */
export function GotStamp({ stamp, className = '' }: { stamp: StampArt; className?: string }) {
  const { signedIn } = useStampBag();
  if (signedIn === undefined) return null;
  if (!signedIn) return <SignInForStamps className={className} />;
  return (
    <p className={className}>
      ได้แสตมป์ "{stamp.name}"{' '}
      <Link href="/stamps" className="inline-flex min-h-11 items-center font-semibold text-inherit underline">
        ดูในกระเป๋า
      </Link>
    </p>
  );
}
