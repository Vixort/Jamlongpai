/**
 * The things in the evacuation centre, drawn the same way on the big screen's canvas and as SVG on
 * the phone: each is a list of paths in a 64 × 64 box with a dark outline (from the design's Supply component).
 */

export type Kind =
  | 'water'
  | 'bottle'
  | 'noodle'
  | 'flashlight'
  | 'flashlightOn'
  | 'battery'
  | 'medicine'
  | 'milk'
  | 'diaper'
  | 'whistle'
  | 'raincoat'
  | 'powerbank'
  | 'powerbankLow'
  | 'docs'
  | 'docsLoose'
  | 'catfood'
  | 'bag'
  | 'bucket';

export const NAMES: Record<Kind, string> = {
  water: 'น้ำดื่ม',
  bottle: 'ขวดเปล่า',
  noodle: 'อาหารแห้ง',
  flashlight: 'ไฟฉายไม่มีถ่าน',
  flashlightOn: 'ไฟฉายพร้อมใช้',
  battery: 'ถ่าน',
  medicine: 'ยาประจำตัว',
  milk: 'นมผง',
  diaper: 'ผ้าอ้อม',
  whistle: 'นกหวีด',
  raincoat: 'เสื้อกันฝน',
  powerbank: 'พาวเวอร์แบงก์เต็ม',
  powerbankLow: 'พาวเวอร์แบงก์หมด',
  docs: 'เอกสารในซองกันน้ำ',
  docsLoose: 'เอกสารยังไม่ใส่ซอง',
  catfood: 'อาหารแมว',
  bag: 'ถุงยังชีพ',
  bucket: 'ถังรองน้ำ',
};

/** What an evacuee can ask for: things that go in a bag as they are. */
export const WANTABLE: Kind[] = [
  'water',
  'noodle',
  'flashlightOn',
  'medicine',
  'milk',
  'diaper',
  'whistle',
  'raincoat',
  'powerbank',
  'docs',
  'catfood',
];
export const isWantable = (k: Kind) => WANTABLE.includes(k);

/** The raw thing on the shelf that a wanted thing is made from. */
export const RAW: Partial<Record<Kind, Kind>> = {
  water: 'bottle',
  flashlightOn: 'flashlight',
  powerbank: 'powerbankLow',
  docs: 'docsLoose',
};

/**
 * The shared shelf, top row then bottom row, six across. Things wanted about as often sit the same
 * distance from each side; each round may flip it left to right.
 */
export const SHELF: Kind[] = [
  'catfood',
  'flashlight',
  'bottle',
  'noodle',
  'battery',
  'powerbankLow',
  'milk',
  'whistle',
  'medicine',
  'docsLoose',
  'raincoat',
  'diaper',
];

export const ORANGE = '#ef7d22';
export const BLUE = '#1f6fb2';
export const TEAM_COLORS = [ORANGE, BLUE] as const;
export const TEAM_NAMES = ['ทีมส้ม', 'ทีมน้ำเงิน'] as const;
/** Text on a team colour: dark on orange, white on blue. */
export const TEAM_INK = ['#1d1b18', '#ffffff'] as const;

type Shape = [d: string, fill: string];

const bottle = (body: string): Shape[] => [
  ['M22 20 h20 v34 a5 5 0 0 1 -5 5 h-10 a5 5 0 0 1 -5 -5 Z', body],
  ['M27 11 h10 v9 h-10 Z', '#e9e4dc'],
  ['M25 5 h14 v7 h-14 Z', '#1f6fb2'],
  ['M22 31 h20 v12 h-20 Z', '#fbf8f2'],
];
const pb = (bar: Shape[]): Shape[] => [
  ['M17 7 h30 a4 4 0 0 1 4 4 v42 a4 4 0 0 1 -4 4 h-30 a4 4 0 0 1 -4 -4 v-42 a4 4 0 0 1 4 -4 Z', '#34404f'],
  ['M21 14 h22 v30 h-22 Z', '#1d1b18'],
  ...bar,
  ['M29 49 h6', 'none'],
];

