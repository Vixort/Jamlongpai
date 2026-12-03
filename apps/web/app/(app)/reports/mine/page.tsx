import type { Metadata } from 'next';
import Link from 'next/link';
import { CategoryDot, StatusBadge } from '../../../_components/reports/bits';
import { requireUser } from '../../../_lib/auth/session';
import { CATEGORIES, STATUSES, STRIKES_TO_SUSPEND, SUSPEND_DAYS, thaiDateTime } from '../../../_lib/reports/labels';
import { listMyReports, photoUrl } from '../../../_lib/reports/queries';

export const metadata: Metadata = { title: 'รายงานของฉัน · จำลองภัย' };

export default async function Page({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const me = await requireUser('/reports/mine');
  const { deleted } = await searchParams;
  const reports = await listMyReports(me.id);
  const open = reports.filter((r) => r.status === 'pending').length;
  const asked = reports.filter((r) => r.status === 'needs_info').length;

  return (
    <div className="flex w-full max-w-[960px] flex-col gap-5 px-4 py-8 md:px-0 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-[30px] md:text-[34px]">รายงานของฉัน</h1>
          <p className="text-ink-body">
            {reports.length
              ? `แจ้งไว้ ${reports.length} จุด${open ? ` รอตรวจ ${open} จุด` : ''} แก้ไขได้จนกว่าทีมงานจะตรวจ ลบได้ทุกเมื่อ`
              : 'ยังไม่ได้แจ้งจุดเสี่ยง'}
          </p>
        </div>
        <Link
          href="/report"
          className="flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-white no-underline hover:bg-primary-strong"
        >
          แจ้งจุดใหม่
        </Link>
      </div>

      {asked > 0 && (
        <p role="status" className="rounded-[12px] bg-[#E3ECF7] px-4 py-3 font-medium text-[#1F4F86] text-[15px]">
          ทีมงานขอข้อมูลเพิ่ม {asked} รายงาน เปิดรายงานที่มีป้าย “ทีมขอข้อมูลเพิ่ม” อ่านข้อความจากทีม แล้วแก้ไขเพื่อส่งกลับให้ตรวจ
        </p>
      )}

      {deleted && (
        <p
          role="status"
          className="rounded-[12px] bg-primary-tint px-4 py-3 font-medium text-[15px] text-primary-strong"
        >
          ลบรายงานแล้ว
        </p>
      )}

      {reports.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-6">
          <p className="text-ink-body">
            เห็นจุดน้ำขังซ้ำ ท่ออุดตัน ถนนทรุด หรือสายไฟห้อยต่ำใกล้บ้าน ปักหมุดบนแผนที่ได้เลย ทีมงานจะตรวจแล้วส่งต่อหน่วยงานที่เกี่ยวข้อง
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((r) => (
            <li key={r.id}>
              <Link
                href={`/reports/mine/${r.id}`}
                className="flex gap-4 rounded-2xl border border-line bg-surface p-4 text-ink no-underline transition-shadow hover:shadow-[0_8px_20px_rgba(29,27,24,0.08)]"
              >
                {r.photo ? (
                  // biome-ignore lint/performance/noImgElement: a private photo behind a session check
                  <img
                    src={photoUrl(r.id, r.photo)}
                    alt=""
                    loading="lazy"
                    className="size-20 flex-none rounded-[12px] object-cover md:size-24"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex size-20 flex-none items-center justify-center rounded-[12px] md:size-24"
                    style={{ background: `${CATEGORIES[r.category].color}1f` }}
                  >
                    <CategoryDot category={r.category} className="size-5" />
                  </span>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-[18px]">{CATEGORIES[r.category].label}</h2>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="line-clamp-2 text-[15px] text-ink-body">{r.detail}</p>
                  <p className="text-[14px] text-ink-2">
                    แจ้งเมื่อ {thaiDateTime(r.createdAt)}
                    {r.confirmCount > 0 && ` · มีคนยืนยัน ${r.confirmCount} คน`}
                  </p>
                  {r.moderatorNote && (
                    <p className="text-[14px] text-ink-body">
                      <span className="font-semibold">ทีมงาน:</span> {r.moderatorNote}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5 text-[15px]">
        <h2 className="font-bold text-[18px]">สถานะหมายถึงอะไร</h2>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
          {(Object.keys(STATUSES) as (keyof typeof STATUSES)[]).map((s) => (
            <div key={s} className="contents">
              <dt>
                <StatusBadge status={s} />
              </dt>
              <dd className="text-ink-body">{STATUS_HELP[s]}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

const STATUS_HELP: Record<keyof typeof STATUSES, string> = {
  pending: 'ทีมงานยังไม่ได้ตรวจ แก้ไขได้ คนอื่นยังไม่เห็นบนแผนที่',
  needs_info: 'ทีมงานขอข้อมูลเพิ่ม อ่านข้อความจากทีม แล้วแก้รายงาน ระบบจะส่งกลับไปให้ทีมตรวจอีกครั้ง',
  verified: 'ทีมงานตรวจแล้วว่าน่าจะมีปัญหาจริง คนอื่นเห็นบนแผนที่ (ไม่เห็นชื่อคุณ)',
  forwarded: 'ส่งเรื่องให้หน่วยงานที่รับผิดชอบแล้ว',
  resolved: 'หน่วยงานแก้ไขแล้ว หรือปัญหาหมดไปแล้ว',
  rejected: 'ทีมงานตรวจแล้วไม่พบปัญหา หรือข้อมูลไม่พอ ดูเหตุผลจากทีมงาน',
  spam: `ทีมงานเห็นว่าเป็นการแจ้งเท็จ บัญชีได้คำเตือน ครบ ${STRIKES_TO_SUSPEND} ครั้งจะแจ้งไม่ได้ ${SUSPEND_DAYS} วัน`,
};
