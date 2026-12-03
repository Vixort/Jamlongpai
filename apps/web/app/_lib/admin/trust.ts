/**
 * Signals that help a moderator judge a report. They only sort the queue and inform the person
 * deciding; nothing is verified or rejected automatically (docs/admin-plan.md).
 */
export interface TrustInput {
  accountDays: number;
  /** The reporter's other reports that moderators verified, forwarded or resolved. */
  good: number;
  /** ...that moderators found no problem with. */
  rejected: number;
  /** ...that moderators marked as false. */
  spam: number;
  strikes: number;
  /** "ฉันก็เจอ" from accounts old enough to trust. */
  trustedConfirms: number;
  confirms: number;
  hasPhoto: boolean;
  /** Verified or forwarded reports of the same kind close by. */
  nearbyVerified: number;
}

export type TrustLevel = 'high' | 'medium' | 'low';

export const TRUST = {
  high: { label: 'น่าเชื่อถือสูง', tone: 'bg-[#DCEFE0] text-[#1E5A2E]' },
  medium: { label: 'ปานกลาง', tone: 'bg-[#FCE9C8] text-[#7A4D0B]' },
  low: { label: 'ต้องระวัง', tone: 'bg-[#ECE4D6] text-[#5F5A52]' },
} as const;

export interface Signal {
  kind: 'good' | 'warn' | 'bad';
  title: string;
  body: string;
}

export function trustLevel(t: TrustInput): TrustLevel {
  let score = 0;
  if (t.accountDays >= 30) score += 1;
  else if (t.accountDays < 7) score -= 1;
  if (t.good > 0) score += 1;
  if (t.spam > 0 || t.strikes > 0) score -= 2;
  if (t.rejected > t.good) score -= 1;
  if (t.trustedConfirms >= 2) score += 1;
  else if (t.trustedConfirms === 1) score += 0.5;
  if (t.hasPhoto) score += 0.5;
  if (t.nearbyVerified > 0) score += 0.5;
  return score >= 2 ? 'high' : score >= 0.5 ? 'medium' : 'low';
}

const age = (d: number) => (d < 1 ? 'ไม่ถึง 1 วัน' : d < 60 ? `${Math.floor(d)} วัน` : `${Math.floor(d / 30)} เดือน`);

export function signals(t: TrustInput, username: string): Signal[] {
  const out: Signal[] = [];
  const history =
    t.good + t.rejected + t.spam === 0
      ? 'ยังไม่เคยมีรายงานที่ตรวจแล้ว'
      : `เคยตรวจแล้ว ${t.good + t.rejected + t.spam} ครั้ง: ยืนยัน ${t.good} · ไม่พบปัญหา ${t.rejected} · แจ้งเท็จ ${t.spam}`;
  out.push({
    kind: t.spam > 0 || t.strikes > 0 ? 'bad' : t.accountDays < 7 ? 'warn' : 'good',
    title: `ผู้แจ้ง @${username} · บัญชี ${age(t.accountDays)}`,
    body: t.strikes > 0 ? `${history} · มีคำเตือน ${t.strikes} ครั้ง` : history,
  });
  out.push(
    t.trustedConfirms > 0
      ? {
          kind: 'good',
          title: `คนอื่นเจอเหมือนกัน ${t.confirms} คน`,
          body: `บัญชีอายุเกิน 30 วัน ${t.trustedConfirms} คน`,
        }
      : {
          kind: 'warn',
          title: t.confirms ? `คนอื่นเจอเหมือนกัน ${t.confirms} คน` : 'ยังไม่มีคนอื่นยืนยัน',
          body: t.confirms ? 'ทุกคนเป็นบัญชีใหม่' : 'ลองดูว่ามีรายงานยืนยันแล้วใกล้ๆ ไหม',
        },
  );
  out.push(
    t.hasPhoto
      ? { kind: 'good', title: 'มีรูปถ่าย', body: 'ลบพิกัดในรูปแล้ว ดูว่ารูปตรงกับที่บรรยายไหม' }
      : { kind: 'warn', title: 'ไม่มีรูป', body: 'ถ้าไม่แน่ใจ ใช้ “ขอข้อมูลเพิ่ม” ขอรูปจากผู้แจ้ง' },
  );
  out.push(
    t.nearbyVerified > 0
      ? {
          kind: 'good',
          title: `มีรายงานยืนยันแล้วใกล้ๆ ${t.nearbyVerified} จุด`,
          body: 'ในรัศมี 150 ม. ประเภทเดียวกัน ถ้าเป็นจุดเดียวกัน ให้รวมแทน',
        }
      : { kind: 'warn', title: 'ยังไม่มีรายงานยืนยันในบริเวณนี้', body: 'ในรัศมี 150 ม. ประเภทเดียวกัน' },
  );
  return out;
}
