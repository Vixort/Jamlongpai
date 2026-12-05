import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ARCADE } from '../../../../_lib/games';
import { photos } from '../../../../_lib/photos';
import { Arcade } from './Arcade';

type Props = { params: Promise<{ game: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => ARCADE.map((g) => ({ game: g.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { game } = await params;
  const g = ARCADE.find((x) => x.id === game);
  return g ? { title: `${g.title} · คลังเกมเรียนรู้ · จำลองภัย`, description: g.how } : {};
}

export default async function ArcadePage({ params }: Props) {
  const { game } = await params;
  const g = ARCADE.find((x) => x.id === game);
  if (!g) notFound();
  return <Arcade game={g} stamp={{ id: g.id, name: g.title, photo: photos[g.photo] }} />;
}
