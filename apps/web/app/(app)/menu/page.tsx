import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LatestNews } from '../../_components/news/NewsBlocks';
import { NAV_ICONS, NavIcon } from '../../_components/site/nav';
import { requireUser } from '../../_lib/auth/session';
import { listEvents, listNews } from '../../_lib/content';

export const metadata: Metadata = { title: 'เมนูหลัก · จำลองภัย' };

function Action({
  href,
  title,
  sub,
  icon,
  tint,
  ink,
  note,
}: {
  href: string;
  title: string;
  sub: string;
  icon: ReactNode;
  tint: string;
  ink: string;
  note?: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex h-full items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-ink no-underline transition-shadow hover:shadow-[0_10px_24px_rgba(29,27,24,0.1)]"
      >
        <span className="flex size-12 flex-none items-center justify-center rounded-xl" style={{ background: tint }}>
          <NavIcon className="size-6">
            <g style={{ color: ink }}>{icon}</g>
          </NavIcon>
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2 font-semibold text-[17px]">
            {title}
            {note && (
              <span className="rounded-full bg-[#ECE4D6] px-2 py-0.5 font-semibold text-[12px] text-ink-2">{note}</span>
            )}
          </span>
          <span className="text-[14px] text-ink-2">{sub}</span>
        </span>
      </Link>
    </li>
  );
}

/** The member home: a greeting, the three things members come for, and the same news as the home page. */
export default async function MenuPage() {
  const me = await requireUser('/menu');
  const [news, events] = await Promise.all([listNews(4), listEvents()]);

  return (
    <div className="flex flex-col gap-10 py-6 md:py-8">
      <div className="flex flex-col gap-1 px-4 md:px-0">
        <h1 className="text-balance font-bold text-[28px] md:text-[34px]">สวัสดี {me.displayName || me.username}</h1>
        <p className="text-ink-body">วันนี้อยากลองอะไร</p>
      </div>

      <nav aria-label="ทางลัดของสมาชิก" className="px-4 md:px-0">
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Action
            href="/simulate/dindaeng-ratchathewi"
            title="จำลองภัย"
            sub="ลองฝนตกหนักในดินแดงหรือสยาม"
            icon={NAV_ICONS.sim}
            tint="#DCEBE6"
            ink="#1F6FB2"
          />
          <Action
            href="/report"
            title="แจ้งจุดเสี่ยง"
            sub="ปักหมุดจุดน้ำขังหรือจุดอันตราย"
            icon={NAV_ICONS.report}
            tint="#FCE9C8"
            ink="#8A5A12"
            note="เร็วๆ นี้"
          />
          <Action
            href="/reports/mine"
            title="รายงานของฉัน"
            sub="ติดตามสถานะจุดที่คุณแจ้ง"
            icon={NAV_ICONS.mine}
            tint="#E3ECF7"
            ink="#1F5B96"
            note="เร็วๆ นี้"
          />
        </ul>
      </nav>

      <LatestNews items={news} id="menu-news" />

      <section aria-labelledby="events-h" className="flex flex-col gap-4 px-4 md:px-0">
        <div className="flex items-end justify-between gap-4">
          <h2 id="events-h" className="font-bold text-[22px] md:text-[26px]">
            ภัยที่เคยเกิดจริง
          </h2>
          <Link
            href="/history"
            className="flex min-h-11 items-center gap-0.5 font-semibold text-[15px] text-primary no-underline hover:underline"
          >
            ดูทั้งหมด<span aria-hidden="true">›</span>
          </Link>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {events.map((e) => (
            <li key={e.title} className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
              <span aria-hidden="true" className="mt-2 size-2.5 flex-none rounded-full" style={{ background: e.dot }} />
              <div className="flex flex-col gap-1">
                <span className="text-[13px] text-ink-2">
                  {e.kind} · {e.year}
                </span>
                <span className="font-semibold leading-snug">{e.title}</span>
                <span className="text-[14px] text-ink-body">{e.desc}</span>
                <span className="text-[12px] text-ink-2">ที่มา: {e.source}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
