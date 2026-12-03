import Link from 'next/link';
import { recentAudit } from '../../_lib/admin/queries';

export const dynamic = 'force-dynamic';

const when = (d: Date) =>
  d.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });

/** Everything the team did in the admin pages, newest first. Rows are only ever added. */
export default async function Page() {
  const rows = await recentAudit(300);
  return (
    <div className="flex flex-col gap-5 px-4 py-6 md:px-9 md:py-7">
      <div className="flex flex-col gap-1">
        <h1 className="font-bold text-[30px]">บันทึกการทำงาน</h1>
        <p className="text-[15px] text-ink-2">
          ทุกการตัดสินรายงาน คำเตือน และการพักบัญชี บันทึกพร้อมชื่อผู้ทำ แก้หรือลบไม่ได้ · แสดง 300 รายการล่าสุด
        </p>
      </div>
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
                  {r.targetType === 'report' && r.targetId && (
                    <>
                      {' '}
                      <Link href={`/admin/reports?id=${r.targetId}`} className="font-semibold">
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
