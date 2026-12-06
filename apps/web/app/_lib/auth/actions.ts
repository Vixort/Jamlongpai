'use server';

import { getDb, riskReports, users } from '@jamlongpai/db';
import { and, eq, isNotNull, or, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { deletePhoto } from '../reports/photos';
import { releaseMerged } from '../reports/queries';
import { burnTime, hashPassword, needsRehash, verifyPassword } from './password';
import { blocked, clear, clientIp, hit, waitText } from './rate-limit';
import { endOtherSessions, endSession, endSessionById, getCurrentUser, startSession } from './session';
import {
  cleanDisplayName,
  cleanEmail,
  cleanUsername,
  DISPLAY_NAME_MAX,
  emailError,
  passwordError,
  safeNext,
  usernameError,
} from './validate';

/** What a form gets back: one message for the whole form, per-field messages, and what to fill back in. */
export interface FormState {
  error?: string;
  fields?: Partial<Record<string, string>>;
  values?: Partial<Record<string, string>>;
  ok?: string;
}

const LOGIN_FAILS_PER_ACCOUNT = 10;
const LOGIN_FAILS_PER_IP = 30;
const LOGIN_TRIES_PER_IP = 60;
const LOGIN_WINDOW = 15 * 60;

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  const username = cleanUsername(form.get('username'));
  const email = cleanEmail(form.get('email'));
  const password = String(form.get('password') ?? '');
  const values = { username, email };

  const fields: FormState['fields'] = {};
  const u = usernameError(username);
  if (u) fields.username = u;
  const e = emailError(email);
  if (e) fields.email = e;
  const p = passwordError(password, username);
  if (p) fields.password = p;
  if (form.get('terms') !== 'on') fields.terms = 'ต้องยอมรับนโยบายความเป็นส่วนตัวและข้อตกลงก่อนสมัคร';
  if (Object.keys(fields).length) return { fields, values };

  const wait = await hit(`signup:${await clientIp()}`, 5, 60 * 60);
  if (wait) return { error: `สมัครจากเครื่องนี้หลายครั้งเกินไป ลองใหม่ใน ${waitText(wait)}`, values };

  const db = getDb();
  const taken = await db
    .select({ username: users.username, email: users.email })
    .from(users)
    .where(or(eq(sql`lower(${users.username})`, username), eq(sql`lower(${users.email})`, email)));
  if (taken.length) {
    const f: FormState['fields'] = {};
    if (taken.some((t) => t.username.toLowerCase() === username)) f.username = 'ชื่อผู้ใช้นี้มีคนใช้แล้ว';
    if (taken.some((t) => t.email.toLowerCase() === email)) f.email = 'อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบแทน';
    return { fields: f, values };
  }

  let id: string;
  try {
    const [row] = await db
      .insert(users)
      .values({ username, email, passwordHash: await hashPassword(password), termsAcceptedAt: new Date() })
      .returning({ id: users.id });
    if (!row) throw new Error('insert returned no row');
    id = row.id;
  } catch (err) {
    // Two sign-ups with the same name at the same moment: the unique index catches the second.
    if ((err as { cause?: { code?: string } }).cause?.code === '23505')
      return { error: 'ชื่อผู้ใช้หรืออีเมลนี้เพิ่งมีคนใช้ ลองอีกครั้ง', values };
    throw err;
  }
  await startSession(id);
  redirect(safeNext(form.get('next')));
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const identifier = String(form.get('identifier') ?? '')
    .trim()
    .toLowerCase();
  const password = String(form.get('password') ?? '');
  const values = { identifier };
  if (!identifier || !password) return { error: 'กรอกชื่อผู้ใช้หรืออีเมล และรหัสผ่าน', values };

  const ip = await clientIp();
  const accountKey = `login:acct:${identifier}`;
  const ipKey = `login:ip:${ip}`;
  // Every try counts toward a wide cap per address (stops floods of any kind); only wrong passwords count
  // toward the tighter ones.
  const wait =
    (await hit(`login:any:${ip}`, LOGIN_TRIES_PER_IP, LOGIN_WINDOW)) ||
    (await blocked(accountKey, LOGIN_FAILS_PER_ACCOUNT, LOGIN_WINDOW)) ||
    (await blocked(ipKey, LOGIN_FAILS_PER_IP, LOGIN_WINDOW));
  if (wait) return { error: `ลองผิดหลายครั้งเกินไป รอ ${waitText(wait)} แล้วลองใหม่`, values };

  const db = getDb();
  const col = identifier.includes('@') ? users.email : users.username;
  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(sql`lower(${col})`, identifier))
    .limit(1);

  let ok = false;
  if (user?.passwordHash) ok = await verifyPassword(password, user.passwordHash);
  else await burnTime(password);
  if (!user || !ok) {
    await Promise.all([
      hit(accountKey, LOGIN_FAILS_PER_ACCOUNT, LOGIN_WINDOW),
      hit(ipKey, LOGIN_FAILS_PER_IP, LOGIN_WINDOW),
    ]);
    // One message for both cases, so the form doesn't reveal which accounts exist.
    return { error: 'ชื่อผู้ใช้/อีเมล หรือรหัสผ่านไม่ถูกต้อง', values };
  }
  await clear(accountKey);
  if (user.passwordHash && needsRehash(user.passwordHash))
    await db
      .update(users)
      .set({ passwordHash: await hashPassword(password) })
      .where(eq(users.id, user.id));
  await startSession(user.id);
  redirect(safeNext(form.get('next')));
}

