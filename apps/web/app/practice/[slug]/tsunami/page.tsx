import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../../hazards';
import { TsunamiDrillClient } from '../../../simulate/_components/TsunamiDrillClient';
import { drillFor, drills } from '../../../simulate/_lib/drills';

export function generateStaticParams() {
  return drills.filter((d) => d.hazard === 'tsunami').map((d) => ({ slug: d.place }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const drill = drillFor(slug, 'tsunami');
  const place = featuredPlaces.find((p) => p.slug === slug);
  return drill
    ? {
        title: `ซ้อมรับมือสึนามิ: ${drill.title} · จำลองภัย`,
        description: `สวมบทบาท${drill.role}ที่${place?.name ?? ''} ตัดสินใจตอนน้ำทะเลลดผิดปกติและคลื่นกำลังมา แล้วดูว่าไปทันไหม`,
      }
    : {};
}

export default async function TsunamiPracticePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!drillFor(slug, 'tsunami')) notFound();
  return <TsunamiDrillClient slug={slug} />;
}
