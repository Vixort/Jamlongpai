'use server';

import { getDb, reportConfirms, riskReports } from '@jamlongpai/db';
import { and, count, eq, gt, inArray, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { hit, waitText } from '../auth/rate-limit';
import { getCurrentUser } from '../auth/session';
import {
  CATEGORY_IDS,
  type Category,
  DEPTH_MAX_CM,
  DETAIL_MAX,
  DETAIL_MIN,
  DUPLICATE_RADIUS_M,
  inBangkok,
  isModerator,
  NOTE_MAX,
  OPEN_STATUSES,
  REPORTS_PER_DAY,
  STATUS_IDS,
  type Status,
} from './labels';
import { deletePhoto, PhotoError, savePhoto } from './photos';
import { UUID } from './queries';

export interface ReportFormState {
  error?: string;
  fields?: Partial<Record<string, string>>;
  values?: Partial<Record<string, string>>;
  /** An open report of the same kind close by: confirm it instead, or send anyway. */
  duplicate?: { id: string; category: Category; status: Status; distanceM: number; confirmedByMe: boolean };
  /** The new report's id, once saved. */
  savedId?: string;
  ok?: string;
}

const DAY = 24 * 60 * 60 * 1000;

function refresh() {
  revalidatePath('/report');
  revalidatePath('/reports/mine', 'layout');
  revalidatePath('/admin/reports');
}

/** Plain text: no control characters, at most one blank line in a row. */
function cleanText(v: FormDataEntryValue | null, max: number) {
  return (
    String(v ?? '')
      // biome-ignore lint/suspicious/noControlCharactersInRegex: removing them is the point
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/\r\n?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, max + 1)
  );
}