export async function logout() {
  await endSession();
  redirect('/');
}

/** An empty name goes back to showing the username. */
export async function changeDisplayName(_: FormState, form: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/account');
  const name = cleanDisplayName(form.get('displayName'));
  if ([...name].length > DISPLAY_NAME_MAX)
    return { fields: { displayName: `ชื่อที่แสดงยาวได้ไม่เกิน ${DISPLAY_NAME_MAX} ตัวอักษร` }, values: { displayName: name } };
  await getDb()
    .update(users)
    .set({ displayName: name || null })
    .where(eq(users.id, me.id));
  revalidatePath('/account');
  return { ok: 'บันทึกชื่อแล้ว', values: { displayName: name } };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/account');
  const current = String(form.get('current') ?? '');
  const next = String(form.get('password') ?? '');
  const p = passwordError(next, me.username);
  if (p) return { fields: { password: p } };
  if (next === current) return { fields: { password: 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม' } };

  const wait = await hit(`pw:${me.id}`, 10, LOGIN_WINDOW);
  if (wait) return { error: `ลองหลายครั้งเกินไป รอ ${waitText(wait)}` };
  const db = getDb();
  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, me.id));
  if (!row?.hash || !(await verifyPassword(current, row.hash))) return { fields: { current: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' } };

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(next) })
    .where(eq(users.id, me.id));
  // Anyone who knew the old password is signed out everywhere else.
  await endOtherSessions(me.id, me.sessionId);
  revalidatePath('/account');
  return { ok: 'เปลี่ยนรหัสผ่านแล้ว และออกจากระบบในเครื่องอื่นทั้งหมดแล้ว' };
}

export async function signOutDevice(form: FormData) {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/account');
  const id = String(form.get('id') ?? '');
  if (id === 'others') await endOtherSessions(me.id, me.sessionId);
  else if (id && id !== me.sessionId) await endSessionById(me.id, id);
  redirect('/account');
}

/** PDPA: the person can remove their account. Sessions and linked sign-ins go with it (cascade). */
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/account');
  if (
    String(form.get('confirm') ?? '')
      .trim()
      .toLowerCase() !== me.username
  )
    return { fields: { confirm: `พิมพ์ชื่อผู้ใช้ ${me.username} เพื่อยืนยัน` } };
  const wait = await hit(`pw:${me.id}`, 10, LOGIN_WINDOW);
  if (wait) return { error: `ลองหลายครั้งเกินไป รอ ${waitText(wait)}` };
  const db = getDb();
  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, me.id));
  if (!row?.hash || !(await verifyPassword(String(form.get('password') ?? ''), row.hash)))
    return { fields: { password: 'รหัสผ่านไม่ถูกต้อง' } };

  // Reports go with the account (foreign key cascade); their photo files are removed here.
  const photos = await db
    .select({ photo: riskReports.photo })
    .from(riskReports)
    .where(and(eq(riskReports.userId, me.id), isNotNull(riskReports.photo)));
  await db.transaction(async (tx) => {
    await releaseMerged(tx, eq(riskReports.userId, me.id));
    await tx.delete(users).where(eq(users.id, me.id));
  });
  await Promise.all(photos.map((p) => deletePhoto(p.photo)));
  await endSession();
  redirect('/');
}
