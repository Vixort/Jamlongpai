import Link from 'next/link';
import type { ReactNode } from 'react';

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/**
 * A long policy page: title, the date it changed, a contents list that jumps to each section, and
 * the sections. Plain reading layout, one column, comfortable line length.
 */
export function LegalPage({
  title,
  lead,
  updated,
  sections,
  other,
}: {
  title: string;
  lead: string;
  updated: string;
  sections: LegalSection[];
  other: { href: string; label: string };
}) {
  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-8 px-4 py-10 md:px-8 md:py-14 lg:flex-row lg:gap-14">
      <aside className="hidden lg:block lg:w-64 lg:flex-none">
        <nav aria-label="หัวข้อในหน้านี้" className="flex flex-col gap-3 lg:sticky lg:top-32">
          <p className="font-semibold text-[15px] text-ink-2">หัวข้อ</p>
          <ol className="flex flex-col gap-1 text-[15px]">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex min-h-9 items-center text-ink-body no-underline hover:text-primary"
                >
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
          <Link href={other.href} className="mt-2 font-semibold text-[15px]">
            {other.label} ›
          </Link>
        </nav>
      </aside>
      <article className="flex min-w-0 max-w-[44em] flex-col gap-8">
        <header className="flex flex-col gap-3">
          <h1 className="font-bold text-[32px] leading-tight md:text-[40px]">{title}</h1>
          <p className="text-[18px] text-ink-body leading-relaxed">{lead}</p>
          <p className="text-[14px] text-ink-2">ปรับปรุงล่าสุด {updated}</p>
          <p className="rounded-[12px] bg-[#FDF4E3] px-4 py-3 text-[#6B4A10] text-[15px] leading-relaxed">
            ฉบับร่างระหว่างพัฒนาโครงการ ทีมจะให้ผู้เชี่ยวชาญด้านกฎหมายตรวจก่อนเปิดใช้งานจริง หากมีการเปลี่ยนแปลงที่สำคัญ
            เราจะแจ้งในหน้าข่าวสารและขอความยินยอมใหม่เมื่อจำเป็น
          </p>
        </header>
        {sections.map((s, i) => (
          <section
            key={s.id}
            id={s.id}
            className="flex scroll-mt-32 flex-col gap-3 text-[17px] text-ink-body leading-[1.8]"
          >
            <h2 className="font-bold text-[22px] text-ink leading-snug">
              {i + 1}. {s.title}
            </h2>
            {s.body}
          </section>
        ))}
      </article>
    </div>
  );
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-1.5 pl-6 marker:text-ink-2">
      {items.map((it, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list written in the page
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}
