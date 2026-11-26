import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../../hazards';
import { QuakeClient } from '../../_components/QuakeClient';

const ready = featuredPlaces.filter((p) => p.status === 'ready' && p.model && p.hazards?.includes('quake'));

export function generateStaticParams() {
  return ready.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const place = ready.find((p) => p.slug === slug);
  return place
    ? {
        title: `จำลองแผ่นดินไหว ${place.name} · จำลองภัย`,
        description: `เลือกรอยเลื่อนแล้วดูว่าตึกไหนใน${place.name}โยกแรง และทำไมแผ่นดินไหวไกลๆ ทำให้ตึกสูงในกรุงเทพฯ โยกได้`,
      }
    : {};
}

export default async function QuakePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!ready.some((p) => p.slug === slug)) notFound();
  return <QuakeClient slug={slug} />;
}
