import type { Metadata } from 'next';
import Link from 'next/link';
import { Reveal } from '../../../_components/motion/Reveal';
import { NamedStamp, Postbox, Postmark, ReportStamp, Route } from '../../../_components/reports/letter';
import { requireUser } from '../../../_lib/auth/session';
import {
  CATEGORIES,
  CATEGORY_IDS,
  STATUSES,
  STRIKES_TO_SUSPEND,
  type Status,
  SUSPEND_DAYS,
} from '../../../_lib/reports/labels';
import { listMyReports, photoUrl } from '../../../_lib/reports/queries';

export const metadata: Metadata = { title: 'รายงานของฉัน · จำลองภัย' };

type Report = Awaited<ReturnType<typeof listMyReports>>[number];

const GUTTER = 'mx-auto w-full max-w-[1920px] px-4 md:px-8 xl:px-12';
const TRAVELLING: Status[] = ['pending', 'verified', 'forwarded', 'merged'];
const ARRIVED: Status[] = ['resolved', 'rejected', 'spam'];

export default async function Page({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const me = await requireUser('/reports/mine');
  const { deleted } = await searchParams;
  const reports = await listMyReports(me.id);
  const asked = reports.filter((r) => r.status === 'needs_info');

  return (
    <>
      <section className="overflow-hidden bg-primary text-white">
        <div className={`${GUTTER} flex flex-wrap items-end justify-between gap-x-10 gap-y-2`}>
          <div className="flex flex-[1_1_340px] flex-col items-start gap-3.5 pt-10 pb-6 md:pb-12">
            <h1 className="font-bold text-[34px] leading-tight md:text-[46px] xl:text-[52px]">รายงานของฉัน</h1>
            <p className="max-w-[30em] text-[#E1EEEA] text-[18px]">
              {reports.length === 0
                ? 'ตู้จดหมายยังว่างอยู่ ฉบับแรกของคุณอาจช่วยให้คนทั้งซอยเดินทางปลอดภัยขึ้น'
                : `ส่งไปแล้ว ${reports.length} ฉบับ${asked.length ? ` มี ${asked.length} ฉบับที่ทีมงานรอคำตอบจากคุณ` : ''}`}
            </p>
            <Link
              href="/report"
              className="mt-1.5 flex min-h-12 items-center rounded-full bg-[#FFB547] px-6 font-semibold text-[#1A1206] no-underline hover:bg-[#FFC46B]"
            >
              เขียนแจ้งจุดใหม่
            </Link>
          </div>
          <Postbox flying className="block w-full min-w-[280px] max-w-[480px] flex-[0_1_480px]" />
        </div>
      </section>

      {deleted && (
        <p role="status" className="bg-primary-tint py-3 font-medium text-primary-strong">
          <span className={`${GUTTER} block`}>ลบรายงานแล้ว</span>
        </p>
      )}

      {reports.length === 0 ? (
        <Empty />
      ) : (
        <>
          <div className={`${GUTTER} flex flex-col gap-14 pt-11 pb-16`}>
            {asked.length > 0 && (
              <section aria-labelledby="ask" className="flex flex-col gap-[18px]">
                <h2 id="ask" className="font-bold text-[26px]">
                  ทีมงานเขียนมาถาม
                </h2>
                {asked.map((r) => (
                  <Question key={r.id} report={r} />
                ))}
              </section>
            )}
            <Envelopes
              title="กำลังเดินทาง"
              note="แก้ข้อความได้จนกว่าทีมงานจะตรวจ"
              reports={reports.filter((r) => TRAVELLING.includes(r.status))}
            />
            <Envelopes
              title="ถึงปลายทางแล้ว"
              note="เรื่องที่ปิดแล้ว เปิดอ่านย้อนหลังได้"
              reports={reports.filter((r) => ARRIVED.includes(r.status))}
            />
          </div>
          <HowItTravels />
        </>
      )}
    </>
  );
}

/** A letter from the team that needs an answer, with the report it is about. */
function Question({ report: r }: { report: Report }) {
  const href = `/reports/mine/${r.id}`;
  return (
    <div className="jlp-airmail rounded-md p-3 shadow-[0_10px_26px_rgba(29,27,24,0.14)]">
      <div className="flex flex-wrap items-center gap-x-12 gap-y-7 bg-[#FFFDF8] p-5 md:p-8">
        <div className="flex min-w-0 flex-[999_1_300px] flex-col items-start gap-3">
          <p className="text-[15px] text-ink-2">
            จากทีมงานจำลองภัย
            {r.reviewedAt &&
              ` · ${r.reviewedAt.toLocaleDateString('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' })}`}
          </p>
          <p className="max-w-[32em] whitespace-pre-line text-pretty break-words font-hand font-medium text-[20px] leading-[1.7] xl:text-[24px]">
            {r.moderatorNote ?? 'ทีมงานอยากรู้รายละเอียดเพิ่มอีกนิด'}
          </p>
          <Link
            href={href}
            aria-label={`ตอบจดหมาย เรื่อง${CATEGORIES[r.category].label}`}
            className="mt-1.5 flex min-h-12 items-center rounded-full bg-primary px-6 font-semibold text-white no-underline hover:bg-primary-strong"
          >
            ตอบจดหมาย
          </Link>
        </div>
        <Link
          href={href}
          className="flex min-w-0 max-w-[400px] flex-[1_1_290px] rotate-[1.5deg] items-start gap-4 rounded-md p-[18px] text-ink no-underline"
          style={{ background: CATEGORIES[r.category].tint }}
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-[14px] text-ink-body">ตอบเรื่องที่คุณแจ้ง</span>
            <span className="font-bold font-heading text-[20px] leading-[1.4]">{CATEGORIES[r.category].label}</span>
            <span className="line-clamp-2 break-words font-hand leading-[1.6]">{r.detail}</span>
          </span>
          <ReportStamp category={r.category} photo={r.photo && photoUrl(r.id, r.photo)} />
        </Link>
      </div>
    </div>
  );
}

function Envelopes({ title, note, reports }: { title: string; note: string; reports: Report[] }) {
  if (reports.length === 0) return null;
  return (
    <section className="flex flex-col gap-12">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
        <h2 className="font-bold text-[26px]">{title}</h2>
        <p className="text-ink-2">{note}</p>
      </div>
      <Reveal as="ul" className="grid grid-cols-[repeat(auto-fill,minmax(min(380px,100%),1fr))] gap-x-7 gap-y-[52px]">
        {reports.map((r) => (
          <li key={r.id} className="flex">
            <Envelope report={r} />
          </li>
        ))}
      </Reveal>
    </section>
  );
}

function Envelope({ report: r }: { report: Report }) {
  const kind = CATEGORIES[r.category];
  return (
    <Link href={`/reports/mine/${r.id}`} className="group relative flex min-w-0 flex-1 text-ink no-underline">
      {r.moderatorNote && (
        <span className="-top-8 absolute inset-x-[18px] h-[60px] rounded-t border border-line bg-[#FFFDF8] px-4 py-0.5 font-hand font-medium text-[15px] text-primary leading-[27px] transition-transform group-hover:-translate-y-1.5 motion-reduce:transition-none">
          ทีมงานเขียนตอบแล้ว
        </span>
      )}
      <span
        className="relative flex min-h-[286px] min-w-0 flex-1 flex-col gap-2 rounded-md px-5 pt-[18px] pb-5 shadow-[0_8px_20px_rgba(29,27,24,0.10)]"
        style={{ background: kind.tint }}
      >
        <span className="flex items-start justify-between gap-2.5">
          <span className="rounded-full bg-[#FFFDF8] px-3 py-0.5 font-semibold text-[14px]">
            {STATUSES[r.status].label}
          </span>
          <span className="flex items-start gap-1.5">
            <Postmark date={r.createdAt} ink={kind.ink} />
            <ReportStamp category={r.category} photo={r.photo && photoUrl(r.id, r.photo)} />
          </span>
        </span>
        <span className="font-bold font-heading text-[21px] leading-[1.4]">{kind.label}</span>
        <span className="line-clamp-2 break-words font-hand text-[17px] leading-[1.65]">{r.detail}</span>
        {r.confirmCount > 0 && <span className="text-[14px]">มีคนเจอเหมือนกัน {r.confirmCount} คน</span>}
        <Route status={r.status} category={r.category} />
      </span>
    </Link>
  );
}

const STEPS: [Status, string][] = [
  ['pending', 'ทีมงานยังไม่ได้เปิดอ่าน แก้ข้อความได้ คนอื่นยังไม่เห็น'],
  ['verified', 'ทีมงานเห็นว่าน่าจะมีปัญหาจริง จุดนี้ขึ้นบนแผนที่โดยไม่มีชื่อคุณ'],
  ['forwarded', 'เรื่องไปถึงหน่วยงานที่รับผิดชอบแล้ว'],
  ['resolved', 'หน่วยงานแก้ไขแล้ว หรือปัญหาหมดไปแล้ว'],
];
const OTHERS: [Status, string][] = [
  ['needs_info', 'ทีมงานมีคำถาม ตอบแล้วจดหมายจะกลับไปให้ทีมตรวจอีกครั้ง'],
  ['rejected', 'ทีมงานตรวจแล้วไม่พบ หรือข้อมูลไม่พอ ดูเหตุผลจากทีมงาน'],
  ['merged', 'มีคนแจ้งเรื่องเดียวกันไว้แล้ว ทีมงานติดตามต่อในรายงานเดิม'],
  ['spam', `บัญชีได้คำเตือน ครบ ${STRIKES_TO_SUSPEND} ครั้งจะแจ้งไม่ได้ ${SUSPEND_DAYS} วัน`],
];

function HowItTravels() {
  return (
    <section aria-labelledby="route" className="bg-[#CFE3DC]">
      <div className={`${GUTTER} flex flex-col gap-6 pt-12 pb-14`}>
        <h2 id="route" className="font-bold text-[26px]">
          จดหมายเดินทางอย่างไร
        </h2>
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-x-8 gap-y-6">
          {STEPS.map(([s, help]) => (
            <li key={s} className="flex flex-col gap-1 border-primary border-t-[3px] border-dashed pt-3.5">
              <strong className="font-heading text-[19px]">{STATUSES[s].label}</strong>
              <span>{help}</span>
            </li>
          ))}
        </ol>
        <details>
          <summary className="flex min-h-11 w-fit cursor-pointer items-center font-semibold text-primary-strong underline">
            ป้ายอื่นๆ ที่อาจเจอ
          </summary>
          <dl className="mt-2 grid gap-x-8 gap-y-3 md:grid-cols-2">
            {OTHERS.map(([s, help]) => (
              <div key={s}>
                <dt className="font-semibold">{STATUSES[s].label}</dt>
                <dd>{help}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </section>
  );
}

function Empty() {
  return (
    <div className={`${GUTTER} flex flex-col gap-7 pt-12 pb-[72px]`}>
      <div className="flex flex-col gap-1.5">
        <h2 className="font-bold text-[28px]">เลือกแสตมป์ แล้วเขียนฉบับแรก</h2>
        <p className="max-w-[44em] text-ink-body">
          เห็นอะไรใกล้บ้านที่น่าเป็นห่วง ปักหมุดบอกทีมงานได้ ทีมจะตรวจแล้วส่งต่อหน่วยงานที่เกี่ยวข้อง
        </p>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,140px)] gap-5 md:grid-cols-[repeat(auto-fill,154px)] md:gap-7">
        {CATEGORY_IDS.map((c) => (
          <li key={c}>
            <Link
              href={`/report?kind=${c}`}
              className="jlp-perf flex h-[182px] w-[140px] flex-col gap-1.5 p-3.5 text-ink no-underline transition-transform [--perf:#FFFDF8] hover:-rotate-2 motion-reduce:transition-none md:h-[196px] md:w-[154px]"
            >
              <NamedStamp category={c} large />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
