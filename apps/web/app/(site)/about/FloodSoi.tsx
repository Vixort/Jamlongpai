'use client';

import { type ReactNode, useState } from 'react';

/**
 * The about page's first screen: a shop-house soi where the reader picks how high the water is,
 * and sees what happens and what to do. It shows in one tap what the whole site does.
 * The person is drawn to scale (1 cm ≈ 1.45 units), so the water heights are honest.
 */
const LEVELS = [
  {
    name: 'แห้ง',
    see: 'วันปกติ คือเวลาที่ดีที่สุดในการเตรียมตัว',
    todo: 'ย้ายของสำคัญขึ้นที่สูง และรู้ทางออกจากซอยไว้ก่อน',
    water: 440,
    car: 0,
    tilt: 0,
  },
  {
    name: 'ข้อเท้า',
    see: 'เริ่มมองไม่เห็นพื้นถนน',
    todo: 'เดินช้าๆ ระวังท่อเปิดและสายไฟ แล้วรีบยกของขึ้นที่สูง',
    water: 383,
    car: 0,
    tilt: 0,
  },
  {
    name: 'หน้าแข้ง',
    see: 'น้ำแค่ 30 ซม. รถเก๋งก็เริ่มลอยแล้ว',
    todo: 'อย่าขับรถฝ่าน้ำ และเตรียมย้ายขึ้นชั้นบน',
    water: 354,
    car: -7,
    tilt: -1.5,
  },
  {
    name: 'เอว',
    see: 'ตอนนี้ลุยออกไปอันตรายแล้ว',
    todo: 'ควรขึ้นชั้นบนตั้งแต่น้ำยังอยู่แค่หน้าแข้ง รู้ก่อนจึงหนีทัน',
    water: 268,
    car: -68,
    tilt: -4,
  },
];

const WAVE =
  'M0 5Q30 -5 60 5T120 5T180 5T240 5T300 5T360 5T420 5T480 5T540 5T600 5T660 5T720 5T780 5T840 5T900 5T960 5T1020 5T1080 5T1140 5T1200 5T1260 5T1320 5T1380 5T1440 5';
const MOVE = 'transition-transform duration-[900ms] ease-out motion-reduce:transition-none';
const SIGN = { fontFamily: 'var(--font-display)', fontWeight: 700 };

