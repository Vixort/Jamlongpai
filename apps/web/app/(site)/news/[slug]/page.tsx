import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { NewsCard } from '../../../_components/news/NewsBlocks';
import { hazardLook } from '../../../_home/content';
import { getNews, listNews, thaiDate } from '../../../_lib/content';

export const revalidate = 300;

/** Built on first visit, then kept for `revalidate` seconds; new news needs no rebuild. */
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const n = await getNews((await params).slug);
  if (!n) return { title: 'ไม่พบข่าว · จำลองภัย' };
  return {
    title: `${n.title} · จำลองภัย`,
    description: n.summary,
    openGraph: { title: n.title, description: n.summary, images: n.coverUrl ? [n.coverUrl] : undefined },
  };
}

export default async function NewsArticle({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const n = await getNews(slug);
  if (!n) notFound();
  const look = n.hazard ? hazardLook[n.hazard] : undefined;
  const more = (await listNews(4)).filter((x) => x.slug !== n.slug).slice(0, 3);

  return (
    <div className="flex flex-col gap-14 px-4 py-8 md:px-8 md:py-12 xl:px-12">
      <article className="mx-auto flex w-full max-w-[760px] flex-col gap-5">
        <nav aria-label="เส้นทาง" className="text-[15px]">
          <Link href="/news" className="font-semibold text-primary no-underline hover:underline">
            ‹ ข่าวสารทั้งหมด
          </Link>
        </nav>
        <header className="flex flex-col gap-3">
          <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-2">
            {look && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink-body">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ background: look.dot }} />
                {look.kind}
              </span>
            )}
            <time dateTime={n.publishedAt.toISOString()}>{thaiDate(n.publishedAt)}</time>
          </p>
          <h1 className="text-balance font-bold text-[28px] leading-snug md:text-[38px]">{n.title}</h1>
          <p className="text-[18px] text-ink-body">{n.summary}</p>
        </header>
        {n.coverUrl && n.coverCredit && (
          <figure className="flex flex-col gap-2">
            <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-line">
              <Image
                src={n.coverUrl}
                alt=""
                fill
                priority
                sizes="(min-width: 800px) 760px, 100vw"
                className="object-cover"
              />
            </div>
            <figcaption className="text-[13px] text-ink-2">ภาพ: {n.coverCredit}</figcaption>
          </figure>
        )}
        <div className="flex flex-col gap-4 text-[17px] text-ink leading-[1.8]">
          {n.paragraphs.map((p) => (
            <p key={p.slice(0, 40)}>{p}</p>
          ))}
        </div>
        {n.sourceName && (
          <p className="border-line border-t pt-4 text-[14px] text-ink-2">
            ที่มา:{' '}
            {n.sourceUrl ? (
              <a href={n.sourceUrl} rel="noopener noreferrer" target="_blank" className="text-primary">
                {n.sourceName}
              </a>
            ) : (
              n.sourceName
            )}
          </p>
        )}
      </article>

      {more.length > 0 && (
        <section aria-labelledby="more-h" className="mx-auto flex w-full max-w-[1920px] flex-col gap-4">
          <h2 id="more-h" className="font-bold text-[22px]">
            ข่าวอื่นๆ
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((x) => (
              <li key={x.slug}>
                <NewsCard n={x} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
