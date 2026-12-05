import { EVENTS } from '@jamlongpai/db/events';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GAMES } from '../../../../_lib/games';
import { photoById, photos } from '../../../../_lib/photos';
import { BagGame } from './BagGame';
import { QuizGame } from './QuizGame';
import { CLAIMS, QUIZZES } from './questions';
import { RumorGame } from './RumorGame';
import { type Happening, TimelineGame } from './TimelineGame';

type Props = { params: Promise<{ game: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => GAMES.map((g) => ({ game: g.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { game } = await params;
  const g = GAMES.find((x) => x.id === game);
  return g ? { title: `${g.title} · คลังเกมเรียนรู้ · จำลองภัย`, description: g.sub } : {};
}

/**
 * Natural disasters only: fires and accidents that killed people should not be sorted for points.
 * Two events of the same name (the Bangkok floods) cannot be told apart by title, so neither is used.
 */
const POOL: Happening[] = EVENTS.flatMap((e) => {
  const photo = photoById(e.photo);
  const unique = EVENTS.filter((x) => x.short === e.short).length === 1;
  return photo && unique && e.hazard !== 'fire' && e.hazard !== 'accident'
    ? [{ slug: e.slug, year: e.year, title: e.short, photo }]
    : [];
});
const FIRST = [
  'andaman-tsunami-2547',
  'myanmar-quake-2568',
  'typhoon-gay-2532',
  'great-flood-2554',
  'south-flood-2553',
];

export default async function PlayPage({ params }: Props) {
  const { game } = await params;
  const g = GAMES.find((x) => x.id === game);
  if (!g) notFound();
  const stamp = { id: g.id, name: g.title, photo: photos[g.photo] };
  switch (g.id) {
    case 'flood':
    case 'dust':
      return <QuizGame questions={QUIZZES[g.id]} stamp={stamp} />;
    case 'rumor':
      return <RumorGame claims={CLAIMS} stamp={stamp} />;
    case 'timeline':
      return (
        <TimelineGame pool={POOL} first={FIRST.flatMap((s) => POOL.find((e) => e.slug === s) ?? [])} stamp={stamp} />
      );
    case 'bag':
      return <BagGame stamp={stamp} />;
  }
}
