import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../hazards';
import { DrillClient } from '../../simulate/_components/DrillClient';
import { drillFor, drills } from '../../simulate/_lib/drills';

export function generateStaticParams() {
  return drills.filter((d) => d.hazard === 'flood').map((d) => ({ slug: d.place }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const drill = drillFor(slug);
  const place = featuredPlaces.find((p) => p.slug === slug);
  return drill
    ? {
        title: `ซ้อมรับมือน้ำท่วม: ${drill.title} · จำลองภัย`,
        description: `สวมบทบาท${drill.role}ที่${place?.name ?? ''} ตัดสินใจทีละขั้นตอนตอนน้ำขึ้น แล้วดูว่าควรทำอะไร`,
      }
    : {};
}

export default async function PracticePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!drillFor(slug)) notFound();
  return <DrillClient slug={slug} />;
}
