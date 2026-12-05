import type { PhotoId } from './photos';

/** What the library filters by. "fire" covers buildings and forests. */
export type Topic = 'flood' | 'quake' | 'fire' | 'dust' | 'tsunami';

export const TOPIC_NAME: Record<Topic, string> = {
  flood: 'น้ำท่วม',
  quake: 'แผ่นดินไหว',
  fire: 'ไฟ',
  dust: 'ฝุ่น',
  tsunami: 'สึนามิ',
};

export type GameId = 'flood' | 'rumor' | 'timeline' | 'bag' | 'dust';

export interface Game {
  id: GameId;
  title: string;
  sub: string;
  /** 'mix': the game covers several disasters. */
  topic: Topic | 'mix';
  photo: PhotoId;
  /** The little sign on the cover that says how it is played. */
  sign: 'letters' | 'truth' | 'order' | 'bag';
  /** Cover colours (Tailwind classes). */
  cover: string;
}

/** Short games, in the order they are shown. Each is played at `/learn/play/<id>`. */
export const GAMES: Game[] = [
  {
    id: 'flood',
    title: 'น้ำมาแล้ว',
    sub: 'ตอบคำถาม 5 ข้อ',
    topic: 'flood',
    photo: 'floodStreet',
    sign: 'letters',
    cover: 'bg-hz-flood text-white',
  },
  {
    id: 'rumor',
    title: 'จริงหรือลือ',
    sub: 'จับข่าวลือ 6 เรื่อง',
    topic: 'mix',
    photo: 'fireEngine',
    sign: 'truth',
    cover: 'bg-accent text-ink',
  },
  {
    id: 'timeline',
    title: 'เรียงปีภัยไทย',
    sub: 'เหตุการณ์จริง 5 เรื่อง',
    topic: 'mix',
    photo: 'stormGay',
    sign: 'order',
    cover: 'bg-hz-quake text-white',
  },
  {
    id: 'bag',
    title: 'กระเป๋าหนีน้ำ',
    sub: 'หยิบของได้แค่ 6 ชิ้น',
    topic: 'flood',
    photo: 'floodShelter',
    sign: 'bag',
    cover: 'bg-primary text-white',
  },
  {
    id: 'dust',
    title: 'วันฝุ่นแดง',
    sub: 'ตอบคำถาม 4 ข้อ',
    topic: 'dust',
    photo: 'haze',
    sign: 'letters',
    cover: 'bg-[#5B646D] text-white',
  },
];

export const gameHref = (id: GameId) => `/learn/play/${id}`;

export type ArcadeId = 'rising' | 'beat' | 'smoke' | 'climb' | 'dustguard';

export interface ArcadeGame {
  id: ArcadeId;
  title: string;
  sub: string;
  /** How to play, shown before the first level. */
  how: string;
  /** What wins and loses the game, shown after the practice round. */
  goal: string;
  topic: Topic;
  /** For its stamp. */
  photo: PhotoId;
  /** Colours of its card (Tailwind classes). */
  cover: string;
  /** Points for a bronze, silver and gold medal, for each of the three levels. */
  medals: [number, number, number][];
}

/** Action games with three levels and a score. Each is played at `/learn/arcade/<id>`. */
export const ARCADE: ArcadeGame[] = [
  {
    id: 'rising',
    title: 'น้ำขึ้นบ้าน',
    sub: 'เลือกให้ไวว่าทำอะไรก่อน',
    how: 'น้ำกำลังขึ้น แตะสิ่งที่ต้องทำก่อน แล้วตัวละครเสื้อเหลืองจะไปทำให้',
    goal: 'ตัดไฟให้ทันก่อนน้ำถึงปลั๊ก และพายายขึ้นชั้นบนก่อนน้ำสูงถึงเข่า ถ้าไม่ทันจะแพ้',
    topic: 'flood',
    photo: 'placeHatyai',
    cover: 'bg-hz-flood text-white',
    medals: [
      [1500, 2400, 2900],
      [1700, 2800, 3350],
      [1900, 3000, 3750],
    ],
  },
  {
    id: 'beat',
    title: 'จังหวะแผ่นดินไหว',
    sub: 'หมอบ ป้อง เกาะ ให้ตรงจังหวะ',
    how: 'กดปุ่มให้ตรงกับป้ายที่วิ่งมาถึงกรอบแดง ป้ายเกาะให้กดค้างไว้จนสุด',
    goal: 'กดพลาดแล้วแถบความปลอดภัยจะลด อย่าให้หมดก่อนแผ่นดินหยุดไหว',
    topic: 'quake',
    photo: 'quakeUsar',
    cover: 'bg-hz-quake text-white',
    medals: [
      [1500, 2600, 3150],
      [2400, 3700, 4450],
      [2800, 4300, 5250],
    ],
  },
  {
    id: 'smoke',
    title: 'ใต้ควัน',
    sub: 'คลานหาทางหนีไฟ',
    how: 'ควันต่ำเมื่อไรให้กดค้างเพื่อคลาน ปล่อยมือเพื่อเดินเร็ว ถึงประตูให้แตะก่อนเปิด',
    goal: 'ยืนในควันแล้วอากาศจะลด ออกจากตึกให้ได้ก่อนอากาศหมด',
    topic: 'fire',
    photo: 'fireEngine',
    cover: 'bg-hz-fire text-white',
    medals: [
      [1300, 2000, 2400],
      [1700, 2700, 3250],
      [2100, 3300, 3950],
    ],
  },
  {
    id: 'climb',
    title: 'วิ่งขึ้นเขา',
    sub: 'หนีสึนามิ พาคนไปด้วย',
    how: 'แตะเพื่อกระโดด วิ่งผ่านคนเพื่อชวนไปด้วย และอย่าเสียเวลาเก็บของ',
    goal: 'สะดุดแล้วคลื่นจะไล่ใกล้ขึ้น ขึ้นให้ถึงที่สูง 30 เมตรก่อนคลื่นตามทัน',
    topic: 'tsunami',
    photo: 'tsunamiAonang',
    cover: 'bg-primary text-white',
    medals: [
      [1400, 2000, 2300],
      [1800, 2400, 2750],
      [2100, 2700, 3150],
    ],
  },
  {
    id: 'dustguard',
    title: 'ด่านกันฝุ่น',
    sub: 'อย่าให้ฝุ่นถึงห้องเด็ก',
    how: 'แตะก้อนฝุ่นเพื่อเช็ดทิ้ง ได้งบมาแตะปิดหน้าต่างและวางเครื่องฟอก',
    goal: 'ฝุ่นทุกก้อนที่ถึงห้องเด็กทำให้ค่าฝุ่นขึ้น อย่าให้ถึง 90 จนกว่าจะหมดทุกระลอก',
    topic: 'dust',
    photo: 'smokeHills',
    cover: 'bg-[#5B646D] text-white',
    medals: [
      [1500, 2000, 2200],
      [1500, 2150, 2400],
      [1600, 2300, 2600],
    ],
  },
];

