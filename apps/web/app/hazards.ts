import type { HazardId } from '@jamlongpai/ui';

export type HazardStatus = 'ready' | 'soon' | 'planned';

export interface HazardCard {
  id: HazardId | 'wildfire';
  name: string;
  desc: string;
  place: string;
  status: HazardStatus;
  /** Where "ลองเลย" goes once ready. */
  href?: string;
}

export const hazards: HazardCard[] = [
  {
    id: 'flood',
    name: 'น้ำท่วมขังในเมือง',
    status: 'ready',
    place: 'กลางกรุงเทพฯ',
    href: '/simulate/dindaeng-ratchathewi',
    desc: 'ฝนตกเกินกว่าท่อระบายรับไหว น้ำจะไหลไปรวมที่ต่ำ ลองวางคันกั้นน้ำแล้วดูว่าน้ำเปลี่ยนทางอย่างไร',
  },
  {
    id: 'fire',
    name: 'ไฟไหม้ชุมชน',
    status: 'ready',
    place: 'ชุมชนคลองเตย',
    href: '/simulate/khlongtoei/fire',
    desc: 'ไฟลามระหว่างบ้านไม้ที่อยู่ชิดกันตามทิศลม ลองเปลี่ยนลม ฤดู และขนาดรถดับเพลิง แล้วดูว่ารถเข้าซอยไหนได้บ้าง',
  },
  {
    id: 'wildfire',
    name: 'ไฟป่า',
    status: 'soon',
    place: 'ดอยสุเทพ เชียงใหม่',
    desc: 'ไฟลามขึ้นเนินเร็วกว่าลงเนิน ลองเปลี่ยนทิศลมและความชื้นของเชื้อเพลิง',
  },
  {
    id: 'quake',
    name: 'แผ่นดินไหว',
    status: 'ready',
    place: 'กลางกรุงเทพฯ',
    href: '/simulate/pathumwan-siam/quake',
    desc: 'แผ่นดินไหวไกลถึงเมียนมาก็ทำให้ตึกสูงในกรุงเทพฯ โยกแรงได้ ลองเลือกรอยเลื่อนแล้วดูว่าตึกไหนโยกแรงและเพราะอะไร',
  },
  {
    id: 'pm25',
    name: 'ฝุ่น PM2.5',
    status: 'planned',
    place: 'ทั่วกรุงเทพฯ',
    desc: 'ฝุ่นสะสมเมื่ออากาศนิ่ง ดูว่าลมพัดฝุ่นจากแหล่งกำเนิดไปทางไหน',
  },
];

export const statusLabel: Record<HazardStatus, string> = {
  ready: 'ลองได้แล้ว',
  soon: 'เร็วๆ นี้',
  planned: 'อยู่ในแผน',
};

/**
 * Curated places. In the MVP users cannot pick an arbitrary location: every place
 * here has a 3D city model and terrain grid we prepared in advance (see docs/scope.md).
 */
export interface FeaturedPlace {
  slug: string;
  name: string;
  area: string;
  hazard: string;
  hazardId: HazardCard['id'] | 'tsunami';
  status: HazardStatus;
  /** Hazards this place has a simulation for. */
  hazards?: HazardId[];
  /** Only for places with a prebuilt city model (`pnpm build:city`). */
  model?: {
    /** Centre of the square model area, WGS84. */
    center: { lat: number; lon: number };
    /** Edge length of the square model area in metres. */
    sizeM: number;
    /** Where rain water collects first; the flood spreads from here. */
    lowSpot: { name: string; lat: number; lon: number };
  };
}

/** Path suffix of each hazard's simulator page; flood is the plain `/simulate/[slug]`. */
const HAZARD_PATH: Partial<Record<HazardId, string>> = { flood: '', quake: '/quake', fire: '/fire' };

/**
 * Link to a place's simulator. Keeps `hazard` when the place has it, else opens the place's
 * first hazard (Khlong Toei has fire only, so it never lands on a flood page it does not have).
 */
export function placeHref(p: FeaturedPlace, hazard?: HazardId): string {
  const h = hazard && p.hazards?.includes(hazard) ? hazard : (p.hazards?.[0] ?? 'flood');
  return `/simulate/${p.slug}${HAZARD_PATH[h] ?? ''}`;
}

export const featuredPlaces: FeaturedPlace[] = [
  {
    slug: 'dindaeng-ratchathewi',
    name: 'ดินแดง – ราชเทวี',
    area: 'กรุงเทพฯ · รอบอนุสาวรีย์ชัยฯ',
    hazard: 'น้ำท่วมขัง · แผ่นดินไหว',
    hazardId: 'flood',
    status: 'ready',
    hazards: ['flood', 'quake'],
    model: {
      center: { lat: 13.7655, lon: 100.544 },
      sizeM: 1400,
      lowSpot: { name: 'ดินแดง', lat: 13.7662, lon: 100.5478 },
    },
  },
  {
    slug: 'pathumwan-siam',
    name: 'ปทุมวัน – สยาม',
    area: 'กรุงเทพฯ · ย่านการค้าใจกลางเมือง',
    hazard: 'น้ำท่วมขัง · แผ่นดินไหว',
    hazardId: 'flood',
    status: 'ready',
    hazards: ['flood', 'quake'],
    model: {
      center: { lat: 13.7462, lon: 100.532 },
      sizeM: 1400,
      lowSpot: { name: 'แยกปทุมวัน', lat: 13.7467, lon: 100.529 },
    },
  },
  {
    slug: 'khlongtoei',
    name: 'ชุมชนคลองเตย',
    area: 'กรุงเทพฯ · ชุมชนบ้านไม้ริมท่าเรือ',
    hazard: 'ไฟไหม้ชุมชน',
    hazardId: 'fire',
    status: 'ready',
    hazards: ['fire'],
    model: {
      center: { lat: 13.71, lon: 100.564 },
      sizeM: 1000,
      lowSpot: { name: 'ชุมชนคลองเตย', lat: 13.71, lon: 100.564 },
    },
  },
  { slug: 'doi-suthep', name: 'ดอยสุเทพ', area: 'เชียงใหม่', hazard: 'ไฟป่า', hazardId: 'wildfire', status: 'soon' },
  { slug: 'patong', name: 'หาดป่าตอง', area: 'ภูเก็ต', hazard: 'สึนามิ', hazardId: 'tsunami', status: 'planned' },
];