/** A `datetime-local` value is Bangkok time. */
function parseObserved(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** The fields shared by "new report" and "edit report"; errors go into `fields`. */
function readFields(form: FormData) {
  const fields: NonNullable<ReportFormState['fields']> = {};
  const category = String(form.get('category') ?? '') as Category;
  if (!CATEGORY_IDS.includes(category)) fields.category = 'เลือกประเภท';
  const detail = cleanText(form.get('detail'), DETAIL_MAX);
  if (detail.length < DETAIL_MIN) fields.detail = `เล่าสั้นๆ ว่าเห็นอะไร อย่างน้อย ${DETAIL_MIN} ตัวอักษร`;
  else if (detail.length > DETAIL_MAX) fields.detail = `ยาวได้ไม่เกิน ${DETAIL_MAX} ตัวอักษร`;
  const depthRaw = String(form.get('depth') ?? '').trim();
  let depthCm: number | null = null;
  if (category === 'flood_repeat' && depthRaw) {
    const n = Number(depthRaw);
    if (!Number.isInteger(n) || n < 0 || n > DEPTH_MAX_CM) fields.depth = `ใส่เป็นเซนติเมตร 0–${DEPTH_MAX_CM}`;
    else depthCm = n;
  }
  const observedRaw = String(form.get('observedAt') ?? '');
  const observedAt = parseObserved(observedRaw);
  if (!observedAt) fields.observedAt = 'ใส่วันและเวลาที่พบ';
  else if (observedAt.getTime() > Date.now() + 5 * 60 * 1000) fields.observedAt = 'เวลาที่พบต้องไม่เกินตอนนี้';
  else if (observedAt.getTime() < Date.now() - 365 * DAY) fields.observedAt = 'แจ้งได้เฉพาะสิ่งที่พบภายใน 1 ปี';
  const values = { category, detail, depth: depthRaw, observedAt: observedRaw };
  return { fields, values, category, detail, depthCm, observedAt: observedAt ?? new Date() };
}

function photoFile(form: FormData): File | null {
  const f = form.get('photo');
  return f instanceof File && f.size > 0 ? f : null;
}

export async function createReport(_: ReportFormState, form: FormData): Promise<ReportFormState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/report');

  const { fields, values, category, detail, depthCm, observedAt } = readFields(form);
  const lon = Number(form.get('lon'));
  const lat = Number(form.get('lat'));
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return { error: 'แตะแผนที่เพื่อปักหมุดก่อน', values };
  if (!inBangkok(lon, lat)) return { error: 'ตอนนี้รับแจ้งเฉพาะในกรุงเทพฯ ย้ายหมุดให้อยู่ในเขตกรุงเทพฯ', values };
  if (Object.keys(fields).length) return { fields, values };

  const db = getDb();
  const [{ n } = { n: 0 }] = await db
    .select({ n: count() })
    .from(riskReports)
    .where(and(eq(riskReports.userId, me.id), gt(riskReports.createdAt, new Date(Date.now() - DAY))));
  if (n >= REPORTS_PER_DAY) return { error: `วันนี้คุณแจ้งครบ ${REPORTS_PER_DAY} จุดแล้ว แจ้งเพิ่มได้อีกครั้งพรุ่งนี้`, values };

  const pt = sql`ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography`;
  const near = (mine: boolean) =>
    db
      .select({
        id: riskReports.id,
        status: riskReports.status,
        distanceM: sql<number>`round(ST_Distance(${riskReports.geom}::geography, ${pt}))::int`,
        confirmedByMe: sql<boolean>`exists (select 1 from report_confirms c where c.report_id = ${riskReports.id} and c.user_id = ${me.id})`,
      })
      .from(riskReports)
      .where(
        and(
          eq(riskReports.category, category),
          inArray(riskReports.status, OPEN_STATUSES),
          mine ? eq(riskReports.userId, me.id) : ne(riskReports.userId, me.id),
          sql`ST_DWithin(${riskReports.geom}::geography, ${pt}, ${DUPLICATE_RADIUS_M})`,
        ),
      )
      .orderBy(sql`3`)
      .limit(1);

  const [own] = await near(true);
  if (own) return { error: 'คุณแจ้งเรื่องนี้ตรงจุดนี้ไว้แล้ว ดูหรือแก้ไขได้ในรายงานของฉัน', values };
  if (form.get('force') !== '1') {
    const [other] = await near(false);
    if (other) return { duplicate: { ...other, category }, values };
  }

  let photo: string | null = null;
  const file = photoFile(form);
  if (file) {
    try {
      photo = await savePhoto(file);
    } catch (err) {
      if (err instanceof PhotoError) return { fields: { photo: err.message }, values };
      throw err;
    }
  }

  const [row] = await db
    .insert(riskReports)
    .values({ userId: me.id, category, detail, depthCm, observedAt, geom: { x: lon, y: lat }, photo })
    .returning({ id: riskReports.id });
  refresh();
  return { savedId: row?.id, ok: 'ส่งรายงานแล้ว ทีมงานจะตรวจและแจ้งสถานะในรายงานของฉัน' };
}

/** The reporter may change a report until a moderator has looked at it. */
export async function updateReport(_: ReportFormState, form: FormData): Promise<ReportFormState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/reports/mine');
  const id = String(form.get('id') ?? '');
  if (!UUID.test(id)) return { error: 'ไม่พบรายงานนี้' };
  const db = getDb();
  const [cur] = await db
    .select({ status: riskReports.status, photo: riskReports.photo })
    .from(riskReports)
    .where(and(eq(riskReports.id, id), eq(riskReports.userId, me.id)));
  if (!cur) return { error: 'ไม่พบรายงานนี้' };
  if (cur.status !== 'pending') return { error: 'ทีมงานตรวจรายงานนี้แล้ว จึงแก้ไขไม่ได้ ลบแล้วแจ้งใหม่ได้' };

  const { fields, values, category, detail, depthCm, observedAt } = readFields(form);
  if (Object.keys(fields).length) return { fields, values };

  let photo = cur.photo;
  const file = photoFile(form);
  const removePhoto = form.get('removePhoto') === 'on';
  if (file) {
    try {
      photo = await savePhoto(file);
    } catch (err) {
      if (err instanceof PhotoError) return { fields: { photo: err.message }, values };
      throw err;
    }
  } else if (removePhoto) photo = null;

  await db
    .update(riskReports)
    .set({ category, detail, depthCm, observedAt, photo })
    .where(and(eq(riskReports.id, id), eq(riskReports.userId, me.id), eq(riskReports.status, 'pending')));
  if (photo !== cur.photo) await deletePhoto(cur.photo);
  refresh();
  return { ok: 'บันทึกแล้ว', values };
}

