'use client';

import { useEffect, useRef, useState } from 'react';
import { QUALITY_HINT, QUALITY_LABEL, type QualityPref } from './quality';

const PREFS: QualityPref[] = ['auto', 'high', 'medium', 'low', 'saver'];

/**
 * Phones only: sound, day/night and picture quality behind one "more" button, so the simulator's
 * top bar fits a 375 px screen. Wider screens show these as separate buttons.
 * `night` and `quality` are null in the 2D map, where they do nothing.
 */
export function SceneMenu({
  sound,
  onSound,
  night,
  onNight,
  quality,
  onQuality,
}: {
  sound: boolean;
  onSound: () => void;
  night: boolean | null;
  onNight: () => void;
  quality: QualityPref | null;
  onQuality: (p: QualityPref) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const row =
    'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] px-3 text-left font-semibold text-[#F2F6F4] hover:bg-white/10';

  return (
    <div ref={box} className="pointer-events-auto relative shrink-0 md:hidden">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label="ตั้งค่าฉาก: เสียง กลางวันกลางคืน และคุณภาพภาพ"
        onClick={() => setOpen((o) => !o)}
        className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] text-[#F2F6F4] backdrop-blur-[16px]"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="currentColor">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && (
        <div className="absolute top-full right-0 z-20 mt-2 flex max-h-[70vh] w-[250px] flex-col gap-1 overflow-y-auto rounded-[16px] border border-white/16 bg-[rgba(14,31,29,0.95)] p-1.5 text-[14px] shadow-lg">
          <button type="button" aria-pressed={sound} onClick={onSound} className={row}>
            เสียงฝน
            <span className="font-normal text-[#A9BDB6]">{sound ? 'เปิด' : 'ปิด'}</span>
          </button>
          {night !== null && (
            <button type="button" aria-pressed={night} onClick={onNight} className={row}>
              เวลา
              <span className="font-normal text-[#A9BDB6]">{night ? 'กลางคืน' : 'กลางวัน'}</span>
            </button>
          )}
          {quality !== null && (
            <fieldset aria-label="คุณภาพภาพ" className="mt-1 flex flex-col gap-1 border-white/12 border-t pt-2">
              <legend className="sr-only">คุณภาพภาพ</legend>
              <span aria-hidden="true" className="px-3 pb-1 text-[#A9BDB6] text-[12px]">
                คุณภาพภาพ
              </span>
              {PREFS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={p === quality}
                  onClick={() => onQuality(p)}
                  className={`flex min-h-11 w-full cursor-pointer flex-col items-start justify-center rounded-[12px] px-3 py-1.5 text-left font-semibold ${
                    p === quality ? 'bg-[#F2F6F4] text-[#0E1F1D]' : 'text-[#F2F6F4] hover:bg-white/10'
                  }`}
                >
                  {QUALITY_LABEL[p]}
                  <span className={`font-normal text-[12px] ${p === quality ? 'text-[#3C4F4B]' : 'text-[#A9BDB6]'}`}>
                    {QUALITY_HINT[p]}
                  </span>
                </button>
              ))}
            </fieldset>
          )}
        </div>
      )}
    </div>
  );
}
