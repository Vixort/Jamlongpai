import Image from 'next/image';
import Link from 'next/link';
import { hazardLook } from '../../_home/content';
import { type NewsItem, thaiDate } from '../../_lib/content';
import { photoBySrc } from '../../_lib/photos';
import { PhotoCredit } from '../PhotoCredit';
import { NAV_ICONS, NavIcon } from '../site/nav';
import { Marked } from './Marked';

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
function Cover({ n, sizes }: { n: NewsItem; sizes: string }) {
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
      <Image src={n.coverUrl} alt="" fill sizes={sizes} className="object-cover" />
      <span className="absolute right-2 bottom-2 max-w-[90%] truncate rounded-md bg-black/60 px-2 py-0.5 text-[11px] text-white">
        {n.coverCredit}
      </span>
    </>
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

/** "น้ำท่วม", or "จากทีม" for the project's own updates. */
export const newsKind = (n: NewsItem) =>
  n.sourceName === 'ทีมจำลองภัย' ? 'จากทีม' : ((n.hazard && hazardLook[n.hazard]?.kind) ?? 'เรื่องอื่นๆ');

/** The credit of a cover: linked to its Commons page when it is one of our registered photos. */
export function CoverCredit({ n, className }: { n: NewsItem; className: string }) {
  const photo = photoBySrc(n.coverUrl);
  if (photo) return <PhotoCredit photo={photo} className={className} />;
  return n.coverCredit ? <span className={className}>{n.coverCredit}</span> : null;
}

/** A story on the news page: no box, a big picture, and the point of the story highlighted. */
export function NewsStory({ n }: { n: NewsItem }) {
  return (
    <article className="group relative grid grid-cols-[116px_minmax(0,1fr)] items-start gap-3.5 sm:grid-cols-1">
      <div className="relative aspect-square overflow-hidden rounded-lg sm:aspect-[3/2]">
        {n.coverUrl && n.coverCredit ? (
          <Image
            src={n.coverUrl}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 116px"
            className="object-cover"
          />
        ) : (
          <Cover n={n} sizes="" />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="font-semibold text-[14px] text-ink-2">
          {newsKind(n)}, <time dateTime={n.publishedAt.toISOString()}>{thaiDate(n.publishedAt)}</time>
        </p>
        <h3 className="text-balance font-semibold text-[18px] leading-[1.45] sm:text-[23px]">
          <Link
            href={`/news/${n.slug}`}
            className="text-ink no-underline after:absolute after:inset-0 after:content-[''] group-hover:underline"
          >
            {n.title}
          </Link>
        </h3>
        <p className="text-[16px] text-ink-body">
          <Marked inline={n.summaryMarked} />
        </p>
        <CoverCredit n={n} className="relative w-fit text-[13px] text-ink-2" />
      </div>
    </article>
  );
}
