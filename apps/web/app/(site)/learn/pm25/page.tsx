import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Reveal } from '../../../_components/motion/Reveal';
import { PhotoCredit } from '../../../_components/PhotoCredit';
import { photos } from '../../../_lib/photos';
import { Pm25Check } from './Pm25Check';

export const metadata: Metadata = {
  title: 'ฝุ่น PM2.5 มาจากไหน และป้องกันตัวอย่างไรให้ได้ผล · จำลองภัย',
  description:
    'บทเรียนสั้น 5 นาที: PM2.5 คืออะไร ค่าเท่าไรถึงควรระวัง ทำไมหน้าหนาวฝุ่นหนัก และวิธีป้องกันที่ได้ผลจริง ทั้งหน้ากาก N95 การปิดบ้าน และเครื่องฟอกอากาศ',
};

/** Thailand's PM2.5 bands (24-hour average, µg/m³), Pollution Control Department, from 1 June 2566. */
const BANDS = [
  { to: '0–15', name: 'ดีมาก', color: '#3BB3E4', ink: '#0B3B52', advice: 'ทำกิจกรรมกลางแจ้งได้ตามปกติ' },
  { to: '15.1–25', name: 'ดี', color: '#4CAF50', ink: '#0F3512', advice: 'ทำกิจกรรมกลางแจ้งได้ตามปกติ' },
  {
    to: '25.1–37.5',
    name: 'ปานกลาง',
    color: '#F2C21B',
    ink: '#3D2F00',
    advice: 'คนที่ต้องดูแลสุขภาพเป็นพิเศษ ควรลดเวลาอยู่กลางแจ้ง',
  },
  {
    to: '37.6–75',
    name: 'เริ่มมีผลกระทบต่อสุขภาพ',
    color: '#F08A24',
    ink: '#3D1E00',
    advice: 'ทุกคนควรลดกิจกรรมกลางแจ้ง ใส่หน้ากากเมื่อออกนอกบ้าน',
  },
  {
    to: 'มากกว่า 75',
    name: 'มีผลกระทบต่อสุขภาพ',
    color: '#D93A2B',
    ink: '#FFFFFF',
    advice: 'งดกิจกรรมกลางแจ้ง ปิดบ้าน ใส่ N95 ถ้าจำเป็นต้องออก',
  },
];

