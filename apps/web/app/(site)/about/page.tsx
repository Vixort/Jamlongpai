import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Reveal } from '../../_components/motion/Reveal';
import { PhotoCredit } from '../../_components/PhotoCredit';
import { type Photo, photos } from '../../_lib/photos';
import { featuredPlaces } from '../../hazards';
import { FloodSoi } from './FloodSoi';

export const metadata: Metadata = {
  title: 'เกี่ยวกับโครงการ · จำลองภัย',
  description: 'จำลองภัยคือเว็บไซต์เพื่อการศึกษา ให้ลองเจอน้ำท่วม ไฟไหม้ หรือแผ่นดินไหวบนย่านจริงของไทย แล้วดูว่าควรทำอย่างไร',
};

const WRAP = 'mx-auto w-full max-w-[1920px] px-4 md:px-8 xl:px-12';
const H2 = 'text-balance font-bold font-display text-[30px] leading-tight md:text-[40px] xl:text-[46px]';
const CREDIT = 'rounded bg-black/65 px-1.5 text-[12px] text-white';
const MORE =
  'inline-flex min-h-11 items-center font-semibold text-primary underline-offset-[5px] hover:text-primary-strong';

/** The question a visitor brings, what the site does about it, and where. */
function Ask({ q, body, href, cta, pic }: { q: string; body: string; href: string; cta: string; pic: ReactNode }) {
  return (
    <article className="flex flex-col items-start gap-2.5">
      {pic}
      <h3 className="mt-2 text-balance font-bold font-display text-[24px] leading-snug">“{q}”</h3>
      <p className="text-ink-body">{body}</p>
      <Link href={href} className={MORE}>
        {cta}
      </Link>
    </article>
  );
}

function CardPhoto({ photo }: { photo: Photo }) {
  return (
    <figure className="relative aspect-[8/5] w-full overflow-hidden rounded-2xl">
      <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 30vw, 100vw" className="object-cover" />
      <PhotoCredit photo={photo} className={`absolute right-2.5 bottom-2.5 ${CREDIT}`} />
    </figure>
  );
}

/** A report as a letter, as the report pages draw it. */
function Letter() {
  return (
    <svg
      viewBox="0 0 480 300"
      role="img"
      aria-label="จดหมายแจ้งจุดเสี่ยงติดแสตมป์รูปท่อระบายน้ำ"
      className="block aspect-[8/5] w-full rounded-2xl bg-[#0E7C86]"
    >
      <g transform="rotate(-4 240 150)">
        <rect x="76" y="58" width="328" height="192" rx="8" fill="#CDE6E6" />
        <path d="M76 66 240 166 404 66" fill="none" stroke="#8FC3C5" strokeWidth="4" />
        <path
          d="M318 78h66v80h-66z"
          fill="#FBF8F2"
          stroke="#FBF8F2"
          strokeWidth="7"
          strokeDasharray="1 9"
          strokeLinecap="round"
        />
        <path d="M325 85h52v66h-52z" fill="#0B5960" />
        <path d="M334 106h34M334 116h34M334 126h34" stroke="#FBF8F2" strokeWidth="5" strokeLinecap="round" />
        <circle cx="302" cy="132" r="27" fill="none" stroke="#0B5960" strokeWidth="3" />
        <circle cx="302" cy="132" r="19" fill="none" stroke="#0B5960" strokeWidth="2" />
        <g fill="#0B5960" style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>
          <text x="104" y="196" fontSize="23">
            ท่อตัน หน้าปากซอย
          </text>
          <text x="104" y="226" fontSize="18" fontWeight="500">
            ถึง ทีมจำลองภัย
          </text>
        </g>
      </g>
    </svg>
  );
}

const FAQ = [
  {
    q: 'ข้อมูลเมืองมาจากไหน',
    a: 'ตึกและถนนมาจาก OpenStreetMap และ GISTDA ความสูงพื้นดินที่ดอยสุเทพและป่าตองมาจากดาวเทียม Copernicus ส่วนระดับพื้นในกรุงเทพฯ เป็นค่าประมาณอย่างง่าย',
  },
  {
    q: 'เว็บเก็บข้อมูลอะไรของฉันบ้าง',
    a: (
      <>
        รายงานบนแผนที่ไม่แสดงชื่อผู้แจ้ง และคุณลบบัญชีได้เองทุกเมื่อ อ่านทั้งหมดได้ที่{' '}
        <Link href="/privacy" className="text-white underline-offset-4">
          นโยบายความเป็นส่วนตัว
        </Link>
      </>
    ),
  },
];

const CALLS = [
  { n: '199', what: 'ไฟไหม้และกู้ภัย' },
  { n: '1669', what: 'เจ็บป่วยฉุกเฉิน' },
  { n: '1784', what: 'สายด่วน ปภ.' },
];

