import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../../hazards';
import { WildfireClient } from '../../_components/WildfireClient';

const ready = featuredPlaces.filter((p) => p.status === 'ready' && p.model && p.hazards?.includes('wildfire'));

export function generateStaticParams() {
  return ready.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const place = ready.find((p) => p.slug === slug);
  return place
    ? {
        title: `จำลองไฟป่า ${place.name} · จำลองภัย`,
        description: `ดูว่าไฟป่าบน${place.name}ลามขึ้นเนินเร็วแค่ไหนตามลมและฤดู และแนวกันไฟช่วยได้อย่างไร บนภูเขาจริง 3 มิติ`,
      }
    : {};
}

export default async function WildfirePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!ready.some((p) => p.slug === slug)) notFound();
  return <WildfireClient slug={slug} />;
}
