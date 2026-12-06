import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Reveal } from '../_components/motion/Reveal';
import { NewsCard } from '../_components/news/NewsBlocks';
import { PhotoCredit } from '../_components/PhotoCredit';
import { NAV_ICONS, NavIcon } from '../_components/site/nav';
import { SiteFooter } from '../_components/site/SiteFooter';
import { SiteHeader } from '../_components/site/SiteHeader';
import { hazardStyle } from '../_home/HazardArt';
import { Rail } from '../_home/Rail';
import { requireUser } from '../_lib/auth/session';
import { listFeaturedEvents, listNews } from '../_lib/content';
import { SCENES } from '../_lib/games';
import { eventPhoto, hazardPhoto, type Photo, photos, placePhoto } from '../_lib/photos';
import { CATEGORIES, STATUSES, type Status } from '../_lib/reports/labels';
import { listMyReports } from '../_lib/reports/queries';
import { CLAIMS } from '../(play)/learn/play/[game]/questions';
import type { Claim } from '../(play)/learn/play/[game]/RumorGame';
import { lessons } from '../(site)/learn/lessons';
import { featuredPlaces, hazards, placeHref, statusLabel } from '../hazards';
import { DailyClaim } from './DailyClaim';
import { GamePicks } from './GamePicks';
import { PhotoCard } from './PhotoCard';

export const metadata: Metadata = { title: 'เมนูหลัก · จำลองภัย' };

const FIRST_SIM = '/simulate/dindaeng-ratchathewi';

/** Page gutters; every band is full width and puts its content in this. */
const wrap = 'mx-auto w-full max-w-[1920px] px-4 md:px-8 xl:px-12';
const h2 = 'text-balance font-bold text-[24px] md:text-[30px]';

/** Cards scroll sideways on phones (the next one peeks in) and are a grid from `sm` up. */
const row =
  '-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden [&>li]:w-[82%] [&>li]:flex-none [&>li]:snap-start sm:[&>li]:w-auto';

/** The first three are the big cards. */
const hazardOrder = ['flood', 'fire', 'quake', 'wildfire', 'tsunami', 'pm25'];
const hazardCards = [...hazards].sort((a, b) => hazardOrder.indexOf(a.id) - hazardOrder.indexOf(b.id));

/** No open photo of a tsunami in Thailand yet: the bay we simulate stands in. */
const hazardPic = (id: string): Photo | undefined =>
  hazardPhoto[id] ?? (id === 'tsunami' ? photos.placePatong : undefined);

/** Other pictures than the hazard cards just above use. */
const historyPic: Partial<Record<string, Photo>> = {
  ...eventPhoto,
  flood: photos.floodShelter,
  quake: photos.quakeUsar,
  pm25: photos.smokeHills,
};

/** How four of the 3D drills begin, in the words of their own intros. */
const situations: { drill: string; text: string; photo: Photo }[] = [
  { drill: 'home-dindaeng', text: 'น้ำกำลังเข้าซอย คุณอยู่บ้านกับยายวัย 78 ที่เดินไม่คล่อง', photo: photos.placeDindaeng },
  { drill: 'office-siam-quake', text: 'คุณอยู่ชั้น 20 แล้วน้ำในแก้วก็เริ่มกระเพื่อม', photo: photos.quakeEvacuate },
  { drill: 'home-khlongtoei-fire', text: 'ตีสอง คุณได้กลิ่นควัน ลูกวัย 6 ขวบยังหลับอยู่', photo: photos.placeKhlongtoei },
  { drill: 'tourist-patong-tsunami', text: 'คุณนั่งอยู่ริมหาด มีข่าวแผ่นดินไหวใหญ่กลางทะเล', photo: photos.tsunamiAonang },
];

/** Lessons people can read now; the rest are listed on `/learn`. */
const written = lessons.filter((l) => l.href);

