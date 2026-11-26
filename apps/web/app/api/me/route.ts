import { getCurrentUser } from '../../_lib/auth/session';

/**
 * Who is signed in, for the header and menu. Asked from the browser so public pages stay static
 * (reading the cookie while rendering would make every page render per request).
 */
export async function GET() {
  const me = await getCurrentUser();
  return Response.json(
    { user: me ? { username: me.username, displayName: me.displayName, role: me.role } : null },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
