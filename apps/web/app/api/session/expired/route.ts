import { type NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE } from '../../../_lib/auth/cookie';
import { safeNext } from '../../../_lib/auth/validate';

/**
 * Clears a session cookie that no longer works, then carries on: the main menu falls back to the
 * landing page, any other member page asks to sign in again.
 */
export function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get('next'), '/menu');
  const to = next === '/menu' ? new URL('/', req.url) : new URL(`/login?next=${encodeURIComponent(next)}`, req.url);
  const res = NextResponse.redirect(to);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