const steps = [
  {
    title: 'เลือกพื้นที่',
    body: 'เลือกย่านที่เราสร้างแบบจำลองเมืองไว้ ระบบพาเข้าไปยังย่านนั้นทันที',
    img: '/home/sim-siam-2d.webp',
    alt: 'แผนที่ 2 มิติของย่านปทุมวัน–สยามในตัวจำลอง',
  },
  {
    title: 'ตั้งค่าภัยแล้วกดเล่น',
    body: 'ปรับปริมาณฝน หรือวางคันกั้นน้ำ แล้วดูน้ำเคลื่อนตัวไปตามเวลา',
    img: '/home/sim-dindaeng.webp',
    alt: 'น้ำท่วมถนนและตึกย่านดินแดงในตัวจำลอง 3 มิติ',
  },
  {
    title: 'ดูผลและเข้าใจเหตุผล',
    body: 'ดูว่าตึก ถนน และโรงพยาบาลกี่แห่งได้รับผลกระทบ และทำไม',
    img: '/home/sim-siam.webp',
    alt: 'มุมสูงย่านสยามขณะน้ำท่วมในตัวจำลอง 3 มิติ',
  },
];

/** Only what the site really uses today (docs/data-licenses.md). */
const sources = [
  ['OpenStreetMap', 'ถนน คลอง และชื่อสถานที่'],
  ['GISTDA', 'รูปร่างและความสูงของอาคาร'],
  ['Copernicus DEM (ESA)', 'ความสูงพื้นดินของดอยสุเทพและป่าตอง'],
  ['OpenFreeMap', 'แผนที่ฐานในหน้าแจ้งจุดเสี่ยง'],
  ['Wikimedia Commons', 'รูปเหตุการณ์และสถานที่จริง พร้อมเครดิต'],
  ['รายงานจากประชาชน', 'ผ่านผู้ตรวจก่อนขึ้นแผนที่ทุกจุด'],
];

const phones = [
  ['199', 'ดับเพลิงและกู้ภัย'],
  ['1669', 'การแพทย์ฉุกเฉิน'],
  ['1555', 'กรุงเทพมหานคร'],
];

/** Counts days in Thailand, so the picks change at midnight there. */
const dayNumber = () => Math.floor((Date.now() + 7 * 3_600_000) / 86_400_000);

const today = () =>
  new Date().toLocaleDateString('th-TH', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Bangkok',
  });

/** One shortcut: a solid colour tile with a white icon, like an app launcher. */
function Shortcut({
  href,
  label,
  color,
  children,
}: {
  href: string;
  label: string;
  color?: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group flex flex-col items-center gap-2 rounded-2xl px-1 py-2 text-center text-white no-underline hover:bg-white/8 focus-visible:outline-accent"
      >
        <span
          className="flex size-13 items-center justify-center rounded-2xl ring-1 ring-white/15 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none md:size-15"
          style={{ background: color }}
        >
          {children}
        </span>
        <span className="font-semibold text-[13px] leading-tight md:text-[15px]">{label}</span>
      </Link>
    </li>
  );
}

