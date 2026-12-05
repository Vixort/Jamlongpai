import 'server-only';
import { agencies, getDb, reportForwards, riskReports } from '@jamlongpai/db';
import { and, asc, count, desc, eq, inArray } from 'drizzle-orm';
import type { Category, Status } from '../reports/labels';
import type { Scope } from './queries';

export const FORWARD_TABS = {
  waiting: { label: 'รอส่งต่อ', status: 'verified' },
  sent: { label: 'ส่งแล้ว รอแก้ไข', status: 'forwarded' },
  done: { label: 'แก้ไขแล้ว', status: 'resolved' },
} as const satisfies Record<string, { label: string; status: Status }>;
export type ForwardTab = keyof typeof FORWARD_TABS;
export const FORWARD_TAB_IDS = Object.keys(FORWARD_TABS) as ForwardTab[];

/** Reports to pass on (or already passed on), with the latest forward of each. No reporter names. */
export async function forwardList(tab: ForwardTab, scope: Scope, limit = 200) {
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
      reviewedAt: riskReports.reviewedAt,
      geom: riskReports.geom,
      confirmCount: riskReports.confirmCount,
    })
    .from(riskReports)
    .where(
      and(eq(riskReports.status, FORWARD_TABS[tab].status), scope ? inArray(riskReports.category, scope) : undefined),
    )
    .orderBy(tab === 'done' ? desc(riskReports.reviewedAt) : asc(riskReports.reviewedAt))
    .limit(limit);
  const sent = rows.length
    ? await db
        .select({
          reportId: reportForwards.reportId,
          agency: agencies.name,
          channel: reportForwards.channel,
          reference: reportForwards.reference,
          createdAt: reportForwards.createdAt,
        })
        .from(reportForwards)
        .innerJoin(agencies, eq(agencies.id, reportForwards.agencyId))
        .where(
          inArray(
            reportForwards.reportId,
            rows.map((r) => r.id),
          ),
        )
        .orderBy(asc(reportForwards.createdAt))
    : [];
  const latest = new Map(sent.map((s) => [s.reportId, s]));
  return rows.map((r) => ({ ...r, forward: latest.get(r.id) ?? null }));
}

export async function listAgencies() {
  const rows = await getDb()
    .select({
      id: agencies.id,
      name: agencies.name,
      contact: agencies.contact,
      categories: agencies.categories,
      active: agencies.active,
      sent: count(reportForwards.id),
    })
    .from(agencies)
    .leftJoin(reportForwards, eq(reportForwards.agencyId, agencies.id))
    .groupBy(agencies.id)
    .orderBy(desc(agencies.active), asc(agencies.createdAt), asc(agencies.name));
  return rows.map((r) => ({ ...r, categories: r.categories as Category[] }));
}
export type Agency = Awaited<ReturnType<typeof listAgencies>>[number];
