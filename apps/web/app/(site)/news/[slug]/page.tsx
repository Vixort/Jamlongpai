import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MARK_SWATCH, Marked } from '../../../_components/news/Marked';
import { CoverCredit, NewsStory, newsKind } from '../../../_components/news/NewsBlocks';
import { NewsReader } from '../../../_components/news/NewsReader';
import { PhotoCredit } from '../../../_components/PhotoCredit';
import type { Article, Block } from '../../../_lib/article';
import { getNews, listNews, thaiDate } from '../../../_lib/content';
import { photoById } from '../../../_lib/photos';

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

function Body({ blocks }: { blocks: Block[] }) {
  return blocks.map((b, i) => {
    const key = `${b.t}-${i}`;
    if (b.t === 'h')
      return (
        <h2 key={key} className="mt-5 text-balance font-bold text-[1.5em] leading-[1.45] first:mt-0">
          <Marked inline={b.inline} />
        </h2>
      );
    if (b.t === 'p')
      return (
        <p key={key}>
          <Marked inline={b.inline} />
        </p>
      );
    if (b.t === 'photos') {
      const pics = b.ids.map(photoById).filter((p) => p !== undefined);
      return (
        <div key={key} className={`grid gap-x-1 gap-y-5 ${pics.length > 1 ? 'sm:grid-cols-[1.4fr_1fr]' : ''}`}>
          {pics.map((p) => (
            <figure key={p.src} className="flex flex-col gap-2">
              <div className={`relative ${pics.length > 1 ? 'h-[300px]' : 'aspect-[16/9]'}`}>
                <Image
                  src={p.src}
                  alt={p.alt}
                  fill
                  sizes="(min-width: 800px) 740px, 100vw"
                  style={{ objectPosition: p.focus }}
                  className="object-cover"
                />
              </div>
              <figcaption className="flex flex-col pr-2 text-[14px] text-ink-2 leading-[1.6]">
                {p.caption}
                <PhotoCredit photo={p} className="w-fit text-ink-2" />
              </figcaption>
            </figure>
          ))}
        </div>
      );
    }
    const List = b.t;
    return (
      <List key={key} className={`flex flex-col gap-3 pl-[1.4em] ${b.t === 'ol' ? 'list-decimal' : 'list-disc'}`}>
        {b.items.map((it) => (
          <li key={it.map((x) => x.text).join('')}>
            <Marked inline={it} />
          </li>
        ))}
      </List>
    );
  });
}

/** What the story says in short: its labelled highlights, each linking to its sentence, and its facts. */
function Side({ article: { points, facts } }: { article: Article }) {
  return (
    <div className="flex flex-col gap-9">
      {points.length > 0 && (
        <nav aria-labelledby="pts-h">
          <h2 id="pts-h" className="mb-2 font-bold text-[22px]">
            ประเด็นในเรื่องนี้
          </h2>
          <ol className="border-line border-t">
            {points.map((p) => (
              <li key={p.id} className="border-line border-b">
                <a
                  href={`#${p.id}`}
                  className="flex min-h-12 items-center gap-3 py-1.5 text-ink no-underline hover:underline"
                >
                  <span
                    aria-hidden="true"
                    className="size-4 flex-none rounded-[3px]"
                    style={{ background: MARK_SWATCH[p.kind] }}
                  />
                  {p.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      {facts.length > 0 && (
        <section aria-labelledby="facts-h">
          <h2 id="facts-h" className="mb-2 font-bold text-[22px]">
            ข้อมูลโดยย่อ
          </h2>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 text-[16px]">
            {facts.map((f) => (
              <div key={f.name} className="contents">
                <dt className="text-ink-2">{f.name}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}

export default async function NewsArticle({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const n = await getNews(slug);
  if (!n) notFound();
  const { article } = n;
  const more = (await listNews(4)).filter((x) => x.slug !== n.slug).slice(0, 3);
  const hasSide = article.points.length > 0 || article.facts.length > 0;

  return (
    <>
      <article className="bg-surface">
        <header className="bg-[#171512] text-surface">
          <div className="mx-auto flex max-w-[1920px] flex-col gap-4 px-4 py-8 md:px-8 md:py-14 xl:px-12">
            <Link href="/news" className="flex min-h-11 w-fit items-center font-semibold text-[#FFCF70] text-[16px]">
              ข่าวสารทั้งหมด
            </Link>
            <p className="font-semibold text-[#D9D2C4]">
              {newsKind(n)}, <time dateTime={n.publishedAt.toISOString()}>{thaiDate(n.publishedAt)}</time>
            </p>
            <h1 className="max-w-[20em] text-balance font-bold text-[32px] leading-[1.28] md:text-[46px] xl:text-[60px]">
              {n.title}
            </h1>
            <p className="max-w-[42em] text-[#E8E1D4] text-[18px] leading-[1.75] md:text-[20px]">{n.summary}</p>
          </div>
          {n.coverUrl && n.coverCredit && (
            <figure>
              <div className="relative h-[clamp(260px,42vw,640px)]">
                <Image src={n.coverUrl} alt="" fill priority sizes="100vw" className="object-cover" />
              </div>
              <figcaption className="mx-auto max-w-[1920px] px-4 py-2.5 text-[#D9D2C4] text-[14px] md:px-8 xl:px-12">
                <CoverCredit n={n} className="text-[#D9D2C4]" />
              </figcaption>
            </figure>
          )}
        </header>
        <NewsReader hasMarks={article.hasMarks} aside={hasSide ? <Side article={article} /> : undefined}>
          <div className="flex flex-col gap-6 text-ink leading-[1.95]">
            <Body blocks={article.blocks} />
          </div>
          {n.sourceName && (
            <div className="mt-12 border-line border-t pt-5 text-[15px] text-ink-2">
              ที่มา:{' '}
              {n.sourceUrl ? (
                <a href={n.sourceUrl} rel="noopener noreferrer" target="_blank" className="text-primary">
                  {n.sourceName}
                </a>
              ) : (
                n.sourceName
              )}
            </div>
          )}
        </NewsReader>
      </article>

      {more.length > 0 && (
        <section aria-labelledby="more-h" className="bg-paper">
          <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-6 px-4 py-12 md:px-8 md:py-14 xl:px-12">
            <h2 id="more-h" className="font-bold text-[26px] md:text-[30px]">
              อ่านต่อ
            </h2>
            <ul className="grid gap-x-7 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((x) => (
                <li key={x.slug}>
                  <NewsStory n={x} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
