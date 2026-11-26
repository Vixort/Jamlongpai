'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { liveQuality, QUALITY_HINT, QUALITY_LABEL, type QualityPref } from './quality';

const PREFS: QualityPref[] = ['auto', 'high', 'medium', 'low', 'saver'];

/**
 * Top-bar menu to pick graphics quality. Shows the tier drawing now (in auto mode) and the frame
 * rate while the scene is moving; a still scene draws no frames, so then there is no number.
 */
export function QualityMenu({ pref, onPref }: { pref: QualityPref; onPref: (p: QualityPref) => void }) {
  const [open, setOpen] = useState(false);
  const live = useSyncExternalStore(liveQuality.subscribe, liveQuality.get, liveQuality.server);
  const tier = live.tier;
  // Re-check once a second whether the last reading is still fresh.
  const [now, setNow] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const fps = live.fps !== null && now - live.at < 2500 ? Math.round(live.fps) : null;
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const name = pref === 'auto' && tier ? `${QUALITY_LABEL.auto} · ${QUALITY_LABEL[tier]}` : QUALITY_LABEL[pref];
  const shown = fps === null ? name : `${name} · ${fps} fps`;

  return (
    <div ref={box} className="pointer-events-auto relative shrink-0">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`คุณภาพภาพ: ${name}`}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] px-3 font-semibold text-[#F2F6F4] text-[14px] backdrop-blur-[16px] hover:bg-[rgba(14,31,29,0.75)] md:px-4"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
        >
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="17" r="2" />
        </svg>
        <span className="sr-only md:not-sr-only">ภาพ: {shown}</span>
      </button>
      {open && (
        <fieldset
          aria-label="คุณภาพภาพ"
          className="absolute top-full right-0 z-20 mt-2 flex w-[260px] flex-col gap-1 rounded-[16px] border border-white/16 bg-[rgba(14,31,29,0.94)] p-1.5 shadow-lg"
        >
          {PREFS.map((p) => {
            const on = p === pref;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  onPref(p);
                  setOpen(false);
                }}
                className={`flex min-h-11 cursor-pointer flex-col items-start rounded-[12px] px-3 py-2 text-left ${
                  on ? 'bg-[#F2F6F4] text-[#0E1F1D]' : 'text-[#F2F6F4] hover:bg-white/10'
                }`}
              >
                <span className="font-semibold text-[14px]">
                  {QUALITY_LABEL[p]}
                  {p === 'auto' && pref === 'auto' && tier ? ` (ตอนนี้: ${QUALITY_LABEL[tier]})` : ''}
                </span>
                <span className={`text-[12px] ${on ? 'text-[#3C4F4B]' : 'text-[#A9BDB6]'}`}>{QUALITY_HINT[p]}</span>
              </button>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}
