'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AccountMenu, Avatar } from './AccountMenu';
import { LogoMark, Wordmark } from './Logo';
import { MenuDrawer } from './MenuDrawer';
import { isActive, NavIcon, SITE_NAV } from './nav';
import { SiteSearch } from './SiteSearch';
import { useMe } from './useMe';

/** The main sections, after "วันนี้": the main menu for members, the landing page for visitors. */
const SECTIONS = SITE_NAV.map(({ href, label }) => ({ href, label }));

/**
 * One light header for every page except the full-screen simulator, in two rows like a news portal:
 * - top: the logo, info links and the account;
 * - below: the sections as tabs (scrolling sideways on phones) and the search box.
 * Phones also get the menu button, which opens the drawer with search and every link.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const me = useMe();
  const TABS = [{ href: me ? '/menu' : '/', label: 'วันนี้' }, ...SECTIONS];
  const tabOn = (href: string) => (href === '/' ? pathname === '/' : isActive(pathname, href));

  return (
    <header className="sticky top-0 z-30 border-line border-b bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1920px] items-center justify-between gap-4 px-4 pt-3 md:px-8 lg:pt-4 xl:px-12">
        <Link href="/" className="flex items-center gap-3 text-ink no-underline">
          <LogoMark />
          <Wordmark />
        </Link>
        <div className="flex items-center gap-1">
          <Link
            href="/about"
            className="hidden min-h-11 items-center rounded-lg px-3 font-semibold text-[15px] text-ink-body no-underline hover:bg-paper lg:flex"
          >
            เกี่ยวกับโครงการ
          </Link>
          <AccountMenu me={me} />
          {/* Phones: a small avatar link to the account, the rest lives in the drawer. */}
          {me && (
            <Link href="/account" aria-label={`บัญชีของ ${me.username}`} className="p-1 lg:hidden">
              <Avatar name={me.username} size={34} />
            </Link>
          )}
          <MenuDrawer className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] text-ink hover:bg-paper lg:hidden">
            <NavIcon className="size-6">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </NavIcon>
          </MenuDrawer>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1920px] items-center justify-between gap-6 md:px-8 xl:px-12">
        <nav aria-label="หมวดหลัก" className="min-w-0 flex-1">
          <ul className="flex gap-1 overflow-x-auto px-2 [scrollbar-width:none] md:px-0 [&::-webkit-scrollbar]:hidden">
            {TABS.map((t) => {
              const on = tabOn(t.href);
              return (
                <li key={t.href} className="flex-none">
                  <Link
                    href={t.href}
                    aria-current={on ? 'page' : undefined}
                    className={`flex min-h-12 items-center whitespace-nowrap border-b-[3px] px-2.5 font-semibold text-[16px] no-underline lg:px-3 ${
                      on ? 'border-primary text-primary' : 'border-transparent text-ink-body hover:text-ink'
                    }`}
                  >
                    {t.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <SiteSearch className="hidden w-[300px] flex-none py-2 md:block lg:w-[360px]" />
      </div>
    </header>
  );
}
