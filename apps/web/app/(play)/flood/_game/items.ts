/** The silly things lying on the street. `peel` is what a banana becomes after it is eaten. */
export type ItemKind =
  | 'trash'
  | 'banana'
  | 'peel'
  | 'durian'
  | 'fish'
  | 'plara'
  | 'soap'
  | 'horn'
  | 'chicken'
  | 'basin'
  | 'chair'
  | 'umbrella'
  | 'slipper';

export interface ItemInfo {
  name: string;
  /** What pressing "ใช้ของ" does, shown on the phone. */
  use: string;
  /** How often it turns up on the street, compared with the others. */
  weight: number;
}

export const ITEMS: Record<ItemKind, ItemInfo> = {
  trash: { name: 'ถังขยะ', use: 'โยนไปข้างหน้า โดนใครคนนั้นล้มกลิ้ง', weight: 4 },
  banana: { name: 'กล้วย', use: 'กินแล้ววิ่งไว 2 วิ', weight: 4 },
  peel: { name: 'เปลือกกล้วย', use: 'วางไว้ข้างหลัง ใครเหยียบลื่น', weight: 0 },
  durian: { name: 'ทุเรียน', use: 'โยนโดนแล้วล้ม ทิ้งกลิ่นให้เดินช้า', weight: 2 },
  fish: { name: 'ปลาช่อน', use: 'ฟาดคนที่ยืนติดกัน', weight: 3 },
  plara: { name: 'ถุงปลาร้า', use: 'วางไว้ คนเดินผ่านเหม็นจนช้า', weight: 2 },
  soap: { name: 'สบู่', use: 'วางฟอง คนเดินทับไถลคุมไม่ได้', weight: 2 },
  horn: { name: 'แตรลม', use: 'เป่าไปข้างหลัง ของในมือคนอื่นหลุด', weight: 2 },
  chicken: { name: 'ไก่', use: 'ปล่อยไก่ไล่จิก โดนจิกกระโดดไม่ได้', weight: 2 },
  basin: { name: 'กะละมัง', use: 'สวมหัว กันของได้ 1 ครั้ง', weight: 2 },
  chair: { name: 'เก้าอี้พลาสติก', use: 'วางขวางทางไว้ข้างหลัง', weight: 2 },
  umbrella: { name: 'ร่ม', use: 'กางแล้วกระโดดร่อนได้ไกล', weight: 2 },
  slipper: { name: 'รองเท้าแตะ', use: 'บินไล่คนอันดับ 1 เอง', weight: 2 },
};

export const ITEM_KINDS = Object.keys(ITEMS) as ItemKind[];

/**
 * Pictures in a 64 × 64 box, drawn with a thick ink outline. Each part is [path, fill]; an empty fill
 * means a line only. Copied from the design's item icons.
 */
export const ITEM_ART: Record<ItemKind, [string, string][]> = {
  trash: [
    ['M16 20 L48 20 L45 58 L19 58 Z', '#2f8a4a'],
    ['M25 27 L26 51 M32 27 L32 51 M39 27 L38 51', ''],
    ['M12 13 h40 v8 h-40 Z', '#3aa35a'],
    ['M27 7 h10 v7 h-10 Z', '#3aa35a'],
  ],
  banana: [
    ['M10 38 C18 56 46 56 54 26 C50 29 46 40 36 43 C27 46 17 43 10 38 Z', '#f2c230'],
    ['M52 27 L56 20', ''],
  ],
  peel: [
    ['M32 26 C24 32 16 46 10 56 C20 52 27 45 32 37 C37 45 44 52 54 56 C48 46 40 32 32 26 Z', '#f2c230'],
    ['M32 26 C30 40 31 50 32 58 C33 50 34 40 32 26 Z', '#e0aa1c'],
  ],
  durian: [
    [
      'M56 36 L48.8 39.6 L52.9 46.3 L45 46.8 L44 54.6 L37.2 51.6 L32 58 L26.8 51.6 L20 54.6 L19 46.8 L11.1 46.3 L15.2 39.6 L8 36 L15.2 32.4 L11.1 25.7 L19 25.2 L20 17.4 L26.8 20.4 L32 14 L37.2 20.4 L44 17.4 L45 25.2 L52.9 25.7 L48.8 32.4 Z',
      '#9aa83a',
    ],
    ['M32 12 L34 4', ''],
  ],
  fish: [
    ['M48 32 L62 20 L60 44 Z', '#525c66'],
    ['M6 32 C6 18 50 18 50 32 C50 46 6 46 6 32 Z', '#6b747d'],
    ['M30 24 C28 30 28 34 30 40', ''],
  ],
  plara: [
    ['M14 24 L50 24 L52 58 L12 58 Z', '#c9b37a'],
    ['M22 24 L32 14 L42 24', '#c9b37a'],
    ['M18 40 C24 44 40 44 46 40', ''],
  ],
  soap: [
    ['M21 28 h20 a11 11 0 0 1 0 24 h-20 a11 11 0 0 1 0 -24 Z', '#f6a5c0'],
    ['M14 18 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z', '#dcebf7'],
    ['M43 20 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z', '#dcebf7'],
  ],
  horn: [
    ['M8 26 h20 v28 h-20 Z', '#c8432b'],
    ['M28 34 L50 20 L50 56 L28 46 Z', '#f2c230'],
    ['M54 26 q5 12 0 24 M59 20 q7 18 0 36', ''],
  ],
  chicken: [
    ['M26 50 L24 60 M34 50 L36 60', ''],
    ['M10 38 C10 18 50 18 50 38 C50 58 10 58 10 38 Z', '#fbf8f2'],
    ['M12 32 L4 24 L10 38 Z', '#fbf8f2'],
    ['M36 22 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 Z', '#fbf8f2'],
    ['M42 12 q3 -8 6 0 q3 -6 6 2', '#d6332b'],
    ['M55 22 L62 25 L55 28 Z', '#e89b2d'],
  ],
  basin: [
    ['M10 32 L54 32 L46 52 L18 52 Z', '#2f6fae'],
    ['M5 26 h54 v8 h-54 Z', '#4b8cc4'],
  ],
  chair: [
    ['M18 38 L12 60 M44 38 L50 60', ''],
    ['M12 32 h38 v8 h-38 Z', '#d6332b'],
    ['M38 6 h12 v30 h-12 Z', '#d6332b'],
  ],
  umbrella: [
    ['M32 30 L32 54 q0 6 -6 6 q-5 0 -5 -5', ''],
    ['M6 32 C6 10 58 10 58 32 C52 28 46 28 41 32 C36 28 28 28 23 32 C18 28 12 28 6 32 Z', '#6d4c9a'],
  ],
  slipper: [
    ['M22 8 C36 4 48 30 42 52 C38 64 22 60 20 46 C18 32 12 12 22 8 Z', '#1f6fb2'],
    ['M24 26 L32 34 L40 22', ''],
  ],
};
