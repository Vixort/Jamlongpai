import { getDb, riskReports } from '@jamlongpai/db';
import { eq } from 'drizzle-orm';
import { getCurrentUser } from '../../../../_lib/auth/session';
import { canReview } from '../../../../_lib/reports/labels';
import { readPhoto } from '../../../../_lib/reports/photos';
import { UUID } from '../../../../_lib/reports/queries';

/** A report's photo, for its reporter and for moderators only. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getCurrentUser();
  if (!me || !UUID.test(id)) return new Response('Not found', { status: 404 });
  const [r] = await getDb()
    .select({ userId: riskReports.userId, category: riskReports.category, photo: riskReports.photo })
    .from(riskReports)
    .where(eq(riskReports.id, id));
  if (!r?.photo || (r.userId !== me.id && !canReview(me, r.category)))
    return new Response('Not found', { status: 404 });
  const body = await readPhoto(r.photo);
  if (!body) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
