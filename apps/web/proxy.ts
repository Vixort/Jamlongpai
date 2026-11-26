import { type NextRequest, NextResponse } from 'next/server';
import { cookieOptions, SESSION_COOKIE } from './app/_lib/auth/cookie';

/**
 * A quick check before member pages: no session cookie means straight to sign-in. It only looks for
 * the cookie (no database here, this runs on every page and prefetch); the pages themselves check the
 * session for real with `requireUser`. It also renews the cookie, so an active person stays signed in.
 */
const MEMBER = ['/menu', '/report', '/reports', '/account', '/admin'];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const member = MEMBER.some((p) => pathname === p || pathname.startsWith(`${p}/`));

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
  // Pages only: not the API, Next's own files, or anything with a file extension (city data, textures).
  matcher: ['/((?!api|_next/|.*\\.[a-z0-9]+$).*)'],
};
