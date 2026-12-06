import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Reveal } from '../../_components/motion/Reveal';
import { PhotoCredit } from '../../_components/PhotoCredit';
import { type Photo, photos } from '../../_lib/photos';
import { LEVEL, type Level, PM25_BANDS, pmBand } from '../../_lib/weather/levels';
import { getToday, type Risk, type SourceRow } from '../../_lib/weather/today';
import { HourlyStrip } from './HourlyStrip';
import { WeatherMapPanel } from './WeatherMapPanel';

export const metadata: Metadata = {
  title: 'สภาพอากาศวันนี้ · จำลองภัย',
  description: 'ฝน น้ำขัง ฝุ่น PM2.5 และความร้อนในกรุงเทพฯ ตอนนี้ จากกรมอุตุนิยมวิทยา ThaiWater และกรมควบคุมมลพิษ พร้อมสิ่งที่ควรทำ',
};

// Rebuilt at most every 10 minutes and served from the CDN in between, so a burst of visitors costs one
// render, not one per visit. Each source is also kept in memory for 10–20 minutes (see _lib/weather/cache.ts).
export const revalidate = 600;

const TZ = 'Asia/Bangkok';
const dayLong = (d: Date) =>
  d.toLocaleDateString('th-TH', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const clock = (ms: number | null) =>
  ms == null
    ? '–'
    : `${new Date(ms).toLocaleTimeString('th-TH', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })} น.`;
const localClock = (iso: string) => `${iso.slice(11, 16)} น.`;

export default async function WeatherPage() {
  const t = await getToday();
  const now = t.now;
  const warning = t.warnings[0];
  const watch: [string, Risk][] = [
    ['ฝนและน้ำขัง', t.risks.rain],
    ['ฝุ่น PM2.5', t.risks.pm],
    ['ความร้อนและแดด', t.risks.heat],
  ];

  return (
    <article className="flex flex-col">
      {warning && (
        <div className="bg-alert text-white">
          <div className="mx-auto flex max-w-[1920px] flex-wrap items-center gap-x-5 gap-y-1 px-4 py-3 md:px-8 xl:px-12">
            <WarnIcon />
            <p className="flex-[1_1_420px] font-semibold">
              ประกาศกรมอุตุนิยมวิทยา{warning.no && ` ฉบับที่ ${warning.no}`}: {warning.title}
            </p>
            <span className="text-[14px] text-white/90">ออก {localClock(warning.at)}</span>
            <a href="#warning" className="flex min-h-11 items-center font-semibold text-white underline">
              อ่านประกาศฉบับเต็ม
            </a>
          </div>
        </div>
      )}

      {/* Now */}
      <header className="relative isolate overflow-hidden bg-[#1D1B18] text-white">
        <Image
          src={photos.skyline.src}
          alt={photos.skyline.alt}
          fill
          priority
          sizes="100vw"
          className="-z-10 object-cover opacity-55"
        />
        <div className="-z-10 absolute inset-0 bg-[rgba(10,20,18,0.4)]" />
        <div className="mx-auto flex min-h-[560px] max-w-[1920px] flex-wrap items-end gap-10 px-4 pt-20 pb-14 md:px-8 xl:px-12">
          <div className="min-w-0 flex-[1_1_560px]">
            <p className="text-[17px] text-white/90">
              กรุงเทพฯ · {dayLong(new Date())}
              {now && ` · ข้อมูลเวลา ${localClock(now.time)}`}
            </p>
            {now ? (
              <div className="mt-2 flex flex-wrap items-end gap-x-7 gap-y-2">
                <span className="font-display font-semibold text-[112px] leading-none md:text-[168px]">
                  {Math.round(now.temp)}°
                </span>
                <div className="pb-4 md:pb-6">
                  {now.sky && (
                    <p className="font-display font-semibold text-[26px] leading-snug md:text-[32px]">{now.sky}</p>
                  )}
                  <p className="mt-1 text-[17px] text-white/90">
                    {[
                      now.feels != null && `รู้สึกเหมือน ${Math.round(now.feels)}°`,
                      now.humidity != null && `ความชื้น ${Math.round(now.humidity)}%`,
                      now.windKmh != null && `ลม ${windDir(now.windDeg)} ${Math.round(now.windKmh)} กม./ชม.`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-[20px]">ยังดึงข้อมูลอากาศตอนนี้ไม่ได้ ลองใหม่ในอีกสักครู่</p>
            )}
            <h1 className="mt-6 max-w-[20em] text-balance font-bold text-[32px] leading-snug md:text-[44px]">
              {t.headline}
            </h1>
          </div>

          <div className="flex flex-[0_1_420px] flex-col rounded-2xl bg-surface/95 p-6 text-ink">
            <p className="mb-2 font-display font-semibold text-[20px]">วันนี้ต้องระวัง</p>
            {watch.map(([name, r], i) => (
              <div key={name} className={`flex items-center gap-3.5 py-3 ${i < 2 ? 'border-line border-b' : ''}`}>
                <span className="size-3 flex-none rounded-full" style={{ background: LEVEL[r.level].dot }} />
                <span className="flex-1">{name}</span>
                <span className={`rounded-full px-2.5 py-0.5 font-semibold text-[14px] ${LEVEL[r.level].chip}`}>
                  {LEVEL[r.level].label}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="mx-auto max-w-[1920px] px-4 pb-3 text-[12px] text-white/75 md:px-8 xl:px-12">
          <PhotoCredit photo={photos.skyline} />
          {now && ` · ข้อมูล: ${now.source}${now.station ? ` ${now.station}` : ''}`}
        </div>
      </header>

      {/* What it means */}
      <section className="mx-auto w-full max-w-[1920px] px-4 py-16 md:px-8 md:py-20 xl:px-12">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-bold text-[30px] md:text-[36px]">วันนี้หมายถึงอะไรสำหรับคุณ</h2>
          <p className="text-ink-2">ระดับคำนวณจากข้อมูลล่าสุดของแต่ละหน่วยงาน</p>
        </div>
        <Reveal className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          <RiskCard
            kind="ฝนและน้ำขัง"
            kindClass="text-hz-flood"
            risk={t.risks.rain}
            photo={photos.floodBangkok2569}
            links={[
              { href: '#map', label: 'ดูฝนรายเขตบนแผนที่', primary: true },
              { href: '/report', label: 'แจ้งจุดน้ำขัง' },
            ]}
          />
          <RiskCard
            kind="ฝุ่น PM2.5"
            kindClass="text-ink-2"
            risk={t.risks.pm}
            photo={photos.haze}
            extra={t.pm25 && <PmScale value={t.pm25.value} />}
            links={[
              { href: '#map', label: 'ฝุ่นรายสถานี', primary: true },
              { href: '/learn/pm25', label: 'PM2.5 คืออะไร' },
            ]}
          />
          <RiskCard
            kind="ความร้อนและแดด"
            kindClass="text-hz-accident"
            risk={t.risks.heat}
            links={[{ href: '#hours', label: 'ดูรายชั่วโมง', primary: true }]}
          />
        </Reveal>
      </section>

      {/* Next 24 hours */}
      <section id="hours" className="scroll-mt-20 bg-primary-strong text-white">
        <div className="mx-auto max-w-[1920px] px-4 py-14 md:px-8 md:py-16 xl:px-12">
          <HourlyStrip hours={t.hours} />
        </div>
      </section>

      {/* Map */}
      <section id="map" className="mx-auto w-full max-w-[1920px] scroll-mt-20 px-4 py-16 md:px-8 md:py-20 xl:px-12">
        <WeatherMapPanel
          rain={t.rain}
          pm={t.pm}
          radar={t.radar}
          pmFromModel={t.pm25?.from === 'model' ? t.pm25.value : null}
        />
      </section>

      {/* Water levels */}
      {t.water.length > 0 && (
        <section className="bg-surface">
          <div className="mx-auto max-w-[1920px] px-4 py-16 md:px-8 md:py-20 xl:px-12">
            <h2 className="font-bold text-[30px] md:text-[36px]">ระดับน้ำในแม่น้ำและคลอง</h2>
            <p className="mt-1 mb-7 text-ink-2">
              เทียบกับระดับตลิ่ง ยิ่งแถบเต็มยิ่งใกล้ล้น · ข้อมูล: ThaiWater (สสน.) เวลา {t.water[0]?.at.slice(11, 16)} น.
            </p>
            <Reveal className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {t.water.slice(0, 8).map((w) => {
                const s = SITUATION[w.situation] ?? NORMAL;
                return (
                  <div key={w.id} className="flex flex-col gap-3 rounded-2xl bg-paper p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-[18px] leading-snug">{w.name}</p>
                        {w.district && <p className="text-[14px] text-ink-2">เขต{w.district}</p>}
                      </div>
                      <span className={`flex-none rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${s.chip}`}>
                        {s.label}
                      </span>
                    </div>
                    <div
                      className="h-3.5 overflow-hidden rounded-full bg-line"
                      role="img"
                      aria-label={`ระดับน้ำ ${Math.round(w.percent)}% ของตลิ่ง`}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.min(100, w.percent)}%`, background: s.bar }}
                      />
                    </div>
                    <div className="flex justify-between gap-2 text-[14px] text-ink-2">
                      <span>
                        {Math.round(w.percent)}% ของตลิ่ง
                        {w.bank != null && ` (ต่ำกว่าตลิ่ง ${Math.max(0, w.bank - w.value).toFixed(2)} ม.)`}
                      </span>
                      <span>{trend(w.change)}</span>
                    </div>
                  </div>
                );
              })}
            </Reveal>
          </div>
        </section>
      )}

      {/* 7 days */}
      {t.days.length > 0 && (
        <section className="bg-ink text-white">
          <div className="mx-auto max-w-[1920px] px-4 py-16 md:px-8 md:py-20 xl:px-12">
            <h2 className="mb-7 font-bold text-[30px] md:text-[36px]">7 วันข้างหน้า</h2>
            <Reveal className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
              {t.days.slice(0, 7).map((d, i) => {
                const date = new Date(`${d.date}T12:00:00+07:00`);
                return (
                  <div key={d.date} className="flex flex-col gap-2 rounded-2xl bg-white/6 p-5">
                    <p className="font-display font-semibold text-[18px]">
                      {i === 0 ? 'วันนี้' : date.toLocaleDateString('th-TH', { timeZone: TZ, weekday: 'long' })}
                    </p>
                    <p className="text-[14px] text-white/70">
                      {date.toLocaleDateString('th-TH', { timeZone: TZ, day: 'numeric', month: 'short' })}
                    </p>
                    <p className="text-[15px]">{d.sky || '–'}</p>
                    <p className="font-display font-semibold text-[28px]">
                      {Math.round(d.hi)}°{' '}
                      <span className="font-medium text-[18px] text-white/60">{Math.round(d.lo)}°</span>
                    </p>
                    <div className="flex items-center gap-2 text-[14px]">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                        <span className="block h-full bg-[#8DBBE0]" style={{ width: `${d.rainChance}%` }} />
                      </span>
                      ฝน {Math.round(d.rainChance)}%
                    </div>
                  </div>
                );
              })}
            </Reveal>
            <p className="mt-5 text-[14px] text-white/70">ข้อมูล: {t.days[0]?.source}</p>
          </div>
        </section>
      )}

      {/* Warning text */}
      {warning && (
        <section id="warning" className="scroll-mt-20 bg-alert-tint">
          <div className="mx-auto max-w-[1920px] px-4 py-14 md:px-8 xl:px-12">
            <p className="font-semibold text-alert">
              ประกาศกรมอุตุนิยมวิทยา · {localClock(warning.at)} {warning.at.slice(0, 10)}
            </p>
            <h2 className="mt-1 font-bold text-[28px]">{warning.title}</h2>
            <p className="mt-4 max-w-[60em] whitespace-pre-line text-ink-body leading-relaxed">{warning.body}</p>
            {warning.file && (
              <a
                href={warning.file}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-11 items-center font-semibold"
              >
                เปิดเอกสารประกาศ
              </a>
            )}
          </div>
        </section>
      )}

      {/* No TMD key (their sign-up is broken), so send people to TMD's own warnings page. */}
      {!warning && !t.warningsLive && (
        <section className="bg-surface">
          <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-4 px-4 py-8 md:px-8 xl:px-12">
            <div>
              <h2 className="font-bold text-[22px]">ประกาศเตือนจากกรมอุตุนิยมวิทยา</h2>
              <p className="mt-1 text-ink-body">
                หน้านี้ยังดึงประกาศเตือนเข้ามาเองไม่ได้ ถ้ามีพายุหรือฝนตกหนัก ให้ดูประกาศฉบับล่าสุดที่เว็บกรมอุตุฯ
              </p>
            </div>
            <a
              href="https://www.tmd.go.th/forecast/forecastWarning"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-full border-2 border-primary px-5 font-semibold text-primary-strong"
            >
              เปิดประกาศเตือนล่าสุด
            </a>
          </div>
        </section>
      )}

      {/* Sources */}
      <section className="mx-auto w-full max-w-[1920px] px-4 py-14 md:px-8 md:py-16 xl:px-12">
        <h2 className="mb-5 font-bold text-[26px]">แหล่งข้อมูล</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-[15px]">
            <thead>
              <tr className="text-left text-ink-2">
                {['หน่วยงาน', 'ใช้แสดง', 'ดึงล่าสุด', 'สถานะ'].map((h) => (
                  <th key={h} className="border-line border-b-2 px-3 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.sources.map((s) => (
                <tr key={s.name}>
                  <td className="border-line border-b px-3 py-3 font-semibold">{s.name}</td>
                  <td className="border-line border-b px-3 py-3 text-ink-body">{s.use}</td>
                  <td className="border-line border-b px-3 py-3">{clock(s.at)}</td>
                  <td className="border-line border-b px-3 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${STATE[s.state].chip}`}>
                      {STATE[s.state].label}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[13px] text-ink-2">
          ข้อมูลพยากรณ์บางส่วนจาก{' '}
          <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
            Open-Meteo.com
          </a>{' '}
          (CC BY 4.0) · เรดาร์ฝนโดย{' '}
          <a href="https://www.rainviewer.com/" target="_blank" rel="noopener noreferrer">
            RainViewer
          </a>{' '}
          · หน้านี้ไม่ใช่ประกาศทางการ ให้ยึดประกาศของกรมอุตุนิยมวิทยาเป็นหลัก
        </p>
      </section>
    </article>
  );
}

const STATE: Record<SourceRow['state'], { label: string; chip: string }> = {
  ok: { label: 'ปกติ', chip: 'bg-primary-tint text-primary-strong' },
  stale: { label: 'ใช้ข้อมูลเก่า', chip: 'bg-[#FDF0D9] text-[#8A5A12]' },
  down: { label: 'ดึงข้อมูลไม่ได้', chip: 'bg-alert-tint text-[#A33520]' },
  off: { label: 'ไม่ได้ใช้', chip: 'bg-surface-muted text-ink-2' },
};

const NORMAL = { label: 'ปกติ', chip: 'bg-primary-tint text-primary-strong', bar: '#0F5C55' };

const SITUATION: Record<number, { label: string; chip: string; bar: string }> = {
  1: { label: 'น้อยวิกฤต', chip: 'bg-surface-muted text-ink-2', bar: '#B8AFA0' },
  2: { label: 'น้ำน้อย', chip: 'bg-surface-muted text-ink-2', bar: '#B8AFA0' },
  3: { label: 'ปกติ', chip: 'bg-primary-tint text-primary-strong', bar: '#0F5C55' },
  4: { label: 'น้ำมาก', chip: 'bg-[#FDF0D9] text-[#8A5A12]', bar: '#E89B2D' },
  5: { label: 'ล้นตลิ่ง', chip: 'bg-alert-tint text-[#A33520]', bar: '#C8432B' },
};

const trend = (c: number | null) =>
  c == null || Math.abs(c) < 0.01 ? 'คงที่' : `${c > 0 ? 'ขึ้น' : 'ลง'} ${Math.round(Math.abs(c) * 100)} ซม.`;

function windDir(deg: number | null) {
  if (deg == null) return '';
  return ['เหนือ', 'ตะวันออกเฉียงเหนือ', 'ตะวันออก', 'ตะวันออกเฉียงใต้', 'ใต้', 'ตะวันตกเฉียงใต้', 'ตะวันตก', 'ตะวันตกเฉียงเหนือ'][
    Math.round(deg / 45) % 8
  ];
}

function RiskCard({
  kind,
  kindClass,
  risk,
  photo,
  extra,
  links,
}: {
  kind: string;
  kindClass: string;
  risk: Risk;
  photo?: Photo;
  extra?: React.ReactNode;
  links: { href: string; label: string; primary?: boolean }[];
}) {
  const lv: Level = risk.level;
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl bg-surface">
      <div className="relative h-[220px] md:h-[260px]">
        {photo ? (
          <>
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw"
              className="object-cover"
            />
            <PhotoCredit photo={photo} className="absolute right-3 bottom-2 text-[11px] text-white/85 drop-shadow" />
          </>
        ) : (
          <div className="flex h-full items-center justify-center bg-accent text-ink">
            <SunIcon />
          </div>
        )}
        <span className={`absolute top-4 left-4 rounded-full px-3.5 py-1 font-semibold text-[15px] ${LEVEL[lv].chip}`}>
          {LEVEL[lv].label}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-6">
        <p className={`font-semibold ${kindClass}`}>{kind}</p>
        <h3 className="font-bold text-[22px] leading-snug md:text-[24px]">{risk.title}</h3>
        <p className="text-ink-body">{risk.advice}</p>
        {extra}
        <div className="mt-auto flex flex-wrap gap-2.5 pt-2">
          {links.map((l) => (
            <Link
              key={l.href + l.label}
              href={l.href}
              className={
                l.primary
                  ? 'flex min-h-11 items-center rounded-xl bg-primary px-4.5 font-semibold text-white no-underline hover:bg-primary-strong'
                  : 'flex min-h-11 items-center px-1 font-semibold'
              }
            >
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </article>
  );
}

function PmScale({ value }: { value: number }) {
  const at = pmBand(value);
  return (
    <div className="mt-1 flex gap-1.5" role="img" aria-label={`ระดับ ${at.name} จาก 5 ระดับของกรมควบคุมมลพิษ`}>
      {PM25_BANDS.map((b) => (
        <span
          key={b.name}
          className={`h-2 flex-1 rounded ${b === at ? 'outline-2 outline-ink outline-offset-2' : ''}`}
          style={{ background: b.color }}
        />
      ))}
    </div>
  );
}

function WarnIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[22px] flex-none"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3 2 20h20L12 3zM12 10v4M12 17h.01" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-28"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}
