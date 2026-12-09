'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { View } from './protocol';
import { TEAM_COLORS } from './sim';
import { STEP_M, type Track } from './track';

/**
 * The course from above in a corner: the road (shortcuts dashed), the finish, and every boat as a
 * dot in its team colour, yours bigger with a white ring. Drawn on a canvas each frame from the latest
 * view, so it costs React nothing.
 */
export function Minimap({
  track,
  view,
  team = -1,
  size = 132,
}: {
  track: Track;
  view: React.RefObject<View | null>;
  team?: number;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fit = useMemo(() => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < track.n; i++) {
      x0 = Math.min(x0, track.X[i]!);
      x1 = Math.max(x1, track.X[i]!);
      z0 = Math.min(z0, track.Z[i]!);
      z1 = Math.max(z1, track.Z[i]!);
    }
    const pad = 10;
    const k = (size - pad * 2) / Math.max(x1 - x0, z1 - z0, 1);
    const ox = (size - (x1 - x0) * k) / 2;
    const oz = (size - (z1 - z0) * k) / 2;
    // North up: x to the right is east (game x), forward z is up the screen.
    return (x: number, z: number): [number, number] => [ox + (x - x0) * k, size - (oz + (z - z0) * k)];
  }, [track, size]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = size * dpr;
    cv.height = size * dpr;
    const g = cv.getContext('2d');
    if (!g) return;
    const road = new Path2D();
    for (let i = 0; i < track.n; i += 2) {
      const [x, y] = fit(track.X[i]!, track.Z[i]!);
      if (i === 0) road.moveTo(x, y);
      else road.lineTo(x, y);
    }
    const cuts = new Path2D();
    for (const c of track.cuts) {
      const [ax, ay] = fit(c.x0, c.z0);
      const [bx, by] = fit(c.x0 + Math.sin(c.h) * c.len, c.z0 + Math.cos(c.h) * c.len);
      cuts.moveTo(ax, ay);
      cuts.lineTo(bx, by);
    }
    const fi = Math.min(track.n - 1, Math.round(track.finish / STEP_M));
    const [fx, fy] = fit(track.X[fi]!, track.Z[fi]!);
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, size, size);
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(11,15,20,0.85)';
      g.lineWidth = 7;
      g.stroke(road);
      g.strokeStyle = '#f4ecd8';
      g.lineWidth = 3;
      g.stroke(road);
      g.setLineDash([3, 3]);
      g.strokeStyle = '#f6d14a';
      g.lineWidth = 2;
      g.stroke(cuts);
      g.setLineDash([]);
      // The finish: a little chequered square.
      for (let a = 0; a < 2; a++)
        for (let b = 0; b < 2; b++) {
          g.fillStyle = (a + b) % 2 ? '#1d1b18' : '#ffffff';
          g.fillRect(fx - 4 + a * 4, fy - 4 + b * 4, 4, 4);
        }
      const v = view.current;
      if (!v) return;
      // Others first, yours on top.
      const order = v.boats.map((_, i) => i).sort((a, b) => (a === team ? 1 : b === team ? -1 : 0));
      for (const i of order) {
        const b = v.boats[i]!;
        const [x, y] = fit(b.x, b.z);
        const me = i === team;
        g.beginPath();
        g.arc(x, y, me ? 5.5 : 4, 0, Math.PI * 2);
        g.fillStyle = TEAM_COLORS[i] ?? '#888888';
        g.fill();
        g.lineWidth = me ? 2.5 : 1.5;
        g.strokeStyle = me ? '#ffffff' : '#1d1b18';
        g.stroke();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [track, fit, size, view, team]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none rounded-2xl bg-[rgba(11,15,20,0.55)]"
      style={{ width: size, height: size }}
    />
  );
}
