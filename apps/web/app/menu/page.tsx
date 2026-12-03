import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LatestNews } from '../_components/news/NewsBlocks';
import { PhotoCredit } from '../_components/PhotoCredit';
import { NAV_ICONS, NavIcon } from '../_components/site/nav';
import { SiteFooter } from '../_components/site/SiteFooter';
import { SiteHeader } from '../_components/site/SiteHeader';
import { HazardArt, hazardStyle } from '../_home/HazardArt';
import { Rail } from '../_home/Rail';
import { type Slide, Spotlight } from '../_home/Spotlight';
import { requireUser } from '../_lib/auth/session';
import { listEvents, listNews } from '../_lib/content';
import { photos, placePhoto } from '../_lib/photos';
import { lessons } from '../(site)/learn/lessons';
import { featuredPlaces, hazards, placeHref, statusLabel } from '../hazards';

const FIRST_SIM = '/simulate/dindaeng-ratchathewi';

/** Pictures rendered from our own simulator, for the spotlight slides. */
const placeImg: Record<string, string> = {
  'dindaeng-ratchathewi': '/home/sim-dindaeng.webp',
  'pathumwan-siam': '/home/sim-siam.webp',
};

const slides: Slide[] = [
  {
    kicker: 'จำลองน้ำท่วม · ดินแดง – ราชเทวี',
    title: 'ฝนหนัก 3 ชั่วโมง น้ำจะไปขังตรงไหนบ้าง',
    cta: 'ลองจำลองเลย',
    href: FIRST_SIM,
    img: placeImg['dindaeng-ratchathewi'],
    imgAlt: 'ภาพจากแบบจำลอง ย่านดินแดงแบบ 3 มิติ มีน้ำสีฟ้าขังตามถนน',
  },
  {
    kicker: 'จำลองน้ำท่วม · ปทุมวัน – สยาม',
    title: 'ย่านการค้ากลางเมือง ลองวางกระสอบทรายกั้นน้ำ',
    cta: 'เข้าไปดูเมือง',
    href: '/simulate/pathumwan-siam',
    img: placeImg['pathumwan-siam'],
    imgAlt: 'ภาพจากแบบจำลอง ย่านสยามแบบ 3 มิติ อาคารสูงและห้างใหญ่ มีน้ำขังตามถนน',
  },
  {
    kicker: 'ประวัติภัย · พ.ศ. 2554',
    title: 'มหาอุทกภัย 2554 น้ำท่วมกรุงเทพฯ นานหลายสัปดาห์',
    cta: 'อ่านเรื่องนี้',
    href: '/history',
    photo: photos.floodSandbag,
  },
  {
    kicker: 'ประวัติภัย · พ.ศ. 2568',
    title: 'แผ่นดินไหวจากเมียนมา รับรู้ได้ทั่วกรุงเทพฯ',
    cta: 'อ่านเรื่องนี้',
    href: '/history',
    photo: photos.quakeEvacuate,
  },
  {
    kicker: 'แจ้งจุดเสี่ยง',
    title: 'เห็นจุดน้ำขังใกล้บ้าน ปักหมุดบอกทุกคนได้',
    cta: 'แจ้งจุดเสี่ยง',
    href: '/report',
    img: '/home/sim-siam-2d.webp',
    imgAlt: 'แผนที่สองมิติจากแบบจำลอง แสดงบริเวณที่น้ำขังเป็นสีฟ้า',
  },
  {
    kicker: 'บทเรียนสั้น · 5 นาที',
    title: 'ทำไมกรุงเทพฯ น้ำท่วมง่าย ทั้งที่มีท่อระบายน้ำ',
    cta: 'เริ่มเรียน',
    href: '/learn',
    photo: photos.floodStreet,
  },
];

const steps = [
  ['เลือกพื้นที่', 'เลือกจากสถานที่ที่เราสร้างแบบจำลองเมือง 3 มิติไว้ให้ ระบบจะพาเข้าไปยังย่านนั้นทันที'],
  ['ตั้งค่าภัยแล้วกดเล่น', 'ปรับปริมาณฝน ระยะเวลา หรือวางคันกั้นน้ำ แล้วดูน้ำเคลื่อนตัวไปตามเวลา'],
  ['ดูผลและเข้าใจเหตุผล', 'ดูว่ามีตึก ถนน และโรงพยาบาลกี่แห่งได้รับผลกระทบ พร้อมคำอธิบายว่าทำไมถึงเป็นแบบนั้น'],
];

