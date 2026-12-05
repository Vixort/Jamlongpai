import type { ReactNode } from 'react';
import { isStaff } from '../../_lib/roles';

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  /** Needs an account: marked "สมาชิก" in the drawer for signed-out visitors. */
  member?: boolean;
}

const I = {
  sim: <path d="M3 17h18M5 17V9l4-3 4 3v8M13 17v-5l4-3 2 1.5V17M8 11h2M8 14h2" />,
  news: <path d="M4 5h13v14H6a2 2 0 0 1-2-2V5ZM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4" />,
  history: <path d="M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4" />,
  learn: <path d="M3 8l9-4 9 4-9 4-9-4ZM7 10v5c0 1.5 2.5 3 5 3s5-1.5 5-3v-5M21 8v6" />,
  stamps: <path d="M5 8h14v12H5zM9 8V6a3 3 0 0 1 6 0v2M9 12h6v4H9z" />,
  report: <path d="M12 21s-7-6-7-11a7 7 0 1 1 14 0c0 5-7 11-7 11ZM12 7v4M12 13.5h.01" />,
  home: <path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5" />,
  menu: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  mine: <path d="M8 4h8l3 3v13H5V4h3ZM9 10h6M9 13h6M9 16h4" />,
  account: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c1-4 4.5-6 8-6s7 2 8 6" />,
  review: <path d="M9 4h6v3H9zM9 5.5H6V21h12V5.5h-3M9 14l2 2 4-4" />,
  weather: (
    <path d="M7 17a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 17 8.5h.5a4.25 4.25 0 0 1 0 8.5H7ZM9 20l-1 2M13 20l-1 2M17 20l-1 2" />
  ),
};

export function NavIcon({ children, className = 'size-5' }: { children: ReactNode; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`flex-none ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** The main sections, in the header and the menu drawer. */
export const SITE_NAV: NavItem[] = [
  { href: '/simulate/dindaeng-ratchathewi', label: 'จำลองภัย', icon: I.sim },
  { href: '/weather', label: 'อากาศวันนี้', icon: I.weather },
  { href: '/news', label: 'ข่าวสาร', icon: I.news },
  { href: '/history', label: 'ประวัติภัย', icon: I.history },
  { href: '/learn', label: 'เรียนรู้', icon: I.learn },
  { href: '/stamps', label: 'กระเป๋าแสตมป์', icon: I.stamps },
  { href: '/report', label: 'แจ้งจุดเสี่ยง', icon: I.report, member: true },
];

/** Signed-in people have this as a tab in the header. */
export const MINE_NAV: NavItem = { href: '/reports/mine', label: 'รายงานของฉัน', icon: I.mine };

/** The person's own pages: the drawer and the footer. */
export const MY_NAV: NavItem[] = [{ href: '/account', label: 'บัญชีของฉัน', icon: I.account }, MINE_NAV];

const MOD_NAV: NavItem[] = [{ href: '/admin', label: 'ผู้ดูแลระบบ', icon: I.review }];

/** `MY_NAV`, plus the team's pages for those who work there. */
export const myNav = (role: string) => (isStaff(role) ? [...MY_NAV, ...MOD_NAV] : MY_NAV);

export const HOME_ICON = I.home;

/** The same icons for other menus, e.g. the home page shortcuts. */
export const NAV_ICONS = I;

/** Smaller pages, in the footer and at the bottom of the drawer. */
export const INFO_NAV = [
  { href: '/about', label: 'เกี่ยวกับโครงการ' },
  { href: '/privacy', label: 'นโยบายความเป็นส่วนตัว' },
  { href: '/terms', label: 'ข้อตกลงการใช้งาน' },
];

/** `/simulate/a` is active for any place; `/reports/mine` is not `/report`. */
export function isActive(pathname: string, href: string) {
  if (href.startsWith('/simulate')) return pathname.startsWith('/simulate');
  return pathname === href || pathname.startsWith(`${href}/`);
}
