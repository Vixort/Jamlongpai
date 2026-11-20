import { WaveDivider } from './_components/WaveDivider';
import { HazardArt, hazardStyle } from './_home/HazardArt';
import { Hero } from './_home/Hero';
import { featuredPlaces, hazards, statusLabel } from './hazards';

const badge = {
  ready: 'bg-[#DCEFE0] text-[#1E5A2E]',
  soon: 'bg-[#ECE4D6] text-ink-2',
  planned: 'bg-[#ECE4D6] text-ink-2',
} as const;

function Header() {
  return (
    <header className="sticky top-0 z-10">
      <div className="bg-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-[18px] backdrop-saturate-150">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-4 py-3 md:px-6">
          <a href="/" className="flex items-center gap-3 text-white no-underline">
            <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
              <rect x="1" y="1" width="34" height="34" rx="8" fill="#FFB547" />
              <path
                d="M7 24h22M7 19h6l3-6 4 11 3-5h6"
                fill="none"
                stroke="#1A1206"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="flex flex-col leading-tight">
              <span className="font-bold font-display text-[21px]">จำลองภัย</span>
              <span className="font-mono text-[#D3E2DA] text-[12px]">JamLongPai</span>
            </span>
          </a>
          <nav aria-label="เมนูหลัก" className="flex items-center gap-1">
            <a
              href="/simulate/dindaeng-ratchathewi"
              className="flex min-h-11 items-center rounded-[10px] border border-white/16 bg-white/12 px-3.5 font-semibold text-white no-underline hover:bg-white/20"
            >
              ลองจำลองภัย
            </a>
            <a
              href="#history"
              className="hidden min-h-11 items-center rounded-lg px-3.5 text-[#E8EFEC] no-underline hover:bg-white/10 md:flex"
            >
              ประวัติภัย
            </a>
            <a
              href="#learn"
              className="hidden min-h-11 items-center rounded-lg px-3.5 text-[#E8EFEC] no-underline hover:bg-white/10 md:flex"
            >
              เรียนรู้
            </a>
          </nav>
        </div>
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 2880 28"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-full left-0 h-7 w-[200%] motion-safe:animate-[jlpwave_14s_linear_infinite]"
      >
        <path
          d="M0 14 C180 30 540 30 720 14 C900 -2 1260 -2 1440 14 C1620 30 1980 30 2160 14 C2340 -2 2700 -2 2880 14"
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </header>
  );
}

