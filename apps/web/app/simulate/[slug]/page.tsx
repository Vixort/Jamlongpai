import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../hazards';
import { SimulateClient } from '../_components/SimulateClient';

const ready = featuredPlaces.filter(
  (p) => p.status === 'ready' && p.model && (p.hazards ?? ['flood']).includes('flood'),
);

export function generateStaticParams() {
  return ready.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const place = ready.find((p) => p.slug === slug);
  return place
    ? {
        title: `จำลองน้ำท่วม ${place.name} · จำลองภัย`,
        description: `ลองปรับฝนและคันกั้นน้ำ แล้วดูน้ำท่วมขังที่${place.name}บนเมือง 3 มิติ`,
      }
    : {};
}

export default async function SimulatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!ready.some((p) => p.slug === slug)) notFound();
  return <SimulateClient slug={slug} />;
}
