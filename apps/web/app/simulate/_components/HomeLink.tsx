'use client';

import Link from 'next/link';
import { useMe } from '../../_components/site/useMe';

/**
 * The way out of the full-screen simulators and drills: the main page for members, the landing page
 * for visitors. A plain link, so no site menu opens over the scene.
 */
export function HomeLink() {
  const me = useMe();
  return (
    <Link
      href={me ? '/menu' : '/'}
      aria-label="กลับหน้าหลัก"
      className="pointer-events-auto flex size-[46px] flex-none items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#F2F6F4] font-semibold text-[#0E1F1D] text-[15px] no-underline hover:bg-white lg:w-auto lg:pr-5 lg:pl-3.5"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      <span className="hidden lg:inline">กลับหน้าหลัก</span>
    </Link>
  );
}