function PlaceChips() {
  return (
    <>
      <span className="mr-1.5 w-full font-semibold text-[15px] text-white md:w-auto">สถานที่ที่เราเตรียมโมเดลไว้:</span>
      {featuredPlaces.map((p) =>
        p.status === 'ready' ? (
          <a
            key={p.slug}
            href={`/simulate/${p.slug}`}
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

const steps = [
  ['เลือกพื้นที่', 'เลือกจากสถานที่ที่เราสร้างแบบจำลองเมือง 3 มิติไว้ให้ ระบบจะพาเข้าไปยังย่านนั้นทันที'],
  ['ตั้งค่าภัยแล้วกดเล่น', 'ปรับปริมาณฝน ระยะเวลา หรือวางคันกั้นน้ำ แล้วดูน้ำเคลื่อนตัวไปตามเวลา'],
  ['ดูผลและเข้าใจเหตุผล', 'ดูว่ามีตึก ถนน และโรงพยาบาลกี่แห่งได้รับผลกระทบ พร้อมคำอธิบายว่าทำไมถึงเป็นแบบนั้น'],
];

type Event = { kind: string; dot: string; ink: string; year: string; title: string; desc: string; source: string };
const events: Event[] = [
  {
    kind: 'น้ำท่วม',
    dot: '#5AA2E0',
    ink: '#8EC3F0',
    year: '2554',
    title: 'มหาอุทกภัย 2554',
    desc: 'น้ำเหนือไหลบ่าต่อเนื่องหลายเดือน หลายเขตทางเหนือและตะวันตกของกรุงเทพฯ ถูกน้ำท่วมขังนานหลายสัปดาห์',
    source: 'GISTDA, ปภ.',
  },
  {
    kind: 'แผ่นดินไหว',
    dot: '#A98BD6',
    ink: '#C4B1E6',
    year: '2568',
    title: 'แผ่นดินไหวจากเมียนมา รับรู้ได้ทั่วกรุงเทพฯ',
    desc: 'อาคารสูงหลายแห่งโยกไหว และอาคารที่กำลังก่อสร้างในเขตจตุจักรถล่ม',
    source: 'กรมอุตุนิยมวิทยา, USGS',
  },
  {
    kind: 'ไฟไหม้อาคาร',
    dot: '#E2703F',
    ink: '#F2A57E',
    year: '2552',
    title: 'เพลิงไหม้สถานบันเทิงย่านเอกมัย',
    desc: 'ไฟลามเร็วในอาคารที่มีทางหนีไฟไม่พอ กลายเป็นกรณีศึกษาเรื่องมาตรฐานความปลอดภัยอาคาร',
    source: 'รอตรวจสอบแหล่งข้อมูล',
  },
  {
    kind: 'ฝุ่น PM2.5',
    dot: '#A89F92',
    ink: '#D6CFC4',
    year: 'ทุกปี',
    title: 'ฝุ่นเกินมาตรฐานช่วงฤดูหนาว',
    desc: 'อากาศนิ่งและการเผาในที่โล่งทำให้ฝุ่นสะสม ค่ามักสูงสุดช่วงเช้า',
    source: 'กรมควบคุมมลพิษ',
  },
];

const lessons = [
  ['ทำไมกรุงเทพฯ น้ำท่วมง่าย ทั้งที่มีท่อระบายน้ำ', '5 นาที'],
  ['ไฟป่าลามเร็วขึ้นเมื่อขึ้นเนินจริงไหม', '4 นาที'],
  ['อยู่ตึกสูงตอนแผ่นดินไหว ควรทำอะไรก่อน', '6 นาที'],
];

export default function Home() {
  return (
    <>
      <Hero header={<Header />} places={<PlaceChips />} />
      <div className="relative -mt-12 md:-mt-[72px]">
        <WaveDivider fill="var(--jlp-surface)" />
      </div>

      <main>
        <section aria-labelledby="hazards-h" className="bg-surface">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-4 pt-10 pb-16 md:px-6">
            <div className="flex flex-col gap-2">
              <h2 id="hazards-h" className="text-balance font-bold text-[28px] md:text-[34px]">
                ลองจำลองภัยอะไรได้บ้าง
              </h2>
              <p className="max-w-[40em] text-ink-body">
                แต่ละภัยเลือกพื้นที่ที่เกิดขึ้นได้จริง ชี้หรือแตะการ์ดเพื่อดูสิ่งที่คุณจะได้เห็นในแบบจำลอง
              </p>
            </div>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4">
              {hazards.map((h) => {
                const st = hazardStyle[h.id];
                return (
                  <li
                    key={h.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface-muted transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(29,27,24,0.12)] motion-reduce:hover:translate-y-0"
                  >
                    <div className="border-line border-b" style={{ background: st?.tint }}>
                      <HazardArt id={h.id} />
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
                          href="/simulate/dindaeng-ratchathewi"
                          className="mt-1 flex min-h-11 items-center justify-center rounded-full bg-primary font-semibold text-white no-underline hover:bg-primary-strong"
                        >
                          ลองจำลองเลย
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <div className="bg-surface">
          <WaveDivider fill="var(--jlp-paper)" />
        </div>
        <section aria-labelledby="how-h" className="mx-auto flex max-w-[1240px] flex-col gap-7 px-4 py-14 md:px-6">
          <h2 id="how-h" className="text-balance font-bold text-[28px] md:text-[34px]">
            ใช้งานอย่างไร
          </h2>
          <ol className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-8">
            {steps.map(([title, body], i) => (
              <li key={title} className="flex flex-col gap-2.5 border-ink border-t-2 pt-4.5">
                <span className="font-mono text-[15px] text-primary">0{i + 1}</span>
                <h3 className="font-semibold text-[22px]">{title}</h3>
                <p className="text-ink-body">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <WaveDivider fill="#1D1B18" />
        <section id="history" aria-labelledby="history-h" className="scroll-mt-4 bg-[#1D1B18] text-paper">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-4 pt-12 pb-16 md:px-6">
            <div className="flex flex-col gap-2">
              <h2 id="history-h" className="text-balance font-bold text-[28px] text-white md:text-[34px]">
                กรุงเทพฯ เคยเจออะไรมาแล้วบ้าง
              </h2>
              <p className="text-[#CFC6B8]">
                เหตุการณ์จริงที่รวบรวมจากหน่วยงานรัฐและฐานข้อมูลสากล หน้าประวัติภัยแบบเต็มพร้อมแผนที่กำลังจะมา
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
                .filter((e) => e.year !== 'ทุกปี')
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

            <ul className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4.5">
              {events.map((e) => (
                <li
                  key={e.title}
                  className="flex flex-col gap-2 rounded-2xl border border-[#3E3832] bg-[#27231E] px-5 pt-4.5 pb-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold text-sm" style={{ color: e.ink }}>
                      <span aria-hidden="true" className="size-[9px] rounded-full" style={{ background: e.dot }} />
                      {e.kind}
                    </span>
                    <span
                      className={
                        e.year === 'ทุกปี'
                          ? 'font-display font-semibold text-xl text-white'
                          : 'font-mono text-[26px] text-white'
                      }
                    >
                      {e.year}
                    </span>
                  </div>
                  <h3 className="font-semibold text-[20px] text-white leading-snug">{e.title}</h3>
                  <p className="text-[#CFC6B8] text-[15px] leading-relaxed">{e.desc}</p>
                  <span className="mt-auto pt-1.5 text-[#A89F92] text-[13px]">ที่มา: {e.source}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <div className="bg-[#1D1B18]">
          <WaveDivider fill="var(--jlp-paper)" />
        </div>

        <section
          id="learn"
          aria-labelledby="learn-h"
          className="mx-auto flex max-w-[1240px] scroll-mt-4 flex-wrap items-start gap-10 px-4 py-14 md:px-6"
        >
          <div className="flex flex-[1_1_420px] flex-col gap-3">
            <h2 id="learn-h" className="text-balance font-bold text-[28px] md:text-[34px]">
              บทเรียนสั้นๆ ก่อนลองจำลอง
            </h2>
            <p className="text-ink-body">อ่านจบใน 5 นาที เหมาะกับนักเรียน ครู และคนที่อยากเข้าใจภัยใกล้ตัว</p>
          </div>
          <ul className="flex flex-[1_1_520px] flex-col border-line border-b">
            {lessons.map(([title, mins]) => (
              <li key={title} className="flex items-center justify-between gap-4 border-line border-t py-4.5">
                <span className="font-semibold">{title}</span>
                <span className="flex flex-none items-center gap-2 text-ink-2 text-[15px]">
                  {mins}
                  <span className="rounded-full bg-[#ECE4D6] px-2 py-0.5 font-semibold text-[13px]">เร็วๆ นี้</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-line border-t">
        <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-6 px-4 pt-10 pb-14 md:px-6">
          <div className="flex flex-[1_1_520px] items-start gap-3.5 rounded-xl border border-[#EFC2B4] bg-alert-tint px-5 py-4.5">
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 flex-none">
              <path d="M12 3l10 18H2L12 3z" fill="none" stroke="#C8432B" strokeWidth="2" strokeLinejoin="round" />
              <path d="M12 10v5M12 18h.01" stroke="#C8432B" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <p className="text-[#3B2A1D] text-[15px]">
              เว็บไซต์นี้ทำขึ้นเพื่อการศึกษา ผลจำลองเป็นค่าประมาณ <strong>ไม่ใช่การพยากรณ์หรือระบบเตือนภัย</strong> หากเกิดเหตุจริง
              โปรดติดตามประกาศจากกรมป้องกันและบรรเทาสาธารณภัย สายด่วน 1784 หรือแจ้งเหตุไฟไหม้ 199
            </p>
          </div>
          <div className="flex flex-[0_1_320px] flex-col gap-1.5 text-ink-2 text-sm">
            <span className="font-bold font-display text-ink text-lg">จำลองภัย</span>
            <span>ข้อมูลตึกและถนน © OpenStreetMap contributors (ODbL)</span>
            <span>ระดับพื้นในแบบจำลองเป็นค่าประมาณอย่างง่าย ไม่ใช่ข้อมูลสำรวจจริง</span>
          </div>
        </div>
      </footer>
    </>
  );
}
