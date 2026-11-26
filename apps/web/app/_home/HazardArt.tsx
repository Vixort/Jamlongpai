import type { HazardCard } from '../hazards';

// Animations only run while the card is hovered or focused (the card is the `group`).

const ink = {
  stroke: '#2E2A24',
  strokeWidth: 1.6,
  fill: 'none',
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;
const FLAME = 'c-6-10 4-16 2-26 9 7 12 16 7 23 4-4 6-9 4-15 9 11 9 20 3 24z';

type Style = { color: string; tint: string; icon: string; alt: string };

export const hazardStyle: Partial<Record<HazardCard['id'], Style>> = {
  flood: {
    color: '#1F6FB2',
    tint: '#DCEBE6',
    icon: 'M12 3c3 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.5 6-11z',
    alt: 'ภาพประกอบ น้ำค่อยๆ ขึ้นท่วมอาคาร',
  },
  fire: {
    color: '#C2410C',
    tint: '#FBE7DC',
    icon: 'M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z',
    alt: 'ภาพประกอบ ไฟลามจากบ้านหลังหนึ่งไปหลังข้างๆ ตามลม',
  },
  wildfire: {
    color: '#9A3412',
    tint: '#F6E4D6',
    icon: 'M3 20l6-10 4 6 3-4 5 8H3z',
    alt: 'ภาพประกอบ แนวไฟลามขึ้นเนินเขาที่มีต้นไม้',
  },
  quake: {
    color: '#5B3F8C',
    tint: '#ECE6F5',
    icon: 'M2 12h4l2-6 3 12 3-9 2 3h6',
    alt: 'ภาพประกอบ ตึกโยกไปมาจากแรงสั่น',
  },
  tsunami: {
    color: '#0E7490',
    tint: '#D9EEF2',
    icon: 'M2 17c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 12c2-5 8-7 12-4-3 0-5 2-5 4',
    alt: 'ภาพประกอบ คลื่นยกตัวขึ้นจากทะเลเข้าหาชายหาด ที่สูงอยู่ด้านหลังเมือง',
  },
  pm25: {
    color: '#5A534A',
    tint: '#E7E9EB',
    icon: 'M4 9h11a3 3 0 1 0-3-3M4 14h15a3 3 0 1 1-3 3M4 19h6',
    alt: 'ภาพประกอบ ฝุ่นลอยปกคลุมเมือง',
  },
};

export function HazardArt({ id }: { id: HazardCard['id'] }) {
  return (
    <svg viewBox="0 0 280 130" className="jlp-svg block h-auto w-full" role="img" aria-label={hazardStyle[id]?.alt}>
      {id === 'flood' && (
        <>
          <g {...ink}>
            <path d="M30 118V70h40v48M90 118V44h44v74M150 118V80l26-20 26 20v38M220 118V56h34v62" />
            <path d="M100 58h10M118 58h8M100 74h10M118 74h8M228 70h18M228 86h18M0 118h280" />
          </g>
          <g
            className={`translate-y-[14px] motion-safe:group-hover:animate-[jlpflood_5s_ease-in-out_infinite] motion-safe:group-focus-within:animate-[jlpflood_5s_ease-in-out_infinite]`}
          >
            <path
              d="M0 92c20-6 40 6 60 0s40-6 60 0 40 6 60 0 40-6 60 0 40 6 60 0v60H0z"
              fill="#1F6FB2"
              fillOpacity=".32"
              stroke="#1F6FB2"
              strokeWidth="1.6"
            />
          </g>
        </>
      )}
      {id === 'fire' && (
        <>
          <g {...ink}>
            <path d="M20 118V82l24-18 24 18v36M76 118V82l24-18 24 18v36M132 118V82l24-18 24 18v36M188 118V82l24-18 24 18v36M0 118h280" />
          </g>
          <g fill="#C2410C" fillOpacity=".55" stroke="#C2410C" strokeWidth="1.4">
            {[36, 92, 148].map((x, i) => (
              <path
                key={x}
                d={`M${x} 64${FLAME}`}
                className={`origin-bottom ${i === 2 ? 'opacity-30 group-hover:opacity-100' : ''} motion-safe:group-hover:animate-[jlpflick_.9s_ease-in-out_infinite] motion-safe:group-focus-within:animate-[jlpflick_.9s_ease-in-out_infinite]`}
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </g>
          <path d="M200 30h52M240 22l12 8-12 8" stroke="#5A534A" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <text x="200" y="52" fontSize="12" fill="#5A534A">
            ทิศลม
          </text>
        </>
      )}
      {id === 'wildfire' && (
        <>
          <path d="M0 122L150 40 280 100V130H0z" fill="#E6DCCB" />
          <g {...ink}>
            <path d="M0 122L150 40 280 100" />
            <path d="M60 104v-14M58 92l2-14 6 12zM100 82v-14M98 70l2-14 6 12zM132 64v-12M130 54l2-12 5 10zM190 70v-12M188 60l2-12 5 10zM232 86v-12M230 76l2-12 5 10z" />
          </g>
          <g className="motion-safe:group-hover:animate-[jlpclimb_6s_ease-in_infinite] motion-safe:group-focus-within:animate-[jlpclimb_6s_ease-in_infinite]">
            <path d={`M22 112${FLAME}`} fill="#9A3412" fillOpacity=".6" stroke="#9A3412" strokeWidth="1.4" />
          </g>
        </>
      )}
      {id === 'quake' && (
        <>
          <g {...ink}>
            {[
              'M50 104V20h40v84M50 36h40M50 52h40M50 68h40M50 84h40',
              'M120 104V50h44v54M130 64h8M146 64h8M130 80h8M146 80h8',
              'M190 104V36h36v68M198 50h20M198 64h20M198 78h20',
            ].map((d, i) => (
              <path
                key={d}
                d={d}
                className={`origin-bottom motion-safe:group-hover:animate-[jlpshake_1.4s_ease-in-out_infinite] motion-safe:group-focus-within:animate-[jlpshake_1.4s_ease-in-out_infinite]`}
                style={{ animationDelay: `${i * 0.18}s` }}
              />
            ))}
            <path d="M0 104h280" />
          </g>
          <path
            className="motion-safe:group-hover:animate-[jlpseis_1.6s_linear_infinite] motion-safe:group-focus-within:animate-[jlpseis_1.6s_linear_infinite]"
            d="M0 118h30l5-8 6 16 6-20 6 22 6-14 5 4h46l5-8 6 16 6-20 6 22 6-14 5 4h46l5-8 6 16 6-20 6 22 6-14 5 4h46l5-8 6 16 6-20 6 22 6-14 5 4h46"
            stroke="#5B3F8C"
            strokeWidth="1.6"
            fill="none"
          />
        </>
      )}
      {id === 'tsunami' && (
        <>
          <path d="M0 108h96l40 10h144v12H0z" fill="#EADFC8" />
          <path d="M200 118c20-34 46-62 80-74v74z" fill="#DCE6D2" />
          <g {...ink}>
            <path d="M96 108l40 10h144M200 118c20-34 46-62 80-74" />
            <path d="M144 118V84h22v34M172 118V70h20v48M150 92h10M150 102h10M178 80h8M178 92h8M178 104h8" />
            <path d="M246 70l6-10 6 10M252 60v-6" />
          </g>
          <g className="motion-safe:group-hover:animate-[jlpsurge_3.2s_ease-in_infinite] motion-safe:group-focus-within:animate-[jlpsurge_3.2s_ease-in_infinite]">
            <path
              d="M-10 108V84c18-26 52-34 72-18-16-2-28 6-28 18 10-6 22-2 26 6 10 0 18 4 24 18z"
              fill="#0E7490"
              fillOpacity=".55"
              stroke="#0E7490"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>
        </>
      )}
      {id === 'pm25' && (
        <>
          <g {...ink}>
            <path d="M14 118V80h26v38M48 118V52h28v66M86 118V90h30v28M124 118V44h26v74M160 118V74h30v44M200 118V60h30v58M240 118V86h26v32M0 118h280" />
          </g>
          <g
            fill="#5A534A"
            className="motion-safe:group-hover:animate-[jlpdrift_5s_ease-in-out_infinite_alternate] motion-safe:group-focus-within:animate-[jlpdrift_5s_ease-in-out_infinite_alternate]"
          >
            {[
              [30, 40, 2.4],
              [70, 30, 3],
              [110, 60, 2.2],
              [150, 26, 3.2],
              [185, 50, 2.6],
              [225, 36, 2.2],
              [255, 64, 3],
              [96, 84, 2],
              [210, 90, 2.4],
              [50, 70, 1.8],
              [130, 96, 2.2],
              [240, 100, 2],
            ].map(([cx, cy, r]) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} opacity=".45" />
            ))}
          </g>
          <text x="14" y="20" fontSize="12" fill="#2E2A24" className="font-mono">
            PM2.5
          </text>
        </>
      )}
    </svg>
  );
}
