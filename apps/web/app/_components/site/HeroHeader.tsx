'use client';

import Link from 'next/link';
import { LogoMark, Wordmark } from './Logo';
import { MenuDrawer } from './MenuDrawer';
import { NavIcon, SITE_NAV } from './nav';

/**
 * The landing page's header for visitors who aren't signed in: see-through glass over the dark hero,
 * with the moving wave line underneath. Signed-in visitors never see it: `/` sends them to `/menu`.
 */
export function HeroHeader() {
  return (
    <header className="sticky top-0 z-30">
      <div className="bg-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-[18px] backdrop-saturate-150">
        <div className="mx-auto flex max-w-[1920px] items-center justify-between gap-4 px-4 py-3 md:px-8 xl:px-12">
          <Link href="/" className="flex items-center gap-3 text-white no-underline">
            <LogoMark />
            <Wordmark onDark />
          </Link>
          <nav aria-label="เมนูหลัก" className="hidden items-center gap-1 xl:flex">
            {SITE_NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 text-[#E8EFEC] no-underline hover:bg-white/10"
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/simulate/dindaeng-ratchathewi"
              className="flex min-h-11 items-center rounded-[10px] border border-white/16 bg-white/12 px-3.5 font-semibold text-white no-underline hover:bg-white/20 xl:hidden"
            >
              ลองจำลองภัย
            </Link>
            <Link
              href="/signup"
              className="hidden min-h-11 items-center rounded-full px-4 font-semibold text-white no-underline hover:bg-white/10 xl:flex"
            >
              สมัครสมาชิก
            </Link>
            <Link
              href="/login"
              className="hidden min-h-11 items-center rounded-full bg-accent px-4 font-semibold text-[#1A1206] no-underline hover:bg-[#F0B45A] xl:flex"
            >
              เข้าสู่ระบบ
            </Link>
            <MenuDrawer className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] text-white hover:bg-white/10 xl:hidden">
              <NavIcon className="size-6">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </NavIcon>
            </MenuDrawer>
          </div>
        </div>
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 2880 28"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-full left-0 h-7 w-[200%] motion-safe:animate-[jlpwave_14s_linear_infinite]"
      >
        <path
          d="M0 14 C180 30 540 30 720 14 C900 -2 1260 -2 1440 14 C1620 30 1980 30 2160 14 C2340 -2 2700 -2 2880 14"
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </header>
  );
}
