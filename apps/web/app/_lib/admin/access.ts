import 'server-only';
import { notFound } from 'next/navigation';
import { type CurrentUser, requireUser } from '../auth/session';

/** For an admin page: the signed-in person if `allowed` says so, else a plain 404 that gives nothing away. */
export async function requireRole(from: string, allowed: (role: string) => boolean): Promise<CurrentUser> {
  const me = await requireUser(from);
  if (!allowed(me.role)) notFound();
  return me;
}
