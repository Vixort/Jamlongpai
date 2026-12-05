import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticleView } from '../../../_components/news/ArticleView';
import { getNews, listNews } from '../../../_lib/content';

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
  const more = (await listNews(4)).filter((x) => x.slug !== n.slug).slice(0, 3);
  return <ArticleView n={n} more={more} />;
}
