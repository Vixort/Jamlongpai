'use client';

import type { FloodTool } from '@jamlongpai/sim-core';
import { depthColor, waterDepth } from '@jamlongpai/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CityData, TerrainMeta } from '../_lib/model';

type Pt = [number, number];

/** Centre of the view in city metres (x east, y north) and the scale in CSS pixels per metre. */
interface View {
  cx: number;
  cy: number;
  k: number;
}

export interface FloodMap2DProps {
  city: CityData;
  meta: TerrainMeta;
  /** Water depth per terrain cell, metres. */
  depth: Float32Array;
  /** Bumps whenever `depth` is recomputed. */
  depthVersion: number;
  barrier: boolean;
  peakCm: number;
  label?: string;
  zoomRef?: React.RefObject<((dir: 1 | -1) => void) | null>;
  /** A tap on the map (not a drag), in local metres. */
  onPick?: (x: number, y: number) => void;
  cursor?: 'pointer' | 'crosshair';
  /** The point being probed, with the depth there. */
  probe?: { x: number; y: number; cm: number } | null;
  tools?: FloodTool[];
  /** Walk to safety from the probe, local metres. */
  route?: Pt[] | null;
}

/** Same names and colours as the 3D markers. */
const TOOL_BADGE: Record<FloodTool['kind'], { text: string; bg: string }> = {
  sandbag: { text: 'กระสอบทราย', bg: '#B59B6A' },
  pump: { text: 'เครื่องสูบน้ำ', bg: '#E9B43C' },
  clog: { text: 'ท่ออุดตัน', bg: '#C8432B' },
};
const ROUTE = '#3BD16F';
/** A press that moves less than this (CSS px) is a tap, not a drag. */
const TAP_PX = 6;

const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
/** Building height buckets: the shadow each casts grows with height, so tall blocks stand out. */
const BUCKETS = [
  { max: 8, fill: '#7E8D88', shadow: 3 },
  { max: 15, fill: '#98A6A1', shadow: 6 },
  { max: 40, fill: '#B4C0BB', shadow: 12 },
  { max: Number.POSITIVE_INFINITY, fill: '#D3DCD8', shadow: 22 },
];
const COLORS = {
  ground: '#1B2C29',
  green: '#26412E',
  canal: '#245059',
  minor: '#34443F',
  major: '#4F5E59',
  deck: '#66746F',
  rail: '#8C7AA0',
  barrier: '#E89B2D',
};

const hexRgb = (hex: string): [number, number, number] => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function linePath(lines: Pt[][]) {
  const p = new Path2D();
  for (const l of lines) {
    const [first, ...rest] = l;
    if (!first) continue;
    p.moveTo(first[0], first[1]);
    for (const [x, y] of rest) p.lineTo(x, y);
  }
  return p;
}

function polyPath(polys: Pt[][]) {
  const p = new Path2D();
  for (const poly of polys) {
    const [first, ...rest] = poly;
    if (!first || rest.length < 2) continue;
    p.moveTo(first[0], first[1]);
    for (const [x, y] of rest) p.lineTo(x, y);
    p.closePath();
  }
  return p;
}

/** Strokes grouped by width, since a Path2D has one line width. */
function strokesByWidth(items: { c: Pt[]; w: number }[]) {
  const by = new Map<number, Pt[][]>();
  for (const it of items) {
    const w = Math.max(2, Math.round(it.w));
    const list = by.get(w) ?? [];
    list.push(it.c);
    by.set(w, list);
  }
  return [...by].map(([w, lines]) => ({ w, path: linePath(lines) }));
}

/**
 * The flood seen from above, drawn with Canvas 2D: far lighter than the 3D city, so it runs on any
 * machine. Same data as the 3D scene (the depth grid from the worker), coloured with the legend.
 * Drag to move, wheel or pinch to zoom; a tap is handed to `onPick` (probe or place a tool).
 */
