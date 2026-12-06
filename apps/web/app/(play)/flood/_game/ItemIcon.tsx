import { ITEM_ART, type ItemKind } from './items';

/** One of the street items as a small SVG, the same picture the big screen draws. */
export function ItemIcon({ kind, size = 40 }: { kind: ItemKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g stroke="#1d1b18" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        {ITEM_ART[kind].map(([d, fill]) => (
          <path key={d} d={d} fill={fill || 'none'} />
        ))}
      </g>
    </svg>
  );
}
