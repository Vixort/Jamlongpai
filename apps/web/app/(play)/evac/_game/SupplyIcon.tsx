import { type Kind, ORANGE, SHAPES } from './supplies';

/** A thing from the evacuation centre as SVG, for the phone and the HTML around the big screen. */
export function SupplyIcon({
  kind,
  size = 40,
  tint = ORANGE,
  label,
}: {
  kind: Kind;
  size?: number;
  tint?: string;
  label?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="block shrink-0"
    >
      {SHAPES[kind].map(([d, fill]) => (
        <path
          key={d}
          d={d}
          fill={fill === 'tint' ? tint : fill}
          stroke="#1d1b18"
          strokeWidth={3}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
