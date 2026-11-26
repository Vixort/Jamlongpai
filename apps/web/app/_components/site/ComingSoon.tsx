import Link from 'next/link';

/**
 * A page that has its place in the menu but not its content yet: says what will be here and when,
 * so no link in the site leads to a 404.
 */
export function ComingSoon({
  title,
  lead,
  items,
  phase,
  tone = 'paper',
}: {
  title: string;
  lead: string;
  /** What the finished page will offer. */
  items: string[];
  /** Backlog phase that builds it, e.g. "S3". */
  phase: string;
  tone?: 'paper' | 'surface';
}) {
  return (
    <div className={`flex flex-1 flex-col ${tone === 'paper' ? 'bg-paper' : 'bg-surface'}`}>
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-4 py-12 md:px-6 md:py-16">
        <span className="w-fit rounded-full bg-[#ECE4D6] px-3 py-1 font-semibold text-[13px] text-ink-2">
          กำลังพัฒนา · {phase}
        </span>
        <h1 className="text-balance font-bold text-[30px] md:text-[38px]">{title}</h1>
        <p className="text-[17px] text-ink-body">{lead}</p>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="mb-2 font-semibold text-[17px]">หน้านี้จะมี</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-ink-body">
            {items.map((it) => (
              <li key={it}>{it}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/simulate/dindaeng-ratchathewi"
            className="flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-white no-underline hover:bg-primary-strong"
          >
            ลองจำลองน้ำท่วมระหว่างรอ
          </Link>
          <Link
            href="/"
            className="flex min-h-11 items-center rounded-full border border-line px-5 font-semibold text-ink no-underline hover:bg-white"
          >
            กลับหน้าแรก
          </Link>
        </div>
      </div>
    </div>
  );
}
