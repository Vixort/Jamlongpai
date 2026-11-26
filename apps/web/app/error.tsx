'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/** Any page that throws while rendering lands here, inside the root layout. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col items-start justify-center gap-4 bg-paper px-4 py-16"
    >
      <h1 className="font-bold text-[30px] md:text-[38px]">เกิดข้อผิดพลาด</h1>
      <p className="text-[17px] text-ink-body">หน้านี้โหลดไม่สำเร็จ ลองอีกครั้ง ถ้ายังไม่ได้ให้กลับไปหน้าแรก</p>
      {error.digest && <p className="font-mono text-[13px] text-ink-2">รหัสอ้างอิง: {error.digest}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={reset}
          className="flex min-h-11 cursor-pointer items-center rounded-full bg-primary px-5 font-semibold text-white hover:bg-primary-strong"
        >
          ลองอีกครั้ง
        </button>
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-full border border-line px-5 font-semibold text-ink no-underline hover:bg-white"
        >
          กลับหน้าแรก
        </Link>
      </div>
    </main>
  );
}
