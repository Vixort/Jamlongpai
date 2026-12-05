/** Thailand's PM2.5 bands (24-hour average, µg/m³), Pollution Control Department, from 1 June 2566. */
export const PM25_BANDS = [
  { max: 15, to: '0–15', name: 'ดีมาก', color: '#3BB3E4', ink: '#0B3B52', advice: 'ทำกิจกรรมกลางแจ้งได้ตามปกติ' },
  { max: 25, to: '15.1–25', name: 'ดี', color: '#4CAF50', ink: '#0F3512', advice: 'ทำกิจกรรมกลางแจ้งได้ตามปกติ' },
  {
    max: 37.5,
    to: '25.1–37.5',
    name: 'ปานกลาง',
    color: '#F2C21B',
    ink: '#3D2F00',
    advice: 'คนที่ต้องดูแลสุขภาพเป็นพิเศษ ควรลดเวลาอยู่กลางแจ้ง',
  },
  {
    max: 75,
    to: '37.6–75',
    name: 'เริ่มมีผลกระทบต่อสุขภาพ',
    color: '#F08A24',
    ink: '#3D1E00',
    advice: 'ทุกคนควรลดกิจกรรมกลางแจ้ง ใส่หน้ากากเมื่อออกนอกบ้าน',
  },
  {
    max: Infinity,
    to: 'มากกว่า 75',
    name: 'มีผลกระทบต่อสุขภาพ',
    color: '#D93A2B',
    ink: '#FFFFFF',
    advice: 'งดกิจกรรมกลางแจ้ง ปิดบ้าน ใส่ N95 ถ้าจำเป็นต้องออก',
  },
] as const;

export type Pm25Band = (typeof PM25_BANDS)[number];

export const pmBand = (v: number): Pm25Band => PM25_BANDS.find((b) => v <= b.max) ?? PM25_BANDS[4];

/** Rain in 24 hours (mm), in TMD's words: light < 10, moderate < 35, heavy < 90, very heavy beyond. */
export const RAIN_BANDS = [
  { max: 10, name: 'ฝนเล็กน้อย', color: '#CFE3F3', ink: '#1D1B18' },
  { max: 35, name: 'ฝนปานกลาง', color: '#8DBBE0', ink: '#1D1B18' },
  { max: 90, name: 'ฝนหนัก', color: '#4B8CC4', ink: '#FFFFFF' },
  { max: Infinity, name: 'ฝนหนักมาก', color: '#1F5A92', ink: '#FFFFFF' },
] as const;

export const rainBand = (mm: number) => RAIN_BANDS.find((b) => mm < b.max) ?? RAIN_BANDS[3];

/** WMO weather codes (as Open-Meteo gives them), in plain Thai. */
export function skyText(code: number | null | undefined): string {
  if (code == null) return '';
  if (code === 0) return 'ท้องฟ้าแจ่มใส';
  if (code <= 2) return 'มีเมฆบางส่วน';
  if (code === 3) return 'เมฆมาก';
  if (code <= 48) return 'มีหมอก';
  if (code <= 57) return 'ฝนปรอย';
  if (code <= 65) return code >= 63 ? 'ฝนปานกลางถึงหนัก' : 'ฝนเล็กน้อย';
  if (code <= 67) return 'ฝนเย็นจัด';
  if (code <= 77) return 'หิมะ';
  if (code <= 82) return code === 82 ? 'ฝนหนักเป็นช่วงๆ' : 'ฝนเป็นช่วงๆ';
  if (code <= 86) return 'หิมะ';
  return 'ฝนฟ้าคะนอง';
}

export type Level = 'low' | 'watch' | 'high';

export const LEVEL = {
  low: { label: 'ปกติ', chip: 'bg-primary-tint text-primary-strong', dot: '#0F5C55' },
  watch: { label: 'ระวัง', chip: 'bg-[#FDF0D9] text-[#8A5A12]', dot: '#E89B2D' },
  high: { label: 'เสี่ยงสูง', chip: 'bg-alert text-white', dot: '#C8432B' },
} as const;

/** UV index in words (WHO). */
export function uvText(uv: number): string {
  if (uv < 3) return 'ต่ำ';
  if (uv < 6) return 'ปานกลาง';
  if (uv < 8) return 'สูง';
  if (uv < 11) return 'สูงมาก';
  return 'อันตราย';
}
