import { getDb, userStamps } from '@jamlongpai/db';
import { asc, eq } from 'drizzle-orm';
import { hit } from '../../_lib/auth/rate-limit';
import { getCurrentUser } from '../../_lib/auth/session';
import { STAMPS } from '../../_lib/games';

/**
 * The stamp bag of the signed-in person. Stamps belong to an account: someone signed out plays the
 * games the same, but nothing goes into a bag.
 */
const KNOWN = new Set(STAMPS.map((s) => s.id));
const noStore = { 'Cache-Control': 'private, no-store' };

async function bag(userId: string) {
  const rows = await getDb()
    .select({ id: userStamps.stampId, date: userStamps.earnedOn })
    .from(userStamps)
    .where(eq(userStamps.userId, userId))
    .orderBy(asc(userStamps.createdAt));
  return rows;
}

export async function GET() {
  const me = await getCurrentUser();
  if (!me) return Response.json({ signedIn: false, stamps: [] }, { headers: noStore });
  return Response.json({ signedIn: true, stamps: await bag(me.id) }, { headers: noStore });
}

/** Earns one stamp. Earning it again keeps the first date. */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ signedIn: false, stamps: [] }, { status: 401, headers: noStore });
  // A game gives a few stamps at most; dozens a minute is a script.
  const wait = await hit(`stamp:${me.id}`, 30, 60);
  if (wait)
    return Response.json({ error: 'too many' }, { status: 429, headers: { ...noStore, 'Retry-After': String(wait) } });
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!KNOWN.has(id)) return Response.json({ error: 'unknown stamp' }, { status: 400, headers: noStore });
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  await getDb().insert(userStamps).values({ userId: me.id, stampId: id, earnedOn: today }).onConflictDoNothing();
  return Response.json({ signedIn: true, stamps: await bag(me.id) }, { headers: noStore });
}
