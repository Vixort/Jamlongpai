'use server';

import { getDb, reportConfirms, reportReviews, riskReports, users } from '@jamlongpai/db';
import { and, count, eq, inArray, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '../auth/session';
import {
  CATEGORIES,
  CHECKLIST_IDS,
  canReview,
  INFO_DAYS,
  isModerator,
  MERGE_RADIUS_M,
  NOTE_MAX,
  OPEN_STATUSES,
  reviewScope,
  STATUSES,
  STRIKES_TO_SUSPEND,
  type Status,
  SUSPEND_DAYS,
} from '../reports/labels';
import { UUID } from '../reports/queries';
import { cleanText } from '../reports/text';
import { audit } from './audit';
import { staleInfo } from './queries';

export interface DecideState {
  error?: string;
  fields?: Partial<Record<'note' | 'checklist', string>>;
  ok?: string;
}

const DAY = 24 * 60 * 60 * 1000;
const INTERNAL_MAX = 500;

/**
 * Which decisions make sense from each status (the buttons the review page shows). Forwarding and
 * merging have their own actions, because they need an agency or the other report.
 */
const ALLOWED: Record<Status, Status[]> = {
  pending: ['verified', 'needs_info', 'rejected', 'spam'],
  needs_info: ['verified', 'needs_info', 'rejected', 'spam'],
  verified: ['resolved', 'rejected'],
  forwarded: ['resolved'],
  resolved: ['pending'],
  rejected: ['pending'],
  spam: ['pending'],
  merged: ['pending'],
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
    if (!canReview(me, r.category)) return { error: 'คุณตรวจได้เฉพาะประเภทที่ได้รับมอบหมาย' };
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
        mergedInto: null,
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

  refreshReports();
  // Done with this one: go to the next report in the same list.
  if (result.ok && /^[a-z_]*=?[a-z_&=]*$/.test(back)) redirect(`/admin/reports${back ? `?${back}` : ''}`);
  return result;
}

/**
 * Two people reported the same thing: the second report closes as "merged" and its reporter (and
 * everyone who confirmed it) counts as having seen the first. Nobody gets a strike for it.
 */
export async function mergeReport(_: DecideState, form: FormData): Promise<DecideState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/admin/reports');
  const id = String(form.get('id') ?? '');
  const into = String(form.get('into') ?? '');
  if (!UUID.test(id) || !UUID.test(into) || id === into) return { error: 'ข้อมูลไม่ครบ ลองโหลดหน้านี้ใหม่' };

  const error = await getDb().transaction(async (tx) => {
    // Locked in one order, so two moderators merging the same pair can't block each other.
    const rows = await tx
      .select()
      .from(riskReports)
      .where(inArray(riskReports.id, [id, into]))
      .orderBy(riskReports.id)
      .for('update');
    const from = rows.find((r) => r.id === id);
    const main = rows.find((r) => r.id === into);
    if (!from || !main) return 'ไม่พบรายงาน อาจถูกผู้แจ้งลบไปแล้ว';
    if (!canReview(me, from.category)) return 'คุณตรวจได้เฉพาะประเภทที่ได้รับมอบหมาย';
    if (from.userId === me.id || main.userId === me.id) return 'รวมรายงานของตัวเองไม่ได้ ให้ผู้ตรวจคนอื่นทำ';
    if (from.status !== 'pending' && from.status !== 'needs_info') return 'รายงานนี้ตรวจไปแล้ว';
    if (from.category !== main.category || !OPEN_STATUSES.includes(main.status))
      return 'รวมกับรายงานนี้ไม่ได้แล้ว ลองโหลดหน้าใหม่';
    const [near] = await tx
      .select({ ok: sql<boolean>`ST_DWithin(a.geom::geography, b.geom::geography, ${MERGE_RADIUS_M})` })
      .from(sql`risk_reports a, risk_reports b`)
      .where(sql`a.id = ${id} and b.id = ${into}`);
    if (!near?.ok) return `สองจุดนี้ห่างกันเกิน ${MERGE_RADIUS_M} เมตร`;

    const seen = await tx
      .select({ userId: reportConfirms.userId })
      .from(reportConfirms)
      .where(and(eq(reportConfirms.reportId, id), ne(reportConfirms.userId, main.userId)));
    const people = new Set([...seen.map((s) => s.userId), from.userId]);
    people.delete(main.userId);
    if (people.size)
      await tx
        .insert(reportConfirms)
        .values([...people].map((userId) => ({ reportId: into, userId })))
        .onConflictDoNothing();
    const [total] = await tx.select({ n: count() }).from(reportConfirms).where(eq(reportConfirms.reportId, into));
    await tx
      .update(riskReports)
      .set({ confirmCount: total?.n ?? 0 })
      .where(eq(riskReports.id, into));
    // Anything merged into this one earlier now follows the main report too.
    await tx.update(riskReports).set({ mergedInto: into }).where(eq(riskReports.mergedInto, id));
    await tx
      .update(riskReports)
      .set({ status: 'merged', mergedInto: into, reviewedBy: me.id, reviewedAt: new Date() })
      .where(eq(riskReports.id, id));
    await tx.insert(reportReviews).values({ reportId: id, reviewerId: me.id, decision: 'merged' });
    await audit(tx, {
      actorId: me.id,
      action: 'report.merged',
      targetType: 'report',
      targetId: id,
      summary: `รวม ${CATEGORIES[from.category].label} “${from.detail.slice(0, 40)}” เข้ากับรายงานเดิม`,
    });
    return null;
  });
  if (error) return { error };
  refreshReports();
  redirect(`/admin/reports?id=${into}`);
}

/** Closes every report whose reporter was asked for more and didn't answer in time. */
export async function closeStaleInfo() {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/admin');
  if (!isModerator(me.role)) return;
  const scope = reviewScope(me);
  await getDb().transaction(async (tx) => {
    const closed = await tx
      .update(riskReports)
      .set({
        status: 'rejected',
        moderatorNote: `ปิดเรื่องเพราะไม่ได้รับข้อมูลเพิ่มภายใน ${INFO_DAYS} วัน ถ้ายังพบอยู่ แจ้งใหม่ได้เสมอ`,
        reviewedBy: me.id,
        reviewedAt: new Date(),
      })
      .where(and(staleInfo(), ne(riskReports.userId, me.id), scope ? inArray(riskReports.category, scope) : undefined))
      .returning({ id: riskReports.id });
    if (!closed.length) return;
    await tx
      .insert(reportReviews)
      .values(closed.map((r) => ({ reportId: r.id, reviewerId: me.id, decision: 'rejected' as const })));
    await audit(tx, {
      actorId: me.id,
      action: 'report.closed_stale',
      targetType: 'report',
      summary: `ปิด ${closed.length} รายงานที่ผู้แจ้งไม่ตอบภายใน ${INFO_DAYS} วัน`,
    });
  });
  refreshReports();
}

function refreshReports() {
  revalidatePath('/admin', 'layout');
  revalidatePath('/report');
  revalidatePath('/reports/mine', 'layout');
}
