import { featuredPlaces, hazards, statusLabel } from './hazards';

const hazardInk: Record<string, string> = {
  flood: '#1A5E99',
  fire: '#A8380A',
  wildfire: '#A8380A',
  quake: '#5B3F8C',
  pm25: '#4A5561',
  accident: '#8A5A12',
  tsunami: '#4A5561',
};

const statusClass = {
  ready: 'bg-[#DCEFE0] text-[#1E5A2E]',
  soon: 'bg-[#EDEAE3] text-ink-2',
  planned: 'bg-[#EDEAE3] text-ink-2',
} as const;

function Logo() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
      <rect x="1" y="1" width="34" height="34" rx="8" fill="var(--jlp-primary)" />
      <path
        d="M7 24h22M7 19h6l3-6 4 11 3-5h6"
        fill="none"
        stroke="var(--jlp-paper)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-6 py-3.5">
          <a href="/" className="flex items-center gap-3 text-ink no-underline">
            <Logo />
            <span className="flex flex-col leading-tight">
              <span className="font-display text-[21px] font-bold">จำลองภัย</span>
              <span className="font-mono text-[11px] text-ink-2">JamLongPai</span>
            </span>
          </a>
          <nav aria-label="เมนูหลัก" className="flex flex-wrap gap-1">
            {[
              { label: 'ลองจำลองภัย', href: '/simulate/dindaeng-ratchathewi' },
              { label: 'ประวัติภัย', href: '/history' },
              { label: 'แผนที่ความเสี่ยง', href: '/risk' },
              { label: 'เรียนรู้', href: '/learn' },
            ].map(({ label, href }) => (
              <a
                key={label}
                href={href}
                className="rounded-lg px-3.5 py-2.5 font-medium text-ink no-underline hover:bg-surface"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto flex max-w-[1240px] flex-col gap-5 px-6 pt-16 pb-14">
          <p className="text-[15px] font-semibold text-primary">เว็บไซต์เพื่อการเรียนรู้เรื่องภัยพิบัติ</p>
          <h1 className="text-4xl font-bold leading-tight md:text-[52px]">
            ถ้าฝนตกหนักกลางกรุงเทพฯ
            <br />
            น้ำจะไหลไปทางไหน?
          </h1>
          <p className="max-w-[34em] text-[19px] text-ink-body">
            เลือกสถานที่ที่เราเตรียมไว้ แล้วลองปล่อยฝน วางคันกั้นน้ำ หรือจุดไฟ บนแบบจำลองเมือง 3 มิติ
            จากนั้นดูว่าในอดีตย่านนั้นเคยเจอภัยอะไรมาแล้วบ้าง
          </p>
          <div className="mt-1.5 flex flex-col gap-3">
            <h2 className="font-sans text-base font-semibold leading-normal">เลือกสถานที่ที่เราเตรียมแบบจำลองเมืองไว้ให้</h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-2.5">
              {featuredPlaces.map((p) => {
                const body = (
                  <>
                    <span className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                      <span style={{ color: hazardInk[p.hazardId] }}>{p.hazard}</span>
                      <span className={`rounded-full px-2.5 py-0.5 ${statusClass[p.status]}`}>
                        {p.status === 'ready' ? 'พร้อมให้ลอง' : statusLabel[p.status]}
                      </span>
                    </span>
                    <span className="font-display text-[19px] font-semibold leading-snug">{p.name}</span>
                    <span className="text-sm text-ink-2">{p.area}</span>
                  </>
                );
                return (
                  <li key={p.slug} className="flex">
                    {p.status === 'ready' ? (
                      <a
                        href={`/simulate/${p.slug}`}
                        className="flex flex-1 flex-col gap-1 rounded-xl border-[1.5px] border-primary bg-surface px-4 py-3.5 text-ink no-underline hover:bg-primary-tint"
                      >
                        {body}
                      </a>
                    ) : (
                      <div
                        aria-disabled="true"
                        className="flex flex-1 flex-col gap-1 rounded-xl border-[1.5px] border-dashed border-[#C9C4B9] bg-surface-muted px-4 py-3.5"
                      >
                        {body}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="text-sm text-ink-2">ช่วงแรกเปิดเฉพาะสถานที่ที่เราสร้างโมเดลเมือง 3 มิติไว้แล้ว และจะทยอยเพิ่มสถานที่ใหม่</p>
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-6 py-16">
            <h2 className="text-[34px] font-bold">ลองจำลองภัยอะไรได้บ้าง</h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
              {hazards.map((h) => (
                <li
                  key={h.id}
                  className="flex min-h-52 flex-col gap-3 rounded-xl border border-line bg-surface-muted p-5"
                >
                  <span
                    className={`self-start rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${statusClass[h.status]}`}
                  >
                    {statusLabel[h.status]}
                  </span>
                  <h3 className="text-[21px] font-semibold">{h.name}</h3>
                  <p className="text-[15px] leading-relaxed text-ink-body">{h.desc}</p>
                  <p className="mt-auto text-sm text-ink-2">พื้นที่: {h.place}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-[1240px] px-6 pt-10 pb-14">
        <p className="rounded-xl border border-[#F0C9A8] bg-alert-tint px-5 py-4 text-[15px] text-[#3B2A1D]">
          เว็บไซต์นี้ทำขึ้นเพื่อการศึกษา ผลจำลองเป็นค่าประมาณ <strong>ไม่ใช่การพยากรณ์หรือระบบเตือนภัย</strong> หากเกิดเหตุจริง
          โปรดติดตามประกาศจากกรมป้องกันและบรรเทาสาธารณภัย สายด่วน 1784 หรือแจ้งเหตุไฟไหม้ 199
        </p>
      </footer>
    </>
  );
}
