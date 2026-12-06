import Link from 'next/link';
import { LogoMark } from './Logo';
import { INFO_NAV, MY_NAV, type NavItem, SITE_NAV } from './nav';

const columns: { title: string; links: Pick<NavItem, 'href' | 'label'>[] }[] = [
  { title: 'จำลองและเรียนรู้', links: SITE_NAV.filter((n) => !n.member) },
  { title: 'สมาชิก', links: [...SITE_NAV.filter((n) => n.member), ...MY_NAV] },
  { title: 'เกี่ยวกับ', links: INFO_NAV },
];

const BUILD_SHA = process.env.NEXT_PUBLIC_BUILD_SHA ?? 'dev';
const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME
  ? new Date(process.env.NEXT_PUBLIC_BUILD_TIME).toLocaleString('th-TH', {
      timeZone: 'Asia/Bangkok',
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  : '';

/** Disclaimer, data credits and links to every section; the same on every page. */
export function SiteFooter() {
  return (
    <footer className="bg-[#171512] text-[#D9D2C4]">
      <div className="mx-auto flex max-w-[1920px] flex-col gap-10 px-4 pt-12 pb-8 md:px-8 xl:px-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="col-span-2 flex max-w-[34em] flex-col gap-3 lg:col-span-1">
            <span className="flex items-center gap-2.5 font-bold font-display text-[20px] text-surface">
              <LogoMark />
              จำลองภัย
            </span>
            <p className="text-[15px]">
              เว็บไซต์นี้ทำขึ้นเพื่อการศึกษา ผลจำลองเป็นค่าประมาณ{' '}
              <strong className="text-surface">ไม่ใช่การพยากรณ์หรือระบบเตือนภัย</strong> หากเกิดเหตุจริง
              โปรดติดตามประกาศจากกรมป้องกันและบรรเทาสาธารณภัย สายด่วน 1784 หรือแจ้งเหตุไฟไหม้ 199
            </p>
          </div>
          {columns.map((c) => (
            <nav key={c.title} aria-label={c.title} className="flex flex-col gap-1">
              <p className="font-semibold text-[15px] text-surface">{c.title}</p>
              <ul className="flex flex-col text-[15px]">
                {c.links.map((n) => (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      className="inline-flex min-h-10 items-center text-[#D9D2C4] no-underline hover:text-white hover:underline focus-visible:outline-accent"
                    >
                      {n.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="border-[#2E2A25] border-t pt-5 text-[#A39A8B] text-[13px]">
          ข้อมูลตึกและถนน © OpenStreetMap contributors (ODbL) · อาคาร: GISTDA · ความสูงพื้นดินดอยสุเทพและป่าตอง: Copernicus DEM
          (ESA) ระดับพื้นในกรุงเทพฯ เป็นค่าประมาณอย่างง่าย
        </p>
        <p className="-mt-6 text-[#7D7468] text-[12px]">
          เวอร์ชัน <code className="font-mono">{BUILD_SHA}</code>
          {BUILD_TIME && <> · อัปเดต {BUILD_TIME} น.</>}
        </p>
      </div>
    </footer>
  );
}
