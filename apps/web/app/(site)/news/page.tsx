import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Reveal } from '../../_components/motion/Reveal';
import { TypeGroup, TypeText } from '../../_components/motion/TypeText';
import { CoverCredit, NewsStory, newsKind } from '../../_components/news/NewsBlocks';
import { NewsFilter } from '../../_components/news/NewsFilter';
import { PhotoCredit } from '../../_components/PhotoCredit';
import { listNews, type NewsItem, thaiDate } from '../../_lib/content';
import { photos } from '../../_lib/photos';

export const metadata: Metadata = {
  title: 'ข่าวสาร · จำลองภัย',
  description: 'ข่าวและเรื่องน่ารู้เกี่ยวกับภัยพิบัติ พร้อมไฮไลต์ประเด็นสำคัญ อ่านได้ทันทีโดยไม่ต้องสมัคร',
};

export const revalidate = 300;

const gutter = 'px-4 md:px-8 xl:px-12';

const YEARS = [
  { year: '2554', text: 'มหาอุทกภัย หลายเขตของกรุงเทพฯ น้ำท่วมขังนานหลายสัปดาห์', photo: photos.floodSandbag },
  { year: '2562', text: 'ฝุ่นคลุมเมืองในเดือนมีนาคม', photo: photos.haze },
  { year: '2568', text: 'แผ่นดินไหวจากเมียนมา คนอพยพออกจากอาคารทั่วเมือง', photo: photos.quakeEvacuate },
];

const AGENCIES = [
  { href: 'https://www.tmd.go.th', label: 'อากาศและแผ่นดินไหว: กรมอุตุนิยมวิทยา' },
  { href: 'https://www.disaster.go.th', label: 'ประกาศภัย: ปภ.' },
  { href: 'https://air4thai.pcd.go.th', label: 'ค่าฝุ่น: Air4Thai กรมควบคุมมลพิษ' },
];

const PHONES = [
  ['1784', 'สายด่วน ปภ. แจ้งสาธารณภัย'],
  ['199', 'ไฟไหม้ ดับเพลิง และกู้ภัย'],
  ['1669', 'เจ็บป่วยฉุกเฉิน'],
] as const;

/** The newest story: its picture to the edge of the screen, and its main points beside it. */
function Lead({ n }: { n: NewsItem }) {
  const points = n.article.points.slice(0, 3);
  return (
    <section aria-label="เรื่องเด่น" className="grid bg-[#171512] text-surface lg:grid-cols-[1.35fr_1fr]">
      <div className="relative min-h-[260px] md:min-h-[420px] lg:min-h-[560px]">
        {n.coverUrl && n.coverCredit && (
          <>
            <Image
              src={n.coverUrl}
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 58vw, 100vw"
              className="object-cover"
            />
            <CoverCredit n={n} className="absolute bottom-0 left-0 bg-[#171512] px-3 py-1 text-[#D9D2C4] text-[13px]" />
          </>
        )}
      </div>
      <TypeGroup className="flex flex-col justify-center gap-5 px-4 py-9 md:px-8 lg:px-12 lg:py-14">
        <p className="font-semibold text-[#FFCF70] text-[16px]">
          {newsKind(n)}, <time dateTime={n.publishedAt.toISOString()}>{thaiDate(n.publishedAt)}</time>
        </p>
        <h1 data-type="" className="text-balance font-bold text-[30px] leading-[1.3] md:text-[38px] xl:text-[46px]">
          {n.title}
        </h1>
        {points.length > 0 ? (
          <ul className="flex flex-col items-start gap-3 text-[18px]">
            {points.map((p) => (
              <li key={p.id} data-fade="">
                <Link href={`/news/${n.slug}#${p.id}`} className="jlp-mark no-underline hover:underline">
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p data-type="" className="text-[#E8E1D4] text-[18px]">
            {n.summary}
          </p>
        )}
        <Link
          href={`/news/${n.slug}`}
          className="flex min-h-12 items-center self-start rounded-lg bg-[#FFB547] px-6 font-bold text-[#1A1206] no-underline hover:bg-[#FFC76E] focus-visible:outline-accent"
        >
          อ่านเรื่องนี้
        </Link>
      </TypeGroup>
    </section>
  );
}

export default async function NewsPage() {
  const [lead, ...rest] = await listNews();
  return (
    <>
      {lead ? (
        <Lead n={lead} />
      ) : (
        <div className={`mx-auto w-full max-w-[1920px] py-12 ${gutter}`}>
          <h1 className="mb-4 font-bold text-[30px] md:text-[38px]">ข่าวสาร</h1>
          <p className="text-ink-body">ยังไม่มีข่าวในตอนนี้ หรือระบบดึงข่าวไม่ได้ชั่วคราว ลองกลับมาใหม่อีกครั้ง</p>
        </div>
      )}

      {rest.length > 0 && (
        <section
          aria-labelledby="all-h"
          className={`mx-auto flex w-full max-w-[1920px] flex-col gap-8 py-12 md:py-16 ${gutter}`}
        >
          <NewsFilter items={rest.map((n) => ({ key: n.slug, kind: newsKind(n), card: <NewsStory n={n} /> }))} />
        </section>
      )}

      <section aria-labelledby="years-h" className="flex flex-col gap-7 bg-primary-strong pt-12 text-surface md:pt-14">
        <div className={`mx-auto flex w-full max-w-[1920px] flex-wrap items-center justify-between gap-x-8 ${gutter}`}>
          <TypeText id="years-h" className="font-bold text-[26px] md:text-[32px]" text="เหตุการณ์จริงที่ควรจำ" inView />
          <Link href="/history" className="flex min-h-11 items-center font-semibold text-[#FFCF70]">
            ดูประวัติภัยทั้งหมด
          </Link>
        </div>
        <Reveal className="grid gap-1 md:grid-cols-[1.5fr_1fr_1fr]">
          {YEARS.map((y) => (
            <figure key={y.year} className="flex flex-col">
              <div className="relative h-[240px] md:h-[340px]">
                <Image
                  src={y.photo.src}
                  alt={y.photo.alt}
                  fill
                  sizes="(min-width: 768px) 45vw, 100vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="flex flex-col px-4 pt-4 pb-9 md:px-5 md:first:pl-8">
                <strong className="font-bold font-display text-[40px] leading-tight">{y.year}</strong>
                {y.text}
                <PhotoCredit photo={y.photo} className="w-fit text-[#CFE0DA] text-[13px]" />
              </figcaption>
            </figure>
          ))}
        </Reveal>
      </section>

      <section
        aria-labelledby="live-h"
        className={`mx-auto grid w-full max-w-[1920px] gap-x-18 gap-y-10 py-12 md:grid-cols-2 md:py-14 ${gutter}`}
      >
        <div className="flex flex-col gap-1">
          <h2 id="live-h" className="font-bold text-[26px]">
            เช็กสถานการณ์ตอนนี้
          </h2>
          <p className="text-ink-body">เว็บนี้ไม่ใช่ระบบเตือนภัย ถ้ามีเหตุให้ดูประกาศจากหน่วยงานโดยตรง</p>
          {AGENCIES.map((a) => (
            <a
              key={a.href}
              href={a.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 w-fit items-center font-semibold text-primary"
            >
              {a.label}
            </a>
          ))}
        </div>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-7 self-start">
          {PHONES.map(([no, what]) => (
            <div key={no} className="contents">
              <dt>
                <a
                  href={`tel:${no}`}
                  className="font-bold font-display text-[34px] text-alert no-underline hover:underline"
                >
                  {no}
                </a>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
