import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../../hazards';
import { TsunamiClient } from '../../_components/TsunamiClient';

const ready = featuredPlaces.filter((p) => p.status === 'ready' && p.model && p.hazards?.includes('tsunami'));

export function generateStaticParams() {
  return ready.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const place = ready.find((p) => p.slug === slug);
  return place
    ? {
        title: `จำลองสึนามิ ${place.name} · จำลองภัย`,
        description: `ดูว่าคลื่นสึนามิขึ้นฝั่งที่${place.name}ไกลแค่ไหน น้ำลึกเท่าไร และต้องเดินไปที่สูงไกลแค่ไหน`,
      }
    : {};
}

export default async function TsunamiPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!ready.some((p) => p.slug === slug)) notFound();
  return <TsunamiClient slug={slug} />;
}