const SUMMARY = [
  { q: 'เว็บนี้คืออะไร', a: 'เว็บเพื่อการศึกษา ให้ลองเจอภัยพิบัติบนเมืองจริงของไทย' },
  { q: 'ทำอะไรได้บ้าง', a: 'จำลองภัย เล่นเกมซ้อมรับมือ อ่านเหตุการณ์จริง และแจ้งจุดเสี่ยง' },
  { q: 'ต้องสมัครสมาชิกไหม', a: 'ไม่ต้อง ยกเว้นตอนแจ้งจุดเสี่ยง' },
  { q: 'ใช้เตือนภัยได้ไหม', a: 'ไม่ได้ ผลเป็นค่าประมาณ เหตุจริงให้ฟังประกาศของหน่วยงาน' },
];

/** What the site is for, told so that someone new gets it in two minutes, with a summary at the end. */
export default function Page() {
  const sim = photos.placeDindaeng;
  return (
    <>
      <FloodSoi>
        <div className="flex flex-col items-start gap-4">
          <h1
            id="about-h"
            className="text-balance font-bold font-display text-[38px] leading-[1.22] md:text-[54px] xl:text-[66px]"
          >
            ลองเจอภัยพิบัติบนจอ ก่อนเจอของจริง
          </h1>
          <p className="max-w-[36em] text-[#2B3A35] text-[17px] md:text-[19px]">
            จำลองภัยคือเว็บไซต์เพื่อการศึกษา คุณเลือกย่านจริงในไทย ปล่อยน้ำท่วม ไฟไหม้ หรือแผ่นดินไหวลงไป แล้วดูว่าเกิดอะไรขึ้นและควรทำอย่างไร
          </p>
          <a
            href="#summary"
            className="inline-flex min-h-11 items-center font-semibold text-primary-strong underline-offset-[5px]"
          >
            มีเวลาน้อย ข้ามไปอ่านสรุป
          </a>
        </div>
      </FloodSoi>

      <section aria-labelledby="ask-h" className="bg-surface">
        <div className={`${WRAP} flex flex-col gap-10 py-14 md:py-20`}>
          <div className="flex flex-col gap-2">
            <h2 id="ask-h" className={H2}>
              เข้ามาหาคำตอบเรื่องอะไรได้บ้าง
            </h2>
            <p className="max-w-[40em] text-ink-body">
              ตัวจำลองทำงานแบบซอยข้างบน ให้คุณเห็นก่อนว่าจะเกิดอะไร แล้วค่อยบอกว่าควรทำอย่างไร
            </p>
          </div>

          <article className="flex flex-wrap items-center gap-x-10 gap-y-7">
            <div className="flex min-w-0 flex-[1_1_320px] flex-col items-start gap-3">
              <h3 className="text-balance font-bold font-display text-[25px] leading-snug md:text-[32px]">
                “ถ้าฝนตกหนัก แถวนี้จะท่วมตรงไหน”
              </h3>
              <p className="text-ink-body">
                เรานำเมืองจริง {featuredPlaces.length} แห่งมาสร้างเป็นโมเดล 3 มิติ ปรับฝน ลม หรือขนาดคลื่น แล้วกดเล่นดูได้ มีทั้งน้ำท่วม
                แผ่นดินไหว ไฟไหม้ ไฟป่า และสึนามิ
              </p>
              <Link
                href="/simulate/dindaeng-ratchathewi"
                className="inline-flex min-h-12 items-center rounded-[10px] bg-primary px-5.5 font-semibold text-white no-underline hover:bg-primary-strong"
              >
                เปิดตัวจำลอง
              </Link>
            </div>
            <div className="grid min-w-0 flex-[2.4_1_560px] gap-1.5 overflow-hidden rounded-2xl sm:grid-cols-2">
              <figure className="relative h-[230px] md:h-[340px] 2xl:h-[420px]">
                <Image
                  src={sim.src}
                  alt={sim.alt}
                  fill
                  sizes="(min-width: 1024px) 35vw, 100vw"
                  className="object-cover"
                />
                <figcaption className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-1.5">
                  <span className="rounded-lg bg-surface px-3 py-1 font-semibold text-[15px]">ย่านดินแดงของจริง</span>
                  <PhotoCredit photo={sim} className={CREDIT} />
                </figcaption>
              </figure>
              <figure className="relative h-[230px] md:h-[340px] 2xl:h-[420px]">
                <Image
                  src="/home/sim-dindaeng.webp"
                  alt="โมเดล 3 มิติของย่านดินแดง มีน้ำสีน้ำเงินไหลตามถนน"
                  fill
                  sizes="(min-width: 1024px) 35vw, 100vw"
                  className="object-cover"
                />
                <figcaption className="absolute bottom-3 left-3 rounded-lg bg-surface px-3 py-1 font-semibold text-[15px]">
                  ย่านเดียวกันตอนน้ำท่วม ในเว็บเรา
                </figcaption>
              </figure>
            </div>
          </article>

          <Reveal className="grid gap-x-7 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            <Ask
              q="ถ้าเกิดขึ้นจริง ฉันต้องทำอะไร"
              body="ซ้อมตัดสินใจผ่านเกมและเหตุการณ์สมมติ พลาดได้ไม่เป็นไร เล่นจบแล้วเก็บแสตมป์"
              href="/learn"
              cta="ไปเล่นเกม"
              pic={
                <Image
                  src="/games/rising.webp"
                  alt="ภาพจากเกมน้ำขึ้นบ้าน หลานพายายขึ้นบันไดขณะน้ำเริ่มเข้าบ้าน"
                  width={1200}
                  height={730}
                  sizes="(min-width: 1024px) 30vw, 100vw"
                  className="aspect-[8/5] w-full rounded-2xl object-cover"
                />
              }
            />
            <Ask
              q="เรื่องแบบนี้เคยเกิดที่ไหนมาแล้ว"
              body="อ่านข่าวและเหตุการณ์จริงในไทย พร้อมรูปและแหล่งที่มา ว่าเกิดอะไรขึ้นและเราเรียนรู้อะไรจากมัน"
              href="/history"
              cta="ดูประวัติภัย"
              pic={<CardPhoto photo={photos.floodBangkok2569} />}
            />
            <Ask
              q="เจอท่อตัน สายไฟห้อย บอกใครดี"
              body="ปักหมุดบนแผนที่กรุงเทพฯ ทีมงานตรวจแล้วส่งต่อหน่วยงานที่เกี่ยวข้อง เรื่องนี้ต้องสมัครสมาชิกก่อน"
              href="/report"
              cta="แจ้งจุดเสี่ยง"
              pic={<Letter />}
            />
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="trust-h" className="bg-primary-strong text-[#DCEBE6]">
        <div className="mx-auto flex max-w-[1920px] flex-wrap">
          <figure className="relative min-h-[300px] min-w-0 flex-[1_1_380px]">
            <Image
              src={photos.floodSandbag.src}
              alt={photos.floodSandbag.alt}
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
            />
            <PhotoCredit photo={photos.floodSandbag} className={`absolute bottom-3 left-3 ${CREDIT}`} />
          </figure>
          <div className="flex min-w-0 flex-[1.5_1_520px] flex-col gap-6 px-4 py-12 md:px-8 md:py-16 xl:px-12 xl:py-20">
            <h2 id="trust-h" className={`${H2} text-white`}>
              ใช้เพื่อเข้าใจภัย ไม่ใช่เพื่อเตือนภัย
            </h2>
            <p className="max-w-[40em]">
              ผลที่เห็นเป็นค่าประมาณจากข้อมูลเปิดและวิธีคำนวณแบบย่อ ถ้าเกิดเหตุจริง ให้ทำตามประกาศของหน่วยงาน หรือโทรเบอร์เหล่านี้
            </p>
            <ul className="flex flex-wrap gap-x-9 gap-y-3">
              {CALLS.map((c) => (
                <li key={c.n}>
                  <a href={`tel:${c.n}`} className="flex flex-col text-white no-underline hover:underline">
                    <span className="font-bold font-display text-[#FFB547] text-[46px] leading-[1.1]">{c.n}</span>
                    {c.what}
                  </a>
                </li>
              ))}
            </ul>
            <div className="border-[#3D6D66] border-b">
              {FAQ.map((f) => (
                <details key={f.q} className="group border-[#3D6D66] border-t">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-semibold text-white [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      className="size-5 flex-none transition-transform group-open:rotate-45 motion-reduce:transition-none"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    >
                      <path d="M10 4v12M4 10h12" />
                    </svg>
                  </summary>
                  <p className="max-w-[40em] pb-4.5">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="summary" aria-labelledby="sum-h" className="scroll-mt-28 bg-[#FFB547] text-[#1A1206]">
        <div className={`${WRAP} flex flex-col gap-9 py-14 md:py-20`}>
          <h2 id="sum-h" className="font-bold font-display text-[38px] leading-[1.22] md:text-[54px] xl:text-[66px]">
            สรุปทั้งหน้า
          </h2>
          <dl className="border-[#1A1206] border-b-2">
            {SUMMARY.map((s) => (
              <div key={s.q} className="flex flex-wrap gap-x-10 gap-y-0.5 border-[#1A1206] border-t-2 py-4.5">
                <dt className="flex-[1_1_260px] font-semibold text-[18px]">{s.q}</dt>
                <dd className="min-w-0 flex-[3_1_560px] font-display font-semibold text-[21px] leading-normal md:text-[26px] xl:text-[29px]">
                  {s.a}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <Link
              href="/simulate/dindaeng-ratchathewi"
              className="inline-flex min-h-14 items-center rounded-xl bg-[#1A1206] px-7 font-semibold text-[18px] text-white no-underline hover:bg-black"
            >
              เริ่มจากจำลองน้ำท่วม
            </Link>
            <Link
              href="/learn"
              className="inline-flex min-h-12 items-center font-semibold text-[#1A1206] text-[18px] underline-offset-[5px]"
            >
              หรือเล่นเกมก่อน
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
