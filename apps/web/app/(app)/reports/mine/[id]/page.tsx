import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CategoryDot, StatusBadge, toBangkokInput } from '../../../../_components/reports/bits';
import { requireUser } from '../../../../_lib/auth/session';
import { deleteReport } from '../../../../_lib/reports/actions';
import { CATEGORIES, EDITABLE_STATUSES, thaiDateTime } from '../../../../_lib/reports/labels';
import { getMyReport, photoUrl } from '../../../../_lib/reports/queries';
import { EditReportForm } from './EditReportForm';

export const metadata: Metadata = { title: 'รายงานของฉัน · จำลองภัย' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser(`/reports/mine/${id}`);
  const r = await getMyReport(id, me.id);
  if (!r) notFound();
  const photo = r.photo ? photoUrl(r.id, r.photo) : null;

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-4 py-8 md:px-0 md:py-10">
      <Link href="/reports/mine" className="w-fit font-semibold text-primary">
        ‹ รายงานของฉัน
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="flex items-center gap-2.5 font-bold text-[28px] md:text-[32px]">
          <CategoryDot category={r.category} className="size-4" />
          {CATEGORIES[r.category].label}
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-ink-2">
          <StatusBadge status={r.status} />
          <span>แจ้งเมื่อ {thaiDateTime(r.createdAt)}</span>
          {r.reviewedAt && <span>· ตรวจเมื่อ {thaiDateTime(r.reviewedAt)}</span>}
        </div>
      </div>

      {r.moderatorNote && (
        <p className="rounded-[12px] border border-line bg-surface px-4 py-3 text-ink-body">
          <span className="font-semibold">ข้อความจากทีมงาน:</span> {r.moderatorNote}
        </p>
      )}

      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 md:p-6">
        {EDITABLE_STATUSES.includes(r.status) ? (
          <>
            <h2 className="font-bold text-[20px]">{r.status === 'needs_info' ? 'เพิ่มข้อมูลตามที่ทีมขอ' : 'แก้ไขรายงาน'}</h2>
            <p className="text-[15px] text-ink-2">
              {r.status === 'needs_info'
                ? 'แก้รายละเอียดหรือแนบรูปเพิ่ม แล้วกดบันทึก รายงานจะกลับไปรอทีมตรวจอีกครั้ง'
                : 'แก้ได้จนกว่าทีมงานจะตรวจ ถ้าปักหมุดผิดที่ ให้ลบรายงานนี้แล้วแจ้งใหม่'}
            </p>
            <EditReportForm
              id={r.id}
              defaults={{
                category: r.category,
                detail: r.detail,
                depth: r.depthCm == null ? '' : String(r.depthCm),
                observedAt: toBangkokInput(r.observedAt),
              }}
              photoUrl={photo}
            />
          </>
        ) : (
          <>
            {photo && (
              // biome-ignore lint/performance/noImgElement: a private photo behind a session check
              <img src={photo} alt="รูปที่คุณแนบ" className="max-h-80 w-fit max-w-full rounded-[12px] object-contain" />
            )}
            <p className="whitespace-pre-line text-ink-body">{r.detail}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
              <dt className="text-ink-2">พบเมื่อ</dt>
              <dd>{thaiDateTime(r.observedAt)}</dd>
              {r.depthCm != null && (
                <>
                  <dt className="text-ink-2">น้ำลึกประมาณ</dt>
                  <dd>{r.depthCm} ซม.</dd>
                </>
              )}
              <dt className="text-ink-2">คนอื่นยืนยัน</dt>
              <dd>{r.confirmCount} คน</dd>
            </dl>
            <p className="text-[14px] text-ink-2">ทีมงานตรวจรายงานนี้แล้ว จึงแก้ไขไม่ได้</p>
          </>
        )}
        <Link href={`/report?focus=${r.id}`} className="w-fit font-semibold text-primary">
          ดูบนแผนที่ ›
        </Link>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 md:p-6">
        <h2 className="font-bold text-[20px]">ลบรายงาน</h2>
        <p className="text-ink-body">ลบรายงานและรูปนี้ออกจากระบบทันที กู้คืนไม่ได้</p>
        <details className="group">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center rounded-full border border-alert px-5 font-semibold text-alert hover:bg-alert-tint [&::-webkit-details-marker]:hidden">
            ลบรายงานนี้
          </summary>
          <form action={deleteReport} className="mt-3 flex flex-wrap items-center gap-3">
            <input type="hidden" name="id" value={r.id} />
            <span className="text-[15px]">แน่ใจไหม?</span>
            <button
              type="submit"
              className="flex min-h-11 cursor-pointer items-center rounded-full bg-alert px-5 font-semibold text-white hover:opacity-90"
            >
              ลบถาวร
            </button>
          </form>
        </details>
      </section>
    </div>
  );
}
