/** Water level drawn against a car, a child and an adult, so a number in cm means something. */
export function DepthGauge({ cm }: { cm: number }) {
  // 1 cm = 1.4 px; the figure is 180 cm tall.
  const S = 1.4;
  const ground = 260;
  const level = ground - Math.min(cm, 175) * S;
  return (
    <svg viewBox="0 0 360 280" className="block h-auto w-full" role="img" aria-label={`น้ำลึก ${cm} เซนติเมตร`}>
      {[30, 60, 90, 120, 150].map((t) => (
        <g key={t}>
          <line x1="34" x2="350" y1={ground - t * S} y2={ground - t * S} stroke="rgba(255,255,255,0.07)" />
          <text x="28" y={ground - t * S + 4} textAnchor="end" fontSize="11" fill="#A9BDB6" className="font-mono">
            {t}
          </text>
        </g>
      ))}
      {/* car, 145 cm tall */}
      <g fill="#5E7F75">
        <path d={`M50 ${ground - 18} h150 v-38 l-28 -32 h-74 l-30 32 h-18 z`} />
        <circle cx="86" cy={ground - 16} r="16" fill="#2C4B44" />
        <circle cx="168" cy={ground - 16} r="16" fill="#2C4B44" />
        <path
          d={`M86 ${ground - 82} h34 v24 h-56 z M128 ${ground - 82} h40 l20 24 h-60 z`}
          fill="#A9BDB6"
          opacity="0.5"
        />
      </g>
      {/* child, 120 cm */}
      <g fill="#C9D6D1">
        <circle cx="244" cy={ground - 156} r="12" />
        <rect x="233" y={ground - 142} width="22" height="58" rx="9" />
        <rect x="235" y={ground - 88} width="8" height="88" rx="4" />
        <rect x="245" y={ground - 88} width="8" height="88" rx="4" />
      </g>
      {/* adult, 170 cm */}
      <g fill="#F2F6F4">
        <circle cx="310" cy={ground - 224} r="14" />
        <rect x="296" y={ground - 206} width="28" height="84" rx="11" />
        <rect x="298" y={ground - 128} width="11" height="128" rx="5" />
        <rect x="311" y={ground - 128} width="11" height="128" rx="5" />
      </g>
      <line x1="34" x2="350" y1={ground} y2={ground} stroke="#A9BDB6" />
      {cm > 0 && (
        <g>
          <rect x="34" y={level} width="316" height={ground - level} fill="rgba(75,140,196,0.55)" />
          <path
            className="motion-safe:animate-[jlpgauge_4s_ease-in-out_infinite]"
            d={`M34 ${level} q20 -5 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t36 0`}
            fill="none"
            stroke="#CFE3F3"
            strokeWidth="2"
          />
          <text x="40" y={Math.max(16, level - 8)} fontSize="15" fontWeight="700" fill="#F0B45A">
            {cm} ซม.
          </text>
        </g>
      )}
    </svg>
  );
}
