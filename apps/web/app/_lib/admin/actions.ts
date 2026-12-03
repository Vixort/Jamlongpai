'use server';

import { getDb, reportReviews, riskReports, users } from '@jamlongpai/db';
import { and, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '../auth/session';
import {
  CATEGORIES,
  CHECKLIST_IDS,
  isModerator,
  NOTE_MAX,
  STATUSES,
  STRIKES_TO_SUSPEND,
  type Status,
  SUSPEND_DAYS,
} from '../reports/labels';
import { UUID } from '../reports/queries';
import { cleanText } from '../reports/text';
import { audit } from './audit';

export interface DecideState {
  error?: string;
  fields?: Partial<Record<'note' | 'checklist', string>>;
  ok?: string;
}

const DAY = 24 * 60 * 60 * 1000;
const INTERNAL_MAX = 500;

/** Which decisions make sense from each status (the buttons the review page shows). */
const ALLOWED: Record<Status, Status[]> = {
  pending: ['verified', 'needs_info', 'rejected', 'spam'],
  needs_info: ['verified', 'needs_info', 'rejected', 'spam'],
  verified: ['forwarded', 'resolved', 'rejected'],
  forwarded: ['resolved'],
  resolved: ['pending'],
  rejected: ['pending'],
  spam: ['pending'],
};

/**
 * A moderator's decision on a report. Every decision is kept in report_reviews and the audit log.
 * - verify needs the whole checklist; a report from a new account needs two different moderators
 * - "need more info", "no problem" and "false report" need a note the reporter reads
 * - a false report gives the reporter a strike; enough strikes suspend reporting
 */
export async function decideReport(_: DecideState, form: FormData): Promise<DecideState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/admin/reports');
  if (!isModerator(me.role)) return { error: 'เฉพาะผู้ตรวจรายงาน' };

  const id = String(form.get('id') ?? '');
  const decision = String(form.get('decision') ?? '') as Status;
  const back = String(form.get('back') ?? '');
  if (!UUID.test(id) || !(decision in STATUSES)) return { error: 'ข้อมูลไม่ครบ ลองโหลดหน้านี้ใหม่' };
  const note = cleanText(form.get('note'), NOTE_MAX);
  const internal = cleanText(form.get('internal'), INTERNAL_MAX);
  if (note.length > NOTE_MAX) return { fields: { note: `ยาวได้ไม่เกิน ${NOTE_MAX} ตัวอักษร` } };
  const checklist = form
    .getAll('check')
    .map(String)
    .filter((c) => CHECKLIST_IDS.includes(c));

  if (decision === 'verified' && checklist.length < CHECKLIST_IDS.length)
    return { fields: { checklist: 'ติ๊กเช็กลิสต์ให้ครบทุกข้อก่อนยืนยัน' } };
  if (decision === 'needs_info' && !note) return { fields: { note: 'บอกผู้แจ้งว่าอยากได้ข้อมูลอะไรเพิ่ม เช่น รูปใกล้ๆ' } };
  if (decision === 'rejected' && !note) return { fields: { note: 'บอกผู้แจ้งสั้นๆ ว่าทำไมจึงไม่พบปัญหา' } };
  if (decision === 'spam' && !note) return { fields: { note: 'ใส่เหตุผลที่เห็นว่าแจ้งเท็จ ผู้แจ้งจะเห็นข้อความนี้' } };

  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [r] = await tx
      .select({
        status: riskReports.status,
        userId: riskReports.userId,
        category: riskReports.category,
        detail: riskReports.detail,
        needsTwo: riskReports.needsTwoReviews,
      })
      .from(riskReports)
      .where(eq(riskReports.id, id))
      .for('update');
    if (!r) return { error: 'ไม่พบรายงานนี้ อาจถูกผู้แจ้งลบไปแล้ว' };
    if (!ALLOWED[r.status].includes(decision))
      return { error: `เปลี่ยนจาก “${STATUSES[r.status].label}” เป็น “${STATUSES[decision].label}” ไม่ได้ ลองโหลดหน้าใหม่` };
    if (r.userId === me.id) return { error: 'ตรวจรายงานของตัวเองไม่ได้ ให้ผู้ตรวจคนอื่นตรวจ' };

    const what = `${CATEGORIES[r.category].label} “${r.detail.slice(0, 40)}${r.detail.length > 40 ? '…' : ''}”`;

    // Two-reviewer rule: the first "verify" on a new account's report is recorded but the report waits.
    if (decision === 'verified' && r.needsTwo) {
      const earlier = await tx
        .select({ reviewerId: reportReviews.reviewerId })
        .from(reportReviews)
        .where(and(eq(reportReviews.reportId, id), eq(reportReviews.decision, 'verified')));
      if (earlier.some((e) => e.reviewerId === me.id)) return { error: 'คุณยืนยันรายงานนี้ไปแล้ว ต้องให้ผู้ตรวจอีกคนยืนยัน' };
      if (earlier.length === 0) {
        await tx.insert(reportReviews).values({ reportId: id, reviewerId: me.id, decision, checklist });
        await tx
          .update(riskReports)
          .set({ internalNote: internal || null, moderatorNote: note || null })
          .where(eq(riskReports.id, id));
        await audit(tx, {
          actorId: me.id,
          action: 'report.verified_1of2',
          targetType: 'report',
          targetId: id,
          summary: `ยืนยันคนแรก (1/2) ${what}`,
        });
        return { ok: 'บันทึกการยืนยันคนแรกแล้ว รายงานนี้ต้องมีผู้ตรวจอีกคนยืนยันก่อนขึ้นแผนที่' };
      }
    }

    await tx.insert(reportReviews).values({ reportId: id, reviewerId: me.id, decision, checklist });
    await tx
      .update(riskReports)
      .set({
        status: decision,
        moderatorNote: note || null,
        internalNote: internal || null,
        reviewedBy: me.id,
        reviewedAt: new Date(),
      })
      .where(eq(riskReports.id, id));
    await audit(tx, {
      actorId: me.id,
      action: `report.${decision}`,
      targetType: 'report',
      targetId: id,
      summary: `${decision === 'pending' ? 'เปิดตรวจใหม่' : STATUSES[decision].label} ${what}`,
    });

    // Strikes follow "false report": added when marked, taken back if a moderator reverses it.
    if (decision === 'spam' || r.status === 'spam') {
      const delta = decision === 'spam' ? 1 : -1;
      const [u] = await tx
        .update(users)
        .set({ strikes: sql`greatest(${users.strikes} + ${delta}, 0)` })
        .where(eq(users.id, r.userId))
        .returning({ strikes: users.strikes, username: users.username });
      if (u && delta > 0) {
        await audit(tx, {
          actorId: me.id,
          action: 'user.strike',
          targetType: 'user',
          targetId: r.userId,
          summary: `@${u.username} ได้คำเตือนครั้งที่ ${u.strikes} จากการแจ้งเท็จ`,
        });
        if (u.strikes >= STRIKES_TO_SUSPEND) {
          await tx
            .update(users)
            .set({ suspendedUntil: new Date(Date.now() + SUSPEND_DAYS * DAY) })
            .where(eq(users.id, r.userId));
          await audit(tx, {
            actorId: me.id,
            action: 'user.suspended',
            targetType: 'user',
            targetId: r.userId,
            summary: `@${u.username} ถูกพักการแจ้ง ${SUSPEND_DAYS} วัน (คำเตือนครบ ${STRIKES_TO_SUSPEND} ครั้ง)`,
          });
        }
      }
    }
    return { ok: 'บันทึกแล้ว' };
  });

  revalidatePath('/admin', 'layout');
  revalidatePath('/report');
  revalidatePath('/reports/mine', 'layout');
  // Done with this one: go to the next report in the same list.
  if (result.ok && /^[a-z_]*=?[a-z_&=]*$/.test(back)) redirect(`/admin/reports${back ? `?${back}` : ''}`);
  return result;
}
