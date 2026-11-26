import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { PhotoCredit } from '../../_components/PhotoCredit';
import { lessons } from './lessons';

export const metadata: Metadata = {
  title: 'เรียนรู้ · จำลองภัย',
  description: 'บทเรียนสั้นๆ อ่านจบใน 5 นาที เหมาะกับนักเรียน ครู และคนที่อยากเข้าใจภัยใกล้ตัว',
};

export default function LearnPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-8 px-4 py-12 md:px-8 md:py-16 xl:px-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-balance font-bold text-[30px] md:text-[38px]">บทเรียนสั้นๆ</h1>
        <p className="max-w-[40em] text-ink-body">
          อ่านจบใน 5 นาที เหมาะกับนักเรียน ครู และคนที่อยากเข้าใจภัยใกล้ตัว แต่ละบทมีปุ่มไปลองแบบจำลองที่ตรงกัน
        </p>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
        {lessons.map((l) => (
          <li
            key={l.title}
            className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(29,27,24,0.12)] motion-reduce:hover:translate-y-0"
          >
            <div className="relative aspect-[16/10] overflow-hidden border-line border-b">
              <Image
                src={l.photo.src}
                alt={l.photo.alt}
                fill
                sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
                className="object-cover transition-transform duration-700 group-hover:scale-[1.05] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                style={{ objectPosition: l.photo.focus }}
              />
              <PhotoCredit
                photo={l.photo}
                className="absolute right-2 bottom-1.5 rounded bg-black/45 px-1.5 text-[11px] text-white/85"
              />
            </div>
            <div className="flex flex-1 flex-col gap-3 px-5 pt-4.5 pb-5">
              <div className="flex items-center justify-between gap-2 text-[14px] text-ink-2">
                <span>อ่าน {l.mins}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${l.href ? 'bg-[#DCEFE0] text-[#1E5A2E]' : 'bg-[#ECE4D6] text-ink-2'}`}
                >
                  {l.href ? 'อ่านได้แล้ว' : 'เร็วๆ นี้'}
                </span>
              </div>
              <h2 className="font-semibold text-[20px] leading-snug">{l.title}</h2>
              <div className="mt-auto flex flex-wrap gap-2 pt-1">
                {l.href && (
                  <Link
                    href={l.href}
                    className="flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-white no-underline hover:bg-primary-strong"
                  >
                    อ่านบทเรียน
                  </Link>
                )}
                {l.sim && (
                  <Link
                    href={l.sim.href}
                    className="flex min-h-11 items-center rounded-full border border-line px-5 font-semibold text-ink no-underline hover:bg-surface-muted"
                  >
                    {l.sim.label}
                  </Link>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
