import 'server-only';
import { getDb, reportConfirms, riskReports } from '@jamlongpai/db';
import { and, desc, eq, inArray, or, type SQL, sql } from 'drizzle-orm';
import type { CurrentUser } from '../auth/session';
import { type Category, isModerator, PUBLIC_STATUSES, reviewScope, type Status } from './labels';

/** One point on the report map, already trimmed to what this viewer may see. */
export interface MapReport {
  id: string;
  lon: number;
  lat: number;
  category: Category;
  status: Status;
  mine: boolean;
  /** Null when the viewer may only know that something was reported here. */
  detail: string | null;
  depthCm: number | null;
  observedAt: string;
  confirmCount: number;
  confirmedByMe: boolean;
  /** Only for the reporter and moderators. */
  photoUrl: string | null;
}

/** `name` busts the browser cache when the photo is replaced. */
export const photoUrl = (id: string, name: string) => `/api/reports/${id}/photo?v=${name.slice(0, 8)}`;

const MAP_LIMIT = 3000;

/**
 * Everything this person may see on the map: verified and forwarded reports from everyone (no names),
 * their own reports in any state, and for moderators the ones still waiting too.
 */
export async function listMapReports(me: CurrentUser): Promise<MapReport[]> {
  const mod = isModerator(me.role);
  const scope = reviewScope(me);
  const db = getDb();
  const rows = await db
    .select({
      id: riskReports.id,
      userId: riskReports.userId,
      category: riskReports.category,
      status: riskReports.status,
      detail: riskReports.detail,
      depthCm: riskReports.depthCm,
      observedAt: riskReports.observedAt,
      geom: riskReports.geom,
      photo: riskReports.photo,
      confirmCount: riskReports.confirmCount,
      confirmedByMe: sql<boolean>`${reportConfirms.userId} is not null`,
    })
    .from(riskReports)
    .leftJoin(reportConfirms, and(eq(reportConfirms.reportId, riskReports.id), eq(reportConfirms.userId, me.id)))
    .where(
      or(
        inArray(riskReports.status, PUBLIC_STATUSES),
        eq(riskReports.userId, me.id),
        mod
          ? and(
              inArray(riskReports.status, ['pending', 'needs_info']),
              scope ? inArray(riskReports.category, scope) : undefined,
            )
          : undefined,
      ),
    )
    .orderBy(desc(riskReports.createdAt))
    .limit(MAP_LIMIT);
  return rows.map((r) => {
    const mine = r.userId === me.id;
    return {
      id: r.id,
      lon: r.geom.x,
      lat: r.geom.y,
      category: r.category,
      status: r.status,
      mine,
      detail: r.detail,
      depthCm: r.depthCm,
      observedAt: r.observedAt.toISOString(),
      confirmCount: r.confirmCount,
      confirmedByMe: r.confirmedByMe,
      photoUrl: r.photo && (mine || (mod && (scope?.includes(r.category) ?? true))) ? photoUrl(r.id, r.photo) : null,
    };
  });
}

export async function listMyReports(userId: string) {
  return getDb().select().from(riskReports).where(eq(riskReports.userId, userId)).orderBy(desc(riskReports.createdAt));
}

export async function getMyReport(id: string, userId: string) {
  if (!UUID.test(id)) return null;
  const [row] = await getDb()
    .select()
    .from(riskReports)
    .where(and(eq(riskReports.id, id), eq(riskReports.userId, userId)));
  return row ?? null;
}

/** How the report that another one was merged into is doing. */
export async function mainReport(id: string) {
  const [row] = await getDb().select({ status: riskReports.status }).from(riskReports).where(eq(riskReports.id, id));
  return row ?? null;
}

/**
 * Call before deleting reports: anything merged into them goes back to the queue, so the problem
 * doesn't disappear with the first person's report.
 */
export async function releaseMerged(tx: Pick<ReturnType<typeof getDb>, 'select' | 'update'>, going: SQL | undefined) {
  await tx
    .update(riskReports)
    .set({ status: 'pending', mergedInto: null })
    .where(inArray(riskReports.mergedInto, tx.select({ id: riskReports.id }).from(riskReports).where(going)));
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
