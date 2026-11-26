/**
 * Water level drawn against a sedan, a child and an adult, so a number in cm means something.
 * Everything is to one scale (1 cm = 1.2 px). The car is seen from the front: at true scale a side
 * view would be wider than the card.
 */
const S = 1.2;
const GROUND = 242;
const W = 500;
/** Height above the ground in cm → svg y. */
const y = (cm: number) => GROUND - cm * S;
/** A width in cm → px. */
const w = (cm: number) => cm * S;

/** Body proportions in cm, from standing height. */
interface Body {
  h: number;
  /** Head height and width. */
  head: [number, number];
  neck: number;
  /** Shoulder width, and the height of the top of the torso. */
  shoulders: number;
  torsoTop: number;
  /** Where the legs meet the torso. */
  crotch: number;
  leg: number;
  arm: number;
  /** Height of the fingertips with arms hanging. */
  hand: number;
}

const ADULT: Body = {
  h: 170,
  head: [23, 17],
  neck: 10,
  shoulders: 40,
  torsoTop: 145,
  crotch: 82,
  leg: 15,
  arm: 9,
  hand: 70,
};
const CHILD: Body = {
  h: 120,
  head: [20, 15],
  neck: 8,
  shoulders: 27,
  torsoTop: 98,
  crotch: 54,
  leg: 11,
  arm: 7,
  hand: 50,
};

function Person({ b, cx, fill }: { b: Body; cx: number; fill: string }) {
  const [hh, hw] = b.head;
  const armX = b.shoulders / 2 + 1 + b.arm / 2;
  const legX = b.leg / 2 + 0.6;
  return (
    <g fill={fill}>
      <ellipse cx={cx} cy={y(b.h - hh / 2)} rx={w(hw / 2)} ry={w(hh / 2)} />
      <rect x={cx - w(b.neck / 2)} y={y(b.h - hh + 2)} width={w(b.neck)} height={w(b.h - hh + 2 - b.torsoTop + 4)} />
      <rect
        x={cx - w(b.shoulders / 2)}
        y={y(b.torsoTop)}
        width={w(b.shoulders)}
        height={w(b.torsoTop - b.crotch + 6)}
        rx={w(b.shoulders / 5)}
      />
      {[-1, 1].map((s) => (
        <rect
          key={`a${s}`}
          x={cx + s * w(armX) - w(b.arm / 2)}
          y={y(b.torsoTop - 2)}
          width={w(b.arm)}
          height={w(b.torsoTop - 2 - b.hand)}
          rx={w(b.arm / 2)}
        />
      ))}
      {[-1, 1].map((s) => (
        <rect
          key={`l${s}`}
          x={cx + s * w(legX) - w(b.leg / 2)}
          y={y(b.crotch + 2)}
          width={w(b.leg)}
          height={w(b.crotch + 2)}
          rx={w(b.leg / 2.6)}
        />
      ))}
    </g>
  );
}

/** A sedan from the front: 180 cm wide, 145 cm tall. */
function Car({ x }: { x: number }) {
  const r = x + w(180);
  const c = (x + r) / 2;
  return (
    <g>
      {/* tyres */}
      <rect x={x + w(8)} y={y(34)} width={w(22)} height={w(34)} rx="5" fill="#1F3833" />
      <rect x={r - w(30)} y={y(34)} width={w(22)} height={w(34)} rx="5" fill="#1F3833" />
      {/* mirrors */}
      <rect x={x - w(10)} y={y(100)} width={w(14)} height={w(9)} rx="3" fill="#5E7F75" />
      <rect x={r - w(4)} y={y(100)} width={w(14)} height={w(9)} rx="3" fill="#5E7F75" />
      {/* cabin and windscreen */}
      <path
        d={`M${x + w(14)} ${y(86)} L${x + w(36)} ${y(141)} Q${c} ${y(147)} ${r - w(36)} ${y(141)} L${r - w(14)} ${y(86)} Z`}
        fill="#5E7F75"
      />
      <path
        d={`M${x + w(24)} ${y(90)} L${x + w(41)} ${y(134)} Q${c} ${y(139)} ${r - w(41)} ${y(134)} L${r - w(24)} ${y(90)} Z`}
        fill="#A9BDB6"
        opacity="0.5"
      />
      {/* body, bumper, lights, grille */}
      <rect x={x} y={y(90)} width={w(180)} height={w(76)} rx="12" fill="#5E7F75" />
      <rect x={x + w(4)} y={y(34)} width={w(172)} height={w(16)} rx="6" fill="#4A6961" />
      <rect x={x + w(10)} y={y(72)} width={w(36)} height={w(10)} rx="4" fill="#C9D6D1" opacity="0.8" />
      <rect x={r - w(46)} y={y(72)} width={w(36)} height={w(10)} rx="4" fill="#C9D6D1" opacity="0.8" />
      <rect x={c - w(28)} y={y(66)} width={w(56)} height={w(18)} rx="4" fill="#2C4B44" />
    </g>
  );
}

export function DepthGauge({ cm }: { cm: number }) {
  const level = y(Math.min(cm, 185));
  const adultX = 420;
  const marks = [
    { cm: 50, label: 'เข่า' },
    { cm: 100, label: 'เอว' },
  ];
  return (
    <svg viewBox={`0 0 ${W} 262`} className="block h-auto w-full" role="img" aria-label={`น้ำลึก ${cm} เซนติเมตร`}>
      {[30, 60, 90, 120, 150, 180].map((t) => (
        <g key={t}>
          <line x1="36" x2={W - 6} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.07)" />
          <text x="30" y={y(t) + 4} textAnchor="end" fontSize="11" fill="#A9BDB6" className="font-mono">
            {t}
          </text>
        </g>
      ))}
      <Car x={60} />
      <Person b={CHILD} cx={322} fill="#C9D6D1" />
      <Person b={ADULT} cx={adultX} fill="#F2F6F4" />
      {/* where the water reaches on the adult */}
      {marks.map((m) => (
        <g key={m.cm}>
          <line x1={adultX + 38} x2={adultX + 46} y1={y(m.cm)} y2={y(m.cm)} stroke="#A9BDB6" />
          <text x={adultX + 49} y={y(m.cm) + 4} fontSize="11" fill="#A9BDB6">
            {m.label}
          </text>
        </g>
      ))}
      <line x1="36" x2={W - 6} y1={GROUND} y2={GROUND} stroke="#A9BDB6" />
      {cm > 0 && (
        <g>
          <rect x="36" y={level} width={W - 42} height={GROUND - level} fill="rgba(75,140,196,0.55)" />
          <path
            className="motion-safe:animate-[jlpgauge_4s_ease-in-out_infinite]"
            d={`M36 ${level} q20 -5 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t38 0`}
            fill="none"
            stroke="#CFE3F3"
            strokeWidth="2"
          />
          <text x="42" y={Math.max(16, level - 8)} fontSize="15" fontWeight="700" fill="#F0B45A">
            {cm} ซม.
          </text>
        </g>
      )}
    </svg>
  );
}
