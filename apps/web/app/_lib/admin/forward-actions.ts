'use server';

import { agencies, getDb, reportForwards, reportReviews, riskReports } from '@jamlongpai/db';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '../auth/session';
import { CATEGORY_IDS, isModerator, reviewScope } from '../reports/labels';
import { UUID } from '../reports/queries';
import { cleanText } from '../reports/text';
import { isAdmin } from '../roles';
import { audit } from './audit';
import { CHANNELS, type Channel } from './channels';

export interface ForwardState {
  error?: string;
  ok?: string;
  fields?: Partial<Record<'agency' | 'name' | 'contact', string>>;
}

/**
 * Records that the chosen verified reports were passed on to an agency, or that the forwarded ones
 * were fixed. The team sends them itself (phone, Traffy Fondue…); nothing leaves the site from here.
 */
export async function forwardReports(_: ForwardState, form: FormData): Promise<ForwardState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/admin/forward');
  if (!isModerator(me.role)) return { error: 'เฉพาะผู้ตรวจรายงาน' };
  const ids = [...new Set(form.getAll('id').map(String))].filter((id) => UUID.test(id)).slice(0, 200);
  if (!ids.length) return { error: 'เลือกรายงานก่อน' };
  const fixed = form.get('intent') === 'fixed';
  const agencyId = String(form.get('agency') ?? '');
  const channel = String(form.get('channel') ?? '') as Channel;
  const reference = cleanText(form.get('reference'), 60).slice(0, 60) || null;
  if (!fixed && !UUID.test(agencyId)) return { fields: { agency: 'เลือกหน่วยงาน' } };
  if (!fixed && !(channel in CHANNELS)) return { error: 'เลือกว่าส่งทางไหน' };

  const scope = reviewScope(me);
  const result = await getDb().transaction(async (tx): Promise<ForwardState> => {
    const [agency] = fixed ? [] : await tx.select().from(agencies).where(eq(agencies.id, agencyId));
    if (!fixed && !agency?.active) return { fields: { agency: 'หน่วยงานนี้เลิกใช้แล้ว เลือกใหม่' } };
    // As with every other decision, moderators leave their own reports to someone else.
    const rows = await tx
      .update(riskReports)
      .set({ status: fixed ? 'resolved' : 'forwarded', reviewedBy: me.id, reviewedAt: new Date() })
      .where(
        and(
          inArray(riskReports.id, ids),
          eq(riskReports.status, fixed ? 'forwarded' : 'verified'),
          ne(riskReports.userId, me.id),
          scope ? inArray(riskReports.category, scope) : undefined,
        ),
      )
      .returning({ id: riskReports.id });
    if (!rows.length) return { error: 'รายงานที่เลือกเปลี่ยนสถานะไปแล้ว ลองโหลดหน้าใหม่' };
    if (agency)
      await tx
        .insert(reportForwards)
        .values(rows.map((r) => ({ reportId: r.id, agencyId: agency.id, channel, reference, sentBy: me.id })));
    const decision = fixed ? ('resolved' as const) : ('forwarded' as const);
    await tx.insert(reportReviews).values(rows.map((r) => ({ reportId: r.id, reviewerId: me.id, decision })));
    const summary = agency
      ? `ส่งต่อ ${rows.length} รายงานถึง ${agency.name} ทาง ${CHANNELS[channel]}${reference ? ` เลขรับเรื่อง ${reference}` : ''}`
      : `บันทึกว่าแก้ไขแล้ว ${rows.length} รายงาน`;
    await audit(tx, {
      actorId: me.id,
      action: `report.${decision}`,
      targetType: 'report',
      targetId: rows.length === 1 ? rows[0]?.id : undefined,
      summary,
    });
    const left = ids.length - rows.length;
    return { ok: `${summary}${left ? ` (อีก ${left} รายงานไม่ได้บันทึก เพราะเป็นของคุณเองหรือเปลี่ยนสถานะไปแล้ว)` : ''}` };
  });
  if (result.ok) {
    revalidatePath('/admin', 'layout');
    revalidatePath('/report');
    revalidatePath('/reports/mine', 'layout');
  }
  return result;
}

/** Adds or changes an agency; only admins. Agencies are switched off, not deleted. */
export async function saveAgency(_: ForwardState, form: FormData): Promise<ForwardState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/admin/forward');
  if (!isAdmin(me.role)) return { error: 'เฉพาะผู้ดูแลระบบ' };
  const id = String(form.get('id') ?? '');
  const name = cleanText(form.get('name'), 100);
  const contact = cleanText(form.get('contact'), 200);
  if (name.length < 2 || name.length > 100) return { fields: { name: 'ใส่ชื่อหน่วยงาน ไม่เกิน 100 ตัวอักษร' } };
  if (!contact || contact.length > 200) return { fields: { contact: 'ใส่ช่องทางติดต่อ เช่น โทร 1130' } };
  const categories = form
    .getAll('category')
    .map(String)
    .filter((c) => (CATEGORY_IDS as string[]).includes(c));
  const values = { name, contact, categories, active: form.get('active') === 'on' };
  const db = getDb();
  const [same] = await db.select({ id: agencies.id }).from(agencies).where(eq(agencies.name, name));
  if (same && same.id !== id) return { fields: { name: 'มีหน่วยงานชื่อนี้แล้ว' } };
  const [row] = UUID.test(id)
    ? await db.update(agencies).set(values).where(eq(agencies.id, id)).returning({ id: agencies.id })
    : await db.insert(agencies).values(values).returning({ id: agencies.id });
  if (!row) return { error: 'ไม่พบหน่วยงานนี้' };
  await audit(db, {
    actorId: me.id,
    action: 'agency.saved',
    targetType: 'agency',
    targetId: row.id,
    summary: `${UUID.test(id) ? 'แก้ไข' : 'เพิ่ม'}หน่วยงาน ${name}${values.active ? '' : ' (เลิกใช้)'}`,
  });
  revalidatePath('/admin/forward');
  redirect('/admin/forward?tab=agencies');
}
