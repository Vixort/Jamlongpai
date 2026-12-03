import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { plainText } from '../../../_lib/article';
import { listHistory } from '../../../_lib/content';
import { photoById } from '../../../_lib/photos';
import { HistoryView } from '../HistoryView';

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

const find = async ({ params }: Props) => {
  const { slug } = await params;
  return (await listHistory()).find((e) => e.slug === slug);
};

export const generateStaticParams = async () => (await listHistory()).map(({ slug }) => ({ slug }));

export async function generateMetadata(props: Props): Promise<Metadata> {
  const e = await find(props);
  if (!e) return {};
  const photo = photoById(e.photo);
  return {
    title: `${e.short} ${e.year} · จำลองภัย`,
    description: plainText(e.summary),
    openGraph: photo && { images: [photo.src] },
  };
}

export default async function EventPage(props: Props) {
  if (!(await find(props))) notFound();
  return <HistoryView />;
}
