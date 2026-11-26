import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../../hazards';
import { FireClient } from '../../_components/FireClient';

const ready = featuredPlaces.filter((p) => p.status === 'ready' && p.model && p.hazards?.includes('fire'));

export function generateStaticParams() {
  return ready.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const place = ready.find((p) => p.slug === slug);
  return place
    ? {
        title: `จำลองไฟไหม้ ${place.name} · จำลองภัย`,
        description: `ดูว่าไฟลามในบ้านที่ปลูกชิดกันของ${place.name}เร็วแค่ไหนตามลมและฤดู และรถดับเพลิงเข้าถึงได้แค่ไหน`,
      }
    : {};
}

export default async function FirePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!ready.some((p) => p.slug === slug)) notFound();
  return <FireClient slug={slug} />;
}
