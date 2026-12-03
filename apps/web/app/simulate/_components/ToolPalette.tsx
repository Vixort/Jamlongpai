import type { FloodTool } from '@jamlongpai/sim-core';
import type { ReactNode } from 'react';

export type ToolMode = 'probe' | FloodTool['kind'] | 'erase';

const TOOLS: { id: ToolMode; label: string; hint: string; icon: ReactNode }[] = [
  {
    id: 'probe',
    label: 'วัดน้ำ',
    hint: 'แตะที่ไหนก็ได้ในเมือง เพื่อดูว่าน้ำลึกเท่าไร และเดินหนีไปที่ปลอดภัยทางไหน',
    icon: (
      <>
        <path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11Z" />
        <circle cx="12" cy="10" r="2.2" />
      </>
    ),
  },
  {
    id: 'sandbag',
    label: 'กระสอบทราย',
    hint: 'วางขวางถนน (กว้าง ~30 ม.) เพื่อกันน้ำไม่ให้ไหลผ่าน ลองวางเรียงกันเป็นแนว',
    icon: (
      <>
        <rect x="3" y="13" width="8" height="5" rx="2.5" />
        <rect x="13" y="13" width="8" height="5" rx="2.5" />
        <rect x="8" y="7" width="8" height="5" rx="2.5" />
      </>
    ),
  },
  {
    id: 'pump',
    label: 'เครื่องสูบน้ำ',
    hint: 'สูบน้ำรอบตัว 0.5 ลบ.ม./วินาที ลงคลอง ถ้าคลองเต็ม น้ำก็ล้นกลับมา',
    icon: (
      <>
        <rect x="3" y="10" width="10" height="9" rx="1.5" />
        <path d="M13 13h4a3 3 0 0 1 3 3v3M7 10V6h4" />
      </>
    ),
  },
  {
    id: 'clog',
    label: 'ท่ออุดตัน',
    hint: 'ขยะอุดท่อระบายน้ำในรัศมี 60 ม. น้ำตรงนั้นลงท่อไม่ได้',
    icon: (
      <>
        <rect x="4" y="5" width="16" height="14" rx="2" />
        <path d="M8 5v14M12 5v14M16 5v14M4 9l16 6" />
      </>
    ),
  },
  {
    id: 'erase',
    label: 'เอาออก',
    hint: 'แตะที่สิ่งที่วางไว้เพื่อเอาออก',
    icon: <path d="M6 6l12 12M18 6 6 18" />,
  },
];

export function ToolPalette({
  mode,
  onMode,
  count,
  max,
  onClear,
}: {
  mode: ToolMode;
  onMode: (m: ToolMode) => void;
  count: number;
  /** Most tools allowed now (fewer during a mission). */
  max: number;
  onClear: () => void;
}) {
  const current = TOOLS.find((t) => t.id === mode);
  const full = count >= max && mode !== 'probe' && mode !== 'erase';
  return (
    <div className="pointer-events-none absolute top-[124px] left-3 flex max-w-[calc(100%-24px)] items-start gap-2 md:top-[132px] md:left-6 lg:top-24">
      <fieldset
        aria-label="เครื่องมือ"
        className="pointer-events-auto flex flex-col gap-1 rounded-[18px] border border-white/16 bg-[rgba(14,31,29,0.7)] p-1 backdrop-blur-[16px]"
      >
        {TOOLS.map((t) => {
          const on = mode === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              title={t.label}
              onClick={() => onMode(t.id)}
              className={`flex min-h-11 min-w-11 cursor-pointer items-center gap-2 rounded-[14px] px-2.5 text-[13px] font-semibold ${
                on ? 'bg-[#F2F6F4] text-[#0E1F1D]' : 'text-[#F2F6F4] hover:bg-white/10'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5 flex-none"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {t.icon}
              </svg>
              <span className="sr-only lg:not-sr-only">{t.label}</span>
            </button>
          );
        })}
        {count > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="min-h-9 cursor-pointer rounded-[12px] px-2 text-[12px] text-[#C9D6D1] hover:bg-white/10"
          >
            ล้าง ({count})
          </button>
        )}
      </fieldset>
      {current && (
        <p
          role="status"
          className="hidden max-w-[240px] rounded-[14px] border border-white/16 bg-[rgba(14,31,29,0.7)] px-3 py-2 text-[13px] text-[#F2F6F4] leading-snug backdrop-blur-[16px] sm:block"
        >
          {full ? `วางได้สูงสุด ${max} ชิ้น เอาบางอันออกก่อน` : current.hint}
        </p>
      )}
    </div>
  );
}
