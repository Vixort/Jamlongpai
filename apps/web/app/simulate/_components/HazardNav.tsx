import type { HazardId } from '@jamlongpai/ui';
import Link from 'next/link';
import { featuredPlaces, placeHref } from '../../hazards';

const NAME: Partial<Record<HazardId, string>> = {
  flood: 'น้ำท่วม',
  quake: 'แผ่นดินไหว',
  fire: 'ไฟไหม้',
  wildfire: 'ไฟป่า',
  tsunami: 'สึนามิ',
};

/** Switch between the hazards this place has a simulator for; hidden when it has only one. */
export function HazardNav({ slug, current, className = '' }: { slug: string; current: HazardId; className?: string }) {
  const place = featuredPlaces.find((p) => p.slug === slug);
  const list = place?.hazards ?? ['flood'];
  if (!place || list.length < 2) return null;
  return (
    <nav
      aria-label="ภัย"
      className={`pointer-events-auto rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] p-1 text-[14px] backdrop-blur-[16px] ${className || 'flex'}`}
    >
      {list.map((h) =>
        h === current ? (
          <span
            key={h}
            aria-current="page"
            className="rounded-full bg-[#F2F6F4] px-4 py-2 font-semibold text-[#0E1F1D]"
          >
            {NAME[h]}
          </span>
        ) : (
          <Link key={h} href={placeHref(place, h)} className="rounded-full px-4 py-2 text-[#C9D6D1] hover:text-white">
            {NAME[h]}
          </Link>
        ),
      )}
    </nav>
  );
}