/** How the member's own reports are doing, with the moderators' latest decision. */
async function MyReports({ userId }: { userId: string }) {
  const reports = await listMyReports(userId);
  const n = (...s: Status[]) => reports.filter((r) => s.includes(r.status)).length;
  const latest = reports
    .filter((r) => r.reviewedAt && r.status !== 'pending')
    .sort((a, b) => Number(b.reviewedAt) - Number(a.reviewedAt))[0];
  const boxes = [
    { label: 'รอตรวจ', value: n('pending', 'needs_info'), tone: 'bg-[#FCE9C8] text-[#7A4D0B]' },
    { label: 'ยืนยันแล้ว', value: n('verified', 'forwarded'), tone: 'bg-[#DCEFE0] text-[#1E5A2E]' },
    { label: 'แก้ไขแล้ว', value: n('resolved'), tone: 'bg-[#D8EFEC] text-[#155A52]' },
  ];
  return (
    <section
      aria-labelledby="mine-h"
      className="flex w-full flex-col gap-3.5 rounded-[20px] bg-surface p-5 text-ink shadow-[0_18px_40px_rgba(0,0,0,0.25)] lg:w-[400px]"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="mine-h" className="font-semibold text-[18px]">
          รายงานของฉัน
        </h2>
        <Link href="/reports/mine" className="font-semibold text-[14px] text-primary">
          ดูทั้งหมด ›
        </Link>
      </div>
      {reports.length ? (
        <>
          <dl className="grid grid-cols-3 gap-2">
            {boxes.map((b) => (
              <div key={b.label} className={`flex flex-col-reverse rounded-[12px] px-3 py-2 ${b.tone}`}>
                <dt className="text-[13px]">{b.label}</dt>
                <dd className="font-mono text-[26px] text-ink leading-tight">{b.value}</dd>
              </div>
            ))}
          </dl>
          {latest && (
            <Link
              href={`/reports/mine/${latest.id}`}
              className="rounded-[12px] bg-[#E3ECF7] px-3.5 py-2.5 text-[#1F4F86] text-[14px] leading-relaxed no-underline hover:underline"
            >
              ล่าสุด: “{CATEGORIES[latest.category].label}” {STATUSES[latest.status].label}
            </Link>
          )}
        </>
      ) : (
        <p className="text-[15px] text-ink-body">ยังไม่ได้แจ้งจุดเสี่ยง เห็นน้ำขังหรือสายไฟห้อยใกล้บ้าน ปักหมุดบอกทีมงานได้</p>
      )}
    </section>
  );
}

/**
 * The member home (after signing in): a greeting with the state of their reports, shortcuts, stories,
 * games, news, a rumour to judge, places, hazards, real events and drills. Each band has its own background, so the page has
 * rhythm instead of one long cream sheet. Visitors who aren't signed in get the landing page at `/`.
 */