/** The reporter can always delete their own report (and its photo), whatever its status. */
export async function deleteReport(form: FormData) {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/reports/mine');
  const id = String(form.get('id') ?? '');
  if (!UUID.test(id)) redirect('/reports/mine');
  const [gone] = await getDb()
    .delete(riskReports)
    .where(and(eq(riskReports.id, id), eq(riskReports.userId, me.id)))
    .returning({ photo: riskReports.photo });
  await deletePhoto(gone?.photo);
  refresh();
  redirect('/reports/mine?deleted=1');
}

/** "เจอเหมือนกัน": once per person, not on your own report, only while it is open. */
export async function confirmReport(id: string): Promise<{ count?: number; error?: string }> {
  const me = await getCurrentUser();
  if (!me) return { error: 'เข้าสู่ระบบก่อน' };
  if (!UUID.test(id)) return { error: 'ไม่พบรายงานนี้' };
  const wait = hit(`confirm:${me.id}`, 60, 60 * 60);
  if (wait) return { error: `กดยืนยันถี่เกินไป ลองใหม่ใน ${waitText(wait)}` };
  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [r] = await tx
      .select({ userId: riskReports.userId, status: riskReports.status })
      .from(riskReports)
      .where(eq(riskReports.id, id))
      .for('update');
    if (!r || !OPEN_STATUSES.includes(r.status)) return { error: 'รายงานนี้ปิดไปแล้ว' };
    if (r.userId === me.id) return { error: 'ยืนยันรายงานของตัวเองไม่ได้' };
    const added = await tx
      .insert(reportConfirms)
      .values({ reportId: id, userId: me.id })
      .onConflictDoNothing()
      .returning({ id: reportConfirms.reportId });
    const [u] = await tx
      .update(riskReports)
      .set({ confirmCount: sql`${riskReports.confirmCount} + ${added.length}` })
      .where(eq(riskReports.id, id))
      .returning({ count: riskReports.confirmCount });
    return { count: u?.count };
  });
  refresh();
  return result;
}

/** Moderators set the status and leave a note the reporter will read. */
export async function reviewReport(_: ReportFormState, form: FormData): Promise<ReportFormState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/admin/reports');
  if (!isModerator(me.role)) return { error: 'เฉพาะผู้ตรวจรายงาน' };
  const id = String(form.get('id') ?? '');
  const status = String(form.get('status') ?? '') as Status;
  if (!UUID.test(id) || !STATUS_IDS.includes(status)) return { error: 'ข้อมูลไม่ครบ' };
  const note = cleanText(form.get('note'), NOTE_MAX);
  if (note.length > NOTE_MAX) return { fields: { note: `ยาวได้ไม่เกิน ${NOTE_MAX} ตัวอักษร` }, values: { note } };
  if (status === 'rejected' && !note) return { fields: { note: 'บอกผู้แจ้งสั้นๆ ว่าทำไมจึงไม่พบปัญหา' }, values: { note } };
  const [row] = await getDb()
    .update(riskReports)
    .set({ status, moderatorNote: note || null, reviewedBy: me.id, reviewedAt: new Date() })
    .where(eq(riskReports.id, id))
    .returning({ id: riskReports.id });
  if (!row) return { error: 'ไม่พบรายงานนี้ อาจถูกผู้แจ้งลบไปแล้ว' };
  refresh();
  return { ok: 'บันทึกแล้ว' };
}
