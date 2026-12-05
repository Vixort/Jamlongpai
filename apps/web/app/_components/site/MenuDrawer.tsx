'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';
import { logout } from '../../_lib/auth/actions';
import { Avatar } from './AccountMenu';
import { LogoMark } from './Logo';
import { HOME_ICON, INFO_NAV, isActive, myNav, NavIcon, SITE_NAV } from './nav';
import { SiteSearch } from './SiteSearch';
import { forgetMe, useMe } from './useMe';

/**
 * The site menu as a side panel: every main section, sign-in and the info pages. A native `<dialog>`
 * keeps focus inside, closes on Esc and makes the page behind inert. Used by the header on phones.
 */
export function MenuDrawer({
  children,
  label = 'เปิดเมนู',
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const me = useMe();
  // The same first link as the header's tabs.
  const home = me ? '/menu' : '/';
  const close = () => dialog.current?.close();

  // A link to another page closes the panel once that page shows.
  // biome-ignore lint/correctness/useExhaustiveDependencies: run on navigation only
  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  const link = (active: boolean) =>
    `flex min-h-12 items-center gap-3 rounded-[12px] px-3 font-semibold no-underline ${
      active ? 'bg-[#F2F6F4] text-[#0E1F1D]' : 'text-[#F2F6F4] hover:bg-white/10'
    }`;

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className={className}
      >
        {children}
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the backdrop click is a mouse shortcut; keyboards close with Esc (native) or the close button */}
      <dialog
        ref={dialog}
        aria-label="เมนูเว็บไซต์"
        // Click on the dimmed backdrop (the dialog element itself, outside the panel) closes it.
        onClick={(e) => e.target === e.currentTarget && close()}
        className="m-0 ml-auto h-dvh max-h-none w-[min(320px,86vw)] max-w-none bg-transparent p-0 backdrop:bg-black/50 open:flex"
      >
        <nav
          aria-label="เมนูหลัก"
          className="jlp-slide flex h-full w-full flex-col gap-1 overflow-y-auto bg-[#0E1F1D] p-3 text-[#F2F6F4]"
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-1 py-1">
            <span className="flex items-center gap-2.5 font-bold font-display text-[19px]">
              <LogoMark size={30} />
              จำลองภัย
            </span>
            <button
              type="button"
              onClick={close}
              aria-label="ปิดเมนู"
              className="flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-white/10"
            >
              <NavIcon>
                <path d="M6 6l12 12M18 6 6 18" />
              </NavIcon>
            </button>
          </div>
          <SiteSearch className="mb-2" />
          <Link href={home} aria-current={pathname === home ? 'page' : undefined} className={link(pathname === home)}>
            <NavIcon>{HOME_ICON}</NavIcon>
            วันนี้
          </Link>
          {SITE_NAV.map((n) => {
            const on = isActive(pathname, n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined} className={link(on)}>
                <NavIcon>{n.icon}</NavIcon>
                {n.label}
                {n.member && !me && (
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 font-medium text-[12px] ${on ? 'bg-[#DCEBE6]' : 'bg-white/10 text-[#C9D6D1]'}`}
                  >
                    สมาชิก
                  </span>
                )}
              </Link>
            );
          })}
          {me ? (
            <div className="mt-3 flex flex-col gap-1 border-white/12 border-t pt-3">
              <p className="flex items-center gap-3 px-3 pb-1 text-[15px] text-[#C9D6D1]">
                <Avatar name={me.username} size={32} />
                <span className="min-w-0 truncate">
                  <span className="font-semibold text-white">{me.displayName || me.username}</span>
                  {me.displayName && <span className="block text-[13px]">@{me.username}</span>}
                </span>
              </p>
              {myNav(me.role).map((n) => {
                const on = isActive(pathname, n.href);
                return (
                  <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined} className={link(on)}>
                    <NavIcon>{n.icon}</NavIcon>
                    {n.label}
                  </Link>
                );
              })}
              <form action={logout} onSubmit={forgetMe}>
                <button type="submit" className={`${link(false)} w-full cursor-pointer`}>
                  <NavIcon>
                    <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" />
                  </NavIcon>
                  ออกจากระบบ
                </button>
              </form>
            </div>
          ) : me === null ? (
            <>
              <Link
                href={`/login?next=${encodeURIComponent(pathname)}`}
                className="mt-3 flex min-h-12 items-center justify-center rounded-full bg-accent px-4 font-semibold text-[#1A1206] no-underline hover:bg-[#F0B45A]"
              >
                เข้าสู่ระบบ
              </Link>
              <Link
                href="/signup"
                className="flex min-h-11 items-center justify-center rounded-full px-4 font-semibold text-[#F2F6F4] no-underline hover:bg-white/10"
              >
                สมัครสมาชิก
              </Link>
            </>
          ) : (
            <span aria-hidden="true" className="mt-3 h-[104px]" />
          )}
          <ul className="mt-auto flex flex-col border-white/12 border-t pt-3 text-[14px]">
            {INFO_NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className="flex min-h-11 items-center rounded-lg px-3 text-[#C9D6D1] no-underline hover:bg-white/10 hover:text-white"
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </dialog>
    </>
  );
}
