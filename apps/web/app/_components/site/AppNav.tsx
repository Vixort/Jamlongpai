'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_NAV, isActive, MOD_NAV, NavIcon } from './nav';
import { useMe } from './useMe';

/** Member sections down the left side on wide screens. */
export function AppSidebar() {
  const pathname = usePathname();
  const me = useMe();
  const items = me && (me.role === 'moderator' || me.role === 'admin') ? [...APP_NAV, ...MOD_NAV] : APP_NAV;
  return (
    <nav aria-label="เมนูสมาชิก" className="hidden w-56 flex-none py-8 md:block">
      <ul className="sticky top-24 flex flex-col gap-1">
        {items.map((n) => {
          const on = isActive(pathname, n.href);
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={on ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-[12px] px-3 font-semibold no-underline ${
                  on ? 'bg-primary text-white' : 'text-ink-body hover:bg-surface'
                }`}
              >
                <NavIcon>{n.icon}</NavIcon>
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The same sections as a tab bar fixed to the bottom of a phone screen. */
export function AppTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="เมนูสมาชิก"
      className="fixed inset-x-0 bottom-0 z-20 border-line border-t bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {APP_NAV.map((n) => {
          const on = isActive(pathname, n.href);
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={on ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] no-underline ${
                  on ? 'font-semibold text-primary' : 'text-ink-2'
                }`}
              >
                <NavIcon className="size-[22px]">{n.icon}</NavIcon>
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
