/**
 * The cover of ซิ่งกู้ภัย!, in the flat low-poly look of the game: a rescue boat drifts through a
 * flooded village throwing a life ring to a grandma waving on a roof, while another boat chases.
 * `fire` is the coming smoke-and-pickup course. Drawn for this site; nothing to credit.
 */
export function RescueRally({ className = '', variant = 'flood' }: { className?: string; variant?: 'flood' | 'fire' }) {
  const fire = variant === 'fire';
  const sky = fire ? '#f0b27a' : '#b7dcef';
  const water = fire ? '#8a6a3f' : '#3f7fb3';
  return (
    <svg
      viewBox="0 0 800 450"
      role="img"
      aria-label={
        fire
          ? 'ภาพด่านไฟลาม: รถกระบะกู้ภัยขับฝ่าควันในสวนยาง'
          : 'ภาพเกมซิ่งกู้ภัย: เรือกู้ภัยดริฟต์ผ่านหมู่บ้านน้ำท่วม คนบนเรือโยนห่วงให้คุณยายบนหลังคา มีอีกเรือไล่ตามมา'
      }
      className={className}
    >
      <rect width="800" height="450" fill={sky} />
      {fire && (
        <>
          <polygon points="0,120 160,60 320,130 520,50 800,110 800,0 0,0" fill="#e8a06a" />
          <polygon points="520,200 560,120 600,200" fill="#d8432b" />
          <polygon points="560,200 600,90 640,200" fill="#e89b2d" />
        </>
      )}
      <polygon points="0,200 800,190 800,450 0,450" fill={water} />
      <polygon points="0,200 400,196 330,290 0,300" fill={fire ? '#9a7a4a' : '#4a8cc0'} />
      <polygon points="400,196 800,190 800,300 330,290" fill={fire ? '#7d5d33' : '#3a78ab'} />
      <polygon points="0,300 330,290 380,450 0,450" fill={fire ? '#6e5230' : '#346e9f'} />
      {/* Houses on the left bank */}
      <polygon points="20,205 20,150 130,150 130,205" fill="#e8d2a8" />
      <polygon points="10,152 75,108 140,152" fill="#8a5a2b" />
      <polygon points="150,200 150,160 230,160 230,200" fill="#f4ecd8" />
      <polygon points="142,162 190,128 238,162" fill="#2f6a9e" />
      {/* The grandma's flat roof on the right */}
      <polygon points="560,210 560,130 720,130 720,210" fill="#d9c0a0" />
      <polygon points="552,132 728,132 728,122 552,122" fill="#9e2a17" />
      <g>
        <polygon points="628,122 652,122 648,84 632,84" fill="#7a5aa6" />
        <circle cx="640" cy="76" r="10" fill="#f1c9a5" />
        <circle cx="640" cy="66" r="6" fill="#e6e6e6" />
        <polygon points="650,90 676,62 682,68 656,96" fill="#7a5aa6" />
      </g>
      {/* Trees */}
      <polygon points="250,200 275,140 300,200" fill="#4f8545" />
      <polygon points="740,190 770,120 800,190" fill="#3f7a3a" />
      {/* Buoys marking the lane */}
      {[60, 170, 280, 390, 500, 610, 720].map((x, i) => (
        <circle key={x} cx={x} cy={232 + (i % 2) * 2} r="5" fill={i % 2 ? '#e89b2d' : '#f4ecd8'} />
      ))}
      {/* The ring in flight */}
      <path
        d="M 330 300 Q 480 120 630 110"
        fill="none"
        stroke="#ffffff"
        strokeWidth="4"
        strokeDasharray="2 12"
        strokeLinecap="round"
      />
      <circle cx="600" cy="118" r="16" fill="none" stroke="#d8432b" strokeWidth="7" />
      <circle cx="600" cy="118" r="16" fill="none" stroke="#ffffff" strokeWidth="7" strokeDasharray="8 17" />
      {/* The lead boat, drifting with sparks */}
      <g transform="translate(300 330) rotate(-10)">
        <polygon
          points="-110,0 90,0 140,-30 -100,-34"
          fill="#f4ecd8"
          stroke="#1d1b18"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <polygon points="-104,-14 116,-16 104,-6 -108,-4" fill="#d8432b" />
        <rect x="-10" y="-66" width="26" height="32" fill="#5b636b" />
        <rect x="-4" y="-104" width="20" height="40" rx="6" fill="#d8432b" stroke="#1d1b18" strokeWidth="3" />
        <circle cx="6" cy="-114" r="11" fill="#f1c9a5" stroke="#1d1b18" strokeWidth="3" />
        <rect x="-74" y="-100" width="20" height="62" rx="6" fill="#d8432b" stroke="#1d1b18" strokeWidth="3" />
        <circle cx="-64" cy="-110" r="11" fill="#f1c9a5" stroke="#1d1b18" strokeWidth="3" />
        <line x1="-58" y1="-92" x2="-30" y2="-120" stroke="#d8432b" strokeWidth="8" strokeLinecap="round" />
        {[-96, -78].map((x) => (
          <g key={x}>
            <rect x={x - 22} y="-58" width="16" height="24" rx="4" fill="#7a5aa6" />
            <circle cx={x - 14} cy="-64" r="7" fill="#f1c9a5" />
          </g>
        ))}
        <polygon points="-128,-6 -150,-26 -146,4" fill="#b77bff" />
        <polygon points="-130,-22 -156,-44 -146,-16" fill="#8fd3f4" />
      </g>
      {/* Spray */}
      <polygon points="160,350 120,300 190,330" fill="#ffffff" opacity="0.8" />
      <polygon points="190,360 160,320 220,345" fill="#ffffff" opacity="0.6" />
      {/* The chaser */}
      <g transform="translate(110 260) scale(0.55)">
        <polygon points="-90,0 80,0 120,-26 -80,-30" fill="#f4ecd8" stroke="#1d1b18" strokeWidth="5" />
        <polygon points="-86,-12 100,-14 90,-4 -88,-4" fill="#2f7fd0" />
        <rect x="-6" y="-86" width="22" height="50" rx="6" fill="#2f7fd0" stroke="#1d1b18" strokeWidth="4" />
        <circle cx="5" cy="-96" r="12" fill="#f1c9a5" stroke="#1d1b18" strokeWidth="4" />
      </g>
      {/* Pixel item box bobbing ahead */}
      <g transform="translate(470 250)">
        <rect x="-18" y="-18" width="36" height="36" fill="#e89b2d" stroke="#1d1b18" strokeWidth="4" />
        <rect x="-11" y="-11" width="22" height="22" fill="#f6d14a" />
        <text x="0" y="8" textAnchor="middle" fontSize="20" fontWeight="700" fill="#1d1b18">
          ?
        </text>
      </g>
    </svg>
  );
}