export function FloodSoi({ children }: { children: ReactNode }) {
  const [at, setAt] = useState(2);
  const now = LEVELS[at] as (typeof LEVELS)[number];
  const high = at === 3;

  return (
    <section aria-labelledby="about-h" className="overflow-hidden bg-[#CFE5DC]">
      <div className="mx-auto grid max-w-[1920px] items-center gap-x-16 gap-y-8 px-4 pt-8 pb-9 md:px-8 md:pt-12 lg:grid-cols-[1.15fr_1fr] xl:px-12">
        {children}
        <div className="flex flex-col gap-4 rounded-2xl bg-surface p-4 sm:p-5 md:p-6">
          <p className="font-display font-semibold text-[21px] leading-snug">ลองกดดู ถ้าน้ำในซอยสูงถึง…</p>
          <div className="grid grid-cols-4 gap-2">
            {LEVELS.map((l, i) => (
              <button
                key={l.name}
                type="button"
                aria-pressed={i === at}
                onClick={() => setAt(i)}
                className={`min-h-[52px] cursor-pointer whitespace-nowrap rounded-[10px] border-2 px-0.5 font-semibold text-[15px] sm:text-[16px] ${
                  i === at
                    ? 'border-[#1F5A92] bg-[#1F5A92] text-white'
                    : 'border-[#8F867A] bg-white text-ink hover:bg-paper'
                }`}
              >
                {l.name}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="flex min-h-24 flex-col gap-1">
            <p className="font-bold font-display text-[#164A7A] text-[22px] leading-snug md:text-[24px]">{now.see}</p>
            <p className="text-ink-body">{now.todo}</p>
          </div>
        </div>
      </div>

      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMidYMax slice"
        role="img"
        aria-label={`ซอยตึกแถว มีคนยืนอยู่ข้างรถแท็กซี่ น้ำสูงระดับ${now.name}`}
        className="block h-[320px] w-full md:h-[420px] 2xl:h-[520px]"
      >
        <defs>
          <pattern
            id="soi-awn-red"
            width="48"
            height="80"
            patternUnits="userSpaceOnUse"
            patternTransform="translate(0 48)"
          >
            <rect width="24" height="76" rx="12" fill="#C8432B" />
            <rect x="24" width="24" height="76" rx="12" fill="#FBF8F2" />
          </pattern>
          <pattern
            id="soi-awn-green"
            width="48"
            height="80"
            patternUnits="userSpaceOnUse"
            patternTransform="translate(0 48)"
          >
            <rect width="24" height="76" rx="12" fill="#0F5C55" />
            <rect x="24" width="24" height="76" rx="12" fill="#FBF8F2" />
          </pattern>
          <pattern id="soi-slat" width="20" height="16" patternUnits="userSpaceOnUse">
            <rect width="20" height="16" fill="#AEBBB6" />
            <rect y="13" width="20" height="3" fill="#8E9D97" />
          </pattern>
          <pattern id="soi-fold" width="34" height="20" patternUnits="userSpaceOnUse">
            <rect width="34" height="20" fill="#D2894C" />
            <rect x="30" width="4" height="20" fill="#A5642F" />
          </pattern>
        </defs>

        {/* Three shops: a grocery with its shutter down, an open noodle shop, a bike repair shop. */}
        <rect x="0" y="40" width="1440" height="350" fill="#A9CDBF" />
        <rect x="24" y="60" width="432" height="328" fill="url(#soi-slat)" />
        <rect x="524" y="60" width="412" height="328" fill="#4A2E1E" />
        <rect x="984" y="60" width="432" height="328" fill="url(#soi-fold)" />
        <path d="M548 178h150M548 226h150" stroke="#8A5A38" strokeWidth="8" />
        <path d="M562 174v-26h18v26zM592 174v-34h14v34zM620 174v-22h26v22zM660 174v-30h16v30z" fill="#E89B2D" />
        <path d="M560 222v-28h22v28zM598 222v-20h30v20zM644 222v-32h14v32z" fill="#7FB3A4" />
        <path d="M790 100v48" stroke="#1D1B18" strokeWidth="3" />
        <path d="M768 166a22 22 0 0 1 44 0z" fill="#FBF8F2" />
        <circle cx="790" cy="169" r="8" fill="#FFD27A" />
        <rect x="24" y="48" width="432" height="80" fill="url(#soi-awn-green)" />
        <rect x="528" y="48" width="408" height="80" fill="url(#soi-awn-red)" />
        <rect x="984" y="48" width="432" height="80" fill="url(#soi-awn-green)" />
        <rect x="24" y="4" width="432" height="58" rx="4" fill="#0A403B" />
        <rect x="524" y="4" width="412" height="58" rx="4" fill="#8F2A18" />
        <rect x="984" y="4" width="432" height="58" rx="4" fill="#1F4F86" />
        <g fill="#FBF8F2" fontSize="28" textAnchor="middle" style={SIGN}>
          <text x="240" y="43">
            ร้านชำ
          </text>
          <text x="730" y="43">
            ก๋วยเตี๋ยวเรือ
          </text>
          <text x="1200" y="43">
            ซ่อมจักรยาน
          </text>
        </g>
        <rect x="0" y="384" width="1440" height="12" fill="#D8CFBF" />
        <rect x="0" y="396" width="1440" height="24" fill="#5D5850" />

        {/* A depth gauge on the pillar, banded every 10 cm. */}
        <rect x="476" y="209" width="20" height="189" fill="#FBF8F2" />
        <path
          d="M476 209h20v14h-20zM476 238h20v14h-20zM476 267h20v14h-20zM476 296h20v14h-20zM476 325h20v14h-20zM476 354h20v14h-20zM476 383h20v15h-20z"
          fill="#C8432B"
        />
        <g fill="#1D1B18" fontSize="14" style={SIGN}>
          <text x="500" y="330">
            50
          </text>
          <text x="500" y="258">
            100
          </text>
        </g>

        {/* A Bangkok taxi that starts to float at 30 cm. */}
        <g
          className={MOVE}
          style={{
            transform: `translateY(${now.car}px) rotate(${now.tilt}deg)`,
            transformBox: 'fill-box',
            transformOrigin: '50% 100%',
          }}
        >
          <g transform="translate(704 400) scale(1.1)">
            <path d="M98 -86 142 -128Q150 -136 164 -136H250Q264 -136 272 -128L314 -86Z" fill="#F2B632" />
            <path
              d="M112 -86 148 -120Q152 -124 160 -124H198V-86ZM208 -86V-124H250Q258 -124 263 -119L298 -86Z"
              fill="#23333B"
            />
            <rect x="184" y="-150" width="44" height="15" rx="4" fill="#FBF8F2" />
            <path
              d="M8 -34V-56Q8 -78 34 -81L98 -88H314L354 -82Q374 -79 374 -58V-34Q374 -26 366 -26H16Q8 -26 8 -34Z"
              fill="#1F7A4D"
            />
            <path d="M8 -60H374V-50H8Z" fill="#F2B632" />
            <path d="M203 -86V-28" stroke="#14583A" strokeWidth="3" />
            <path d="M214 -72h18" stroke="#FBF8F2" strokeWidth="5" strokeLinecap="round" />
            <rect x="8" y="-74" width="20" height="13" rx="6" fill="#FFE7B0" />
            <rect x="358" y="-76" width="16" height="14" rx="5" fill="#C8432B" />
            <circle cx="88" cy="-28" r="28" fill="#1D1B18" />
            <circle cx="88" cy="-28" r="13" fill="#B9B2A5" />
            <circle cx="298" cy="-28" r="28" fill="#1D1B18" />
            <circle cx="298" cy="-28" r="13" fill="#B9B2A5" />
          </g>
        </g>

        {/* The person, 170 cm tall; at waist height they hold their bag up. */}
        <g transform="translate(612 400) scale(1.45)" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M-8 -78 -10 -8M8 -78 11 -8" stroke="#2B4A6B" strokeWidth="17" />
          <path d="M-12 -4h-8M12 -4h8" stroke="#1D1B18" strokeWidth="9" />
          <rect x="-21" y="-136" width="42" height="66" rx="16" fill="#F2B632" />
          <g opacity={high ? 0 : 1}>
            <path d="M-17 -122 -27 -98-25 -78M17 -122 27 -98 25 -78" stroke="#D99A1C" strokeWidth="11" />
            <circle cx="-25" cy="-73" r="6" fill="#DDA177" />
            <circle cx="25" cy="-73" r="6" fill="#DDA177" />
          </g>
          <g opacity={high ? 1 : 0}>
            <path d="M-17 -122 -32 -148-22 -176M17 -122 32 -148 22 -176" stroke="#D99A1C" strokeWidth="11" />
            <rect x="-30" y="-204" width="60" height="26" rx="7" fill="#C8432B" />
            <path d="M-9 -204q9 -12 18 0" stroke="#8F2A18" strokeWidth="5" />
            <circle cx="-22" cy="-177" r="6" fill="#DDA177" />
            <circle cx="22" cy="-177" r="6" fill="#DDA177" />
          </g>
          <circle cx="0" cy="-151" r="18" fill="#DDA177" />
          <path d="M-18 -150Q-20 -171 0 -171 20 -171 18 -153 8 -156 5 -163 -4 -155 -18 -150Z" fill="#1D1B18" />
          <circle cx="6" cy="-149" r="1.8" fill="#1D1B18" />
          <circle cx="-5" cy="-149" r="1.8" fill="#1D1B18" />
        </g>

        <g className={MOVE} style={{ transform: `translateY(${now.water}px)` }}>
          <path d={`${WAVE}V420H0Z`} fill="#1F6FB2" fillOpacity=".74" />
          <path d={WAVE} fill="none" stroke="#D6EAF8" strokeWidth="4" />
        </g>
      </svg>
    </section>
  );
}
