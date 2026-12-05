'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { NavIcon } from '../_components/site/nav';
import { isModerator } from '../_lib/reports/labels';
import { isAdmin, isEditor, isStaff } from '../_lib/roles';

const ITEMS: {
  href: string;
  label: string;
  icon: ReactNode;
  /** Who sees it; the page itself checks too. */
  show: (role: string) => boolean;
  count?: 'pending' | 'waiting';
}[] = [
  {
    href: '/admin',
    label: 'ภาพรวม',
    icon: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
    show: isModerator,
  },
  {
    href: '/admin/reports',
    label: 'ตรวจรายงาน',
    icon: <path d="M9 4h6v3H9zM9 5.5H6V21h12V5.5h-3M9 14l2 2 4-4" />,
    show: isModerator,
    count: 'pending',
  },
  {
    href: '/admin/forward',
    label: 'ส่งต่อหน่วยงาน',
    icon: <path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z" />,
    show: isModerator,
    count: 'waiting',
  },
  {
    href: '/admin/news',
    label: 'ข่าวสาร',
    icon: <path d="M4 5h13v14H6a2 2 0 0 1-2-2V5ZM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4" />,
    show: isEditor,
  },
  {
    href: '/admin/users',
    label: 'ผู้ใช้และบทบาท',
    icon: (
      <path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5M16 3.5a4 4 0 0 1 0 7.5M18 15.5c2 .8 3.4 2.6 4 5.5" />
    ),
    show: isAdmin,
  },
  {
    href: '/admin/log',
    label: 'บันทึกการทำงาน',
    icon: <path d="M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4" />,
    show: isStaff,
  },
];

/** The admin sections, down the dark side bar on wide screens and across the top on phones. */
export function AdminNav({ role, counts }: { role: string; counts: { pending: number; waiting: number } }) {
  const pathname = usePathname();
  return (
    <nav aria-label="เมนูผู้ดูแล">
      <ul className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
        {ITEMS.filter((n) => n.show(role)).map((n) => {
          const on = n.href === '/admin' ? pathname === '/admin' : pathname.startsWith(n.href);
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={on ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-3 whitespace-nowrap rounded-[10px] px-3 font-semibold text-[15px] no-underline ${
                  on ? 'bg-surface text-ink' : 'text-[#D9D2C4] hover:bg-[#2B2824]'
                }`}
              >
                <NavIcon>{n.icon}</NavIcon>
                {n.label}
                {n.count && counts[n.count] > 0 && (
                  <span className="ml-auto rounded-full bg-accent px-2.5 font-bold text-[12.5px] text-ink">
                    {counts[n.count]}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
