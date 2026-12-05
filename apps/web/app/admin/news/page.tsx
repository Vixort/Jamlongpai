import Image from 'next/image';
import Link from 'next/link';
import { hazardLook } from '../../_home/content';
import { requireRole } from '../../_lib/admin/access';
import { listAllNews, NEWS_TAB_IDS, NEWS_TABS, type NewsState, type NewsTab, newsCounts } from '../../_lib/admin/news';
import { createNews } from '../../_lib/admin/news-actions';
import { newsChecks } from '../../_lib/admin/news-check';
import { isEditor } from '../../_lib/roles';
import { card, chip, input, primaryBtn, quietBtn, TONE, tab, td, th } from '../ui';

export const dynamic = 'force-dynamic';

const STATE_TONE: Record<NewsState, string> = {
  draft: TONE.grey,
  scheduled: TONE.blue,
  published: TONE.green,
  hidden: TONE.red,
};
const when = (d: Date) =>
  d.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });

/** Every story the team has, with why a draft can't be published yet. */
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  await requireRole('/admin/news', isEditor);
  const sp = await searchParams;
  const current: NewsTab = NEWS_TAB_IDS.includes(sp.tab as NewsTab) ? (sp.tab as NewsTab) : 'all';
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 100) : '';
  const [rows, counts] = await Promise.all([listAllNews(current, q), newsCounts()]);

  return (
    <div className="flex flex-col gap-5 px-4 py-6 md:px-9 md:py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-[30px]">ข่าวสาร</h1>
          <p className="text-[15px] text-ink-2">ข่าวที่เผยแพร่ขึ้นหน้าเว็บทันที ข่าวที่ตั้งเวลาขึ้นภายใน 5 นาทีหลังถึงเวลา</p>
        </div>
        <form action={createNews}>
          <button type="submit" className={primaryBtn}>
            เขียนข่าวใหม่
          </button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="สถานะข่าว" className="flex flex-wrap gap-1.5">
          {NEWS_TAB_IDS.map((t) => (
            <Link
              key={t}
              href={`/admin/news?tab=${t}`}
              aria-current={t === current ? 'page' : undefined}
              className={tab(t === current)}
            >
              {NEWS_TABS[t]} {counts[t]}
            </Link>
          ))}
        </nav>
        <search>
          <form className="flex gap-2">
            <input type="hidden" name="tab" value={current} />
            <input
              type="search"
              name="q"
              defaultValue={q}
              aria-label="ค้นหาข่าว"
              placeholder="ค้นหาหัวข้อหรือเนื้อข่าว"
              className={`${input} md:w-64`}
            />
            <button type="submit" className={quietBtn}>
              ค้นหา
            </button>
          </form>
        </search>
      </div>

      <div className={`overflow-x-auto ${card}`}>
        <table className="w-full min-w-[860px] border-collapse text-[14.5px]">
          <thead>
            <tr>
              <th className={th}>ข่าว</th>
              <th className={th}>ภัย</th>
              <th className={th}>สถานะ</th>
              <th className={th}>ผู้เขียน</th>
              <th className={th}>วันที่</th>
              <th className={th}>
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((n) => {
              const missing = newsChecks({
                ...n,
                hazard: n.hazard ?? '',
                coverUrl: n.coverUrl ?? '',
                coverCredit: n.coverCredit ?? '',
                sourceName: n.sourceName ?? '',
                sourceUrl: n.sourceUrl ?? '',
              }).filter((c) => !c.ok);
              return (
                <tr key={n.id}>
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <div className="relative h-12 w-[72px] flex-none overflow-hidden rounded-[8px] bg-paper">
                        {n.coverUrl && <Image src={n.coverUrl} alt="" fill sizes="72px" className="object-cover" />}
                      </div>
                      <div className="flex min-w-0 max-w-[440px] flex-col">
                        <Link href={`/admin/news/${n.id}`} className="font-semibold text-ink">
                          {n.title || 'ยังไม่มีหัวข้อ'}
                        </Link>
                        <span className={`text-[13px] ${missing.length ? 'text-[#9A2B16]' : 'text-ink-2'}`}>
                          {missing.length
                            ? `เผยแพร่ไม่ได้ ยังขาด: ${missing.map((m) => m.label).join(', ')}`
                            : `ที่มา ${n.sourceName}`}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{n.hazard ? hazardLook[n.hazard]?.kind : 'ไม่ระบุ'}</td>
                  <td className={td}>
                    <span className={`${chip} ${STATE_TONE[n.state]}`}>{NEWS_TABS[n.state]}</span>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{n.author ? `@${n.author}` : 'ทีมจำลองภัย'}</td>
                  <td className={`${td} whitespace-nowrap text-ink-2`}>{when(n.publishedAt ?? n.updatedAt)}</td>
                  <td className={td}>
                    <Link
                      href={`/admin/news/${n.id}`}
                      aria-label={`แก้ไข ${n.title || 'ข่าวที่ยังไม่มีหัวข้อ'}`}
                      className="whitespace-nowrap font-semibold"
                    >
                      แก้ไข
                    </Link>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-2">
                  {q ? `ไม่พบข่าวที่มีคำว่า “${q}”` : 'ยังไม่มีข่าวในหมวดนี้'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
