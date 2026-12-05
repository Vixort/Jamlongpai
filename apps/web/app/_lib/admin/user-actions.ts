'use server';

import { getDb, users } from '@jamlongpai/db';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { type CurrentUser, getCurrentUser } from '../auth/session';
import { CATEGORIES, CATEGORY_IDS, SUSPEND_DAYS } from '../reports/labels';
import { UUID } from '../reports/queries';
import { isAdmin, ROLES, type Role } from '../roles';
import { audit } from './audit';

export interface UserState {
  error?: string;
  ok?: string;
}

async function adminFor(id: string): Promise<CurrentUser | string> {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/admin/users');
  if (!isAdmin(me.role)) return 'เฉพาะผู้ดูแลระบบ';
  return UUID.test(id) ? me : 'ไม่พบบัญชีนี้';
}

/** Changes someone's role, and for a moderator which kinds of report they check. Never your own. */
export async function setRole(_: UserState, form: FormData): Promise<UserState> {
  const id = String(form.get('id') ?? '');
  const me = await adminFor(id);
  if (typeof me === 'string') return { error: me };
  // An admin who demotes themself could leave the site without one.
  if (id === me.id) return { error: 'เปลี่ยนบทบาทของตัวเองไม่ได้ ให้ผู้ดูแลระบบคนอื่นทำ' };
  const role = String(form.get('role') ?? '') as Role;
  if (!Object.hasOwn(ROLES, role)) return { error: 'เลือกบทบาท' };
  const chosen = role === 'moderator' ? CATEGORY_IDS.filter((c) => form.getAll('category').includes(c)) : [];
  if (role === 'moderator' && !chosen.length) return { error: 'เลือกอย่างน้อย 1 ประเภทที่ให้ตรวจ' };
  const limited = chosen.length > 0 && chosen.length < CATEGORY_IDS.length;
  const db = getDb();
  const [u] = await db
    .update(users)
    .set({ role, reviewCategories: limited ? chosen : null })
    .where(eq(users.id, id))
    .returning({ username: users.username });
  if (!u) return { error: 'ไม่พบบัญชีนี้' };
  await audit(db, {
    actorId: me.id,
    action: 'user.role',
    targetType: 'user',
    targetId: id,
    summary: `ให้ @${u.username} เป็น${ROLES[role].label}${limited ? ` (เฉพาะ ${chosen.map((c) => CATEGORIES[c].short).join(', ')})` : ''}`,
  });
  revalidatePath('/admin/users');
  return { ok: 'บันทึกบทบาทแล้ว มีผลทันที' };
}

const PENALTIES = {
  clear: { set: () => ({ strikes: 0 }), say: (n: string) => `ล้างคำเตือนของ @${n}`, ok: 'ล้างคำเตือนแล้ว' },
  suspend: {
    set: () => ({ suspendedUntil: new Date(Date.now() + SUSPEND_DAYS * 24 * 60 * 60 * 1000) }),
    say: (n: string) => `พักการแจ้งของ @${n} ${SUSPEND_DAYS} วัน`,
    ok: 'พักการแจ้งแล้ว',
  },
  lift: {
    set: () => ({ suspendedUntil: null }),
    say: (n: string) => `ยกเลิกการพักของ @${n}`,
    ok: 'ยกเลิกการพักแล้ว แจ้งจุดเสี่ยงได้ตามปกติ',
  },
} as const;

/** Clears someone's strikes, or suspends their reporting, or lifts the suspension. */
export async function setPenalty(_: UserState, form: FormData): Promise<UserState> {
  const id = String(form.get('id') ?? '');
  const me = await adminFor(id);
  if (typeof me === 'string') return { error: me };
  const what = String(form.get('what') ?? '');
  if (!Object.hasOwn(PENALTIES, what)) return { error: 'ลองโหลดหน้านี้ใหม่' };
  const p = PENALTIES[what as keyof typeof PENALTIES];
  const db = getDb();
  const [u] = await db.update(users).set(p.set()).where(eq(users.id, id)).returning({ username: users.username });
  if (!u) return { error: 'ไม่พบบัญชีนี้' };
  await audit(db, {
    actorId: me.id,
    action: `user.${what}`,
    targetType: 'user',
    targetId: id,
    summary: p.say(u.username),
  });
  revalidatePath('/admin/users');
  return { ok: p.ok };
}

/** Shows an email address, after writing down who looked. */
export async function revealEmail(id: string): Promise<{ email?: string; error?: string }> {
  const me = await adminFor(id);
  if (typeof me === 'string') return { error: me };
  const db = getDb();
  const [u] = await db.select({ email: users.email, username: users.username }).from(users).where(eq(users.id, id));
  if (!u) return { error: 'ไม่พบบัญชีนี้' };
  await audit(db, {
    actorId: me.id,
    action: 'user.email_viewed',
    targetType: 'user',
    targetId: id,
    summary: `ดูอีเมลของ @${u.username}`,
  });
  return { email: u.email };
}
