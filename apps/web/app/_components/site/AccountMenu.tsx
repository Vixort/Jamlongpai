'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { logout } from '../../_lib/auth/actions';
import { NavIcon } from './nav';
import { forgetMe, type MeState } from './useMe';

/** First letter of the username in a circle, the person's mark in the header. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="flex flex-none items-center justify-center rounded-full bg-accent font-bold text-[#1A1206] uppercase"
    >
      {name.slice(0, 1)}
    </span>
  );
}

/**
 * The header's right side on wide screens: sign-in when signed out, the person's menu when signed in.
 * While it is still asking, it keeps the button's width so the header doesn't jump.
 */
export function AccountMenu({ me }: { me: MeState }) {
  const box = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  // biome-ignore lint/correctness/useExhaustiveDependencies: close on navigation only
  useEffect(() => {
    if (box.current) box.current.open = false;
  }, [pathname]);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (box.current?.open && !box.current.contains(e.target as Node)) box.current.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && box.current?.open) {
        box.current.open = false;
        box.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  if (me === undefined) return <span aria-hidden="true" className="hidden h-11 w-[118px] lg:block" />;
  if (!me)
    return (
      <Link
        href={`/login?next=${encodeURIComponent(pathname)}`}
        className="hidden min-h-11 items-center rounded-full bg-[#0E1F1D] px-5 font-semibold text-white no-underline hover:bg-primary-strong lg:flex"
      >
        เข้าสู่ระบบ
      </Link>
    );

  const item =
    'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 text-left text-ink no-underline hover:bg-paper';
  return (
    <details ref={box} className="relative hidden lg:block">
      <summary
        aria-label={`บัญชีของ ${me.username}`}
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full py-1 pr-3 pl-1 text-ink hover:bg-paper [&::-webkit-details-marker]:hidden"
      >
        <Avatar name={me.username} />
        <span className="max-w-[140px] truncate font-semibold">{me.displayName || me.username}</span>
        <NavIcon className="size-4">
          <path d="m6 9 6 6 6-6" />
        </NavIcon>
      </summary>
      <div className="absolute top-[calc(100%+8px)] right-0 z-40 w-64 rounded-2xl border border-line bg-surface p-2 shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
        <p className="border-line border-b px-3 pt-1 pb-2 text-[14px] text-ink-2">
          เข้าสู่ระบบเป็น <span className="font-semibold text-ink">@{me.username}</span>
        </p>
        <ul className="flex flex-col pt-1">
          <li>
            <Link href="/menu" className={item}>
              เมนูหลัก
            </Link>
          </li>
          <li>
            <Link href="/reports/mine" className={item}>
              รายงานของฉัน
            </Link>
          </li>
          <li>
            <Link href="/account" className={item}>
              บัญชีของฉัน
            </Link>
          </li>
          <li>
            <form action={logout} onSubmit={forgetMe}>
              <button type="submit" className={item}>
                ออกจากระบบ
              </button>
            </form>
          </li>
        </ul>
      </div>
    </details>
  );
}