/** `tint` stands for the bag's team colour. */
export const SHAPES: Record<Kind, Shape[]> = {
  water: bottle('#8dbbe0'),
  bottle: bottle('#eef4f8'),
  noodle: [
    ['M14 22 h36 l-5 34 h-26 Z', '#f2c230'],
    ['M10 15 h44 v8 h-44 Z', '#c8432b'],
    ['M20 38 q6 -6 12 0 t12 0', 'none'],
  ],
  flashlight: [
    ['M8 25 h30 v14 h-30 Z', '#34404f'],
    ['M38 19 l14 -5 v36 l-14 -5 Z', '#e9e4dc'],
    ['M18 21 h7 v4 h-7 Z', '#c8432b'],
  ],
  flashlightOn: [
    ['M52 16 L63 6 L63 58 L52 48 Z', '#f2c230'],
    ['M8 25 h30 v14 h-30 Z', '#34404f'],
    ['M38 19 l14 -5 v36 l-14 -5 Z', '#fbf8f2'],
    ['M18 21 h7 v4 h-7 Z', '#3ecf8e'],
  ],
  battery: [
    ['M18 14 h28 v42 h-28 Z', '#3a4a6b'],
    ['M18 14 h28 v13 h-28 Z', '#e89b2d'],
    ['M26 7 h12 v7 h-12 Z', '#e9e4dc'],
  ],
  medicine: [
    ['M8 18 h48 v34 h-48 Z', '#fbf8f2'],
    ['M28 23 h8 v8 h8 v8 h-8 v8 h-8 v-8 h-8 v-8 h8 Z', '#c8432b'],
  ],
  milk: [
    ['M15 17 h34 v40 h-34 Z', '#fbf8f2'],
    ['M13 9 h38 v9 h-38 Z', '#8dbbe0'],
    ['M24 36 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z', '#f2c230'],
  ],
  diaper: [
    ['M6 18 h52 l-9 22 q-17 16 -34 0 Z', '#fbf8f2'],
    ['M6 18 h11 v9 h-11 Z', '#8dbbe0'],
    ['M47 18 h11 v9 h-11 Z', '#8dbbe0'],
  ],
  whistle: [
    ['M6 24 h28 v14 h-28 Z', '#e89b2d'],
    ['M28 38 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 Z', '#e89b2d'],
    ['M38 38 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 Z', '#1d1b18'],
    ['M10 24 q-4 -14 10 -16', 'none'],
  ],
  raincoat: [
    ['M32 7 l15 10 l10 34 h-12 v8 h-26 v-8 h-12 l10 -34 Z', '#f2c230'],
    ['M32 18 v41', 'none'],
    ['M24 9 q8 10 16 0', 'none'],
  ],
  powerbank: pb([
    ['M24 34 h16 v6 h-16 Z', '#3ecf8e'],
    ['M24 26 h16 v6 h-16 Z', '#3ecf8e'],
    ['M24 18 h16 v6 h-16 Z', '#3ecf8e'],
  ]),
  powerbankLow: pb([['M24 34 h16 v6 h-16 Z', '#e5482e']]),
  docs: [
    ['M7 12 h50 v44 h-50 Z', '#cfe3f2'],
    ['M7 19 h50', 'none'],
    ['M16 25 h28 v26 h-28 Z', '#fbf8f2'],
    ['M21 32 h18 M21 38 h18 M21 44 h12', 'none'],
  ],
  docsLoose: [
    ['M20 10 h28 v38 h-28 Z', '#fbf8f2'],
    ['M14 16 h28 v38 h-28 Z', '#fbf8f2'],
    ['M20 25 h16 M20 32 h16 M20 39 h10', 'none'],
  ],
  catfood: [
    ['M14 9 h36 l5 47 h-46 Z', '#6d4c9a'],
    ['M20 34 q10 -10 20 0 q-10 10 -20 0 Z', '#f2c230'],
    ['M40 34 l7 -6 v12 Z', '#f2c230'],
  ],
  bag: [
    ['M22 22 q0 -15 10 -15 q10 0 10 15', 'none'],
    ['M9 21 h46 l-4 36 h-38 Z', 'tint'],
    ['M12 34 h40 v9 h-40 Z', '#fbf8f2'],
  ],
  bucket: [
    ['M12 22 q20 -20 40 0', 'none'],
    ['M12 20 h40 l-6 36 h-28 Z', '#8dbbe0'],
    ['M10 17 h44 v6 h-44 Z', '#4b8cc4'],
  ],
};

const KINDS = Object.keys(NAMES) as Kind[];
export const isKind = (v: unknown): v is Kind => typeof v === 'string' && KINDS.includes(v as Kind);

let cache: Map<string, Path2D> | null = null;
/** Draws a thing centred at (x, y), `size` pixels across. */
export function drawSupply(c: CanvasRenderingContext2D, kind: Kind, x: number, y: number, size: number, tint = ORANGE) {
  if (!cache) cache = new Map();
  const s = size / 64;
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(s, s);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.lineWidth = 3;
  c.strokeStyle = '#1d1b18';
  for (const [d, fill] of SHAPES[kind]) {
    let p = cache.get(d);
    if (!p) {
      p = new Path2D(d);
      cache.set(d, p);
    }
    if (fill !== 'none') {
      c.fillStyle = fill === 'tint' ? tint : fill;
      c.fill(p);
    }
    c.stroke(p);
  }
  c.restore();
}
