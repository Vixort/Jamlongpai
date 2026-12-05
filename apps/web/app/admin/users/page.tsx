import Link from 'next/link';
import { requireRole } from '../../_lib/admin/access';
import {
  listUsers,
  USER_FILTER_IDS,
  USER_FILTERS,
  type UserFilter,
  userCounts,
  userDetail,
} from '../../_lib/admin/users';
import { STRIKES_TO_SUSPEND } from '../../_lib/reports/labels';
import { UUID } from '../../_lib/reports/queries';
import { isAdmin, isStaff, ROLES } from '../../_lib/roles';
import { card, chip, input, quietBtn, TONE, tab, td, th } from '../ui';
import { UserPanel } from './UserPanel';

export const dynamic = 'force-dynamic';

const OUTCOMES = [
  ['good', 'ยืนยันแล้ว', '#3E8E5A'],
  ['rejected', 'ไม่พบปัญหา', '#C9BFAE'],
  ['spam', 'แจ้งเท็จ', '#D2603F'],
] as const;

/** Accounts, roles and warnings (A4); admins only. Emails show only when asked for, and that is logged. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string; page?: string; id?: string }>;
}) {
  const me = await requireRole('/admin/users', isAdmin);
  const sp = await searchParams;
  const filter: UserFilter = USER_FILTER_IDS.includes(sp.filter as UserFilter) ? (sp.filter as UserFilter) : 'all';
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 100) : '';
  const page = Math.min(Math.max(Number.parseInt(sp.page ?? '', 10) || 1, 1), 10_000);
  const id = typeof sp.id === 'string' && UUID.test(sp.id) ? sp.id : null;
  const [{ rows, more }, counts, user] = await Promise.all([
    listUsers(filter, q, page),
    userCounts(),
    id ? userDetail(id) : null,
  ]);
  const href = (extra: Record<string, string>) =>
    `/admin/users?${new URLSearchParams({ filter, ...(q && { q }), page: String(page), ...extra })}`;
  const now = new Date();

  return (
    <div className="flex flex-col gap-5 px-4 py-6 md:px-9 md:py-7">
      <div className="flex flex-col gap-1">
        <h1 className="font-bold text-[30px]">ผู้ใช้และบทบาท</h1>
        <p className="text-[15px] text-ink-2">
          คำเตือนครบ {STRIKES_TO_SUSPEND} ครั้งระบบพักการแจ้งให้เอง ทุกการเปลี่ยนแปลงบันทึกพร้อมชื่อผู้ทำ
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="กลุ่มผู้ใช้" className="flex flex-wrap gap-1.5">
          {USER_FILTER_IDS.map((f) => (
            <Link
              key={f}
              href={`/admin/users?filter=${f}`}
              aria-current={f === filter ? 'page' : undefined}
              className={tab(f === filter)}
            >
              {USER_FILTERS[f]} {counts[f]}
            </Link>
          ))}
        </nav>
        <search>
          <form className="flex gap-2">
            <input type="hidden" name="filter" value={filter} />
            <input
              type="search"
              name="q"
              defaultValue={q}
              aria-label="ค้นหาผู้ใช้"
              placeholder="ชื่อผู้ใช้ หรืออีเมลเต็ม"
              className={`${input} md:w-64`}
            />
            <button type="submit" className={quietBtn}>
              ค้นหา
            </button>
          </form>
        </search>
      </div>

      <div className={`grid items-start gap-5 ${user ? 'xl:grid-cols-[minmax(0,1fr)_340px]' : ''}`}>
        <div className="flex min-w-0 flex-col gap-3">
          <div className={`overflow-x-auto ${card}`}>
            <table className="w-full min-w-[760px] border-collapse text-[14.5px]">
              <thead>
                <tr>
                  <th className={th}>ผู้ใช้</th>
                  <th className={th}>บทบาท</th>
                  <th className={th}>รายงาน</th>
                  <th className={th}>ผลการตรวจ</th>
                  <th className={th}>คำเตือน</th>
                  <th className={th}>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => {
                  const done = u.good + u.rejected + u.spam;
                  return (
                    <tr key={u.id} className={u.id === id ? 'bg-primary-tint' : ''}>
                      <td className={td}>
                        <Link
                          href={href({ id: u.id })}
                          aria-current={u.id === id ? 'true' : undefined}
                          className="font-semibold text-ink"
                        >
                          @{u.username}
                        </Link>
                        {u.displayName && <span className="block text-[13px] text-ink-2">{u.displayName}</span>}
                      </td>
                      <td className={td}>
                        <span className={`${chip} ${isStaff(u.role) ? TONE.blue : TONE.grey}`}>
                          {ROLES[u.role].label}
                        </span>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        {u.reports}
                        {u.checked > 0 && <span className="text-[13px] text-ink-2"> · ตรวจ {u.checked}</span>}
                      </td>
                      <td className={td}>
                        {done ? (
                          <div
                            role="img"
                            aria-label={OUTCOMES.map(([k, l]) => `${l} ${u[k]}`).join(' ')}
                            title={OUTCOMES.map(([k, l]) => `${l} ${u[k]}`).join(' · ')}
                            className="flex h-2 w-32 gap-0.5 overflow-hidden rounded-full"
                          >
                            {OUTCOMES.map(([k, , color]) =>
                              u[k] ? <span key={k} style={{ flexGrow: u[k], background: color }} /> : null,
                            )}
                          </div>
                        ) : (
                          <span className="text-[13px] text-ink-2">ยังไม่มี</span>
                        )}
                      </td>
                      <td
                        className={`${td} whitespace-nowrap ${u.strikes ? 'font-semibold text-[#9A2B16]' : 'text-ink-2'}`}
                      >
                        {u.strikes}/{STRIKES_TO_SUSPEND}
                      </td>
                      <td className={td}>
                        {u.suspendedUntil && u.suspendedUntil > now ? (
                          <span className={`${chip} ${TONE.red}`}>ถูกพัก</span>
                        ) : (
                          <span className={`${chip} ${TONE.green}`}>ปกติ</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-ink-2">
                      ไม่พบผู้ใช้
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {(page > 1 || more) && (
            <nav aria-label="หน้า" className="flex justify-between">
              {page > 1 ? (
                <Link href={href({ page: String(page - 1) })} className={quietBtn}>
                  ก่อนหน้า
                </Link>
              ) : (
                <span />
              )}
              {more && (
                <Link href={href({ page: String(page + 1) })} className={quietBtn}>
                  ถัดไป
                </Link>
              )}
            </nav>
          )}
        </div>
        {user && (
          <UserPanel
            key={user.id}
            user={user}
            suspended={user.suspendedUntil !== null && user.suspendedUntil > now}
            self={user.id === me.id}
          />
        )}
      </div>
    </div>
  );
}
