'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { liveQuality } from './quality';

const KEY = 'jlp.no2dhint';
/** Seconds in a row at the lowest tier and still under 25 fps before offering the 2D map. */
const SLOW_READINGS = 4;

/**
 * When auto quality has already dropped to the lowest tier and the 3D city is still slow, offer the
 * 2D map once. Dismissing it keeps it away for the rest of the visit.
 */
export function Suggest2D({ active, onSwitch }: { active: boolean; onSwitch: () => void }) {
  const live = useSyncExternalStore(liveQuality.subscribe, liveQuality.get, liveQuality.server);
  const slow = useRef({ at: 0, n: 0 });
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => {
    try {
      setDismissed(window.sessionStorage.getItem(KEY) === '1');
    } catch {
      setDismissed(false);
    }
  }, []);

  useEffect(() => {
    if (!active || dismissed || live.at === slow.current.at) return;
    slow.current.at = live.at; // one count per new reading
    const isSlow = live.tier === 'saver' && live.fps !== null && live.fps < 25;
    slow.current.n = isSlow ? slow.current.n + 1 : 0;
    if (slow.current.n >= SLOW_READINGS) setShow(true);
  }, [live, active, dismissed]);

  if (!show || !active || dismissed) return null;
  const close = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(KEY, '1');
    } catch {
      // storage blocked: hidden for now only
    }
  };
  return (
    <div
      role="status"
      className="absolute top-[124px] right-3 z-10 flex max-w-[300px] flex-col gap-2 rounded-[16px] border border-white/16 bg-[rgba(14,31,29,0.92)] p-3 text-[#F2F6F4] text-[14px] md:top-[132px] md:right-6 lg:top-24"
    >
      <p>เครื่องนี้แสดงเมือง 3 มิติได้ช้า ลองดูน้ำท่วมแบบแผนที่ 2 มิติไหม ลื่นกว่ามาก</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            close();
            onSwitch();
          }}
          className="min-h-11 cursor-pointer rounded-full bg-primary px-4 font-semibold text-white hover:bg-primary-strong"
        >
          ดูแบบ 2 มิติ
        </button>
        <button
          type="button"
          onClick={close}
          className="min-h-11 cursor-pointer rounded-full border border-white/20 px-4 font-semibold text-[#C9D6D1] hover:text-white"
        >
          ไม่เป็นไร
        </button>
      </div>
    </div>
  );
}
