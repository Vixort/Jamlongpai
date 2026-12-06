import { type NextRequest, NextResponse } from 'next/server';
import { cookieOptions, SESSION_COOKIE } from './app/_lib/auth/cookie';

/**
 * A quick check before member pages: no session cookie means straight to sign-in. It only looks for
 * the cookie (no database here, it runs on every member page and prefetch); the pages themselves check
 * the session for real with `requireUser`. It also renews the cookie, so an active person stays signed in,
 * and sends signed-in visitors from the landing page (`/`) to `/menu`.
 */
const MEMBER = ['/menu', '/report', '/reports', '/account', '/admin'];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const member = MEMBER.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // `/` is the landing page for visitors; signed-in members start at their main menu instead.
  if (pathname === '/' && token) return NextResponse.redirect(new URL('/menu', req.url));

  if (member && !token) {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }
  const res = NextResponse.next();
  if (token) res.cookies.set(SESSION_COOKIE, token, cookieOptions());
  return res;
}

export const config = {
  // Only `/` and the member pages. Public pages (learn, news, history, weather…) and their prefetches
  // skip the proxy entirely, so the CDN can answer them from cache without starting any function.
  // Their header learns who is signed in from /api/me instead. Keep this list in step with MEMBER.
  matcher: ['/', '/menu/:path*', '/report/:path*', '/reports/:path*', '/account/:path*', '/admin/:path*'],
};