const AT_RISK = [
  'เด็กเล็กและทารก ปอดยังเติบโตและหายใจถี่กว่าผู้ใหญ่',
  'ผู้สูงอายุ',
  'หญิงตั้งครรภ์',
  'คนที่มีโรคหัวใจ โรคหอบหืด หรือโรคปอดอื่นๆ',
  'คนที่ทำงานกลางแจ้งริมถนน เช่น วินมอเตอร์ไซค์ ตำรวจจราจร แม่ค้า',
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="text-balance font-bold text-[24px] md:text-[28px]">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A hair next to a PM2.5 particle, to scale. */
function SizeArt() {
  return (
    <figure className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5">
      <svg
        viewBox="0 0 320 170"
        className="h-auto w-full"
        role="img"
        aria-label="เส้นผมหนึ่งเส้นกว้างราว 60 ไมครอน เทียบกับฝุ่น PM2.5 ที่เป็นจุดเล็กมาก"
      >
        <rect x="20" y="20" width="60" height="130" rx="8" fill="#6B4F2E" fillOpacity=".18" stroke="#6B4F2E" />
        <text x="50" y="165" fontSize="12" textAnchor="middle" fill="currentColor">
          เส้นผม ~60 µm
        </text>
        <circle cx="160" cy="85" r="2.5" fill="#5A534A" />
        <text x="160" y="165" fontSize="12" textAnchor="middle" fill="currentColor">
          PM2.5
        </text>
        <circle cx="250" cy="85" r="5" fill="#5A534A" fillOpacity=".5" />
        <text x="250" y="165" fontSize="12" textAnchor="middle" fill="currentColor">
          PM10
        </text>
      </svg>
      <figcaption className="text-[14px] text-ink-2">ย่อขนาดตามจริง: เส้นผมกว้างกว่าฝุ่น PM2.5 ราว 20–30 เท่า</figcaption>
    </figure>
  );
}

/** Warm air on top of cool morning air holds the dust down like a lid. */
function LidArt() {
  return (
    <figure className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5">
      <svg
        viewBox="0 0 320 180"
        className="h-auto w-full"
        role="img"
        aria-label="ชั้นอากาศอุ่นด้านบนกดฝุ่นไว้ใกล้พื้นเหนือเมือง เหมือนฝาชีครอบ"
      >
        <rect x="0" y="0" width="320" height="60" fill="#F6C98B" fillOpacity=".55" />
        <text x="12" y="22" fontSize="12" fill="currentColor">
          อากาศอุ่นด้านบน
        </text>
        <path d="M0 60 Q160 40 320 60" fill="none" stroke="#C2410C" strokeWidth="2.5" strokeDasharray="6 5" />
        <rect x="0" y="60" width="320" height="120" fill="#B8C4CC" fillOpacity=".35" />
        <text x="12" y="80" fontSize="12" fill="currentColor">
          อากาศเย็นตอนเช้า ลมนิ่ง
        </text>
        {[
          [40, 120],
          [70, 100],
          [95, 135],
          [130, 110],
          [160, 92],
          [190, 128],
          [220, 104],
          [250, 130],
          [280, 98],
          [300, 120],
          [115, 145],
          [205, 150],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#5A534A" fillOpacity=".55" />
        ))}
        <path
          d="M20 180V150h22v30M54 180V128h26v52M92 180V156h24v24M180 180V136h22v44M214 180V120h28v60M256 180V150h24v30"
          fill="none"
          stroke="#2E2A24"
          strokeWidth="1.6"
        />
      </svg>
      <figcaption className="text-[14px] text-ink-2">
        เช้าหน้าหนาว ชั้นอากาศอุ่นด้านบนทำตัวเหมือนฝาชีครอบเมือง ฝุ่นจึงลอยขึ้นไปเจือจางไม่ได้
      </figcaption>
    </figure>
  );
}

