import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge, toBangkokInput } from '../../../../_components/reports/bits';
import { LetterHead, MailIcon, STOPS, TapedPhoto } from '../../../../_components/reports/letter';
import { requireUser } from '../../../../_lib/auth/session';
import { deleteReport } from '../../../../_lib/reports/actions';
import { CATEGORIES, EDITABLE_STATUSES, STATUSES, type Status, thaiDateTime } from '../../../../_lib/reports/labels';
import { getMyReport, mainReport, photoUrl } from '../../../../_lib/reports/queries';
import { EditReportForm } from './EditReportForm';

export const metadata: Metadata = { title: 'รายงานของฉัน · จำลองภัย' };

/** The stops of the letter, in words. A closed report that went no further ends at the second one. */
function stops(status: Status) {
  if (status === 'rejected' || status === 'spam' || status === 'merged') return ['ส่งจดหมายแล้ว', STATUSES[status].label];
  const at = STOPS[status];
  return [
    'ส่งจดหมายแล้ว',
    status === 'needs_info' ? 'ทีมขอข้อมูลเพิ่ม' : at >= 1 ? 'ทีมงานยืนยันแล้ว' : 'ทีมงานตรวจ',
    at >= 2 ? 'ส่งต่อหน่วยงานแล้ว' : 'ส่งต่อหน่วยงาน',
    'แก้ไขแล้ว',
  ];
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser(`/reports/mine/${id}`);
  const r = await getMyReport(id, me.id);
  if (!r) notFound();
  const main = r.mergedInto ? await mainReport(r.mergedInto) : null;
  const photo = r.photo ? photoUrl(r.id, r.photo) : null;
  const from = me.displayName ?? me.username;
  const sent = thaiDateTime(r.createdAt);
  const at = STOPS[r.status];
  const asked = r.status === 'needs_info';

  return (
    <div className="flex-1 bg-primary">
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-4 px-3 pt-5 pb-16 md:px-8">
        <Link
          href="/reports/mine"
          className="flex min-h-11 w-fit items-center font-semibold text-white no-underline hover:underline"
        >
          ‹ รายงานของฉัน
        </Link>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-10">
          <div className="flex min-w-0 flex-col gap-7">
            {r.moderatorNote && (
              <section
                aria-label="จดหมายจากทีมงาน"
                className="jlp-airmail rounded-md p-[11px] shadow-[0_12px_28px_rgba(0,0,0,0.22)]"
              >
                <div className="flex flex-col gap-2.5 bg-[#FFFDF8] p-5">
                  <p className="text-[15px] text-ink-2">
                    จากทีมงานจำลองภัย
                    {r.reviewedAt &&
                      ` · ${r.reviewedAt.toLocaleDateString('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' })}`}
                  </p>
                  <p className="whitespace-pre-line text-pretty break-words font-hand font-medium text-[20px] leading-[1.75]">
                    {r.moderatorNote}
                  </p>
                </div>
              </section>
            )}

            <section className="flex flex-col gap-4 px-1 text-white">
              <h2 className="font-bold text-[21px]">จดหมายถึงไหนแล้ว</h2>
              <ol className="flex flex-col">
                {stops(r.status).map((label, i, all) => (
                  <li key={label} aria-current={i === at ? 'step' : undefined} className="flex min-h-[58px] gap-4">
                    <span aria-hidden="true" className="relative flex w-[34px] flex-none justify-center">
                      {i < all.length - 1 && (
                        <span className="-bottom-1.5 absolute top-[22px] left-4 border-[#A9CFC6] border-l-2 border-dashed" />
                      )}
                      {i === at ? (
                        <MailIcon paper="#FFB547" ink="#1A1206" className="relative" />
                      ) : (
                        <span
                          className={`relative mt-1.5 size-3.5 rounded-full ${i < at ? 'bg-white' : 'border-2 border-[#A9CFC6] bg-primary'}`}
                        />
                      )}
                    </span>
                    <span className="flex flex-col leading-normal">
                      <span className="font-semibold">{label}</span>
                      <span className="text-[#D4E7E1] text-[14px]">
                        {i === 0 ? sent : i === at && r.reviewedAt ? thaiDateTime(r.reviewedAt) : ''}
                        {i === at && asked && ' รอคำตอบจากคุณ'}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
              {main && (
                <p className="rounded-md bg-[#FFFDF8] px-4 py-3 text-ink">
                  มีคนแจ้งเรื่องเดียวกันไว้ก่อนแล้ว สถานะล่าสุดของเรื่องนี้ <StatusBadge status={main.status} />
                </p>
              )}
              <Link
                href={`/report?focus=${r.id}`}
                className="flex min-h-[46px] w-fit items-center rounded-full border-[#A9CFC6] border-[1.5px] px-5 font-semibold text-white no-underline hover:bg-white/10"
              >
                ดูจุดนี้บนแผนที่
              </Link>
            </section>
          </div>

          <article className="flex min-w-0 flex-col gap-7 rounded bg-[#FFFDF8] px-4 py-6 shadow-[0_16px_36px_rgba(0,0,0,0.26)] md:p-10 xl:p-12">
            {EDITABLE_STATUSES.includes(r.status) ? (
              <EditReportForm
                id={r.id}
                defaults={{
                  category: r.category,
                  detail: r.detail,
                  depth: r.depthCm == null ? '' : String(r.depthCm),
                  observedAt: toBangkokInput(r.observedAt),
                }}
                photoUrl={photo}
                asked={asked}
                sent={sent}
                from={from}
              />
            ) : (
              <>
                <LetterHead category={r.category} title={CATEGORIES[r.category].label}>
                  <p className="text-[15px] text-ink-2">ส่งเมื่อ {sent}</p>
                </LetterHead>
                <p className="jlp-lined min-h-40 whitespace-pre-line break-words px-1 font-hand text-[19px] leading-10">
                  {r.detail}
                </p>
                {photo && <TapedPhoto src={photo} alt="รูปที่คุณแนบ" large />}
                <p className="text-ink-body">
                  พบเมื่อ {thaiDateTime(r.observedAt)}
                  {r.depthCm != null && ` น้ำลึกประมาณ ${r.depthCm} ซม.`}
                  {r.confirmCount > 0 && ` มีคนเจอเหมือนกัน ${r.confirmCount} คน`}
                </p>
                <p className="font-hand font-medium text-[19px]">จาก {from}</p>
              </>
            )}

            <details className="border-line border-t pt-3">
              <summary className="flex min-h-11 w-fit cursor-pointer items-center font-semibold text-alert">
                ลบรายงานนี้
              </summary>
              <form action={deleteReport} className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-1.5">
                <input type="hidden" name="id" value={r.id} />
                <span>
                  รายงานและรูปจะหายไปทันที กู้คืนไม่ได้
                  {r.status === 'pending' && ' ถ้าปักหมุดผิดที่ ลบแล้วแจ้งใหม่ได้'}
                </span>
                <button
                  type="submit"
                  className="flex min-h-11 cursor-pointer items-center rounded-full bg-alert px-5 font-semibold text-white hover:opacity-90"
                >
                  ลบถาวร
                </button>
              </form>
            </details>
          </article>
        </div>
      </div>
    </div>
  );
}
