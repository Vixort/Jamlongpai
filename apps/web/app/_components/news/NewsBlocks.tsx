import Image from 'next/image';
import Link from 'next/link';
import { hazardLook } from '../../_home/content';
import { type NewsItem, thaiDate } from '../../_lib/content';
import { NAV_ICONS, NavIcon } from '../site/nav';

function Meta({ n }: { n: NewsItem }) {
  const look = n.hazard ? hazardLook[n.hazard] : undefined;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-2">
      {look && (
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink-body">
          <span aria-hidden="true" className="size-2 rounded-full" style={{ background: look.dot }} />
          {look.kind}
        </span>
      )}
      <time dateTime={n.publishedAt.toISOString()}>{thaiDate(n.publishedAt)}</time>
      {n.sourceName && <span>· {n.sourceName}</span>}
    </span>
  );
}

/** A cover picture with its credit on it; a plain tinted panel when the item has no picture. */
function Cover({ n, sizes, priority }: { n: NewsItem; sizes: string; priority?: boolean }) {
  if (!n.coverUrl || !n.coverCredit) {
    const look = n.hazard ? hazardLook[n.hazard] : undefined;
    const ink = look?.dot ?? '#1E5A4F';
    return (
      <div
        aria-hidden="true"
        className="flex h-full flex-col items-center justify-center gap-2"
        style={{ background: `linear-gradient(135deg, ${ink}1f, ${ink}3d)` }}
      >
        <span className="flex size-14 items-center justify-center rounded-2xl bg-white/80" style={{ color: ink }}>
          <NavIcon className="size-7">{NAV_ICONS.news}</NavIcon>
        </span>
        <span className="font-semibold text-[14px] text-ink-body">{look ? look.kind : 'ประกาศจากทีม'}</span>
      </div>
    );
  }
  return (
    <>
      <Image src={n.coverUrl} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
      <span className="absolute right-2 bottom-2 max-w-[90%] truncate rounded-md bg-black/60 px-2 py-0.5 text-[11px] text-white">
        {n.coverCredit}
      </span>
    </>
  );
}

/**
 * The newest item, readable without clicking: picture, headline and the first paragraph in full.
 */
export function NewsLead({ n }: { n: NewsItem }) {
  return (
    <article className="grid overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-[1.1fr_1fr]">
      <div className="relative aspect-[16/9] md:aspect-auto md:min-h-[300px]">
        <Cover n={n} sizes="(min-width: 768px) 640px, 100vw" />
      </div>
      <div className="flex flex-col gap-3 p-5 md:p-7">
        <Meta n={n} />
        <h3 className="text-balance font-bold text-[22px] leading-snug md:text-[26px]">
          <Link href={`/news/${n.slug}`} className="text-ink no-underline hover:underline">
            {n.title}
          </Link>
        </h3>
        <p className="text-[16px] text-ink-body leading-relaxed">{n.paragraphs[0] ?? n.summary}</p>
        <Link
          href={`/news/${n.slug}`}
          className="mt-auto flex min-h-11 w-fit items-center gap-1 font-semibold text-primary no-underline hover:underline"
        >
          อ่านต่อ<span className="sr-only">: {n.title}</span>
          <span aria-hidden="true">›</span>
        </Link>
      </div>
    </article>
  );
}

/** A news card for rails and lists: picture, headline and summary; the whole card links. */
export function NewsCard({ n }: { n: NewsItem }) {
  return (
    <Link
      href={`/news/${n.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface text-ink no-underline transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(29,27,24,0.12)] motion-reduce:hover:translate-y-0"
    >
      <div className="relative aspect-[16/9] overflow-hidden border-line border-b">
        <Cover n={n} sizes="(min-width: 1024px) 380px, (min-width: 768px) 45vw, 78vw" />
      </div>
      <div className="flex flex-1 flex-col gap-2 px-4 pt-3.5 pb-4">
        <Meta n={n} />
        <h3 className="font-semibold text-[18px] leading-snug group-hover:underline">{n.title}</h3>
        <p className="line-clamp-3 text-[15px] text-ink-body leading-relaxed">{n.summary}</p>
      </div>
    </Link>
  );
}

/**
 * "ข่าวล่าสุด" for the home page and the member menu: the newest item to read at once, then the next
 * few as cards. Renders nothing when there is no news (or the database is unreachable).
 */
export function LatestNews({ items, id = 'news' }: { items: NewsItem[]; id?: string }) {
  const [lead, ...rest] = items;
  if (!lead) return null;
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex scroll-mt-32 flex-col gap-4 px-4 md:px-0">
      <div className="flex items-end justify-between gap-4">
        <h2 id={`${id}-h`} className="font-bold text-[22px] md:text-[26px]">
          ข่าวล่าสุด
        </h2>
        <Link
          href="/news"
          className="flex min-h-11 flex-none items-center gap-0.5 font-semibold text-[15px] text-primary no-underline hover:underline"
        >
          ดูทั้งหมด<span aria-hidden="true">›</span>
        </Link>
      </div>
      <NewsLead n={lead} />
      {rest.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rest.slice(0, 3).map((n) => (
            <li key={n.slug}>
              <NewsCard n={n} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
