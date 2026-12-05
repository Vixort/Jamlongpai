import type { Metadata } from 'next';
import Link from 'next/link';
import { LogoMark } from '../_components/site/Logo';
import { requireRole } from '../_lib/admin/access';
import { tabCounts } from '../_lib/admin/queries';
import { reviewScope } from '../_lib/reports/labels';
import { isStaff, ROLES } from '../_lib/roles';
import { AdminNav } from './AdminNav';

export const metadata: Metadata = { title: 'ผู้ดูแลระบบ · จำลองภัย', robots: { index: false } };

/**
 * The team's tool (docs/admin-plan.md): a dark side bar so it never looks like the public site.
 * Staff only; everyone else gets a plain 404, so the pages don't advertise themselves. Each page
 * checks its own role as well, because a layout doesn't run again on every navigation.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole('/admin', isStaff);
  const counts = await tabCounts(reviewScope(me));

  return (
    <div className="flex min-h-dvh flex-col bg-paper md:flex-row">
      <aside className="flex flex-none flex-col gap-4 bg-ink px-3 py-3 md:sticky md:top-0 md:h-dvh md:w-[248px] md:gap-6 md:px-3.5 md:py-5">
        <div className="flex items-center gap-2.5 px-2">
          <LogoMark size={34} />
          <div className="flex flex-col leading-tight">
            <span className="font-bold font-display text-[17px] text-surface">จำลองภัย</span>
            <span className="text-[#B8AE9D] text-[12.5px]">ผู้ดูแลระบบ</span>
          </div>
        </div>
        <AdminNav role={me.role} counts={{ pending: counts.pending, waiting: counts.verified }} />
        <div className="mt-auto hidden flex-col gap-2.5 rounded-[12px] bg-[#2B2824] p-3 md:flex">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 flex-none items-center justify-center rounded-full bg-accent font-bold text-ink uppercase">
              {me.username.slice(0, 1)}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-semibold text-[14px] text-surface">@{me.username}</span>
              <span className="text-[#B8AE9D] text-[12.5px]">{ROLES[me.role].label}</span>
            </div>
          </div>
          <Link href="/menu" className="text-[#E4DCCD] text-[13.5px]">
            ‹ กลับไปหน้าเว็บ
          </Link>
        </div>
      </aside>
      <main id="main" className="min-w-0 flex-1">
        {children}
      </main>
    </div>
  );
}
