import 'server-only';
import { auditLog, getDb, news, reportConfirms, reportReviews, riskReports, users } from '@jamlongpai/db';
import { aliasedTable, and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, lt, min, ne, sql } from 'drizzle-orm';
import {
  BURST_MINUTES,
  BURST_REPORTS,
  type Category,
  type Status,
  TRUSTED_ACCOUNT_DAYS,
  URGENT_CATEGORIES,
} from '../reports/labels';
import { type TrustInput, trustLevel } from './trust';

const DAY = 24 * 60 * 60 * 1000;
const NEARBY_M = 150;

/* ---------------- Queue ---------------- */

export const TABS = {
  pending: { label: 'รอตรวจ', statuses: ['pending'] },
  needs_info: { label: 'รอข้อมูลเพิ่ม', statuses: ['needs_info'] },
  verified: { label: 'ยืนยันแล้ว', statuses: ['verified'] },
  forwarded: { label: 'ส่งต่อแล้ว', statuses: ['forwarded'] },
  closed: { label: 'ปิดแล้ว', statuses: ['resolved', 'rejected', 'spam'] },
} as const satisfies Record<string, { label: string; statuses: Status[] }>;
export type Tab = keyof typeof TABS;
export const TAB_IDS = Object.keys(TABS) as Tab[];

export const SORTS = {
  urgent: 'ด่วนก่อน (อันตราย + คนยืนยัน)',
  oldest: 'รอนานสุดก่อน',
  newest: 'ใหม่สุดก่อน',
} as const;
export type Sort = keyof typeof SORTS;

const reportCols = {
  id: riskReports.id,
  userId: riskReports.userId,
  category: riskReports.category,
  status: riskReports.status,
  detail: riskReports.detail,
  depthCm: riskReports.depthCm,
  observedAt: riskReports.observedAt,
  createdAt: riskReports.createdAt,
  updatedAt: riskReports.updatedAt,
  geom: riskReports.geom,
  photo: riskReports.photo,
  confirmCount: riskReports.confirmCount,
  moderatorNote: riskReports.moderatorNote,
  internalNote: riskReports.internalNote,
  needsTwoReviews: riskReports.needsTwoReviews,
  username: users.username,
  userCreatedAt: users.createdAt,
  strikes: users.strikes,
  suspendedUntil: users.suspendedUntil,
};

export type QueueRow = Awaited<ReturnType<typeof withTrust>>[number];

/** Adds the trust inputs and level to report rows, with three grouped queries for the whole batch. */
async function withTrust<
  T extends {
    id: string;
    userId: string;
    userCreatedAt: Date;
    strikes: number;
    photo: string | null;
    confirmCount: number;
  },
