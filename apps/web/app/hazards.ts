import type { HazardId } from '@jamlongpai/ui';

export type HazardStatus = 'ready' | 'soon' | 'planned';

export interface HazardCard {
  id: HazardId | 'wildfire';
  name: string;
  desc: string;
  place: string;
  status: HazardStatus;
}

export const hazards: HazardCard[] = [
  {
    id: 'flood',
    name: 'น้ำท่วมขังในเมือง',
    status: 'ready',
    place: 'กลางกรุงเทพฯ',
    desc: 'ฝนตกเกินกว่าท่อระบายรับไหว น้ำจะไหลไปรวมที่ต่ำ ลองวางคันกั้นน้ำแล้วดูว่าน้ำเปลี่ยนทางอย่างไร',
  },
  {
    id: 'fire',
    name: 'ไฟไหม้ชุมชน',
    status: 'soon',
    place: 'ชุมชนแออัดในกรุงเทพฯ',
    desc: 'ไฟลามระหว่างบ้านที่อยู่ชิดกันตามทิศลม และดูว่ารถดับเพลิงเข้าถึงได้หรือไม่',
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
    status: 'planned',
    place: 'กรุงเทพฯ และภาคตะวันตก',
    desc: 'แรงสั่นจากรอยเลื่อนส่งผลต่ออาคารแต่ละแบบต่างกัน ดูว่าตึกไหนเสี่ยง',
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
}

export const featuredPlaces: FeaturedPlace[] = [
  {
    slug: 'dindaeng-ratchathewi',
    name: 'ดินแดง – ราชเทวี',
    area: 'กรุงเทพฯ · รอบอนุสาวรีย์ชัยฯ',
    hazard: 'น้ำท่วมขัง',
    hazardId: 'flood',
    status: 'ready',
  },
  {
    slug: 'pathumwan-siam',
    name: 'ปทุมวัน – สยาม',
    area: 'กรุงเทพฯ · ย่านการค้าใจกลางเมือง',
    hazard: 'น้ำท่วมขัง',
    hazardId: 'flood',
    status: 'ready',
  },
  { slug: 'doi-suthep', name: 'ดอยสุเทพ', area: 'เชียงใหม่', hazard: 'ไฟป่า', hazardId: 'wildfire', status: 'soon' },
  { slug: 'patong', name: 'หาดป่าตอง', area: 'ภูเก็ต', hazard: 'สึนามิ', hazardId: 'tsunami', status: 'planned' },
];