export default async function MenuPage() {
  // The public content doesn't wait for the session check: both start at once.
  const content = Promise.all([listNews(3), listFeaturedEvents()]);
  const me = await requireUser('/menu');
  const [news, events] = await content;
  const day = dayNumber();
  return (
    <>
      <SiteHeader />

      <main id="main">
        <div className="relative isolate overflow-hidden bg-[#0A1E1C] text-white">
          <Image src={photos.skyline.src} alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
          <div className="absolute inset-0 -z-10 bg-[#0A1E1C]/80 lg:bg-transparent lg:bg-linear-to-r lg:from-[#0A1E1C]/95 lg:via-[#0A1E1C]/75 lg:to-[#0A1E1C]/15" />
          <div
            className={`${wrap} flex flex-col gap-8 pt-10 pb-12 lg:min-h-[440px] lg:flex-row lg:items-center lg:justify-between`}
          >
            <div className="flex flex-col items-start gap-4">
              <p className="font-semibold text-[#CFE0DA] text-[15px]">{today()}</p>
              <h1 className="text-balance font-bold text-[32px] leading-tight md:text-[44px]">
                สวัสดี {me.displayName || me.username}
                <br />
                วันนี้อยากเตรียมรับมือเรื่องไหน
              </h1>
              <p className="max-w-[36em] text-[#E4ECE9]">
                ลองจำลองภัยบนเมืองจริง ซ้อมตัดสินใจเมื่อเกิดเหตุ หรือแจ้งจุดเสี่ยงใกล้บ้านให้ทีมงานตรวจและส่งต่อหน่วยงาน
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href={FIRST_SIM}
                  className="flex min-h-12 items-center rounded-full bg-[#FFB547] px-6 font-bold text-[#1A1206] text-[16px] no-underline hover:bg-[#FFC670]"
                >
                  จำลองน้ำท่วม
                </Link>
                <Link
                  href="/report"
                  className="flex min-h-12 items-center rounded-full border-[1.5px] border-white/60 px-6 font-semibold text-[16px] text-white no-underline hover:bg-white/10"
                >
                  แจ้งจุดเสี่ยง
                </Link>
              </div>
            </div>
            <MyReports userId={me.id} />
          </div>
          <PhotoCredit
            photo={photos.skyline}
            className="absolute right-3 bottom-2 rounded-md bg-black/55 px-2 py-0.5 text-[11px] text-white"
          />
        </div>

        <nav aria-label="ทางลัด" className="bg-[#12302C]">
          <ul className={`${wrap} grid grid-cols-5 gap-x-1 gap-y-3 py-5 lg:grid-cols-10`}>
            {hazards.map((h) => (
              <Shortcut
                key={h.id}
                href={h.href ?? FIRST_SIM}
                label={h.name.replace('น้ำท่วมขังในเมือง', 'น้ำท่วม')}
                color={hazardStyle[h.id]?.color}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7">
                  <path
                    d={hazardStyle[h.id]?.icon}
                    fill="none"
                    stroke="#fff"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Shortcut>
            ))}
            <Shortcut href="/report" label="แจ้งจุดเสี่ยง" color="#9A5B0B">
              <NavIcon className="size-7">{NAV_ICONS.report}</NavIcon>
            </Shortcut>
            <Shortcut href="/news" label="ข่าวสาร" color="#1F5B96">
              <NavIcon className="size-7">{NAV_ICONS.news}</NavIcon>
            </Shortcut>
            <Shortcut href="/history" label="ประวัติภัย" color="#6B5434">
              <NavIcon className="size-7">{NAV_ICONS.history}</NavIcon>
            </Shortcut>
            <Shortcut href="/learn" label="เล่นเกม" color="#2F7D4A">
              <NavIcon className="size-7">
                <path d="M7 7h10a5 5 0 0 1 5 5v2.500a3 3 0 0 1-5.400 1.800L15.500 15h-7l-1.100 1.300A3 3 0 0 1 2 14.500V12a5 5 0 0 1 5-5ZM8 9.500v3M6.500 11h3M15 11h.01M17.500 11h.01" />
              </NavIcon>
            </Shortcut>
          </ul>
        </nav>

        <section aria-labelledby="feat-h" className={`${wrap} pt-10 md:pt-12`}>
          <h2 id="feat-h" className="sr-only">
            เรื่องเด่น
          </h2>
          <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr] lg:grid-rows-2 lg:gap-6">
            <PhotoCard
              big
              href={FIRST_SIM}
              title="ฝนหนัก 3 ชั่วโมง น้ำจะไปขังตรงไหนบ้าง"
              img={{ src: '/home/sim-dindaeng.webp', alt: 'ภาพจากแบบจำลอง ย่านดินแดงแบบ 3 มิติ มีน้ำขังตามถนน' }}
              sizes="(min-width: 1024px) 60vw, 100vw"
              kicker={<span className="font-semibold text-[#E4DCCD] text-[14px]">จำลองน้ำท่วม · ดินแดง – ราชเทวี</span>}
              cta="ลองจำลองเลย"
              className="min-h-[320px] lg:row-span-2 lg:min-h-[460px]"
            />
            <PhotoCard
              href="/history/great-flood-2554"
              title="มหาอุทกภัย 2554 น้ำท่วมกรุงเทพฯ นานหลายสัปดาห์"
              photo={photos.floodSandbag}
              sizes="(min-width: 1024px) 40vw, 100vw"
              kicker={<span className="font-semibold text-[#E4DCCD] text-[14px]">ประวัติภัย · 2554</span>}
              className="min-h-[218px]"
            />
            <PhotoCard
              href="/history/myanmar-quake-2568"
              title="แผ่นดินไหวจากเมียนมา รับรู้ได้ทั่วกรุงเทพฯ"
              photo={photos.quakeEvacuate}
              sizes="(min-width: 1024px) 40vw, 100vw"
              kicker={<span className="font-semibold text-[#E4DCCD] text-[14px]">ประวัติภัย · 2568</span>}
              className="min-h-[218px]"
            />
          </div>
        </section>

        <GamePicks day={day} />

        {news.length > 0 && (
          <section
            id="news"
            aria-labelledby="news-h"
            className={`${wrap} flex scroll-mt-32 flex-col gap-5 pt-12 md:pt-14`}
          >
            <div className="flex items-end justify-between gap-4">
              <h2 id="news-h" className={h2}>
                ข่าวล่าสุด
              </h2>
              <Link
                href="/news"
                className="flex min-h-11 flex-none items-center font-semibold text-[15px] text-primary"
              >
                ข่าวทั้งหมด ›
              </Link>
            </div>
            <Reveal as="ul" className={`${row} sm:grid-cols-2 lg:grid-cols-3 lg:gap-6`}>
              {news.map((n) => (
                <li key={n.slug}>
                  <NewsCard n={n} />
                </li>
              ))}
            </Reveal>
          </section>
        )}

        <div className="mt-14 md:mt-16">
          <DailyClaim claim={CLAIMS[day % CLAIMS.length] as Claim} count={CLAIMS.length} />
        </div>

        <section id="places" aria-labelledby="places-h" className="scroll-mt-28 border-line border-b bg-surface">
          <div className={`${wrap} flex flex-col gap-5 py-12 md:py-14`}>
            <div className="flex flex-col gap-1">
              <h2 id="places-h" className={h2}>
                พื้นที่ที่จำลองได้
              </h2>
              <p className="text-ink-2 text-[16px]">
                {featuredPlaces.length} พื้นที่จริง สร้างจากแผนที่ OpenStreetMap และข้อมูลอาคารของ GISTDA
              </p>
            </div>
            <Reveal as="ul" className={`${row} sm:grid-cols-2 lg:grid-cols-3 lg:gap-5`}>
              {featuredPlaces.map((p) => (
                <li key={p.slug}>
                  <PhotoCard
                    href={placeHref(p)}
                    title={p.name}
                    photo={placePhoto[p.slug]}
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="min-h-[230px] md:min-h-[280px]"
                    kicker={
                      <span className="rounded-full bg-[#DCEFE0] px-2.5 font-semibold text-[#1E5A2E] text-[13px] [text-shadow:none]">
                        {p.hazard} · {statusLabel[p.status]}
                      </span>
                    }
                  >
                    <p className="text-[#E4DCCD] text-[15px]">{p.area}</p>
                  </PhotoCard>
                </li>
              ))}
            </Reveal>
          </div>
        </section>

        <section id="hazards" aria-labelledby="hazards-h" className="scroll-mt-28 bg-[#171512] text-surface">
          <div className={`${wrap} flex flex-col gap-6 py-14 md:py-16`}>
            <div className="flex flex-col gap-1">
              <h2 id="hazards-h" className={h2}>
                ภัยในแบบจำลอง
              </h2>
              <p className="text-[#B8AE9D] text-[16px]">แต่ละภัยเลือกพื้นที่ที่เกิดขึ้นได้จริง</p>
            </div>
            <Reveal as="ul" className={`${row} sm:grid-cols-2 lg:grid-cols-3 lg:gap-5`}>
              {hazardCards.map((h, i) => (
                <li key={h.id} id={`hz-${h.id}`} className="scroll-mt-32">
                  <PhotoCard
                    href={h.href ?? FIRST_SIM}
                    title={h.name}
                    photo={hazardPic(h.id)}
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    cta={h.cta ?? 'ลองจำลองเลย'}
                    className={`ring-1 ring-white/10 ${i < 3 ? 'min-h-[320px] md:min-h-[400px]' : 'min-h-[320px]'}`}
                  >
                    <p className="text-[#E4DCCD] text-[15px] leading-relaxed">{h.desc}</p>
                  </PhotoCard>
                </li>
              ))}
            </Reveal>
          </div>
        </section>

        <section id="history" aria-labelledby="history-h" className="scroll-mt-28">
          <div className={`${wrap} grid gap-8 py-14 md:py-16 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-12`}>
            <div className="flex flex-col items-start gap-3.5">
              <h2 id="history-h" className={h2}>
                ภัยที่เคยเกิดขึ้นจริงในไทย
              </h2>
              <p className="text-ink-body">แต่ละเรื่องระบุแหล่งที่มาไว้ อ่านแล้วลองจำลองภัยแบบเดียวกันเพื่อเข้าใจว่าเกิดขึ้นได้อย่างไร</p>
              <Link
                href="/history"
                className="mt-1 flex min-h-11 items-center rounded-full bg-ink px-5 font-semibold text-[15px] text-white no-underline hover:bg-ink-body"
              >
                ดูประวัติภัยทั้งหมด
              </Link>
            </div>
            <Reveal as="ol" className={`${row} min-w-0 xl:grid-cols-2`}>
              {events.map((e) => {
                const photo = historyPic[e.hazard];
                return (
                  <li
                    key={e.title}
                    className="flex flex-col overflow-hidden rounded-[18px] border border-line bg-surface sm:flex-row"
                  >
                    <div
                      className="relative h-44 flex-none sm:h-auto sm:min-h-[190px] sm:w-[210px]"
                      style={{ background: `${e.dot}40` }}
                    >
                      {photo && (
                        <Image
                          src={photo.src}
                          alt={photo.alt}
                          fill
                          sizes="(min-width: 640px) 210px, 100vw"
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-5 py-4">
                      <p className="flex items-center gap-2 font-semibold text-[15px] text-ink-body">
                        <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: e.dot }} />
                        {e.year} · {e.kind}
                      </p>
                      <h3 className="font-semibold text-[19px] leading-snug">
                        <Link href={`/history/${e.slug}`} className="text-ink no-underline hover:underline">
                          {e.title}
                        </Link>
                      </h3>
                      <p className="text-[15px] text-ink-body leading-relaxed">{e.desc}</p>
                      <p className="mt-auto pt-1 text-[13px] text-ink-2">
                        ที่มา: {e.source}
                        {photo && (
                          <>
                            <br />
                            <PhotoCredit photo={photo} className="text-ink-2" />
                          </>
                        )}
                      </p>
                    </div>
                  </li>
                );
              })}
            </Reveal>
          </div>
        </section>

        <div className="border-line border-t bg-surface">
          <div className="mx-auto w-full max-w-[1920px] py-12 md:px-8 md:py-14 xl:px-12">
            <Rail
              id="learn"
              title="ถ้าเป็นคุณ จะทำอย่างไร"
              sub="ซ้อมตัดสินใจทีละขั้นในเมืองจำลอง 3 มิติ"
              more={{ href: '/learn#scenes' }}
              cols={4}
            >
              {situations.map((s) => {
                const scene = SCENES.find((x) => x.id === s.drill);
                return (
                  scene && (
                    <li key={s.drill}>
                      <PhotoCard
                        href={scene.href}
                        title={s.text}
                        photo={s.photo}
                        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 46vw, 78vw"
                        cta="เริ่มซ้อม"
                        className="min-h-[380px] md:min-h-[440px]"
                      />
                    </li>
                  )
                );
              })}
            </Rail>
            {written.map((l) => (
              <div key={l.title} className="mt-8 flex items-center gap-4 px-4 md:gap-6 md:px-0">
                <div className="relative aspect-[3/2] w-[120px] flex-none overflow-hidden rounded-[10px] md:w-[210px]">
                  <Image
                    src={l.photo.src}
                    alt={l.photo.alt}
                    fill
                    sizes="210px"
                    className="object-cover"
                    style={{ objectPosition: l.photo.focus }}
                  />
                </div>
                <div className="flex flex-col items-start">
                  <h3 className="text-pretty font-semibold text-[18px] leading-[1.4] md:text-[22px]">{l.title}</h3>
                  <Link href={l.href ?? '/learn'} className="flex min-h-11 items-center font-semibold text-primary">
                    อ่านบทเรียน {l.mins}
                  </Link>
                  <PhotoCredit photo={l.photo} className="text-[11px] text-ink-2" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <section aria-labelledby="how-h" className="bg-primary text-surface">
          <div className={`${wrap} flex flex-col gap-7 py-14 md:py-16`}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 id="how-h" className={h2}>
                ใช้งานอย่างไร
              </h2>
              <Link
                href={FIRST_SIM}
                className="flex min-h-11 items-center rounded-full bg-[#FFB547] px-5 font-bold text-[#1A1206] text-[16px] no-underline hover:bg-[#FFC670]"
              >
                เริ่มจำลองเลย
              </Link>
            </div>
            <Reveal as="ol" className={`${row} sm:grid-cols-3 md:gap-7`}>
              {steps.map((s, i) => (
                <li key={s.title} className="flex flex-col gap-2">
                  <div className="relative mb-2 aspect-[16/9] overflow-hidden rounded-2xl">
                    <Image
                      src={s.img}
                      alt={s.alt}
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                  <h3 className="font-semibold text-[21px]">
                    {i + 1}. {s.title}
                  </h3>
                  <p className="text-[#D4E6E0] text-[16px] leading-relaxed">{s.body}</p>
                </li>
              ))}
            </Reveal>
          </div>
        </section>

        <section aria-labelledby="src-h">
          <div className={`${wrap} grid gap-7 py-12 md:py-14 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-12`}>
            <div className="flex flex-col items-start gap-3">
              <h2 id="src-h" className={h2}>
                ข้อมูลมาจากไหน
              </h2>
              <p className="text-ink-body">ผลจำลองเป็นค่าประมาณเพื่อการเรียนรู้ ไม่ใช่การพยากรณ์</p>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {sources.map(([name, use]) => (
                <div key={name} className="rounded-[14px] border border-line bg-surface px-4.5 py-3.5">
                  <dt className="font-semibold text-[16px]">{name}</dt>
                  <dd className="text-[14px] text-ink-2">{use}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="sos-h" className="relative isolate overflow-hidden bg-[#6E180A] text-white">
          <Image src={photos.floodShelter.src} alt="" fill sizes="100vw" className="-z-20 object-cover" />
          <div className="absolute inset-0 -z-10 bg-[#6E180A]/88" />
          <div className={`${wrap} grid items-center gap-7 pt-11 pb-14 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-12`}>
            <div className="flex flex-col gap-2">
              <h2 id="sos-h" className={h2}>
                เกิดเหตุจริง โทรเลย
              </h2>
              <p className="text-[#FBE4DC] text-[16px]">
                เว็บนี้ใช้ฝึกและเตรียมตัว ไม่ใช่ช่องทางขอความช่วยเหลือ ทำตามประกาศของ ปภ. และหน่วยงานในพื้นที่
              </p>
            </div>
            <Reveal as="ul" className="grid gap-3 sm:grid-cols-3">
              {phones.map(([no, who]) => (
                <li key={no}>
                  <a
                    href={`tel:${no}`}
                    className="flex items-center justify-between gap-3 rounded-[18px] border border-white/25 bg-white/10 px-5 py-3 text-white no-underline hover:bg-white/20 sm:flex-col sm:items-start sm:gap-0 sm:py-4"
                  >
                    <span className="font-mono text-[34px] leading-tight md:text-[40px]">{no}</span>
                    <span className="text-[15px]">{who}</span>
                  </a>
                </li>
              ))}
            </Reveal>
          </div>
          <PhotoCredit
            photo={photos.floodShelter}
            className="absolute right-3 bottom-2 rounded-md bg-black/50 px-2 py-0.5 text-[11px] text-white"
          />
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
