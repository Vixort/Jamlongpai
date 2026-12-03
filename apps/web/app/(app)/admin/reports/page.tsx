import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CategoryDot, StatusBadge } from '../../../_components/reports/bits';
import { requireUser } from '../../../_lib/auth/session';
import { CATEGORIES, isModerator, STATUS_IDS, STATUSES, type Status, thaiDateTime } from '../../../_lib/reports/labels';
import { countByStatus, moderationQueue, photoUrl } from '../../../_lib/reports/queries';
import { ReviewForm } from './ReviewForm';

export const metadata: Metadata = { title: 'ตรวจรายงานจุดเสี่ยง · จำลองภัย' };

/**
 * The moderators' queue (P14): our team and volunteers from other agencies check each report,
 * then mark it verified, forwarded to an agency, resolved, or "no problem found" with a note the
 * reporter reads. Other people only see verified and forwarded reports, without the reporter's name.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await requireUser('/admin/reports');
  if (!isModerator(me.role)) notFound();
  const sp = await searchParams;
  const status: Status = STATUS_IDS.includes(sp.status as Status) ? (sp.status as Status) : 'pending';
  const [rows, counts] = await Promise.all([moderationQueue(status), countByStatus()]);

  return (
    <div className="flex w-full max-w-[1100px] flex-col gap-5 px-4 py-8 md:px-0 md:py-10">
      <div className="flex flex-col gap-1">
        <h1 className="font-bold text-[30px] md:text-[34px]">ตรวจรายงานจุดเสี่ยง</h1>
        <p className="max-w-[52em] text-ink-body">
          ตรวจว่าแต่ละรายงานน่าเชื่อถือไหม ดูรูป ตำแหน่ง และจำนวนคนที่ยืนยัน ก่อนเปลี่ยนสถานะ ชื่อผู้แจ้งเห็นได้เฉพาะผู้ตรวจ อย่านำไปเปิดเผยต่อ
        </p>
      </div>

      <nav aria-label="สถานะ" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex w-max gap-2">
          {STATUS_IDS.map((s) => (
            <li key={s}>
              <Link
                href={`/admin/reports?status=${s}`}
                aria-current={s === status ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-full border px-4 font-semibold text-[15px] no-underline ${
                  s === status ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-paper'
                }`}
              >
                {STATUSES[s].label}
                <span className={s === status ? 'text-white/75' : 'text-ink-2'}>{counts[s] ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-ink-body">
          ไม่มีรายงานที่{STATUSES[status].label}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map(({ report: r, username, reviewer }) => (
            <li
              key={r.id}
              className="grid gap-5 rounded-2xl border border-line bg-surface p-5 lg:grid-cols-[minmax(0,1fr)_340px]"
            >
              <article className="flex min-w-0 flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="flex items-center gap-2 font-bold text-[19px]">
                    <CategoryDot category={r.category} />
                    {CATEGORIES[r.category].label}
                  </h2>
                  <StatusBadge status={r.status} />
                  {r.confirmCount > 0 && (
                    <span className="rounded-full bg-paper px-2.5 py-0.5 font-semibold text-[13px]">
                      มีคนยืนยัน {r.confirmCount} คน
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-3 sm:flex-row">
                  {r.photo && (
                    <a href={photoUrl(r.id, r.photo)} target="_blank" rel="noopener" className="flex-none">
                      {/* biome-ignore lint/performance/noImgElement: a private photo behind a session check */}
                      <img
                        src={photoUrl(r.id, r.photo)}
                        alt="รูปที่ผู้แจ้งแนบมา (เปิดรูปเต็ม)"
                        loading="lazy"
                        className="h-36 w-full rounded-[12px] object-cover sm:w-52"
                      />
                    </a>
                  )}
                  <p className="min-w-0 whitespace-pre-line break-words text-ink-body">{r.detail}</p>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14px]">
                  <dt className="text-ink-2">ผู้แจ้ง</dt>
                  <dd>@{username}</dd>
                  <dt className="text-ink-2">พบเมื่อ</dt>
                  <dd>{thaiDateTime(r.observedAt)}</dd>
                  <dt className="text-ink-2">แจ้งเมื่อ</dt>
                  <dd>{thaiDateTime(r.createdAt)}</dd>
                  {r.depthCm != null && (
                    <>
                      <dt className="text-ink-2">น้ำลึกประมาณ</dt>
                      <dd>{r.depthCm} ซม.</dd>
                    </>
                  )}
                  <dt className="text-ink-2">พิกัด</dt>
                  <dd className="flex flex-wrap gap-x-3">
                    <span>
                      {r.geom.y.toFixed(5)}, {r.geom.x.toFixed(5)}
                    </span>
                    <Link href={`/report?focus=${r.id}`} className="font-semibold">
                      ดูบนแผนที่
                    </Link>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${r.geom.y}&mlon=${r.geom.x}#map=18/${r.geom.y}/${r.geom.x}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold"
                    >
                      OpenStreetMap
                    </a>
                  </dd>
                  {r.reviewedAt && (
                    <>
                      <dt className="text-ink-2">ตรวจล่าสุด</dt>
                      <dd>
                        {thaiDateTime(r.reviewedAt)}
                        {reviewer && ` โดย @${reviewer}`}
                      </dd>
                    </>
                  )}
                </dl>
              </article>
              <ReviewForm id={r.id} status={r.status} note={r.moderatorNote ?? ''} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
