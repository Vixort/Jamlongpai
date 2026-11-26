import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { featuredPlaces } from '../../../hazards';
import { WildfireDrillClient } from '../../../simulate/_components/WildfireDrillClient';
import { drillFor, drills } from '../../../simulate/_lib/drills';

export function generateStaticParams() {
  return drills.filter((d) => d.hazard === 'wildfire').map((d) => ({ slug: d.place }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const drill = drillFor(slug, 'wildfire');
  const place = featuredPlaces.find((p) => p.slug === slug);
  return drill
    ? {
        title: `ซ้อมรับมือไฟป่า: ${drill.title} · จำลองภัย`,
        description: `สวมบทบาท${drill.role}ที่${place?.name ?? ''} ตัดสินใจตอนไฟป่าลามขึ้นเนิน แล้วดูว่าควรหนีไปทางไหน`,
      }
    : {};
}

export default async function WildfirePracticePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!drillFor(slug, 'wildfire')) notFound();
  return <WildfireDrillClient slug={slug} />;
}
