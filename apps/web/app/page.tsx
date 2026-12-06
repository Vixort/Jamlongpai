import Image from 'next/image';
import Link from 'next/link';
import { JoinRoom } from './_components/JoinRoom';
import { Reveal } from './_components/motion/Reveal';
import { TypeText } from './_components/motion/TypeText';
import { PhotoCredit } from './_components/PhotoCredit';
import { HeroHeader } from './_components/site/HeroHeader';
import { SiteFooter } from './_components/site/SiteFooter';
import { WaveDivider } from './_components/WaveDivider';
import { HazardArt, hazardStyle } from './_home/HazardArt';
import { Hero } from './_home/Hero';
import { PhotoBand, PhotoMosaic } from './_home/PhotoMosaic';
import { listFeaturedEvents } from './_lib/content';
import { eventPhoto, hazardPhoto, photos } from './_lib/photos';
import { lessons } from './(site)/learn/lessons';
import { featuredPlaces, hazards, placeHref, statusLabel } from './hazards';

/** The landing page for visitors who aren't signed in (signed-in visitors are sent to `/menu`).
 * Events come from the database, so the page is rebuilt at most every 5 minutes. */
export const revalidate = 300;

const badge = {
  ready: 'bg-[#DCEFE0] text-[#1E5A2E]',
  soon: 'bg-[#ECE4D6] text-ink-2',
  planned: 'bg-[#ECE4D6] text-ink-2',
} as const;

