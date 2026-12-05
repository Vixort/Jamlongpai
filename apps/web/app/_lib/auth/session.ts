import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { getDb, sessions, users } from '@jamlongpai/db';
import { and, eq, gt, lt, ne } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { cookieOptions, SESSION_COOKIE, SESSION_DAYS } from './cookie';
import { deviceLabel } from './device';

/**
 * Database sessions. The browser keeps a random token in an httpOnly cookie; the table keeps only its
 * SHA-256, so reading the table can't sign anyone in. Signing out deletes the row, which ends the
 * session at once (a signed cookie alone could not be taken back).
 */
const DAY = 24 * 60 * 60 * 1000;

export interface CurrentUser {
  id: string;
  username: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'moderator' | 'admin' | 'agency' | 'editor';
  /** The report kinds a moderator is limited to; null = all. */
  reviewCategories: string[] | null;
  createdAt: Date;
  sessionId: string;
}

const sha256 = (token: string) => createHash('sha256').update(token).digest('hex');

/** Signs `userId` in on this browser (call from a Server Action or Route Handler). */
export async function startSession(userId: string) {
  const db = getDb();
  const token = randomBytes(32).toString('base64url');
  const ua = (await headers()).get('user-agent');
  // Old expired rows for this person go at the same time, so the devices list stays short.
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())));
  await db.insert(sessions).values({
    id: sha256(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * DAY),
    userAgent: ua ? deviceLabel(ua) : null,
  });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions());
}

/** Signs this browser out: the row is deleted, then the cookie. */
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token)
    await getDb()
      .delete(sessions)
      .where(eq(sessions.id, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

/** The signed-in person, or null. Checked against the database once per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const id = sha256(token);
  const db = getDb();
  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      reviewCategories: users.reviewCategories,
      createdAt: users.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!row) return null;
  // Sliding expiry: someone who keeps coming back stays signed in. The proxy renews the cookie.
  if (row.expiresAt.getTime() - Date.now() < (SESSION_DAYS / 2) * DAY) {
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() + SESSION_DAYS * DAY) })
      .where(eq(sessions.id, id));
  }
  const { expiresAt: _, ...user } = row;
  return { ...user, sessionId: id };
});

/** For member pages: the signed-in person, or a redirect to sign in that comes back to `from`. */
export async function requireUser(from: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    // A cookie that no longer matches a session (expired, signed out elsewhere): clear it first, or
    // the proxy would keep sending this visitor from `/` to `/menu`.
    if ((await cookies()).has(SESSION_COOKIE)) redirect(`/api/session/expired?next=${encodeURIComponent(from)}`);
    redirect(`/login?next=${encodeURIComponent(from)}`);
  }
  return user;
}

export async function listSessions(userId: string) {
  return getDb()
    .select({ id: sessions.id, userAgent: sessions.userAgent, createdAt: sessions.createdAt })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, new Date())))
    .orderBy(sessions.createdAt);
}

/** Signs out every other browser of this person (after a password change, or from the devices list). */
export async function endOtherSessions(userId: string, keepId: string) {
  await getDb()
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), ne(sessions.id, keepId)));
}

export async function endSessionById(userId: string, id: string) {
  await getDb()
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), eq(sessions.id, id)));
}
