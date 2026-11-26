'use client';

import type { HazardId } from '@jamlongpai/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { LogoMark } from '../../_components/site/Logo';
import { MenuDrawer } from '../../_components/site/MenuDrawer';
import { featuredPlaces, placeHref, statusLabel } from '../../hazards';

const TILE: Record<string, { bg: string; bars: number[] }> = {
  'dindaeng-ratchathewi': { bg: '#1F5F8F', bars: [14, 24, 18, 30] },
  'ladprao-wanghin': { bg: '#2F6F7A', bars: [12, 16, 13, 18] },
  'pathumwan-siam': { bg: '#2C6E9E', bars: [28, 20, 32, 16] },
  'doi-suthep': { bg: '#9A3412', bars: [8, 16, 26, 14] },
  patong: { bg: '#4C6B64', bars: [10, 14, 12, 18] },
  khlongtoei: { bg: '#B4532A', bars: [10, 12, 9, 14] },
};

const glass = 'border border-white/16 bg-[rgba(14,31,29,0.55)] backdrop-blur-[16px] backdrop-saturate-[1.4]';

/** `hazard` is kept when switching to a place that has it. */
export function PlacePicker({ current, hazard = 'flood' }: { current: string; hazard?: HazardId }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const router = useRouter();
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const place = featuredPlaces.find((p) => p.slug === current);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const needle = q.trim().toLowerCase();
  const match = featuredPlaces.filter(
    (p) => !needle || `${p.name} ${p.area} ${p.hazard}`.toLowerCase().includes(needle),
  );
  const groups = ['กรุงเทพฯ', 'ต่างจังหวัด']
    .map((label) => ({ label, items: match.filter((p) => p.area.startsWith('กรุงเทพ') === (label === 'กรุงเทพฯ')) }))
    .filter((g) => g.items.length);

  return (
    <div ref={root} className="pointer-events-auto relative flex items-center gap-2">
      <MenuDrawer label="เปิดเมนูเว็บไซต์" className={`flex cursor-pointer rounded-full p-1.5 ${glass}`}>
        <LogoMark size={32} round />
      </MenuDrawer>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-full pr-3.5 pl-4 text-white ${glass}`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" fill="none" stroke="#E89B2D" strokeWidth="2" />
          <circle cx="12" cy="10" r="2.6" fill="#E89B2D" />
        </svg>
        <span className="flex flex-col items-start leading-tight">
          <span className="text-[12px] text-[#C9D6D1]">พื้นที่จำลอง</span>
          <span className="font-display font-semibold text-[17px]">{place?.name}</span>
        </span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path d="M6 9l6 6 6-6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="เลือกพื้นที่จำลอง"
          className="fixed inset-x-0 bottom-0 z-30 flex max-h-[80vh] flex-col gap-3 overflow-y-auto rounded-t-[22px] border border-white/18 bg-[rgba(14,31,29,0.94)] p-4 shadow-[0_24px_60px_rgba(0,0,0,0.45)] backdrop-blur-[18px] md:absolute md:inset-x-auto md:top-[58px] md:bottom-auto md:left-0 md:w-[400px] md:rounded-[20px]"
        >
          <span aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-white/30 md:hidden" />
          <div className="flex gap-1 rounded-full border border-white/16 p-1 md:hidden" aria-hidden="true">
            <span className="flex-1 rounded-full bg-[#F2F6F4] py-2 text-center font-semibold text-[#0E1F1D]">
              น้ำท่วม
            </span>
            <span className="flex-1 py-2 text-center text-[#C9D6D1]">ไฟไหม้ · เร็วๆ นี้</span>
          </div>
          <div className="relative">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="absolute top-1/2 left-3.5 -translate-y-1/2"
            >
              <circle cx="11" cy="11" r="7" fill="none" stroke="#C9D6D1" strokeWidth="2" />
              <path d="M16.5 16.5L21 21" stroke="#C9D6D1" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <label htmlFor={`${panelId}-q`} className="sr-only">
              ค้นหาพื้นที่
            </label>
            <input
              id={`${panelId}-q`}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ค้นหาพื้นที่ เช่น สยาม, เชียงใหม่"
              autoComplete="off"
              className="min-h-12 w-full rounded-xl border-[1.5px] border-white/24 bg-white/8 pr-3.5 pl-10.5 text-white placeholder:text-[#A9BDB6]"
            />
          </div>
          {groups.map((g) => (
            <div key={g.label} className="flex flex-col gap-1.5">
              <span className="text-[13px] text-[#A9BDB6]">{g.label}</span>
              {g.items.map((p) => {
                const isCurrent = p.slug === current;
                const ready = p.status === 'ready';
                const tile = TILE[p.slug] ?? { bg: '#4C6B64', bars: [12, 18, 14, 20] };
                return (
                  <button
                    key={p.slug}
                    type="button"
                    aria-disabled={!ready}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => {
                      if (!ready) return;
                      setOpen(false);
                      if (!isCurrent) router.push(placeHref(p, hazard));
                    }}
                    className={`flex items-center gap-3 rounded-[14px] border-[1.5px] px-2.5 py-2 text-left text-white ${
                      isCurrent ? 'border-accent bg-[rgba(232,155,45,0.12)]' : 'border-transparent bg-white/5'
                    } ${ready ? 'cursor-pointer hover:bg-white/10' : 'cursor-not-allowed opacity-60'}`}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-11 w-13 flex-none items-end justify-center gap-[3px] rounded-[10px] pb-2"
                      style={{ background: tile.bg }}
                    >
                      {tile.bars.map((h, i) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: static decoration
                        <span key={i} className="w-1.5 rounded-[1px] bg-white/85" style={{ height: h }} />
                      ))}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-display font-semibold">{p.name}</span>
                      <span className="text-[13px] text-[#C9D6D1]">
                        {p.area.replace(/^กรุงเทพฯ · /, '')} · {p.hazard}
                      </span>
                    </span>
                    <span
                      className={`flex-none rounded-full px-2.5 py-0.5 font-semibold text-[12px] ${
                        isCurrent
                          ? 'bg-accent text-[#1A1206]'
                          : ready
                            ? 'bg-[rgba(127,214,154,0.2)] text-[#A8E6BC]'
                            : 'bg-white/10 text-[#C9D6D1]'
                      }`}
                    >
                      {isCurrent ? 'กำลังดู' : ready ? 'พร้อมจำลอง' : statusLabel[p.status]}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
          {groups.length === 0 && (
            <div className="flex flex-col gap-1.5 rounded-[14px] border-[1.5px] border-white/24 border-dashed p-3.5 text-white">
              <span className="font-semibold">ยังไม่มีโมเดลของ “{q}”</span>
              <span className="text-[#C9D6D1] text-sm">
                ตอนนี้เลือกได้เฉพาะพื้นที่ที่เราสร้างเมือง 3 มิติไว้แล้ว การค้นหาสถานที่ใดก็ได้จะมาในเวอร์ชันถัดไป
              </span>
            </div>
          )}
          <div className="flex items-center gap-2 border-white/12 border-t pt-2.5 text-[#C9D6D1] text-[13px]">
            <span className="rounded-full bg-[#F0B45A] px-2 py-0.5 font-bold text-[#1A1206] text-[12px]">เร็วๆ นี้</span>
            ค้นหาสถานที่ใดก็ได้ในประเทศไทย แล้วระบบสร้างเมือง 3 มิติให้
          </div>
        </div>
      )}
    </div>
  );
}
