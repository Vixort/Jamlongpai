/**
 * Words, colours and limits for risk reports (N1), shared by the map, the forms and the server.
 * The values themselves are the database enums in packages/db/src/schema.ts.
 */
/** `color`: the stamp; `tint`: the envelope's paper; `ink`: the postmark on that paper. */
export const CATEGORIES = {
  flood_repeat: { label: 'น้ำท่วมขังซ้ำ', short: 'น้ำท่วมขัง', color: '#1F6FB2', tint: '#D5E5F3', ink: '#1A4F7D' },
  drain_blocked: { label: 'ท่อระบายน้ำอุดตัน', short: 'ท่ออุดตัน', color: '#0E7C86', tint: '#CDE6E6', ink: '#0B5960' },
  road_damage: { label: 'ถนนทรุด หรือหลุมบ่อ', short: 'ถนนทรุด', color: '#A15C1C', tint: '#EBD7BC', ink: '#70400F' },
  low_wire: { label: 'สายไฟห้อยต่ำ หรือเสาเอียง', short: 'สายไฟ', color: '#C2410C', tint: '#F8D9C7', ink: '#8A2E08' },
  dark_spot: { label: 'จุดมืด ไม่มีไฟส่องทาง', short: 'จุดมืด', color: '#5B4B8A', tint: '#DED8EE', ink: '#463A6B' },
  other: { label: 'อื่นๆ', short: 'อื่นๆ', color: '#5F5A52', tint: '#E0D9CC', ink: '#4A463F' },
} as const;
export type Category = keyof typeof CATEGORIES;
export const CATEGORY_IDS = Object.keys(CATEGORIES) as Category[];

export const STATUSES = {
  pending: { label: 'รอตรวจ', tone: 'bg-[#FCE9C8] text-[#7A4D0B]' },
  needs_info: { label: 'ทีมขอข้อมูลเพิ่ม', tone: 'bg-[#E3ECF7] text-[#1F4F86]' },
  verified: { label: 'ยืนยันแล้ว', tone: 'bg-[#DCEFE0] text-[#1E5A2E]' },
  forwarded: { label: 'ส่งต่อหน่วยงานแล้ว', tone: 'bg-[#E3ECF7] text-[#1F4F86]' },
  resolved: { label: 'แก้ไขแล้ว', tone: 'bg-[#D8EFEC] text-[#155A52]' },
  rejected: { label: 'ไม่พบปัญหา', tone: 'bg-[#ECE4D6] text-[#5F5A52]' },
  spam: { label: 'แจ้งเท็จ', tone: 'bg-[#FCEBE4] text-[#9A2B16]' },
  merged: { label: 'รวมกับรายงานเดิม', tone: 'bg-[#E3ECF7] text-[#1F4F86]' },
} as const;
export type Status = keyof typeof STATUSES;
export const STATUS_IDS = Object.keys(STATUSES) as Status[];

/** Statuses everyone signed in can see on the map; the rest only the reporter and moderators. */
export const PUBLIC_STATUSES: Status[] = ['verified', 'forwarded'];
/** Still open: others can press "เจอเหมือนกัน", and a new report nearby is probably the same thing. */
export const OPEN_STATUSES: Status[] = ['pending', 'needs_info', 'verified', 'forwarded'];
/** The reporter may still change the report (a moderator asked for more, or nobody has looked yet). */
export const EDITABLE_STATUSES: Status[] = ['pending', 'needs_info'];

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
// 4 MB: a hosted function (Netlify) refuses request bodies over 6 MB, and a form adds a little on top.
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;

export const isModerator = (role: string) => role === 'moderator' || role === 'admin';

/** The kinds of report this moderator is limited to, or null for all of them. */
export const reviewScope = (me: { role: string; reviewCategories: string[] | null }): Category[] | null =>
  me.role === 'moderator' && me.reviewCategories?.length
    ? CATEGORY_IDS.filter((c) => me.reviewCategories?.includes(c))
    : null;
export const canReview = (me: { role: string; reviewCategories: string[] | null }, category: Category) =>
  isModerator(me.role) && (reviewScope(me)?.includes(category) ?? true);

export const thaiDateTime = (d: Date) =>
  d.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });

/* ---- Moderation (A2, docs/admin-plan.md) ---- */

/** Ticked by the moderator before "verify"; all are required. */
export const CHECKLIST = [
  { id: 'matches', label: 'รูปหรือคำบรรยายตรงกับประเภทที่เลือก' },
  { id: 'place', label: 'ตำแหน่งสมเหตุสมผล อยู่บนถนนหรือที่สาธารณะ' },
  { id: 'privacy', label: 'ไม่มีข้อมูลส่วนตัวของคนอื่น (หน้า ทะเบียนรถ เบอร์โทร)' },
  { id: 'unique', label: 'ไม่ซ้ำกับรายงานที่ยืนยันแล้วใกล้ๆ' },
] as const;
export const CHECKLIST_IDS: string[] = CHECKLIST.map((c) => c.id);

/** Accounts younger than this need two moderators to verify their reports. */
export const NEW_ACCOUNT_DAYS = 7;
/** "ฉันก็เจอ" from accounts at least this old count as trustworthy confirmations. */
export const TRUSTED_ACCOUNT_DAYS = 30;
/** False reports before reporting is suspended, and for how long. */
export const STRIKES_TO_SUSPEND = 3;
export const SUSPEND_DAYS = 30;
/** This many reports within the window flags the account as unusual on the overview. */
export const BURST_REPORTS = 5;
export const BURST_MINUTES = 60;
/** A report waiting this long for the reporter's answer can be closed. */
export const INFO_DAYS = 7;
/** Reports of the same kind this close may be the same thing: offered for merging. */
export const MERGE_RADIUS_M = 150;
/** Kinds that can hurt someone soon: always marked urgent in the queue. */
export const URGENT_CATEGORIES: Category[] = ['low_wire'];
