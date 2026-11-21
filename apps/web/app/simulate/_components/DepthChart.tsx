import { useId, useRef, useState } from 'react';
import { formatHours } from '../_lib/model';

type Series = { h: number; cm: number }[];

const W = 640;
const H = 260;
const PAD = { l: 44, r: 16, t: 16, b: 34 };

/**
 * Depth at the low spot over time. The solid line is the current setup; the dashed one is the
 * comparison run (a saved scenario, the mission's starting point, or the barrier flipped).
 */
export function DepthChart({
  series,
  ghost,
  labels,
  duration,
  end,
  hours,
}: {
  series: Series;
  ghost: Series;
  /** Legend for the solid line, the dashed line, and the dashed line's short tooltip name. */
  labels: { now: string; ghost: string; ghostShort: string };
  duration: number;
  end: number;
  hours: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const titleId = useId();
  const maxCm = Math.max(40, ...series.map((p) => p.cm), ...ghost.map((p) => p.cm));
  const top = Math.ceil(maxCm / 20) * 20;
  const x = (h: number) => PAD.l + (h / end) * (W - PAD.l - PAD.r);
  const y = (cm: number) => PAD.t + (1 - cm / top) * (H - PAD.t - PAD.b);
  const path = (s: Series) => s.map((p, i) => `${i ? 'L' : 'M'}${x(p.h).toFixed(1)},${y(p.cm).toFixed(1)}`).join('');
  const area = series.length ? `${path(series)}L${x(series[series.length - 1]?.h ?? 0)},${y(0)}L${x(0)},${y(0)}Z` : '';
  const ticks = Array.from({ length: top / 20 + 1 }, (_, i) => i * 20);
  const hourTicks = Array.from({ length: Math.floor(end) + 1 }, (_, i) => i);

  const pick = (clientX: number) => {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return;
    const sx = ((clientX - r.left) / r.width) * W;
    const h = Math.min(end, Math.max(0, ((sx - PAD.l) / (W - PAD.l - PAD.r)) * end));
    setHover(h);
  };
  // Both series step evenly from 0 h; either may still be computing and end early.
  const nearest = (s: Series, h: number) => {
    const step = (s[1]?.h ?? 0) - (s[0]?.h ?? 0);
    return step > 0 ? s[Math.round(h / step)] : undefined;
  };
  const hp = hover == null ? null : nearest(series, hover);
  const hg = hover == null ? null : nearest(ghost, hover);

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[#C9D6D1] text-sm">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-0.5 w-6 rounded bg-[#8DBBE0]" />
          {labels.now}
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="w-6 border-[#A9BDB6] border-t-2 border-dashed" />
          {labels.ghost}
        </span>
      </div>
      <div className="relative">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full touch-none select-none"
          role="img"
          aria-labelledby={titleId}
          onPointerMove={(e) => pick(e.clientX)}
          onPointerDown={(e) => pick(e.clientX)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
        >
          <title id={titleId}>
            กราฟความลึกน้ำที่จุดต่ำตามเวลา สูงสุด {Math.round(Math.max(0, ...series.map((p) => p.cm)))} เซนติเมตร
          </title>
          <rect
            x={x(0)}
            y={PAD.t}
            width={x(duration) - x(0)}
            height={H - PAD.t - PAD.b}
            fill="rgba(141,187,224,0.08)"
          />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.08)" />
              <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#A9BDB6" className="font-mono">
                {t}
              </text>
            </g>
          ))}
          {hourTicks.map((h) => (
            <text key={h} x={x(h)} y={H - 12} textAnchor="middle" fontSize="12" fill="#A9BDB6" className="font-mono">
              {h} ชม.
            </text>
          ))}
          {top >= 30 && (
            <g>
              <line
                x1={PAD.l}
                x2={W - PAD.r}
                y1={y(30)}
                y2={y(30)}
                stroke="#F0B45A"
                strokeDasharray="2 4"
                opacity="0.7"
              />
              <text x={W - PAD.r} y={y(30) - 6} textAnchor="end" fontSize="12" fill="#F0B45A">
                รถเก๋งผ่านไม่ได้
              </text>
            </g>
          )}
          <path d={area} fill="rgba(75,140,196,0.22)" />
          <path d={path(ghost)} fill="none" stroke="#A9BDB6" strokeWidth="2" strokeDasharray="5 5" />
          <path d={path(series)} fill="none" stroke="#8DBBE0" strokeWidth="2.5" strokeLinejoin="round" />
          <line x1={x(hours)} x2={x(hours)} y1={PAD.t} y2={H - PAD.b} stroke="#E89B2D" strokeWidth="2" />
          {hp && (
            <g>
              <line x1={x(hp.h)} x2={x(hp.h)} y1={PAD.t} y2={H - PAD.b} stroke="rgba(255,255,255,0.4)" />
              <circle cx={x(hp.h)} cy={y(hp.cm)} r="5" fill="#8DBBE0" stroke="#0E1F1D" strokeWidth="2" />
            </g>
          )}
          <text x={PAD.l} y={PAD.t - 4} fontSize="12" fill="#A9BDB6">
            ซม.
          </text>
        </svg>
        {hp && hg && (
          <div
            className="pointer-events-none absolute top-2 rounded-xl border border-white/15 bg-[#0A1715]/95 px-3 py-2 text-sm text-white"
            style={{
              left: `${(x(hp.h) / W) * 100}%`,
              transform: `translateX(${hp.h > end / 2 ? 'calc(-100% - 10px)' : '10px'})`,
            }}
          >
            <div className="font-mono text-[#C9D6D1]">{formatHours(hp.h)} ชม.</div>
            <div>
              ตอนนี้ <span className="font-mono font-semibold">{Math.round(hp.cm)}</span> ซม.
            </div>
            <div className="text-[#C9D6D1]">
              {labels.ghostShort} <span className="font-mono">{Math.round(hg.cm)}</span> ซม.
            </div>
          </div>
        )}
      </div>
    </figure>
  );
}