>(rows: T[]) {
  if (!rows.length) return [];
  const db = getDb();
  const reportIds = rows.map((r) => r.id);
  const userIds = [...new Set(rows.map((r) => r.userId))];
  const trustedSince = new Date(Date.now() - TRUSTED_ACCOUNT_DAYS * DAY);
  const other = aliasedTable(riskReports, 'other');

  const [history, confirms, nearby] = await Promise.all([
    db
      .select({ userId: riskReports.userId, status: riskReports.status, n: count() })
      .from(riskReports)
      .where(inArray(riskReports.userId, userIds))
      .groupBy(riskReports.userId, riskReports.status),
    db
      .select({ reportId: reportConfirms.reportId, n: count() })
      .from(reportConfirms)
      .innerJoin(users, eq(users.id, reportConfirms.userId))
      .where(and(inArray(reportConfirms.reportId, reportIds), lt(users.createdAt, trustedSince)))
      .groupBy(reportConfirms.reportId),
    db
      .select({ id: riskReports.id, n: count(other.id) })
      .from(riskReports)
      .innerJoin(
        other,
        and(
          ne(other.id, riskReports.id),
          eq(other.category, riskReports.category),
          inArray(other.status, ['verified', 'forwarded']),
          sql`ST_DWithin(${riskReports.geom}::geography, ${other.geom}::geography, ${NEARBY_M})`,
        ),
      )
      .where(inArray(riskReports.id, reportIds))
      .groupBy(riskReports.id),
  ]);

  const hist = new Map<string, { good: number; rejected: number; spam: number }>();
  for (const h of history) {
    const e = hist.get(h.userId) ?? { good: 0, rejected: 0, spam: 0 };
    if (h.status === 'verified' || h.status === 'forwarded' || h.status === 'resolved') e.good += h.n;
    else if (h.status === 'rejected') e.rejected += h.n;
    else if (h.status === 'spam') e.spam += h.n;
    hist.set(h.userId, e);
  }
  const conf = new Map(confirms.map((c) => [c.reportId, c.n]));
  const near = new Map(nearby.map((c) => [c.id, c.n]));

  return rows.map((r) => {
    const h = hist.get(r.userId) ?? { good: 0, rejected: 0, spam: 0 };
    const trust: TrustInput = {
      accountDays: (Date.now() - r.userCreatedAt.getTime()) / DAY,
      ...h,
      strikes: r.strikes,
      trustedConfirms: conf.get(r.id) ?? 0,
      confirms: r.confirmCount,
      hasPhoto: Boolean(r.photo),
      nearbyVerified: near.get(r.id) ?? 0,
    };
    return { ...r, trust, level: trustLevel(trust) };
  });
}

export async function reviewQueue(tab: Tab, sort: Sort) {
  const statuses = [...TABS[tab].statuses];
  const urgent = sql`case when ${riskReports.category} in (${sql.join(
    URGENT_CATEGORIES.map((c) => sql`${c}`),
    sql`, `,
  )}) then 0 else 1 end`;
  const order =
    sort === 'urgent'
      ? [urgent, desc(riskReports.confirmCount), asc(riskReports.createdAt)]
      : sort === 'oldest'
        ? [asc(riskReports.createdAt)]
        : [desc(riskReports.updatedAt)];
  const rows = await getDb()
    .select(reportCols)
    .from(riskReports)
    .innerJoin(users, eq(users.id, riskReports.userId))
    .where(inArray(riskReports.status, statuses))
    .orderBy(...order)
    .limit(100);
  return withTrust(rows);
}

/** One report with everything the review page shows. */
export async function reviewDetail(id: string) {
  const db = getDb();
  const [row] = await db
    .select(reportCols)
    .from(riskReports)
    .innerJoin(users, eq(users.id, riskReports.userId))
    .where(eq(riskReports.id, id));
  if (!row) return null;
  const reviewer = aliasedTable(users, 'reviewer');
  const [[withT], reviews, nearby] = await Promise.all([
    withTrust([row]),
    db
      .select({
        id: reportReviews.id,
        decision: reportReviews.decision,
        createdAt: reportReviews.createdAt,
        reviewerId: reportReviews.reviewerId,
        reviewer: reviewer.username,
      })
      .from(reportReviews)
      .leftJoin(reviewer, eq(reviewer.id, reportReviews.reviewerId))
      .where(eq(reportReviews.reportId, id))
      .orderBy(desc(reportReviews.createdAt)),
    db
      .select({ id: riskReports.id, geom: riskReports.geom, status: riskReports.status })
      .from(riskReports)
      .where(
        and(
          ne(riskReports.id, id),
          inArray(riskReports.status, ['verified', 'forwarded', 'pending', 'needs_info']),
          sql`ST_DWithin(${riskReports.geom}::geography, ST_SetSRID(ST_MakePoint(${row.geom.x}, ${row.geom.y}), 4326)::geography, 400)`,
        ),
      )
      .limit(50),
  ]);
  if (!withT) return null;
  return {
    ...withT,
    reviews,
    nearby: nearby.map((n) => ({
      lon: n.geom.x,
      lat: n.geom.y,
      verified: n.status === 'verified' || n.status === 'forwarded',
    })),
  };
}

