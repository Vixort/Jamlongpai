/** The app mark: a waveform on amber. */
export function LogoMark({ size = 36, round = false }: { size?: number; round?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" className="flex-none">
      <rect x="1" y="1" width="34" height="34" rx={round ? 17 : 8} fill={round ? '#E89B2D' : '#FFB547'} />
      <path
        d="M7 24h22M7 19h6l3-6 4 11 3-5h6"
        fill="none"
        stroke="#1A1206"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** `onDark` for the landing page's dark hero. */
export function Wordmark({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className="flex flex-col leading-tight">
      <span className="font-bold font-display text-[21px]">จำลองภัย</span>
      <span className={`font-mono text-[12px] ${onDark ? 'text-[#CFE0DA]' : 'text-ink-2'}`}>JamLongPai</span>
    </span>
  );
}
