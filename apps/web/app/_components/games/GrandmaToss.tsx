const INK = '#1d1b18';
const SKIN = '#f0c08f';

/** A thick limb: an ink outline with the colour laid on top, the way the game draws its people. */
const Limb = ({ d, color, w = 14 }: { d: string; color: string; w?: number }) => (
  <>
    <path d={d} stroke={INK} strokeWidth={w + 7} strokeLinecap="round" fill="none" />
    <path d={d} stroke={color} strokeWidth={w} strokeLinecap="round" fill="none" />
  </>
);

/**
 * The cover of น้ำมา!: a player with a very pleased grin throws grandma over the water onto the mattress
 * in the rescue truck while the wave comes up behind. Drawn for this site; nothing to credit.
 */
export function GrandmaToss({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 450"
      role="img"
      aria-label="ภาพวาด: ผู้เล่นยิ้มเจ้าเล่ห์โยนคุณยายลอยข้ามน้ำไปลงที่นอนบนรถกู้ภัย ขณะที่คลื่นไล่มาข้างหลัง"
      className={className}
      style={{ fontFamily: 'var(--font-heading), sans-serif' }}
    >
      {/* sky and town */}
      <rect width="800" height="450" fill="#9cc0dc" />
      <g fill="#fbf8f2" opacity=".9">
        <path d="M470 70a22 22 0 0 1 40-12 18 18 0 0 1 30 14h-70z" />
        <path d="M120 52a16 16 0 0 1 30-8 13 13 0 0 1 22 10h-52z" />
      </g>
      <g fill="#b7cde0">
        <rect x="250" y="210" width="70" height="180" />
        <rect x="330" y="245" width="58" height="145" />
        <rect x="470" y="190" width="80" height="200" />
        <rect x="560" y="236" width="50" height="154" />
        <path d="M398 390V262l40-30 40 30v128z" />
      </g>
      <g fill="#cfdeeb">
        {[222, 252, 282, 312].map((y) => (
          <g key={y}>
            <rect x="262" y={y} width="14" height="16" />
            <rect x="292" y={y} width="14" height="16" />
            <rect x="486" y={y - 10} width="16" height="18" />
            <rect x="518" y={y - 10} width="16" height="18" />
          </g>
        ))}
      </g>

      {/* the water everyone is standing in */}
      <rect y="382" width="800" height="68" fill="#5f95c4" />
      <path
        d="M0 384q25-9 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0"
        stroke={INK}
        strokeWidth="4"
        fill="none"
      />
      <path
        d="M90 418q14-6 28 0M420 428q14-6 28 0M560 412q14-6 28 0M700 432q14-6 28 0"
        stroke="#dcebf7"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />

      {/* the wave */}
      <path
        d="M0 450V150q70-62 160-26 64 28 46 94-12-36-50-30-30 6-24 40 10 52 58 92 22 30 30 130z"
        fill="#2f6fae"
        stroke={INK}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M10 160q60-44 140-18 46 18 46 62-20-26-52-22"
        stroke="#fbf8f2"
        strokeWidth="9"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M40 260q30-14 60 2M30 330q36-14 70 4"
        stroke="#8fbde6"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <g fill="#fbf8f2" stroke={INK} strokeWidth="3">
        <circle cx="196" cy="226" r="9" />
        <circle cx="214" cy="244" r="6" />
        <circle cx="174" cy="248" r="5" />
      </g>
      {/* a slipper the wave already took */}
      <g transform="rotate(-30 110 210)">
        <rect x="88" y="200" width="46" height="18" rx="9" fill="#e89b2d" stroke={INK} strokeWidth="3.5" />
        <path d="M100 200q10 10 22 0" stroke={INK} strokeWidth="3.5" fill="none" />
      </g>

      {/* the rescue truck, mattress in the back */}
      <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round">
        <rect x="598" y="298" width="128" height="58" rx="6" fill="#fbf8f2" />
        <rect x="598" y="324" width="128" height="10" fill="#e8603c" strokeWidth="0" />
        <path d="M726 356V268q0-8 8-8h30q10 0 16 10l14 26q4 8 4 16v44z" fill="#e89b2d" />
        <path d="M740 274h24l14 24h-38z" fill="#dcebf7" />
        <rect x="738" y="250" width="16" height="10" rx="2" fill="#e8603c" />
        <rect x="756" y="250" width="16" height="10" rx="2" fill="#2f6fae" />
        <rect x="604" y="276" width="116" height="26" rx="9" fill="#f6e7b8" />
        <circle cx="662" cy="289" r="14" fill="#fbf8f2" strokeWidth="3.5" />
        <circle cx="662" cy="289" r="6" fill="#e8603c" strokeWidth="3" />
        <circle cx="640" cy="364" r="22" fill="#3a3632" />
        <circle cx="760" cy="364" r="22" fill="#3a3632" />
        <circle cx="640" cy="364" r="8" fill="#b7cde0" strokeWidth="3" />
        <circle cx="760" cy="364" r="8" fill="#b7cde0" strokeWidth="3" />
      </g>
      <text x="760" y="336" textAnchor="middle" fontSize="19" fontWeight="700" fill={INK}>
        กู้ภัย
      </text>

      {/* the throw: where grandma came from and where she lands */}
      <path
        d="M432 180Q520 30 662 270"
        stroke="#fbf8f2"
        strokeWidth="5"
        strokeDasharray="4 14"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M470 128l-22 6M480 150l-24 2M470 106l-18 10" stroke="#fbf8f2" strokeWidth="5" strokeLinecap="round" />

      {/* grandma, flying and loving it */}
      <g transform="rotate(18 540 110)">
        <Limb d="M524 118l-26-34" color={SKIN} w={11} />
        <Limb d="M556 116l22-38" color={SKIN} w={11} />
        <Limb d="M530 160l-16 30" color={SKIN} w={11} />
        <Limb d="M550 160l18 26" color={SKIN} w={11} />
        <ellipse cx="512" cy="194" rx="12" ry="7" fill="#d6457f" stroke={INK} strokeWidth="3.5" />
        <ellipse cx="572" cy="190" rx="12" ry="7" fill="#d6457f" stroke={INK} strokeWidth="3.5" />
        <path
          d="M516 112q24-12 48 0l10 54q-34 10-68 0z"
          fill="#9b6cc9"
          stroke={INK}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <path d="M520 132h40M516 150h48" stroke="#fbf8f2" strokeWidth="4" strokeDasharray="2 8" strokeLinecap="round" />
        <circle cx="540" cy="80" r="27" fill={SKIN} stroke={INK} strokeWidth="4.5" />
        <path d="M514 76q2-30 26-30t26 30q-10-14-26-14t-26 14z" fill="#d9d4cc" stroke={INK} strokeWidth="4" />
        <circle cx="540" cy="42" r="11" fill="#d9d4cc" stroke={INK} strokeWidth="4" />
        <g fill="#fbf8f2" fillOpacity=".5" stroke={INK} strokeWidth="3">
          <circle cx="530" cy="80" r="8" />
          <circle cx="551" cy="80" r="8" />
        </g>
        <path d="M538 80h5" stroke={INK} strokeWidth="3" />
        <circle cx="530" cy="80" r="2.5" fill={INK} />
        <circle cx="551" cy="80" r="2.5" fill={INK} />
        <ellipse cx="541" cy="96" rx="7" ry="6" fill="#8a2f2f" stroke={INK} strokeWidth="3" />
        <circle cx="522" cy="92" r="4" fill="#ef8f8f" />
        <circle cx="560" cy="92" r="4" fill="#ef8f8f" />
      </g>
      <g transform="translate(578 30)">
        <path
          d="M0 6q0-6 6-6h80q6 0 6 6v24q0 6-6 6H22l-14 12 2-12H6q-6 0-6-6z"
          fill="#fbf8f2"
          stroke={INK}
          strokeWidth="3.5"
        />
        <text x="46" y="26" textAnchor="middle" fontSize="19" fontWeight="700" fill={INK}>
          ว้ายยย!
        </text>
      </g>

      {/* the thrower, very pleased with himself */}
      <Limb d="M328 318l-30 64" color="#2b3a55" w={18} />
      <Limb d="M346 318l26 62" color="#2b3a55" w={18} />
      <ellipse cx="290" cy="386" rx="20" ry="9" fill={INK} />
      <ellipse cx="380" cy="384" rx="20" ry="9" fill={INK} />
      <g transform="rotate(-12 338 280)">
        <rect x="302" y="236" width="74" height="90" rx="14" fill="#f2c230" stroke={INK} strokeWidth="5" />
        <path d="M318 236q20 18 40 0" stroke={INK} strokeWidth="4" fill="none" />
      </g>
      <Limb d="M356 254l70-70" color={SKIN} />
      <Limb d="M336 260l84-58" color={SKIN} />
      <circle cx="430" cy="180" r="12" fill={SKIN} stroke={INK} strokeWidth="4" />

      {/* the head and the grin */}
      <rect x="282" y="160" width="86" height="90" rx="26" fill={SKIN} stroke={INK} strokeWidth="5" />
      <path d="M282 190v-6q0-24 24-24h38q24 0 24 24v-2q-30-16-86 8z" fill="#3a2a22" stroke={INK} strokeWidth="4.5" />
      <path d="M298 205l18-4M332 196q11-8 23-3" stroke={INK} strokeWidth="6" strokeLinecap="round" fill="none" />
      <ellipse cx="310" cy="216" rx="5" ry="4" fill={INK} />
      <ellipse cx="343" cy="213" rx="5" ry="4" fill={INK} />
      <path d="M303 213h14M336 210h14" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path
        d="M296 230q28 20 62-8-4 18-28 22-22 2-34-14z"
        fill="#fbf8f2"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M302 234q24 6 52-10" stroke={INK} strokeWidth="2.5" fill="none" />
      <path d="M358 222q6-2 8-8" stroke={INK} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <g transform="translate(150 98)">
        <path
          d="M0 8q0-8 8-8h104q8 0 8 8v28q0 8-8 8H90l4 16-20-16H8q-8 0-8-8z"
          fill="#fbf8f2"
          stroke={INK}
          strokeWidth="3.5"
        />
        <text x="60" y="30" textAnchor="middle" fontSize="20" fontWeight="700" fill={INK}>
          ไปเลยยาย!
        </text>
      </g>
    </svg>
  );
}
