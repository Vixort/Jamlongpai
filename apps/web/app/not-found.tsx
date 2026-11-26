import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from './_components/site/SiteFooter';
import { SiteHeader } from './_components/site/SiteHeader';

export const metadata: Metadata = { title: 'ไม่พบหน้านี้ · จำลองภัย' };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SiteHeader />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[640px] flex-1 flex-col items-start gap-4 px-4 py-16 md:py-24"
      >
        <span className="font-mono text-[15px] text-ink-2">404</span>
        <h1 className="font-bold text-[30px] md:text-[38px]">ไม่พบหน้าที่คุณหา</h1>
        <p className="text-[17px] text-ink-body">ลิงก์อาจพิมพ์ผิด หรือหน้านี้ถูกย้ายไปแล้ว ลองเริ่มจากหน้าใดหน้าหนึ่งด้านล่าง</p>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/"
            className="flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-white no-underline hover:bg-primary-strong"
          >
            กลับหน้าแรก
          </Link>
          <Link
            href="/simulate/dindaeng-ratchathewi"
            className="flex min-h-11 items-center rounded-full border border-line px-5 font-semibold text-ink no-underline hover:bg-white"
          >
            ลองจำลองน้ำท่วม
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
