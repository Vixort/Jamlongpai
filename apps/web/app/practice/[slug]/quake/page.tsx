import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../../hazards';
import { QuakeDrillClient } from '../../../simulate/_components/QuakeDrillClient';
import { drillFor, drills } from '../../../simulate/_lib/drills';

export function generateStaticParams() {
  return drills.filter((d) => d.hazard === 'quake').map((d) => ({ slug: d.place }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const drill = drillFor(slug, 'quake');
  const place = featuredPlaces.find((p) => p.slug === slug);
  return drill
    ? {
        title: `ซ้อมรับมือแผ่นดินไหว: ${drill.title} · จำลองภัย`,
        description: `สวมบทบาท${drill.role}ที่${place?.name ?? ''} ตัดสินใจตอนตึกโยกและหลังหยุดสั่น แล้วดูว่าควรทำอะไร`,
      }
    : {};
}

export default async function QuakePracticePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!drillFor(slug, 'quake')) notFound();
  return <QuakeDrillClient slug={slug} />;
}
