const INK = '#1d1b18';
const SKIN = '#f0c08f';

const Limb = ({ d, color, w = 14 }: { d: string; color: string; w?: number }) => (
  <>
    <path d={d} stroke={INK} strokeWidth={w + 7} strokeLinecap="round" fill="none" />
    <path d={d} stroke={color} strokeWidth={w} strokeLinecap="round" fill="none" />
  </>
);

/** A relief bag in a team's colour, with a strip across the front. */
const Bag = ({ x, y, s = 1, color }: { x: number; y: number; s?: number; color: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth={4} strokeLinejoin="round">
    <path d="M-12 -22 q0 -16 12 -16 q12 0 12 16" fill="none" />
    <path d="M-26 -22 h52 l-5 44 h-42 Z" fill={color} />
    <path d="M-23 -6 h46 v11 h-46 Z" fill="#fbf8f2" />
  </g>
);

/**
 * The cover of ศูนย์อพยพป่วน!: in a hall split orange and blue, an orange player hurls a relief bag to a
 * teammate while a blue player dashes in to knock it loose, and a grandma waits at the counter.
 * Drawn for this site; nothing to credit.
 */
export function EvacRush({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 450"
      role="img"
      aria-label="ภาพเกมศูนย์อพยพป่วน: ทีมส้มโยนถุงยังชีพให้เพื่อน ทีมน้ำเงินพุ่งเข้ามาแย่ง มีคุณยายรอรับของที่เคาน์เตอร์"
      className={className}
    >
      <rect width="800" height="450" fill="#efe6d4" />
      <rect width="400" height="450" fill="#f6c79a" opacity=".55" />
      <rect x="400" width="400" height="450" fill="#a9c8e6" opacity=".55" />
      <rect width="800" height="120" fill="#d8c8a8" />
      <rect y="112" width="800" height="14" fill="#8a6a3d" stroke={INK} strokeWidth="4" />
      {/* The shelf on the back wall. */}
      <rect x="290" y="26" width="220" height="80" rx="8" fill="#8a6a3d" stroke={INK} strokeWidth="4" />
      {['#8dbbe0', '#f2c230', '#fbf8f2', '#6d4c9a', '#34404f', '#e89b2d', '#fbf8f2', '#c8432b'].map((c, i) => (
        <rect
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed art
          key={i}
          x={300 + (i % 4) * 52}
          y={34 + Math.floor(i / 4) * 34}
          width="42"
          height="28"
          rx="5"
          fill={c}
          stroke={INK}
          strokeWidth="3"
        />
      ))}
      {[...Array(8)].map((_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed art
        <rect key={i} x="396" y={130 + i * 40} width="8" height="20" fill={i % 2 ? INK : '#f2c230'} opacity=".6" />
      ))}
      {/* Counter and grandma. */}
      <rect x="40" y="150" width="22" height="280" rx="6" fill="#ef7d22" stroke={INK} strokeWidth="4" />
      <g stroke={INK} strokeWidth="4">
        <circle cx="22" cy="232" r="16" fill="#e9e4dc" />
        <circle cx="22" cy="252" r="17" fill="#f1c9a5" />
        <path d="M4 272 h36 l6 70 h-48 Z" fill="#b5537a" />
      </g>
      <g stroke={INK} strokeWidth="3">
        <rect x="70" y="190" width="96" height="46" rx="10" fill="#fbf8f2" />
        <rect x="80" y="200" width="26" height="26" fill="#fbf8f2" />
        <path d="M89 204 h8 v6 h6 v8 h-6 v6 h-8 v-6 h-6 v-8 h6 Z" fill="#c8432b" strokeWidth="2" />
        <rect x="118" y="198" width="18" height="30" rx="4" fill="#8dbbe0" />
      </g>
      {/* The orange thrower. */}
      <Limb d="M220 360 L200 420" color="#3a4a6b" />
      <Limb d="M232 360 L262 418" color="#3a4a6b" />
      <path d="M200 270 h52 l6 96 h-62 Z" fill="#ef7d22" stroke={INK} strokeWidth="5" />
      <Limb d="M246 284 L290 220" color={SKIN} w={12} />
      <Limb d="M206 286 L180 330" color={SKIN} w={12} />
      <circle cx="226" cy="238" r="30" fill={SKIN} stroke={INK} strokeWidth="5" />
      <path d="M198 230 q28 -40 56 0" fill="#2b2622" stroke={INK} strokeWidth="4" />
      <path d="M214 252 q12 12 26 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      {/* The bag in the air. */}
      <path
        d="M300 200 q120 -110 230 -20"
        fill="none"
        stroke={INK}
        strokeWidth="4"
        strokeDasharray="10 12"
        opacity=".5"
      />
      <g transform="rotate(-18 420 130)">
        <Bag x={420} y={130} s={1.3} color="#ef7d22" />
      </g>
      {/* The blue dasher, with speed lines. */}
      <path d="M690 280 h60 M700 310 h70 M690 340 h50" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <g transform="rotate(-14 610 330)">
        <Limb d="M600 380 L560 420" color="#3a4a6b" />
        <Limb d="M616 380 L650 424" color="#3a4a6b" />
        <path d="M584 290 h52 l6 96 h-62 Z" fill="#1f6fb2" stroke={INK} strokeWidth="5" />
        <Limb d="M590 306 L540 300" color={SKIN} w={12} />
        <Limb d="M630 306 L580 330" color={SKIN} w={12} />
        <circle cx="610" cy="258" r="30" fill={SKIN} stroke={INK} strokeWidth="5" />
        <path d="M582 250 q28 -40 56 0" fill="#6b3e1f" stroke={INK} strokeWidth="4" />
        <path d="M592 270 l14 4" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      </g>
      {/* A teammate reaching up to catch. */}
      <Limb d="M500 370 L486 424" color="#3a4a6b" />
      <Limb d="M514 370 L530 424" color="#3a4a6b" />
      <path d="M480 280 h52 l6 96 h-62 Z" fill="#ef7d22" stroke={INK} strokeWidth="5" />
      <Limb d="M486 290 L470 220" color={SKIN} w={12} />
      <Limb d="M526 290 L538 222" color={SKIN} w={12} />
      <circle cx="506" cy="250" r="30" fill="#c68a5a" stroke={INK} strokeWidth="5" />
      <path d="M478 242 q28 -40 56 0" fill="#1d1b18" stroke={INK} strokeWidth="4" />
      <circle cx="506" cy="262" r="7" fill={INK} />
      {/* A puddle and a bucket. */}
      <ellipse cx="330" cy="420" rx="70" ry="18" fill="#8dbbe0" stroke="#4b8cc4" strokeWidth="4" />
      <path d="M690 400 h44 l-6 36 h-32 Z" fill="#8dbbe0" stroke={INK} strokeWidth="4" />
    </svg>
  );
}
