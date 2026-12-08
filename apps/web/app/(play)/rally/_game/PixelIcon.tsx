import { PAL, PIXELS, type PixelKind } from './pixels';

/** A 12×12 pixel-art item drawn as crisp SVG squares. */
export function PixelIcon({ kind, size = 48, label }: { kind: PixelKind; size?: number; label?: string }) {
  const rects: { x: number; y: number; c: string }[] = [];
  PIXELS[kind].forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = PAL[row[x] ?? '.'];
      if (c) rects.push({ x, y, c });
    }
  });
  return (
    <svg
      viewBox="0 0 12 12"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rects.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={1} height={1} fill={r.c} />
      ))}
    </svg>
  );
}
