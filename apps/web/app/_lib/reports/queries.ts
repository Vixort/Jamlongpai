import 'server-only';
import { getDb, reportConfirms, riskReports, users } from '@jamlongpai/db';
import { and, count, desc, eq, inArray, or, sql } from 'drizzle-orm';
import type { CurrentUser } from '../auth/session';
import { type Category, isModerator, PUBLIC_STATUSES, type Status } from './labels';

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
        mod ? eq(riskReports.status, 'pending') : undefined,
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
      photoUrl: r.photo && (mine || mod) ? photoUrl(r.id, r.photo) : null,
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

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The moderators' queue for one status, oldest first so nothing waits forever. */
export async function moderationQueue(status: Status) {
  const reviewer = sql<string | null>`(select username from users r where r.id = ${riskReports.reviewedBy})`;
  return getDb()
    .select({
      report: riskReports,
      username: users.username,
      reviewer,
    })
    .from(riskReports)
    .innerJoin(users, eq(users.id, riskReports.userId))
    .where(eq(riskReports.status, status))
    .orderBy(status === 'pending' ? riskReports.createdAt : desc(riskReports.updatedAt))
    .limit(200);
}

export async function countByStatus(): Promise<Partial<Record<Status, number>>> {
  const rows = await getDb()
    .select({ status: riskReports.status, n: count() })
    .from(riskReports)
    .groupBy(riskReports.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n]));
}
