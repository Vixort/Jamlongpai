/**
 * Words, colours and limits for risk reports (N1), shared by the map, the forms and the server.
 * The values themselves are the database enums in packages/db/src/schema.ts.
 */
export const CATEGORIES = {
  flood_repeat: { label: 'น้ำท่วมขังซ้ำ', short: 'น้ำท่วมขัง', color: '#1F6FB2' },
  drain_blocked: { label: 'ท่อระบายน้ำอุดตัน', short: 'ท่ออุดตัน', color: '#0E7C86' },
  road_damage: { label: 'ถนนทรุด หรือหลุมบ่อ', short: 'ถนนทรุด', color: '#A15C1C' },
  low_wire: { label: 'สายไฟห้อยต่ำ หรือเสาเอียง', short: 'สายไฟ', color: '#C2410C' },
  dark_spot: { label: 'จุดมืด ไม่มีไฟส่องทาง', short: 'จุดมืด', color: '#5B4B8A' },
  other: { label: 'อื่นๆ', short: 'อื่นๆ', color: '#5F5A52' },
} as const;
export type Category = keyof typeof CATEGORIES;
export const CATEGORY_IDS = Object.keys(CATEGORIES) as Category[];

export const STATUSES = {
  pending: { label: 'รอตรวจ', tone: 'bg-[#FCE9C8] text-[#7A4D0B]' },
  verified: { label: 'ยืนยันแล้ว', tone: 'bg-[#DCEFE0] text-[#1E5A2E]' },
  forwarded: { label: 'ส่งต่อหน่วยงานแล้ว', tone: 'bg-[#E3ECF7] text-[#1F4F86]' },
  resolved: { label: 'แก้ไขแล้ว', tone: 'bg-[#D8EFEC] text-[#155A52]' },
  rejected: { label: 'ไม่พบปัญหา', tone: 'bg-[#ECE4D6] text-[#5F5A52]' },
} as const;
export type Status = keyof typeof STATUSES;
export const STATUS_IDS = Object.keys(STATUSES) as Status[];

/** Statuses everyone signed in can see on the map; the rest only the reporter and moderators. */
export const PUBLIC_STATUSES: Status[] = ['verified', 'forwarded'];
/** Still open: others can press "เจอเหมือนกัน", and a new report nearby is probably the same thing. */
export const OPEN_STATUSES: Status[] = ['pending', 'verified', 'forwarded'];

/** Reports are taken anywhere in Bangkok (a rectangle around the province, slightly generous). */
export const BANGKOK_BOUNDS: [number, number, number, number] = [100.32, 13.48, 100.95, 13.97];
export const inBangkok = (lon: number, lat: number) =>
  lon >= BANGKOK_BOUNDS[0] && lon <= BANGKOK_BOUNDS[2] && lat >= BANGKOK_BOUNDS[1] && lat <= BANGKOK_BOUNDS[3];

export const DETAIL_MIN = 5;
export const DETAIL_MAX = 500;
export const NOTE_MAX = 300;
export const DEPTH_MAX_CM = 300;
export const REPORTS_PER_DAY = 10;
/** A new report this close to an open one of the same kind is probably the same thing (metres). */
export const DUPLICATE_RADIUS_M = 40;
/** The photo as the browser sends it, after shrinking it on the phone. */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export const isModerator = (role: string) => role === 'moderator' || role === 'admin';

export const thaiDateTime = (d: Date) =>
  d.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });
