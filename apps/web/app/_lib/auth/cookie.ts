/** Shared by the proxy (no Node APIs there) and the session code. */
export const SESSION_COOKIE = 'jlp_session';
export const SESSION_DAYS = 30;

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}