export async function tabCounts(): Promise<Record<Tab, number>> {
  const rows = await getDb()
    .select({ status: riskReports.status, n: count() })
    .from(riskReports)
    .groupBy(riskReports.status);
  const by = new Map(rows.map((r) => [r.status, r.n]));
  return Object.fromEntries(
    TAB_IDS.map((t) => [t, TABS[t].statuses.reduce((s, st) => s + (by.get(st) ?? 0), 0)]),
  ) as Record<Tab, number>;
}

/* ---------------- Overview ---------------- */

export async function overview() {
  const db = getDb();
  const now = new Date();
  const [counts, [oldest], verifiedByCat, [drafts], [scheduled], urgent, burst, noCredit, log] = await Promise.all([
    tabCounts(),
    db
      .select({ at: min(riskReports.createdAt) })
      .from(riskReports)
      .where(eq(riskReports.status, 'pending')),
    db
      .select({ category: riskReports.category, n: count() })
      .from(riskReports)
      .where(eq(riskReports.status, 'verified'))
      .groupBy(riskReports.category),
    db.select({ n: count() }).from(news).where(eq(news.status, 'draft')),
    db
      .select({ n: count() })
      .from(news)
      .where(and(eq(news.status, 'published'), gt(news.publishedAt, now))),
    db
      .select({
        id: riskReports.id,
        category: riskReports.category,
        detail: riskReports.detail,
        createdAt: riskReports.createdAt,
        confirmCount: riskReports.confirmCount,
      })
      .from(riskReports)
      .where(and(eq(riskReports.status, 'pending'), inArray(riskReports.category, URGENT_CATEGORIES)))
      .orderBy(desc(riskReports.confirmCount), asc(riskReports.createdAt))
      .limit(3),
    db
      .select({ userId: riskReports.userId, username: users.username, userCreatedAt: users.createdAt, n: count() })
      .from(riskReports)
      .innerJoin(users, eq(users.id, riskReports.userId))
      .where(gt(riskReports.createdAt, new Date(now.getTime() - BURST_MINUTES * 60 * 1000)))
      .groupBy(riskReports.userId, users.username, users.createdAt)
      .having(sql`count(*) >= ${BURST_REPORTS}`),
    db
      .select({ slug: news.slug, title: news.title })
      .from(news)
      .where(and(eq(news.status, 'draft'), isNotNull(news.coverUrl), isNull(news.coverCredit)))
      .limit(3),
    recentAudit(8),
  ]);
  const [oldestPending] = await db
    .select({
      id: riskReports.id,
      category: riskReports.category,
      detail: riskReports.detail,
      createdAt: riskReports.createdAt,
    })
    .from(riskReports)
    .where(eq(riskReports.status, 'pending'))
    .orderBy(asc(riskReports.createdAt))
    .limit(1);
  return {
    counts,
    oldestPendingAt: oldest?.at ?? null,
    verifiedByCat: verifiedByCat as { category: Category; n: number }[],
    drafts: drafts?.n ?? 0,
    scheduled: scheduled?.n ?? 0,
    urgent,
    oldestPending: oldestPending ?? null,
    burst,
    noCredit,
    log,
  };
}

export async function recentAudit(limit: number) {
  return getDb()
    .select({
      id: auditLog.id,
      action: auditLog.action,
      summary: auditLog.summary,
      targetType: auditLog.targetType,
      targetId: auditLog.targetId,
      createdAt: auditLog.createdAt,
      actor: users.username,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorId))
    .orderBy(desc(auditLog.createdAt))
    .limit(limit);
}

/** How long something has waited, in Thai ("2 วัน 4 ชม."). */
export function waited(since: Date, now = Date.now()): string {
  const mins = Math.max(0, Math.floor((now - since.getTime()) / 60000));
  if (mins < 60) return `${mins} นาที`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} ชม.`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} วัน ${h % 24} ชม.` : `${d} วัน`;
}
