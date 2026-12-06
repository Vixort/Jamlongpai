'use client';

import { useMemo } from 'react';
import { makeQr } from './qr';

/** The link a QR code on a big screen carries: opens /join with the code and goes straight into the room. */
export const qrJoinLink = (origin: string, code: string) => `${origin}/join?code=${code}&go=1`;

/** A QR code drawn as one SVG path, with the 4-module quiet zone scanners need. */
export function RoomQr({ text, label, className }: { text: string; label: string; className?: string }) {
  const { d, n } = useMemo(() => {
    const m = makeQr(text);
    let path = '';
    for (const [y, row] of m.entries())
      for (const [x, dark] of row.entries()) if (dark) path += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { d: path, n: m.length + 8 };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label} shapeRendering="crispEdges" className={className}>
      <rect width={n} height={n} fill="#fff" />
      <path d={d} fill="#1d1b18" />
    </svg>
  );
}
