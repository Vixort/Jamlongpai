import type { Metadata } from 'next';
import { listEvents } from '../../_lib/content';

export const metadata: Metadata = {
  title: 'ประวัติภัย · จำลองภัย',
  description: 'ภัยพิบัติที่เคยเกิดขึ้นจริงในกรุงเทพฯ รวบรวมจากหน่วยงานรัฐและฐานข้อมูลสากล',
};

export const revalidate = 300;

/** Real events from the database, readable at once; the map and full list come with P4. */
export default async function HistoryPage() {
  const events = await listEvents();
  return (
    <div className="flex flex-1 flex-col bg-[#1D1B18] text-paper">
      <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-8 px-4 py-12 md:px-8 md:py-16 xl:px-12">
        <div className="flex flex-col gap-2">
          <h1 className="text-balance font-bold text-[30px] text-white md:text-[38px]">กรุงเทพฯ เคยเจออะไรมาแล้วบ้าง</h1>
          <p className="max-w-[40em] text-[#CFC6B8]">
            เหตุการณ์จริงที่รวบรวมจากหน่วยงานรัฐและฐานข้อมูลสากล ทุกเรื่องระบุแหล่งที่มา แผนที่และรายการเหตุการณ์แบบเต็มกำลังพัฒนา
          </p>
        </div>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4.5">
          {events.map((e) => (
            <li
              key={e.title}
              className="flex flex-col gap-2 rounded-2xl border border-[#3E3832] bg-[#27231E] px-5 pt-4.5 pb-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-semibold text-sm" style={{ color: e.ink }}>
                  <span aria-hidden="true" className="size-[9px] rounded-full" style={{ background: e.dot }} />
                  {e.kind}
                </span>
                <span
                  className={
                    e.year === 'ทุกปี'
                      ? 'font-display font-semibold text-xl text-white'
                      : 'font-mono text-[26px] text-white'
                  }
                >
                  {e.year}
                </span>
              </div>
              <h2 className="font-semibold text-[20px] text-white leading-snug">{e.title}</h2>
              <p className="text-[#CFC6B8] text-[15px] leading-relaxed">{e.desc}</p>
              <span className="mt-auto pt-1.5 text-[#A89F92] text-[13px]">ที่มา: {e.source}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