export default function FloodMap2D({
  city,
  meta,
  depth,
  depthVersion,
  barrier,
  peakCm,
  label = 'น้ำลึกสุด',
  zoomRef,
  onPick,
  cursor = 'pointer',
  probe = null,
  tools = [],
  route = null,
}: FloodMap2DProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View | null>(null);
  const viewRef = useRef<View | null>(null);
  viewRef.current = view;
  const half = city.sizeM / 2;

  // Scale that fits the whole place, and the limits around it.
  const fit = size.w && size.h ? (Math.min(size.w, size.h) / city.sizeM) * 0.96 : 1;
  const clampView = useCallback(
    (v: View): View => {
      const k = Math.min(fit * 14, Math.max(fit * 0.7, v.k));
      return { k, cx: Math.min(half, Math.max(-half, v.cx)), cy: Math.min(half, Math.max(-half, v.cy)) };
    },
    [fit, half],
  );

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // First fit, and again when the place changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: refit only for a new place or first size
  useEffect(() => {
    if (size.w && size.h) setView({ cx: 0, cy: 0, k: fit });
  }, [city, size.w > 0]);

  const paths = useMemo(() => {
    const atGrade = city.roads.filter((r) => !r.e);
    return {
      green: polyPath((city.green ?? []).map((g) => g.p)),
      canalAreas: polyPath(city.water.filter((w) => w.p).map((w) => w.p as Pt[])),
      canalLines: strokesByWidth(city.water.filter((w) => w.c).map((w) => ({ c: w.c as Pt[], w: w.w ?? 8 }))),
      minor: strokesByWidth(atGrade.filter((r) => !MAJOR.has(r.k))),
      major: strokesByWidth(atGrade.filter((r) => MAJOR.has(r.k))),
      deck: strokesByWidth(city.roads.filter((r) => r.e)),
      rail: linePath((city.rail ?? []).map((r) => r.c)),
      barrier: linePath([city.barrier]),
      buildings: BUCKETS.map((b, i) =>
        polyPath(
          city.buildings.filter((x) => x.h < b.max && (i === 0 || x.h >= (BUCKETS[i - 1]?.max ?? 0))).map((x) => x.p),
        ),
      ),
    };
  }, [city]);

  // Water: one pixel per terrain cell, smoothed when drawn so edges are soft rather than square.
  const water = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = meta.width;
    c.height = meta.height;
    return c;
  }, [meta]);
  const ramp = useMemo(() => {
    const shallow = hexRgb(waterDepth[0].color);
    return (cm: number): [number, number, number, number] => {
      if (cm < 3) return [0, 0, 0, 0];
      const hex = depthColor(cm);
      if (!hex) return [...shallow, 90];
      return [...hexRgb(hex), 225];
    };
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: depthVersion signals a new depth array
  useEffect(() => {
    const ctx = water.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(meta.width, meta.height);
    for (let i = 0; i < depth.length; i++) {
      const [r, g, b, a] = ramp((depth[i] as number) * 100);
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
  }, [water, depth, depthVersion, meta, ramp]);

  // Draw on the next frame whenever anything shown changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: depthVersion signals new water
  useEffect(() => {
    const c = cv.current;
    if (!c || !view || !size.w) return;
    const id = requestAnimationFrame(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.round(size.w * dpr);
      const H = Math.round(size.h * dpr);
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
      }
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // City data runs a little past the modelled square, so the ground fills the whole view.
      ctx.fillStyle = COLORS.ground;
      ctx.fillRect(0, 0, W, H);
      // World → screen, with north up.
      const s = view.k * dpr;
      ctx.setTransform(s, 0, 0, -s, (size.w / 2 - view.cx * view.k) * dpr, (size.h / 2 + view.cy * view.k) * dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.fillStyle = COLORS.green;
      ctx.fill(paths.green);
      ctx.fillStyle = COLORS.canal;
      ctx.fill(paths.canalAreas);
      ctx.strokeStyle = COLORS.canal;
      for (const l of paths.canalLines) {
        ctx.lineWidth = l.w;
        ctx.stroke(l.path);
      }
      ctx.strokeStyle = COLORS.minor;
      for (const l of paths.minor) {
        ctx.lineWidth = l.w;
        ctx.stroke(l.path);
      }
      ctx.strokeStyle = COLORS.major;
      for (const l of paths.major) {
        ctx.lineWidth = l.w;
        ctx.stroke(l.path);
      }
      // Water over the ground and streets, under the buildings that stand in it.
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(water, meta.origin[0], meta.origin[1], meta.width * meta.cellSize, meta.height * meta.cellSize);
      // Shadows to the south-east, longer for taller buildings, then the roofs.
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      BUCKETS.forEach((b, i) => {
        const p = paths.buildings[i];
        if (!p) return;
        ctx.save();
        ctx.translate(b.shadow * 0.7, -b.shadow * 0.7);
        ctx.fill(p);
        ctx.restore();
      });
      BUCKETS.forEach((b, i) => {
        const p = paths.buildings[i];
        if (!p) return;
        ctx.fillStyle = b.fill;
        ctx.fill(p);
      });
      ctx.strokeStyle = COLORS.deck;
      for (const l of paths.deck) {
        ctx.lineWidth = l.w;
        ctx.stroke(l.path);
      }
      ctx.strokeStyle = COLORS.rail;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.stroke(paths.rail);
      ctx.setLineDash([]);
      if (barrier) {
        ctx.strokeStyle = COLORS.barrier;
        ctx.lineWidth = Math.max(4, 3 / view.k);
        ctx.stroke(paths.barrier);
      }
      // Placed tools, true to size where that is visible and never smaller than a fingertip mark.
      const px = 1 / view.k; // one CSS pixel in metres
      ctx.strokeStyle = 'rgba(11,25,23,0.9)';
      for (const t of tools) {
        ctx.lineWidth = 1.5 * px;
        if (t.kind === 'clog') {
          ctx.beginPath();
          ctx.arc(t.x, t.y, 58, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(200,67,43,0.16)';
          ctx.fill();
          ctx.strokeStyle = TOOL_BADGE.clog.bg;
          ctx.lineWidth = 3 * px;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(11,25,23,0.9)';
        } else if (t.kind === 'sandbag') {
          const r = Math.max(14, 6 * px);
          ctx.fillStyle = TOOL_BADGE.sandbag.bg;
          ctx.fillRect(t.x - r, t.y - r, r * 2, r * 2);
          ctx.strokeRect(t.x - r, t.y - r, r * 2, r * 2);
        } else {
          ctx.beginPath();
          ctx.arc(t.x, t.y, Math.max(4, 7 * px), 0, Math.PI * 2);
          ctx.fillStyle = TOOL_BADGE.pump.bg;
          ctx.fill();
          ctx.stroke();
        }
      }
      // The walk to safety: a dark casing under a bright line, and a disc where it ends.
      const [start, ...rest] = route ?? [];
      const end = rest[rest.length - 1];
      if (start && end) {
        const walk = linePath([[start, ...rest]]);
        ctx.strokeStyle = 'rgba(11,25,23,0.7)';
        ctx.lineWidth = 8 * px;
        ctx.stroke(walk);
        ctx.strokeStyle = ROUTE;
        ctx.lineWidth = 5 * px;
        ctx.stroke(walk);
        ctx.beginPath();
        ctx.arc(end[0], end[1], 8 * px, 0, Math.PI * 2);
        ctx.fillStyle = ROUTE;
        ctx.fill();
        ctx.lineWidth = 2 * px;
        ctx.stroke();
      }
      // Landmark names in screen space, once zoomed in enough to have room.
      if (view.k > fit * 2.2) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.font = '600 12px "IBM Plex Sans Thai", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(11,25,23,0.85)';
        ctx.fillStyle = '#F2F6F4';
        for (const l of city.landmarks ?? []) {
          const x = size.w / 2 + (l.x - view.cx) * view.k;
          const y = size.h / 2 - (l.y - view.cy) * view.k;
          if (x < -50 || y < -20 || x > size.w + 50 || y > size.h + 20) continue;
          ctx.strokeText(l.n, x, y);
          ctx.fillText(l.n, x, y);
        }
      }
    });
    return () => cancelAnimationFrame(id);
  }, [view, size, paths, water, depthVersion, barrier, city, meta, half, fit, tools, route]);

  /** Zoom by `f` keeping the point under (sx, sy) (CSS px in the canvas) where it is. */
  const zoomAt = useCallback(
    (f: number, sx: number, sy: number) => {
      const v = viewRef.current;
      if (!v) return;
      const wx = v.cx + (sx - size.w / 2) / v.k;
      const wy = v.cy - (sy - size.h / 2) / v.k;
      const k = Math.min(fit * 14, Math.max(fit * 0.7, v.k * f));
      setView(clampView({ k, cx: wx - (sx - size.w / 2) / k, cy: wy + (sy - size.h / 2) / k }));
    },
    [size, fit, clampView],
  );

  useEffect(() => {
    if (!zoomRef) return;
    zoomRef.current = (dir) => zoomAt(dir > 0 ? 1.5 : 1 / 1.5, size.w / 2, size.h / 2);
    return () => {
      zoomRef.current = null;
    };
  }, [zoomRef, zoomAt, size]);

  // Wheel needs a non-passive listener to keep the page from scrolling while zooming.
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // Drag to pan with one pointer, pinch with two.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [dragging, setDragging] = useState(false);
  /** Where the press began, and whether it stayed one still finger (a tap). */
  const press = useRef({ x: 0, y: 0, tap: false });
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointers.current.size === 0) press.current = { x: e.clientX, y: e.clientY, tap: true };
    else press.current.tap = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // a pointer the browser no longer tracks: panning still works without capture
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setDragging(true);
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ps = pointers.current;
    const prev = ps.get(e.pointerId);
    const v = viewRef.current;
    if (!prev || !v) return;
    if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > TAP_PX) press.current.tap = false;
    if (ps.size === 1) {
      setView(clampView({ ...v, cx: v.cx - (e.clientX - prev.x) / v.k, cy: v.cy + (e.clientY - prev.y) / v.k }));
    } else if (ps.size === 2) {
      const other = [...ps].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(prev.x - other.x, prev.y - other.y);
        const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        const r = e.currentTarget.getBoundingClientRect();
        if (before > 0) zoomAt(after / before, (e.clientX + other.x) / 2 - r.left, (e.clientY + other.y) / 2 - r.top);
      }
    }
    ps.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const had = pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) return;
    setDragging(false);
    const v = viewRef.current;
    if (!had || !press.current.tap || e.type !== 'pointerup' || !onPick || !v) return;
    const r = e.currentTarget.getBoundingClientRect();
    onPick(v.cx + (e.clientX - r.left - size.w / 2) / v.k, v.cy - (e.clientY - r.top - size.h / 2) / v.k);
  };

  /** World metres → CSS px in the map, or null when off screen. */
  const onScreen = (x: number, y: number) => {
    if (!view || !size.w) return null;
    const p = { x: size.w / 2 + (x - view.cx) * view.k, y: size.h / 2 - (y - view.cy) * view.k };
    return p.x > 0 && p.y > 0 && p.x < size.w && p.y < size.h ? p : null;
  };
  const pin = onScreen(city.lowSpot.x, city.lowSpot.y);
  const probeAt = probe ? onScreen(probe.x, probe.y) : null;

  return (
    <div ref={wrap} className="relative h-full w-full overflow-hidden bg-[#1B2C29]">
      <canvas
        ref={cv}
        role="img"
        aria-label={`แผนที่น้ำท่วม 2 มิติ ${label} ${peakCm} เซนติเมตร`}
        className="absolute inset-0 h-full w-full touch-none"
        style={{ cursor: dragging ? 'grabbing' : onPick ? cursor : 'grab' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      {pin && (
        <div
          className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center"
          style={{ left: pin.x, top: pin.y }}
        >
          <span className="whitespace-nowrap rounded-full bg-accent px-3 py-1.5 font-bold text-[#1A1206] text-sm">
            {label} <span className="font-mono">{peakCm}</span> ซม.
          </span>
          <span className="h-6 w-0.5 bg-accent" />
          <span className="size-3 translate-y-1/2 rounded-full bg-accent outline-[5px] outline-[rgba(232,155,45,0.3)] outline-solid" />
        </div>
      )}
      {tools.map((t, i) => {
        const at = onScreen(t.x, t.y);
        if (!at) return null;
        const badge = TOOL_BADGE[t.kind];
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: tools are only appended or removed as a whole list
            key={i}
            className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 font-semibold text-[#1A1206] text-[11px]"
            style={{ left: at.x, top: at.y - 30, background: badge.bg }}
          >
            {badge.text}
          </span>
        );
      })}
      {probe && probeAt && (
        <div
          className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center"
          style={{ left: probeAt.x, top: probeAt.y }}
        >
          <span className="whitespace-nowrap rounded-full bg-[#4B8CC4] px-3 py-1 font-bold text-sm text-white">
            <span className="font-mono">{Math.round(probe.cm)}</span> ซม.
          </span>
          <span className="h-7 w-0.5 bg-[#4B8CC4]" />
          <span className="size-2.5 translate-y-1/2 rounded-full bg-[#4B8CC4] outline-2 outline-white outline-solid" />
        </div>
      )}
      <Legend />
    </div>
  );
}

function Legend() {
  const items = waterDepth.map((d, i) => {
    const next = waterDepth[i + 1];
    return { color: d.color, text: next ? `${d.minCm}–${next.minCm}` : `${d.minCm}+` };
  });
  return (
    <div className="pointer-events-none absolute top-[72px] right-3 rounded-[14px] border border-white/16 bg-[rgba(14,31,29,0.8)] px-3 py-2 text-[#F2F6F4] text-[12px] md:top-auto md:right-6 md:bottom-[72px]">
      <p className="mb-1 font-semibold">ความลึกน้ำ (ซม.)</p>
      <ul className="flex gap-2">
        {items.map((it) => (
          <li key={it.text} className="flex items-center gap-1">
            <span className="size-3 rounded-sm" style={{ background: it.color }} />
            <span className="font-mono">{it.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
