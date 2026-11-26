import Link from 'next/link';
import { INFO_NAV, SITE_NAV } from './nav';

/** Disclaimer, data credits and links to every section; the same on every page. */
export function SiteFooter() {
  return (
    <footer className="border-line border-t bg-paper">
      <div className="mx-auto flex max-w-[1920px] flex-col gap-8 px-4 pt-10 pb-14 md:px-8 xl:px-12">
        <div className="flex items-start gap-3.5 rounded-xl border border-[#EFC2B4] bg-alert-tint px-5 py-4.5">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 flex-none">
            <path d="M12 3l10 18H2L12 3z" fill="none" stroke="#C8432B" strokeWidth="2" strokeLinejoin="round" />
            <path d="M12 10v5M12 18h.01" stroke="#C8432B" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <p className="text-[#3B2A1D] text-[15px]">
            เว็บไซต์นี้ทำขึ้นเพื่อการศึกษา ผลจำลองเป็นค่าประมาณ <strong>ไม่ใช่การพยากรณ์หรือระบบเตือนภัย</strong> หากเกิดเหตุจริง
            โปรดติดตามประกาศจากกรมป้องกันและบรรเทาสาธารณภัย สายด่วน 1784 หรือแจ้งเหตุไฟไหม้ 199
          </p>
        </div>
        <div className="flex flex-wrap justify-between gap-8">
          <div className="flex flex-[1_1_280px] flex-col gap-1.5 text-ink-2 text-sm">
            <span className="font-bold font-display text-ink text-lg">จำลองภัย</span>
            <span>ข้อมูลตึกและถนน © OpenStreetMap contributors (ODbL)</span>
            <span>ระดับพื้นในแบบจำลองเป็นค่าประมาณอย่างง่าย ไม่ใช่ข้อมูลสำรวจจริง</span>
          </div>
          <nav aria-label="ส่วนต่างๆ ของเว็บไซต์" className="flex flex-[1_1_360px] flex-wrap gap-x-12 gap-y-6">
            <ul className="flex flex-col gap-1 text-[15px]">
              {SITE_NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="inline-flex min-h-9 items-center text-ink-body hover:text-primary">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
            <ul className="flex flex-col gap-1 text-[15px]">
              {INFO_NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="inline-flex min-h-9 items-center text-ink-body hover:text-primary">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
