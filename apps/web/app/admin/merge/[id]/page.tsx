import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '../../../_components/reports/bits';
import { requireRole } from '../../../_lib/admin/access';
import { reviewDetail } from '../../../_lib/admin/queries';
import { CATEGORIES, isModerator, reviewScope, thaiDateTime } from '../../../_lib/reports/labels';
import { photoUrl, UUID } from '../../../_lib/reports/queries';
import { MiniMap } from '../../reports/MiniMap';
import { card, quietBtn } from '../../ui';
import { MergeForm } from './MergeForm';

export const dynamic = 'force-dynamic';

type Report = NonNullable<Awaited<ReturnType<typeof reviewDetail>>>;

function Side({ title, note, r, other }: { title: string; note: string; r: Report; other: Report }) {
  return (
    <section aria-label={title} className={`flex flex-col gap-3.5 p-4.5 ${card}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-[19px]">{title}</h2>
          <p className="text-[14px] text-ink-2">{note}</p>
        </div>
        <StatusBadge status={r.status} />
      </div>
      {r.photo ? (
        // biome-ignore lint/performance/noImgElement: a private photo behind a session check
        <img
          src={photoUrl(r.id, r.photo)}
          alt={`รูปของ${title}`}
          className="h-[220px] w-full rounded-[14px] bg-paper object-cover"
        />
      ) : (
        <p className="flex h-[220px] items-center justify-center rounded-[14px] border border-line border-dashed text-ink-2">
          ไม่มีรูป
        </p>
      )}
      <MiniMap
        lon={r.geom.x}
        lat={r.geom.y}
        nearby={[{ lon: other.geom.x, lat: other.geom.y, verified: other.status === 'verified' }]}
      />
      <p className="whitespace-pre-line text-[15.5px] leading-relaxed">{r.detail}</p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-[14px]">
        <dt className="text-ink-2">พบเมื่อ</dt>
        <dd>{thaiDateTime(r.observedAt)}</dd>
        <dt className="text-ink-2">ผู้แจ้ง</dt>
        <dd>@{r.username}</dd>
        <dt className="text-ink-2">คนยืนยัน</dt>
        <dd>{r.confirmCount} คน</dd>
      </dl>
    </section>
  );
}

/** Two reports side by side, to decide whether they are the same thing. */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ into?: string }>;
}) {
  const me = await requireRole('/admin/reports', isModerator);
  const { id } = await params;
  const into = (await searchParams).into ?? '';
  if (!UUID.test(id) || !UUID.test(into) || id === into) notFound();
  const scope = reviewScope(me);
  const [from, main] = await Promise.all([reviewDetail(id, scope), reviewDetail(into, scope)]);
  const twin = from?.twins.find((t) => t.id === into);
  if (!from || !main || !twin) notFound();

  return (
    <div className="flex flex-col gap-5 px-4 py-6 md:px-9 md:py-7">
      <div className="flex flex-col gap-1">
        <h1 className="font-bold text-[30px]">เรื่องเดียวกันหรือไม่</h1>
        <p className="text-[15px] text-ink-2">
          {CATEGORIES[from.category].label} สองรายงาน ห่างกัน {twin.distanceM} เมตร
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Side title="รายงานหลัก" note="เก็บไว้และตรวจต่อ" r={main} other={from} />
        <Side title="รายงานที่จะรวมเข้าไป" note="ปิดเรื่อง ผู้แจ้งติดตามรายงานหลักแทน" r={from} other={main} />
      </div>
      <div className={`flex flex-wrap items-center justify-between gap-4 p-4.5 ${card}`}>
        <p className="max-w-[60ch] text-[14.5px] text-ink-2">
          ผู้แจ้งรายงานที่รวมจะนับเป็นคนยืนยันของรายงานหลัก และไม่ได้รับคำเตือน ถ้ารวมผิด เปิดตรวจใหม่ได้
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/admin/reports?id=${id}`} className={quietBtn}>
            ไม่ใช่เรื่องเดียวกัน
          </Link>
          <MergeForm id={id} into={into} />
        </div>
      </div>
    </div>
  );
}
