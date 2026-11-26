import type { HazardId } from '@jamlongpai/ui';

export type HazardStatus = 'ready' | 'soon' | 'planned';

export interface HazardCard {
  id: HazardId;
  name: string;
  desc: string;
  place: string;
  status: HazardStatus;
  /** Where "ลองเลย" goes once ready. */
  href?: string;
  /** Button text when it is not a simulator. */
  cta?: string;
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
    status: 'ready',
    place: 'ดอยสุเทพ เชียงใหม่',
    href: '/simulate/doi-suthep/wildfire',
    desc: 'ไฟลามขึ้นเนินเร็วกว่าลงเนินหลายเท่า บนภูเขาจริงจากดาวเทียม ลองเปลี่ยนฤดู ทิศลม และวาดแนวกันไฟ',
  },
  {
    id: 'tsunami',
    name: 'สึนามิ',
    status: 'ready',
    place: 'หาดป่าตอง ภูเก็ต',
    href: '/simulate/patong/tsunami',
    desc: 'คลื่นมาเป็นหลายลูกและลูกหลังมักใหญ่กว่า ลองเลือกขนาดคลื่น แล้วดูว่าเดินไปที่สูงทันไหมจากจุดที่คุณยืน',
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
    status: 'ready',
    place: 'ทั่วประเทศ',
    href: '/learn/pm25',
    cta: 'อ่านบทเรียน 5 นาที',
    desc: 'ฝุ่นสะสมเมื่ออากาศนิ่ง รู้จักค่าที่ต้องระวัง แล้วลองเลือกวิธีป้องกันที่ได้ผล ทั้งหน้ากาก N95 การปิดบ้าน และเครื่องฟอกอากาศ',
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
  hazardId: HazardId;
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
    /** Terrain cell size in metres (default 10). */
    cell?: number;
    /** Real ground from the Copernicus DEM; 'coast' also adds a sloping sea floor. */
    dem?: 'hills' | 'coast';
  };
}

/** Path suffix of each hazard's simulator page; flood is the plain `/simulate/[slug]`. */
const HAZARD_PATH: Partial<Record<HazardId, string>> = {
  flood: '',
  quake: '/quake',
  fire: '/fire',
  wildfire: '/wildfire',
  tsunami: '/tsunami',
};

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
    slug: 'ladprao-wanghin',
    name: 'ลาดพร้าว – วังหิน',
    area: 'กรุงเทพฯ · ย่านบ้านและซอยลึก',
    hazard: 'น้ำท่วมขัง · แผ่นดินไหว',
    hazardId: 'flood',
    status: 'ready',
    hazards: ['flood', 'quake'],
    model: {
      center: { lat: 13.807, lon: 100.5915 },
      sizeM: 1400,
      lowSpot: { name: 'แยกลาดพร้าว–วังหิน', lat: 13.8031, lon: 100.5921 },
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
  {
    slug: 'doi-suthep',
    name: 'ดอยสุเทพ',
    area: 'เชียงใหม่ · ป่าบนเชิงดอย',
    hazard: 'ไฟป่า',
    hazardId: 'wildfire',
    status: 'ready',
    hazards: ['wildfire'],
    model: {
      center: { lat: 18.8, lon: 98.93 },
      sizeM: 3000,
      cell: 15,
      dem: 'hills',
      lowSpot: { name: 'วัดพระธาตุดอยสุเทพ', lat: 18.8049, lon: 98.9216 },
    },
  },
  {
    slug: 'patong',
    name: 'หาดป่าตอง',
    area: 'ภูเก็ต · ชายหาดและเมืองท่องเที่ยว',
    hazard: 'สึนามิ',
    hazardId: 'tsunami',
    status: 'ready',
    hazards: ['tsunami'],
    model: {
      center: { lat: 7.8945, lon: 98.297 },
      sizeM: 3000,
      cell: 15,
      dem: 'coast',
      lowSpot: { name: 'หาดป่าตอง', lat: 7.8945, lon: 98.2949 },
    },
  },
];
