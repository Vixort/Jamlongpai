'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { liveQuality, QUALITY_HINT, QUALITY_LABEL, type QualityPref } from './quality';

const PREFS: QualityPref[] = ['auto', 'high', 'medium', 'low', 'saver'];

/**
 * What the scene draws now: the tier (in auto mode) and the frame rate while it is moving.
 * A still scene draws no frames, so then there is no number.
 */
function LiveQualityText({ pref }: { pref: QualityPref }) {
  const live = useSyncExternalStore(liveQuality.subscribe, liveQuality.get, liveQuality.server);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const name =
    pref === 'auto' && live.tier ? `${QUALITY_LABEL.auto} · ${QUALITY_LABEL[live.tier]}` : QUALITY_LABEL[pref];
  return live.fps !== null && now - live.at < 2500 ? `${name} · ${Math.round(live.fps)} fps` : name;
}

/**
 * Everything about how the scene looks and sounds behind one button, so the top bar only holds
 * where you are and where you can go. Phones also get sharing here.
 * `night` and `quality` are null in the 2D map, where they do nothing.
 */
export function SceneMenu({
  view,
  onView,
  copied,
  onShare,
  sound,
  onSound,
  night,
  onNight,
  quality,
  onQuality,
}: {
  view: '2d' | '3d';
  onView: () => void;
  copied: boolean;
  onShare: () => void;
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
    <div ref={box} className="pointer-events-auto relative shrink-0">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label="ตั้งค่าฉาก"
        onClick={() => setOpen((o) => !o)}
        className="flex h-[46px] min-w-[46px] cursor-pointer items-center justify-center rounded-full border border-white/16 bg-[rgba(14,31,29,0.55)] font-semibold text-[#F2F6F4] text-[14px] backdrop-blur-[16px] hover:bg-[rgba(14,31,29,0.75)] xl:px-4"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 xl:hidden" fill="currentColor">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
        <span className="hidden xl:inline">ตั้งค่าฉาก</span>
      </button>
      {open && (
        <div className="absolute top-full right-0 z-20 mt-2 flex max-h-[70vh] w-[270px] flex-col gap-1 overflow-y-auto rounded-[16px] border border-white/16 bg-[rgba(14,31,29,0.95)] p-1.5 text-[14px] shadow-lg">
          <button type="button" onClick={onShare} className={`${row} md:hidden`}>
            แชร์ฉากนี้
            <span aria-live="polite" className="font-normal text-[#A9BDB6]">
              {copied && 'คัดลอกลิงก์แล้ว'}
            </span>
          </button>
          <button type="button" onClick={onView} className={row}>
            มุมมอง
            <span className="font-normal text-[#A9BDB6]">{view === '3d' ? '3 มิติ' : 'แผนที่ 2 มิติ'}</span>
          </button>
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
            <details className="group">
              <summary className={`${row} list-none [&::-webkit-details-marker]:hidden`}>
                คุณภาพภาพ
                <span className="font-normal text-[#A9BDB6]">
                  <LiveQualityText pref={quality} />
                </span>
              </summary>
              <fieldset aria-label="คุณภาพภาพ" className="mt-1 flex flex-col gap-1 border-white/12 border-t pt-2">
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
            </details>
          )}
        </div>
      )}
    </div>
  );
}
