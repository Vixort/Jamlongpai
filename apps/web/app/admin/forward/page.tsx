import Link from 'next/link';
import { requireRole } from '../../_lib/admin/access';
import { FORWARD_TAB_IDS, FORWARD_TABS, type ForwardTab, forwardList, listAgencies } from '../../_lib/admin/forward';
import { tabCounts } from '../../_lib/admin/queries';
import { CATEGORIES, isModerator, reviewScope } from '../../_lib/reports/labels';
import { isAdmin } from '../../_lib/roles';
import { card, chip, quietBtn, TONE, tab, td, th } from '../ui';
import { AgencyForm } from './AgencyForm';
import { ForwardBoard } from './ForwardBoard';

export const dynamic = 'force-dynamic';

/** Passing verified reports on to the agencies that can fix them, and hearing back (A5). */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; ids?: string; agency?: string }>;
}) {
  const me = await requireRole('/admin/forward', isModerator);
  const scope = reviewScope(me);
  const sp = await searchParams;
  const showAgencies = sp.tab === 'agencies';
  const current: ForwardTab = FORWARD_TAB_IDS.includes(sp.tab as ForwardTab) ? (sp.tab as ForwardTab) : 'waiting';
  const [rows, agencies, counts] = await Promise.all([
    showAgencies ? [] : forwardList(current, scope),
    listAgencies(),
    tabCounts(scope),
  ]);
  const n: Record<ForwardTab, number | null> = { waiting: counts.verified, sent: counts.forwarded, done: null };
  const admin = isAdmin(me.role);
  const editing = agencies.find((a) => a.id === sp.agency) ?? null;

  return (
    <div className="flex flex-col gap-5 px-4 py-6 md:px-9 md:py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-[30px]">ส่งต่อหน่วยงาน</h1>
          <p className="text-[15px] text-ink-2">ระบบไม่ส่งข้อความเอง ทีมติดต่อหน่วยงานแล้วกลับมาบันทึกที่นี่ ผู้แจ้งเห็นสถานะทันที</p>
        </div>
        {!showAgencies && (
          <div className="flex gap-2">
            <a href={`/api/admin/export?format=csv&tab=${current}`} className={quietBtn}>
              ดาวน์โหลด CSV
            </a>
            <a href={`/api/admin/export?format=geojson&tab=${current}`} className={quietBtn}>
              GeoJSON
            </a>
          </div>
        )}
      </div>
      <nav aria-label="ขั้นตอน" className="flex flex-wrap gap-1.5">
        {FORWARD_TAB_IDS.map((t) => {
          const on = !showAgencies && t === current;
          return (
            <Link key={t} href={`/admin/forward?tab=${t}`} aria-current={on ? 'page' : undefined} className={tab(on)}>
              {FORWARD_TABS[t].label} {n[t]}
            </Link>
          );
        })}
        <Link
          href="/admin/forward?tab=agencies"
          aria-current={showAgencies ? 'page' : undefined}
          className={tab(showAgencies)}
        >
          รายชื่อหน่วยงาน
        </Link>
      </nav>

      {showAgencies ? (
        <div className={`grid items-start gap-5 ${admin ? 'xl:grid-cols-[minmax(0,1fr)_360px]' : ''}`}>
          <div className={`overflow-x-auto ${card}`}>
            <table className="w-full min-w-[680px] border-collapse text-[14.5px]">
              <thead>
                <tr>
                  <th className={th}>หน่วยงาน</th>
                  <th className={th}>ติดต่อ</th>
                  <th className={th}>รับเรื่อง</th>
                  <th className={th}>ส่งไปแล้ว</th>
                  <th className={th}>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {agencies.map((a) => (
                  <tr key={a.id} className={a.id === editing?.id ? 'bg-primary-tint' : ''}>
                    <td className={td}>
                      {admin ? (
                        <Link href={`/admin/forward?tab=agencies&agency=${a.id}`} className="font-semibold text-ink">
                          {a.name}
                        </Link>
                      ) : (
                        <span className="font-semibold">{a.name}</span>
                      )}
                    </td>
                    <td className={td}>{a.contact}</td>
                    <td className={td}>{a.categories.map((c) => CATEGORIES[c].short).join(', ') || 'ทั่วไป'}</td>
                    <td className={td}>{a.sent}</td>
                    <td className={td}>
                      <span className={`${chip} ${a.active ? TONE.green : TONE.grey}`}>
                        {a.active ? 'ใช้อยู่' : 'เลิกใช้'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {admin && <AgencyForm key={editing?.id ?? 'new'} agency={editing} />}
        </div>
      ) : (
        <ForwardBoard
          key={current}
          tab={current}
          rows={rows.map((r) => ({ ...r, own: r.userId === me.id }))}
          agencies={agencies.filter((a) => a.active)}
          preselect={(sp.ids ?? '').split(',')}
        />
      )}
    </div>
  );
}
