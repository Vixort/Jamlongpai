import type { PixelKind } from './pixels';

/**
 * What comes out of a box. When a boat drives through one, both teammates get something: the driver a
 * driving item, the thrower a rescue or prank item. Teams further back draw stronger items (rubber band).
 */

export type DriverItem = 'fuel' | 'propeller' | 'anchor' | 'wave' | 'buoy' | 'horn';
export type ThrowerItem = 'ring' | 'drone' | 'megaphone' | 'hook' | 'balloon' | 'seat' | 'mango';
export type ItemId = DriverItem | ThrowerItem;

export interface ItemDef {
  name: string;
  /** One short line for the phone. */
  tip: string;
  icon: PixelKind;
  /** Weight in the box draw: base + per-unit of how far back the team is (0 = leading, 1 = last). */
  w: [number, number];
}

export const ITEMS: Record<ItemId, ItemDef> = {
  fuel: { name: 'ถังน้ำมันจิ๋ว', tip: 'ไนโตรเพิ่ม 1 ช่อง', icon: 'fuel', w: [1, 0] },
  propeller: { name: 'ใบพัดคู่', tip: 'เร็วขึ้น 4 วิ ชนแล้วไม่หมุน', icon: 'propeller', w: [0.5, 1] },
  anchor: { name: 'สมอเรือ', tip: 'ทิ้งไว้ข้างหลัง ใครชนหยุดกึก', icon: 'anchor', w: [1, -0.5] },
  wave: { name: 'คลื่นยักษ์', tip: 'ปล่อยคลื่นไปข้างหน้า', icon: 'wave', w: [0.2, 1.2] },
  buoy: { name: 'ทุ่นลอยกำบัง', tip: 'กันของแกล้งได้ 1 ครั้ง', icon: 'buoy', w: [0.8, 0] },
  horn: { name: 'แตรเรือ', tip: 'ทีมรอบตัวพวงมาลัยกลับด้าน', icon: 'horn', w: [0.6, 0] },
  ring: { name: 'ห่วงยักษ์', tip: 'ห่วงใหญ่ 3 ครั้ง', icon: 'ring', w: [1, 0] },
  drone: { name: 'โดรนกู้ภัย', tip: 'บินไปรับคุณยายให้ 1 คน', icon: 'drone', w: [0.3, 1] },
  megaphone: { name: 'โทรโข่ง', tip: 'คุณยายรอบตัวกระโดดมาง่ายขึ้น', icon: 'megaphone', w: [0.8, 0] },
  hook: { name: 'เบ็ดตกยาย', tip: 'ขโมยคุณยายทีมข้างหน้า 1 คน', icon: 'hook', w: [0.2, 1.2] },
  balloon: { name: 'ลูกโป่งน้ำ', tip: 'จอทีมข้างหน้าเปียกฝ้า 3 วิ', icon: 'balloon', w: [0.6, 0] },
  seat: { name: 'ที่นั่งเสริม', tip: 'ท้ายเรือจุเพิ่ม 2 คน', icon: 'seat', w: [0.4, 0] },
  mango: { name: 'ข้าวเหนียวมะม่วง', tip: 'คุณยายไม่หล่น 10 วิ', icon: 'mango', w: [0.6, 0] },
};

export const DRIVER_ITEMS: DriverItem[] = ['fuel', 'propeller', 'anchor', 'wave', 'buoy', 'horn'];
export const THROWER_ITEMS: ThrowerItem[] = ['ring', 'drone', 'megaphone', 'hook', 'balloon', 'seat', 'mango'];
export const ITEM_IDS: ItemId[] = [...DRIVER_ITEMS, ...THROWER_ITEMS];
export const itemIndex = (id: ItemId | null) => (id ? ITEM_IDS.indexOf(id) + 1 : 0);
export const itemAt = (i: number): ItemId | null => ITEM_IDS[i - 1] ?? null;

export function draw<T extends ItemId>(pool: T[], back: number, r: () => number): T {
  let total = 0;
  const ws = pool.map((id) => {
    const [a, b] = ITEMS[id].w;
    const w = Math.max(0.05, a + b * back);
    total += w;
    return w;
  });
  let x = r() * total;
  for (let i = 0; i < pool.length; i++) {
    x -= ws[i] ?? 0;
    if (x <= 0) return pool[i] as T;
  }
  return pool[pool.length - 1] as T;
}
