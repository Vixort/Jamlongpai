'use client';

import { useEffect, useRef } from 'react';
import { figure, type Pose } from './draw';
import type { ItemKind } from './items';
import type { Look } from './look';

/** A character on a little canvas of its own, for the lobby, the podium and the phone. */
export function Figure({
  look,
  pose = 'idle',
  height,
  item = null,
  face = 1,
  label,
}: {
  look: Look;
  pose?: Pose;
  height: number;
  item?: ItemKind | null;
  face?: 1 | -1;
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const width = Math.round(height * 0.75);

  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext('2d');
    if (!cv || !c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(width * dpr);
    cv.height = Math.round(height * dpr);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, width, height);
      // The design's box is 120 × 200 with the feet near the bottom; leave room for raised arms.
      figure(c, look, width / 2, height * 0.9, height * 0.82, {
        pose,
        t: (now - start) / 1000,
        face,
        item,
        calm,
      });
      if (!calm) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [look, pose, height, width, item, face]);

  return <canvas ref={ref} role="img" aria-label={label ?? 'ตัวละคร'} style={{ width, height }} className="block" />;
}
