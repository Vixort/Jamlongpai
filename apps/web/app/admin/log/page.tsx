import Link from 'next/link';
import { requireRole } from '../../_lib/admin/access';
import { recentAudit } from '../../_lib/admin/queries';
import { isModerator } from '../../_lib/reports/labels';
import { isAdmin, isStaff } from '../../_lib/roles';
import { tab } from '../ui';

export const dynamic = 'force-dynamic';

const when = (d: Date) =>
  d.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });

const KINDS = { report: 'รายงาน', news: 'ข่าวสาร', user: 'ผู้ใช้', agency: 'หน่วยงาน' } as const;
type Kind = keyof typeof KINDS;
const LINK: Partial<Record<string, (id: string) => string>> = {
  report: (id) => `/admin/reports?id=${id}`,
  news: (id) => `/admin/news/${id}`,
  user: (id) => `/admin/users?id=${id}`,
};

/** Everything the team did in the admin pages, newest first. Rows are only ever added. Non-admins see their own area. */
export default async function Page({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const me = await requireRole('/admin/log', isStaff);
  const admin = isAdmin(me.role);
  const asked = (await searchParams).kind ?? '';
  const own: Kind = isModerator(me.role) ? 'report' : 'news';
  const kind = admin ? (Object.hasOwn(KINDS, asked) ? (asked as Kind) : null) : own;
  const rows = await recentAudit(300, kind);
  return (
    <div className="flex flex-col gap-5 px-4 py-6 md:px-9 md:py-7">
      <div className="flex flex-col gap-1">
        <h1 className="font-bold text-[30px]">บันทึกการทำงาน</h1>
        <p className="text-[15px] text-ink-2">ทุกการทำงานของทีมบันทึกพร้อมชื่อผู้ทำ แก้หรือลบไม่ได้ · แสดง 300 รายการล่าสุด</p>
      </div>
      {admin && (
        <nav aria-label="ประเภทบันทึก" className="flex flex-wrap gap-1.5">
          <Link href="/admin/log" aria-current={kind ? undefined : 'page'} className={tab(!kind)}>
            ทั้งหมด
          </Link>
          {(Object.keys(KINDS) as Kind[]).map((k) => (
            <Link
              key={k}
              href={`/admin/log?kind=${k}`}
              aria-current={k === kind ? 'page' : undefined}
              className={tab(k === kind)}
            >
              {KINDS[k]}
            </Link>
          ))}
        </nav>
      )}
      <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full min-w-[640px] border-collapse text-[14.5px]">
          <thead>
            <tr className="text-left text-[13px] text-ink-2">
              <th className="border-line border-b px-4 py-2.5 font-semibold">เวลา</th>
              <th className="border-line border-b px-4 py-2.5 font-semibold">ผู้ทำ</th>
              <th className="border-line border-b px-4 py-2.5 font-semibold">สิ่งที่ทำ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-[#ECE4D6] border-b align-top last:border-0">
                <td className="whitespace-nowrap px-4 py-3 text-ink-2">{when(r.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-3 font-semibold">@{r.actor ?? 'บัญชีที่ลบแล้ว'}</td>
                <td className="px-4 py-3">
                  {r.summary}
                  {r.targetId && LINK[r.targetType] && (
                    <>
                      {' '}
                      <Link href={LINK[r.targetType]?.(r.targetId) ?? '/admin/log'} className="font-semibold">
                        เปิด
                      </Link>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-ink-2">
                  ยังไม่มีการทำงานที่บันทึกไว้
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
