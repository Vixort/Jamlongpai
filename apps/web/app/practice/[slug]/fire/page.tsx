import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../../hazards';
import { FireDrillClient } from '../../../simulate/_components/FireDrillClient';
import { drillFor, drills } from '../../../simulate/_lib/drills';

export function generateStaticParams() {
  return drills.filter((d) => d.hazard === 'fire').map((d) => ({ slug: d.place }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const drill = drillFor(slug, 'fire');
  const place = featuredPlaces.find((p) => p.slug === slug);
  return drill
    ? {
        title: `ซ้อมรับมือไฟไหม้: ${drill.title} · จำลองภัย`,
        description: `สวมบทบาท${drill.role}ที่${place?.name ?? ''} ตัดสินใจตอนไฟไหม้ในชุมชนตอนกลางดึก แล้วดูว่าควรทำอะไร`,
      }
    : {};
}

export default async function FirePracticePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!drillFor(slug, 'fire')) notFound();
  return <FireDrillClient slug={slug} />;
}