const badge = {
  ready: 'bg-[#DCEFE0] text-[#1E5A2E]',
  soon: 'bg-[#ECE4D6] text-ink-2',
  planned: 'bg-[#ECE4D6] text-ink-2',
} as const;

const card =
  'group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface no-underline text-ink transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(29,27,24,0.12)] motion-reduce:hover:translate-y-0';

function HazardIcon({ id, size = 24 }: { id: keyof typeof hazardStyle; size?: number }) {
  const st = hazardStyle[id];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={st?.icon} fill="none" stroke={st?.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** One shortcut: a rounded colour tile with an icon and a short label, like an app launcher. */
function Shortcut({
  href,
  label,
  tint,
  note,
  children,
}: {
  href: string;
  label: string;
  tint: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group flex flex-col items-center gap-2 rounded-2xl p-1.5 text-center text-ink no-underline"
      >
        <span
          className="relative flex size-13 items-center justify-center rounded-2xl sm:size-14 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none md:size-16"
          style={{ background: tint }}
        >
          {children}
          {note && (
            <span className="absolute -top-2 -right-2.5 whitespace-nowrap rounded-full bg-[#F0B45A] px-1.5 py-px font-semibold text-[#1A1206] text-[11px]">
              {note}
            </span>
          )}
        </span>
        <span className="font-semibold text-[13px] leading-tight sm:text-[14px] md:text-[15px]">{label}</span>
      </Link>
    </li>
  );
}

export const metadata: Metadata = { title: 'เมนูหลัก · จำลองภัย' };

/**
 * The member home (after signing in): a greeting, the featured stories, shortcuts and rails of
 * places, hazards, real events, lessons and news. Visitors who aren't signed in get the landing page
 * at `/` instead.
 */
export default async function MenuPage() {
  const me = await requireUser('/menu');
  const [news, events] = await Promise.all([listNews(4), listEvents()]);
  return (
    <>
      <SiteHeader />

      <main id="main" className="flex flex-col gap-8 pt-5 pb-16 md:gap-12 md:pt-7">
        <div className="mx-auto flex w-full max-w-[1920px] flex-wrap items-center justify-between gap-3 px-4 md:px-8 xl:px-12">
          <h1 className="text-balance font-bold text-[24px] md:text-[30px]">สวัสดี {me.displayName || me.username}</h1>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/reports/mine"
              className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 font-semibold text-[15px] text-ink no-underline hover:bg-white"
            >
              <NavIcon className="size-5">{NAV_ICONS.mine}</NavIcon>
              รายงานของฉัน
            </Link>
            <Link
              href="/account"
              className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 font-semibold text-[15px] text-ink no-underline hover:bg-white"
            >
              <NavIcon className="size-5">{NAV_ICONS.account}</NavIcon>
              บัญชีของฉัน
            </Link>
          </div>
        </div>

        <Spotlight slides={slides} />

        {/* The banner slot: what we most want visitors to do besides simulating. A band from edge to edge. */}
        <aside aria-label="แจ้งจุดเสี่ยง" className="bg-[#0E1F1D] text-white">
          <div className="mx-auto flex max-w-[1920px] flex-col gap-4 px-4 py-6 md:flex-row md:items-center md:justify-between md:px-8 xl:px-12">
            <div className="flex items-center gap-4">
              <span className="flex size-12 flex-none items-center justify-center rounded-xl bg-[#F0B45A] text-[#1A1206]">
                <NavIcon className="size-6">{NAV_ICONS.report}</NavIcon>
              </span>
              <div>
                <p className="font-bold text-[18px] md:text-[20px]">เห็นจุดน้ำขังหรือจุดเสี่ยงใกล้บ้าน?</p>
                <p className="text-[#CFE0DA] text-[15px]">ปักหมุดบนแผนที่ ให้คนในย่านเดียวกันรู้ทัน (สำหรับสมาชิก)</p>
              </div>
            </div>
            <Link
              href="/report"
              className="flex min-h-11 flex-none items-center justify-center rounded-full bg-white px-6 font-semibold text-[#0E1F1D] no-underline hover:bg-paper"
            >
              แจ้งจุดเสี่ยง
            </Link>
          </div>
        </aside>

        {/* Everything below shares the page gutters. */}
        <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-12 md:gap-14 md:px-8 xl:px-12">
          <nav aria-label="ทางลัด">
            <ul className="grid grid-cols-5 gap-x-0.5 gap-y-4 px-2 md:px-0 lg:grid-cols-10">
              {hazards.map((h) => (
                <Shortcut
                  key={h.id}
                  href={h.status === 'ready' ? (h.href ?? FIRST_SIM) : `#hz-${h.id}`}
                  label={h.name.replace('น้ำท่วมขังในเมือง', 'น้ำท่วม')}
                  tint={hazardStyle[h.id]?.tint ?? '#ECE4D6'}
                  note={h.status === 'ready' ? undefined : 'เร็วๆ นี้'}
                >
                  <HazardIcon id={h.id} size={28} />
                </Shortcut>
              ))}
              <Shortcut href="/report" label="แจ้งจุดเสี่ยง" tint="#FCE9C8">
                <NavIcon className="size-7 text-[#8A5A12]">{NAV_ICONS.report}</NavIcon>
              </Shortcut>
              <Shortcut href="/news" label="ข่าวสาร" tint="#E3ECF7">
                <NavIcon className="size-7 text-[#1F5B96]">{NAV_ICONS.news}</NavIcon>
              </Shortcut>
              <Shortcut href="/history" label="ประวัติภัย" tint="#EFE7DA">
                <NavIcon className="size-7 text-[#6B5434]">{NAV_ICONS.history}</NavIcon>
              </Shortcut>
              <Shortcut href="/learn" label="บทเรียน" tint="#DCEFE0">
                <NavIcon className="size-7 text-[#1E5A2E]">{NAV_ICONS.learn}</NavIcon>
              </Shortcut>
            </ul>
          </nav>

          <LatestNews items={news} />

          <Rail id="places" title="พื้นที่ที่จำลองได้" sub="แต่ละที่เราสร้างแบบจำลองเมือง 3 มิติไว้ให้แล้ว" more={{ href: FIRST_SIM }}>
            {featuredPlaces.map((p) => {
              const ready = p.status === 'ready';
              const photo = placePhoto[p.slug];
              const art = p.hazardId !== 'tsunami' ? p.hazardId : undefined;
              const body = (
                <>
                  <div
                    className="relative aspect-[16/10] overflow-hidden border-line border-b"
                    style={{ background: art ? hazardStyle[art]?.tint : '#DCEBF2' }}
                  >
                    {photo ? (
                      <Image
                        src={photo.src}
                        alt={photo.alt}
                        fill
                        style={{ objectPosition: photo.focus }}
                        sizes="(min-width: 1024px) 290px, (min-width: 768px) 45vw, 78vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none"
                      />
                    ) : art ? (
                      <div className="flex h-full items-center">
                        <HazardArt id={art} />
                      </div>
                    ) : (
                      <svg aria-hidden="true" viewBox="0 0 280 175" className="h-full w-full">
                        <path
                          d="M0 120c30-20 50-20 70 0s40 20 70 0 50-20 70 0 40 20 70 0"
                          fill="none"
                          stroke="#1F6FB2"
                          strokeWidth="3"
                        />
                        <path
                          d="M0 140c30-20 50-20 70 0s40 20 70 0 50-20 70 0 40 20 70 0V175H0z"
                          fill="#1F6FB2"
                          opacity=".25"
                        />
                      </svg>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 px-4 pt-3.5 pb-4">
                    <span
                      className={`self-start rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${badge[p.status]}`}
                    >
                      {p.hazard} · {statusLabel[p.status]}
                    </span>
                    <h3 className="font-semibold text-[19px]">{p.name}</h3>
                    <p className="text-[15px] text-ink-2">{p.area}</p>
                  </div>
                </>
              );
              return (
                <li key={p.slug} className="group/place relative">
                  {ready ? (
                    <Link href={placeHref(p)} className={card}>
                      {body}
                    </Link>
                  ) : (
                    <div aria-disabled="true" className={`${card} hover:translate-y-0 hover:shadow-none`}>
                      {body}
                    </div>
                  )}
                  {/* Outside the card's link so the credit can link to the photo's page. */}
                  {photo && (
                    <PhotoCredit
                      photo={photo}
                      className="absolute top-2 right-2 max-w-[calc(100%-1rem)] truncate rounded bg-black/50 px-1.5 text-[11px] text-white/90 transition-transform duration-200 group-hover/place:-translate-y-1 motion-reduce:group-hover/place:translate-y-0"
                    />
                  )}
                </li>
              );
            })}
          </Rail>

          <Rail id="hazards" title="ภัยในแบบจำลอง" sub="แต่ละภัยเลือกพื้นที่ที่เกิดขึ้นได้จริง" cols={3}>
            {hazards.map((h) => {
              const st = hazardStyle[h.id];
              return (
                <li key={h.id} id={`hz-${h.id}`} className="scroll-mt-36">
                  <div className={`${card} bg-surface-muted`}>
                    <div className="border-line border-b" style={{ background: st?.tint }}>
                      <HazardArt id={h.id} />
                    </div>
                    <div className="flex flex-1 flex-col gap-2 px-4 pt-3.5 pb-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-[18px]">{h.name}</h3>
                      </div>
                      <span
                        className={`self-start rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${badge[h.status]}`}
                      >
                        {statusLabel[h.status]}
                      </span>
                      <p className="text-[15px] text-ink-body leading-relaxed">{h.desc}</p>
                      <p className="mt-auto text-ink-2 text-sm">พื้นที่: {h.place}</p>
                      {h.status === 'ready' && (
                        <Link
                          href={h.href ?? FIRST_SIM}
                          className="mt-1 flex min-h-11 items-center justify-center rounded-full bg-primary font-semibold text-white no-underline hover:bg-primary-strong"
                        >
                          {h.cta ?? 'ลองจำลองเลย'}
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </Rail>

          <Rail id="history" title="ภัยที่เคยเกิดจริง" sub="รวบรวมจากหน่วยงานรัฐและฐานข้อมูลสากล" more={{ href: '/history' }}>
            {events.map((e) => (
              <li key={e.title}>
                <Link href="/history" className={card}>
                  <div className="flex flex-1 flex-col gap-2 px-4 pt-4 pb-4.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-semibold text-ink-body text-sm">
                        <span aria-hidden="true" className="size-[9px] rounded-full" style={{ background: e.dot }} />
                        {e.kind}
                      </span>
                      <span
                        className={
                          e.year === 'ทุกปี' ? 'font-display font-semibold text-lg' : 'font-mono text-[22px] text-ink'
                        }
                      >
                        {e.year}
                      </span>
                    </div>
                    <h3 className="font-semibold text-[18px] leading-snug">{e.title}</h3>
                    <p className="line-clamp-3 text-[15px] text-ink-body leading-relaxed">{e.desc}</p>
                    <span className="mt-auto pt-1 text-[13px] text-ink-2">ที่มา: {e.source}</span>
                  </div>
                </Link>
              </li>
            ))}
          </Rail>

          <Rail id="learn" title="บทเรียนสั้น" sub="อ่านจบใน 5 นาที ก่อนลองจำลอง" more={{ href: '/learn' }} cols={4}>
            {lessons.map((l) => (
              <li key={l.title}>
                <Link href={l.href ?? '/learn'} className={card}>
                  <div className="relative aspect-[16/9] overflow-hidden">
                    <Image
                      src={l.photo.src}
                      alt={l.photo.alt}
                      fill
                      sizes="(min-width: 1280px) 30vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 px-4 py-4.5">
                    <h3 className="font-semibold text-[17px] leading-snug">{l.title}</h3>
                    <span className="flex items-center gap-2 text-[14px] text-ink-2">
                      {l.mins}
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold text-[12px] ${l.href ? 'bg-[#DCEFE0] text-[#1E5A2E]' : 'bg-[#ECE4D6]'}`}
                      >
                        {l.href ? 'อ่านได้แล้ว' : 'เร็วๆ นี้'}
                      </span>
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </Rail>

          <section aria-labelledby="how-h" className="flex flex-col gap-6 px-4 md:px-0">
            <h2 id="how-h" className="text-balance font-bold text-[22px] md:text-[26px]">
              ใช้งานอย่างไร
            </h2>
            <ol className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-6">
              {steps.map(([title, body], i) => (
                <li key={title} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5">
                  <span className="font-mono text-[15px] text-primary">0{i + 1}</span>
                  <h3 className="font-semibold text-[19px]">{title}</h3>
                  <p className="text-[15px] text-ink-body">{body}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