export const arcadeHref = (id: ArcadeId) => `/learn/arcade/${id}`;

export interface Scene {
  /** The drill's id in `simulate/_lib/drills`. */
  id: string;
  href: string;
  sub: string;
  topic: Topic;
  photo: PhotoId;
  /** The drill's title, short enough for a stamp. */
  stampName: string;
}

/** The 3D drills, in the order they are shown. */
export const SCENES: Scene[] = [
  {
    id: 'home-dindaeng',
    href: '/practice/dindaeng-ratchathewi',
    sub: 'น้ำท่วม อยู่บ้านกับยายวัย 78',
    topic: 'flood',
    photo: 'placeDindaeng',
    stampName: 'คืนฝนดินแดง',
  },
  {
    id: 'office-siam-quake',
    href: '/practice/pathumwan-siam/quake',
    sub: 'แผ่นดินไหว สยาม',
    topic: 'quake',
    photo: 'quakeEvacuate',
    stampName: 'วันที่ตึกโยก',
  },
  {
    id: 'tourist-patong-tsunami',
    href: '/practice/patong/tsunami',
    sub: 'สึนามิ ป่าตอง',
    topic: 'tsunami',
    photo: 'placePatong',
    stampName: 'คลื่นที่ป่าตอง',
  },
  {
    id: 'home-khlongtoei-fire',
    href: '/practice/khlongtoei/fire',
    sub: 'ไฟไหม้ คลองเตย',
    topic: 'fire',
    photo: 'placeKhlongtoei',
    stampName: 'ควันตอนตีสอง',
  },
  {
    id: 'hiker-doisuthep-wildfire',
    href: '/practice/doi-suthep/wildfire',
    sub: 'ไฟป่า ดอยสุเทพ',
    topic: 'fire',
    photo: 'wildfire',
    stampName: 'ไฟดอยสุเทพ',
  },
  {
    id: 'commute-siam',
    href: '/practice/pathumwan-siam',
    sub: 'น้ำท่วม ปทุมวัน',
    topic: 'flood',
    photo: 'placeSiam',
    stampName: 'ฝนหลังเลิกงาน',
  },
  {
    id: 'volunteer-ladprao',
    href: '/practice/ladprao-wanghin',
    sub: 'น้ำท่วม ลาดพร้าว',
    topic: 'flood',
    photo: 'placeLadprao',
    stampName: 'แยกวังหิน',
  },
];

export interface StampInfo {
  /** The game's or drill's own id. */
  id: string;
  name: string;
  topic: Topic | 'mix';
  photo: PhotoId;
  /** Where it is earned. */
  href: string;
}

/** Every game and every drill has its own stamp, earned by finishing it. */
export const STAMPS: StampInfo[] = [
  ...ARCADE.map((g) => ({ id: g.id, name: g.title, topic: g.topic, photo: g.photo, href: arcadeHref(g.id) })),
  ...GAMES.map((g) => ({ id: g.id, name: g.title, topic: g.topic, photo: g.photo, href: gameHref(g.id) })),
  ...SCENES.map((s) => ({ id: s.id, name: s.stampName, topic: s.topic, photo: s.photo, href: s.href })),
];

/** The sheets of the stamp bag, in order, with their colours (Tailwind classes). */
export const SHEETS: { topic: Topic | 'mix'; name: string; cls: string }[] = [
  { topic: 'flood', name: TOPIC_NAME.flood, cls: 'bg-hz-flood text-white' },
  { topic: 'fire', name: TOPIC_NAME.fire, cls: 'bg-hz-fire text-white' },
  { topic: 'mix', name: 'รอบรู้', cls: 'bg-accent text-ink' },
  { topic: 'quake', name: TOPIC_NAME.quake, cls: 'bg-hz-quake text-white' },
  { topic: 'tsunami', name: TOPIC_NAME.tsunami, cls: 'bg-primary text-white' },
  { topic: 'dust', name: TOPIC_NAME.dust, cls: 'bg-[#5B646D] text-white' },
];