function PlaceChips() {
  return (
    <>
      <span className="mr-1.5 w-full font-semibold text-[15px] text-white md:w-auto">สถานที่ที่เราเตรียมโมเดลไว้:</span>
      {featuredPlaces.map((p) =>
        p.status === 'ready' ? (
          <a
            key={p.slug}
            href={placeHref(p)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 font-semibold text-[#0E1F1D] no-underline hover:bg-white"
          >
            {p.name}
            <span className="font-medium text-[#3E3932] text-sm">{p.hazard}</span>
          </a>
        ) : (
          <span
            key={p.slug}
            aria-disabled="true"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border-[#93AFA5] border-[1.5px] border-dashed bg-[rgba(14,31,29,0.88)] px-4 font-medium text-white"
          >
            {p.name}
            <span className="rounded-full bg-[#F0B45A] px-2 py-0.5 font-semibold text-[#1A1206] text-[13px]">
              {statusLabel[p.status]}
            </span>
          </span>
        ),
      )}
    </>
  );
}

/** Each step with a frame from our own simulator. */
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

export default async function Home() {
  const events = await listFeaturedEvents();
  return (
    <>
      <Hero header={<HeroHeader />} places={<PlaceChips />} />
      <div className="relative -mt-12 md:-mt-[72px]">
        <WaveDivider fill="var(--jlp-surface)" />
      </div>

      <main>
        <JoinRoom />
        <PhotoMosaic />

        <section aria-labelledby="hazards-h" className="bg-surface">
          <div className="mx-auto flex max-w-[1920px] flex-col gap-8 px-4 pt-4 pb-16 md:px-8 xl:px-12">
            <div className="flex flex-col gap-2">
              <TypeText
                id="hazards-h"
                className="text-balance font-bold text-[28px] md:text-[34px]"
                text="ลองจำลองภัยอะไรได้บ้าง"
                inView
              />
              <p className="max-w-[40em] text-ink-body">
                แต่ละภัยเลือกพื้นที่ที่เกิดขึ้นได้จริง ชี้หรือแตะการ์ดเพื่อดูสิ่งที่คุณจะได้เห็นในแบบจำลอง
              </p>
            </div>
            <Reveal as="ul" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
              {hazards.map((h) => {
                const st = hazardStyle[h.id];
                const photo = hazardPhoto[h.id];
                return (
                  <li
                    key={h.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface-muted transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(29,27,24,0.12)] motion-reduce:hover:translate-y-0"
                  >
                    <div
                      className="relative flex aspect-[4/3] items-center overflow-hidden border-line border-b"
                      style={{ background: st?.tint }}
                    >
                      {photo ? (
                        <>
                          <Image
                            src={photo.src}
                            alt={photo.alt}
                            fill
                            sizes="(min-width: 1280px) 20vw, (min-width: 640px) 33vw, 100vw"
                            className="object-cover transition-transform duration-700 group-hover:scale-[1.05] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                          />
                          <PhotoCredit
                            photo={photo}
                            className="absolute right-2 bottom-1.5 rounded bg-black/45 px-1.5 text-[11px] text-white/85"
                          />
                        </>
                      ) : (
                        <HazardArt id={h.id} />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-2.5 px-5 pt-4.5 pb-5">
                      <div className="flex items-center justify-between">
                        <span
                          aria-hidden="true"
                          className="flex size-9 items-center justify-center rounded-[10px]"
                          style={{ background: st?.tint }}
                        >
                          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              d={st?.icon}
                              fill="none"
                              stroke={st?.color}
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${badge[h.status]}`}>
                          {statusLabel[h.status]}
                        </span>
                      </div>
                      <h3 className="font-semibold text-[21px]">{h.name}</h3>
                      <p className="text-[15px] text-ink-body leading-relaxed">{h.desc}</p>
                      <p className="mt-auto text-ink-2 text-sm">พื้นที่: {h.place}</p>
                      {h.status === 'ready' && (
                        <a
                          href={h.href ?? '/simulate/dindaeng-ratchathewi'}
                          className="mt-1 flex min-h-11 items-center justify-center rounded-full bg-primary font-semibold text-white no-underline hover:bg-primary-strong"
                        >
                          {h.cta ?? 'ลองจำลองเลย'}
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </Reveal>
          </div>
        </section>

        <PhotoBand
          photo={photos.floodSandbag}
          line="ซ้อมในแบบจำลองวันนี้ รู้ว่าต้องทำอะไรเมื่อน้ำมาจริง"
          sub="สวมบทบาทคนในซอยย่านดินแดงในคืนที่ฝนตกหนัก ตัดสินใจทีละขั้นตอนตอนน้ำขึ้น แล้วดูว่าควรทำอะไร ตั้งแต่ตัดไฟจนถึงตอนน้ำลด"
          cta={{ href: '/practice/dindaeng-ratchathewi', label: 'เริ่มซ้อมรับมือน้ำท่วม' }}
        />
        <div className="bg-[#0E1F1D]">
          <WaveDivider fill="var(--jlp-paper)" />
        </div>
        <section
          aria-labelledby="how-h"
          className="mx-auto flex max-w-[1920px] flex-col gap-7 px-4 py-14 md:px-8 xl:px-12"
        >
          <TypeText
            id="how-h"
            className="text-balance font-bold text-[28px] md:text-[34px]"
            text="ใช้งานอย่างไร"
            inView
          />
          <Reveal as="ol" className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-6 md:gap-8">
            {steps.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-3">
                <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-line bg-[#0E1F1D]">
                  <Image src={s.img} alt={s.alt} fill sizes="(min-width: 900px) 33vw, 100vw" className="object-cover" />
                  <span className="absolute top-3 left-3 flex size-10 items-center justify-center rounded-full bg-accent font-bold font-mono text-[#1A1206]">
                    {i + 1}
                  </span>
                </div>
                <h3 className="font-semibold text-[22px]">{s.title}</h3>
                <p className="text-ink-body">{s.body}</p>
              </li>
            ))}
          </Reveal>
        </section>

        <WaveDivider fill="#1D1B18" />
        <section id="history" aria-labelledby="history-h" className="scroll-mt-4 bg-[#1D1B18] text-paper">
          <div className="mx-auto flex max-w-[1920px] flex-col gap-8 px-4 pt-12 pb-16 md:px-8 xl:px-12">
            <div className="flex flex-col gap-2">
              <TypeText
                id="history-h"
                className="text-balance font-bold text-[28px] text-white md:text-[34px]"
                text="กรุงเทพฯ เคยเจออะไรมาแล้วบ้าง"
                inView
              />
              <p className="text-[#CFC6B8]">
                เหตุการณ์จริงพร้อมแหล่งที่มา{' '}
                <Link href="/history" className="font-semibold text-[#FFCF70]">
                  ดูประวัติเหตุการณ์ทั้งหมด
                </Link>
              </p>
            </div>

            <div
              role="img"
              aria-label="เส้นเวลา พ.ศ. 2550 ถึง 2570: ไฟไหม้ 2552, น้ำท่วม 2554, แผ่นดินไหว 2568 และฝุ่นทุกปี"
              className="relative h-[92px]"
            >
              <div className="absolute inset-x-0 top-[46px] h-0.5 bg-[#4A433A]" />
              <span className="absolute top-[60px] left-0 font-mono text-[#A89F92] text-[12px]">2550</span>
              <span className="absolute top-[60px] right-0 font-mono text-[#A89F92] text-[12px]">2570</span>
              {events
                .filter((e) => e.hazard !== 'pm25')
                .map((e) => (
                  <div
                    key={e.year}
                    className="absolute top-0 flex -translate-x-1/2 flex-col items-center gap-1.5"
                    style={{ left: `${((Number(e.year) - 2550) / 20) * 100}%` }}
                  >
                    <span className="font-mono text-[12px] md:text-[15px]">{e.year}</span>
                    <span className="h-3.5 w-0.5" style={{ background: e.dot }} />
                    <span
                      className="size-3.5 rounded-full"
                      style={{ background: e.dot, outline: `4px solid ${e.dot}40` }}
                    />
                  </div>
                ))}
              <div className="absolute inset-x-0 top-20 border-[#8C857B] border-t-2 border-dashed" />
              <span className="absolute top-[60px] left-[36%] text-[#CFC6B8] text-[12px]">ฝุ่น PM2.5 กลับมาทุกฤดูหนาว</span>
            </div>

            <Reveal as="ul" className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4.5">
              {events.map((e) => {
                const photo = eventPhoto[e.hazard];
                return (
                  <li
                    key={e.title}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#3E3832] bg-[#27231E]"
                  >
                    {!photo && (
                      // No open-licence photo yet: a panel the same height keeps the row even.
                      <div
                        aria-hidden="true"
                        className="flex aspect-[16/10] items-center justify-center"
                        style={{ background: `linear-gradient(135deg, ${e.dot}66 0%, #27231E 75%)` }}
                      >
                        <span className="font-bold font-display text-[30px]" style={{ color: e.ink }}>
                          {e.kind}
                        </span>
                      </div>
                    )}
                    {photo && (
                      <div className="relative aspect-[16/10]">
                        <Image
                          src={photo.src}
                          alt={photo.alt}
                          fill
                          sizes="(min-width: 1100px) 25vw, (min-width: 600px) 50vw, 100vw"
                          className="object-cover"
                          style={{ objectPosition: photo.focus }}
                        />
                        <PhotoCredit
                          photo={photo}
                          className="absolute right-2 bottom-1.5 rounded bg-black/50 px-1.5 text-[11px] text-white/85"
                        />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col gap-2 px-5 pt-4.5 pb-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 font-semibold text-sm" style={{ color: e.ink }}>
                          <span aria-hidden="true" className="size-[9px] rounded-full" style={{ background: e.dot }} />
                          {e.kind}
                        </span>
                        <span className="font-mono text-[26px] text-white">{e.year}</span>
                      </div>
                      <h3 className="font-semibold text-[20px] text-white leading-snug">
                        <Link href={`/history/${e.slug}`} className="text-white no-underline hover:underline">
                          {e.title}
                        </Link>
                      </h3>
                      <p className="text-[#CFC6B8] text-[15px] leading-relaxed">{e.desc}</p>
                      <span className="mt-auto pt-1.5 text-[#A89F92] text-[13px]">ที่มา: {e.source}</span>
                    </div>
                  </li>
                );
              })}
            </Reveal>
          </div>
        </section>
        <div className="bg-[#1D1B18]">
          <WaveDivider fill="var(--jlp-paper)" />
        </div>

        <section
          id="learn"
          aria-labelledby="learn-h"
          className="mx-auto flex max-w-[1920px] scroll-mt-4 flex-wrap items-start gap-10 px-4 py-14 md:px-8 xl:px-12"
        >
          <div className="flex flex-[1_1_420px] flex-col gap-3">
            <TypeText
              id="learn-h"
              className="text-balance font-bold text-[28px] md:text-[34px]"
              text="บทเรียนสั้นๆ ก่อนลองจำลอง"
              inView
            />
            <p className="text-ink-body">อ่านจบใน 5 นาที เหมาะกับนักเรียน ครู และคนที่อยากเข้าใจภัยใกล้ตัว</p>
          </div>
          <Reveal as="ul" className="flex flex-[1_1_520px] flex-col border-line border-b">
            {lessons.map((l) => (
              <li key={l.title} className="flex items-center justify-between gap-4 border-line border-t py-4.5">
                {l.href ? (
                  <a href={l.href} className="font-semibold text-ink">
                    {l.title}
                  </a>
                ) : (
                  <span className="font-semibold">{l.title}</span>
                )}
                <span className="flex flex-none items-center gap-2 text-ink-2 text-[15px]">
                  {l.mins}
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold text-[13px] ${l.href ? 'bg-[#DCEFE0] text-[#1E5A2E]' : 'bg-[#ECE4D6]'}`}
                  >
                    {l.href ? 'อ่านได้แล้ว' : 'เร็วๆ นี้'}
                  </span>
                </span>
              </li>
            ))}
          </Reveal>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