export default function Pm25Lesson() {
  const hero = photos.haze;
  const smoke = photos.smokeHills;
  return (
    <article className="flex flex-col">
      <header className="relative isolate flex min-h-[420px] items-end overflow-hidden bg-[#1D1B18] md:min-h-[520px]">
        <Image src={hero.src} alt={hero.alt} fill priority sizes="100vw" className="-z-10 object-cover" />
        <div className="-z-10 absolute inset-0 bg-gradient-to-t from-[rgba(20,18,15,0.88)] via-[rgba(20,18,15,0.35)] to-transparent" />
        <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-3 px-4 pt-24 pb-10 md:px-8 xl:px-12">
          <p className="font-semibold text-[#F0B45A] text-[15px]">
            <Link href="/learn" className="text-inherit no-underline hover:underline">
              บทเรียนสั้นๆ
            </Link>{' '}
            · อ่าน 5 นาที
          </p>
          <h1 className="max-w-[22em] text-balance font-bold text-[32px] text-white leading-tight md:text-[44px]">
            ฝุ่น PM2.5 มาจากไหน และป้องกันตัวอย่างไรให้ได้ผล
          </h1>
          <p className="max-w-[40em] text-[#E4DDD2] text-[17px] leading-relaxed">
            ฝุ่นที่มองไม่เห็นด้วยตาเปล่า แต่เข้าลึกถึงปอด รู้จักค่าที่ต้องระวัง แล้วเลือกวิธีป้องกันที่ได้ผลจริง
          </p>
          <PhotoCredit photo={hero} className="text-[12px] text-white/75" />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1920px] gap-12 px-4 py-12 md:px-8 md:py-16 xl:grid-cols-2 xl:gap-16 xl:px-12">
        <Section id="what" title="PM2.5 คืออะไร">
          <div className="grid gap-5 md:grid-cols-[1fr_minmax(240px,320px)]">
            <div className="flex flex-col gap-3 text-[17px] text-ink-body leading-[1.8]">
              <p>
                PM2.5 คือฝุ่นละอองที่เล็กไม่เกิน 2.5 ไมครอน เล็กจนจมูกกรองไว้ไม่ได้ เมื่อหายใจเข้าไปจะลงลึกถึงถุงลมในปอด
                และบางส่วนเข้าสู่กระแสเลือดได้
              </p>
              <p>ระยะสั้นทำให้แสบตา ไอ คัดจมูก หายใจไม่อิ่ม ถ้าเจอบ่อยเป็นเวลานาน จะเพิ่มความเสี่ยงโรคหัวใจ โรคปอด และมะเร็งปอด</p>
            </div>
            <SizeArt />
          </div>
        </Section>

        <Section id="levels" title="ค่าเท่าไรถึงควรระวัง">
          <p className="text-[17px] text-ink-body leading-[1.8]">
            ประเทศไทยใช้ค่าเฉลี่ย 24 ชั่วโมงเป็นไมโครกรัมต่อลูกบาศก์เมตร (µg/m³) แบ่งเป็น 5 สี ตามเกณฑ์ของกรมควบคุมมลพิษที่ปรับใหม่ตั้งแต่ 1
            มิถุนายน 2566
          </p>
          <Reveal as="ol" className="flex flex-col overflow-hidden rounded-2xl border border-line">
            {BANDS.map((b) => (
              <li key={b.name} className="grid grid-cols-[120px_1fr] items-stretch bg-surface md:grid-cols-[150px_1fr]">
                <span
                  className="flex flex-col justify-center px-3 py-3 font-mono font-semibold text-[15px]"
                  style={{ background: b.color, color: b.ink }}
                >
                  {b.to}
                </span>
                <span className="flex flex-col gap-0.5 border-line border-t px-4 py-3">
                  <span className="font-semibold">{b.name}</span>
                  <span className="text-[15px] text-ink-2">{b.advice}</span>
                </span>
              </li>
            ))}
          </Reveal>
          <p className="text-[15px] text-ink-2 leading-[1.7]">
            ดูค่าฝุ่นตอนนี้ได้จากแอปและเว็บ{' '}
            <a href="https://air4thai.pcd.go.th" target="_blank" rel="noopener noreferrer">
              Air4Thai
            </a>{' '}
            ของกรมควบคุมมลพิษ ค่ารายชั่วโมงขึ้นลงได้มาก ให้ดูแนวโน้มทั้งวันประกอบ
          </p>
        </Section>

        <Section id="where" title="มาจากไหน ทำไมหน้าหนาวหนักกว่า">
          <figure className="relative overflow-hidden rounded-2xl">
            <Image
              src={smoke.src}
              alt={smoke.alt}
              width={smoke.width}
              height={smoke.height}
              sizes="(min-width: 1280px) 45vw, 100vw"
              className="aspect-[16/9] h-auto w-full object-cover"
            />
            <figcaption className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 bg-gradient-to-t from-black/70 to-transparent px-4 pt-10 pb-2.5 text-[14px] text-white">
              <span>{smoke.caption}</span>
              <PhotoCredit photo={smoke} className="text-[12px] text-white/80" />
            </figcaption>
          </figure>
          <Reveal as="ul" className="flex flex-col gap-3 text-[17px] text-ink-body leading-[1.8]">
            <li>
              <span className="font-semibold text-ink">ไอเสียรถ</span> โดยเฉพาะเครื่องยนต์ดีเซล เป็นแหล่งใหญ่ในกรุงเทพฯ
              ริมถนนที่รถติดจึงมักมีค่าฝุ่นสูงกว่าในซอย
            </li>
            <li>
              <span className="font-semibold text-ink">การเผาในที่โล่ง</span> ทั้งเผาไร่ เผาขยะ และไฟป่า
              เป็นแหล่งหลักของภาคเหนือช่วงกุมภาพันธ์ถึงเมษายน ควันลอยข้ามจังหวัดและข้ามประเทศได้
            </li>
            <li>
              <span className="font-semibold text-ink">อากาศนิ่ง</span> ช่วงธันวาคมถึงกุมภาพันธ์ ลมอ่อนและมีชั้นอากาศอุ่นกดทับ
              ฝุ่นที่ปล่อยออกมาทุกวันจึงสะสมแทนที่จะถูกพัดไป
            </li>
          </Reveal>
        </Section>

        <Section id="lid" title="ฝาชีที่มองไม่เห็น">
          <LidArt />
          <p className="text-[17px] text-ink-body leading-[1.8]">
            ปกติอากาศใกล้พื้นอุ่นกว่าจะลอยขึ้นและพาฝุ่นขึ้นไปเจือจาง แต่เช้าหน้าหนาวพื้นเย็นตัวเร็ว อากาศเย็นจึงอยู่ล่าง อากาศอุ่นอยู่บน
            ฝุ่นติดอยู่ในชั้นที่เราหายใจ ช่วงสายเมื่อแดดทำให้พื้นอุ่นขึ้น ค่าฝุ่นมักลดลง
          </p>
        </Section>
      </div>

      <section aria-labelledby="try" className="bg-surface-muted">
        <div className="mx-auto grid w-full max-w-[1920px] gap-8 px-4 py-12 md:px-8 md:py-16 xl:grid-cols-[minmax(320px,1fr)_2fr] xl:px-12">
          <div className="flex flex-col gap-3">
            <h2 id="try" className="text-balance font-bold text-[24px] md:text-[28px]">
              ลองเลือก: วันที่ค่าฝุ่นเป็นสีแดง
            </h2>
            <p className="text-[17px] text-ink-body leading-[1.8]">
              เช้าวันพุธเดือนกุมภาพันธ์ ค่า PM2.5 เฉลี่ยในเขตของคุณอยู่ที่ 82 µg/m³ คุณจะทำอย่างไร เลือกแล้วอ่านเหตุผลได้ทันที
            </p>
            <div className="rounded-2xl border border-line bg-surface p-5">
              <p className="font-semibold">คนที่ควรระวังเป็นพิเศษ</p>
              <ul className="mt-2 flex flex-col gap-1.5 text-[15px] text-ink-body leading-[1.6]">
                {AT_RISK.map((r) => (
                  <li key={r}>· {r}</li>
                ))}
              </ul>
            </div>
          </div>
          <Pm25Check />
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-6 px-4 py-12 md:px-8 xl:px-12">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#1D1B18] p-6 text-paper md:p-8">
          <div className="flex max-w-[44em] flex-col gap-1.5">
            <p className="font-bold text-[20px] text-white">ควันไฟป่าคือฝุ่นของภาคเหนือ</p>
            <p className="text-[#CFC6B8]">ลองจุดไฟบนดอยสุเทพในแบบจำลอง แล้วดูว่าหน้าแล้งไฟลามเร็วแค่ไหน และแนวกันไฟช่วยได้อย่างไร</p>
          </div>
          <Link
            href="/simulate/doi-suthep/wildfire"
            className="flex min-h-11 items-center rounded-full bg-accent px-5 font-semibold text-[#1A1206] no-underline hover:bg-[#F0B45A]"
          >
            ลองจำลองไฟป่า
          </Link>
        </div>
        <p className="text-[14px] text-ink-2 leading-[1.7]">
          เรียบเรียงจากข้อมูลของกรมควบคุมมลพิษ กรมอนามัย และแนวทางคุณภาพอากาศขององค์การอนามัยโลก (2564) บทเรียนนี้ให้ความรู้ทั่วไป
          ถ้ามีอาการหายใจลำบากหรือเจ็บหน้าอก ให้พบแพทย์หรือโทร 1669
        </p>
      </div>
    </article>
  );
}
