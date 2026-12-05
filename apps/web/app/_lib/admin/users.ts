import 'server-only';
import { auditLog, getDb, reportReviews, riskReports, users } from '@jamlongpai/db';
import { and, count, desc, eq, gt, ilike, inArray, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Category } from '../reports/labels';

export const USER_FILTERS = {
  all: 'ทั้งหมด',
  staff: 'ทีมและผู้ตรวจ',
  warned: 'มีคำเตือน',
  suspended: 'ถูกพัก',
} as const;
export type UserFilter = keyof typeof USER_FILTERS;
export const USER_FILTER_IDS = Object.keys(USER_FILTERS) as UserFilter[];

const USERS_PER_PAGE = 50;
const filters = () => ({
  all: undefined,
  staff: inArray(users.role, ['moderator', 'editor', 'admin', 'agency']),
  warned: gt(users.strikes, 0),
  suspended: gt(users.suspendedUntil, new Date()),
});

export async function userCounts() {
  const f = filters();
  const n = (id: UserFilter) => getDb().$count(users, f[id]);
  const [all, staff, warned, suspended] = await Promise.all([n('all'), n('staff'), n('warned'), n('suspended')]);
  return { all, staff, warned, suspended } satisfies Record<UserFilter, number>;
}

/** People and how their reports turned out. The email is searched but never sent to the page. */
export async function listUsers(filter: UserFilter, search: string, page: number) {
  const db = getDb();
  const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  const found = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      strikes: users.strikes,
      suspendedUntil: users.suspendedUntil,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(
      and(
        filters()[filter],
        search
          ? or(
              ilike(users.username, like),
              ilike(users.displayName, like),
              eq(sql`lower(${users.email})`, search.toLowerCase()),
            )
          : undefined,
      ),
    )
    .orderBy(desc(users.createdAt), users.id)
    .limit(USERS_PER_PAGE + 1)
    .offset((page - 1) * USERS_PER_PAGE);
  const rows = found.slice(0, USERS_PER_PAGE);
  const ids = rows.map((u) => u.id);
  const [sent, checked] = ids.length
    ? await Promise.all([
        db
          .select({ userId: riskReports.userId, status: riskReports.status, n: count() })
          .from(riskReports)
          .where(inArray(riskReports.userId, ids))
          .groupBy(riskReports.userId, riskReports.status),
        db
          .select({ userId: reportReviews.reviewerId, n: count() })
          .from(reportReviews)
          .where(inArray(reportReviews.reviewerId, ids))
          .groupBy(reportReviews.reviewerId),
      ])
    : [[], []];
  return {
    more: found.length > USERS_PER_PAGE,
    rows: rows.map((u) => {
      const mine = sent.filter((s) => s.userId === u.id);
      const sum = (...st: string[]) =>
        mine.filter((s) => !st.length || st.includes(s.status)).reduce((a, s) => a + s.n, 0);
      return {
        ...u,
        reports: sum(),
        good: sum('verified', 'forwarded', 'resolved'),
        rejected: sum('rejected'),
        spam: sum('spam'),
        checked: checked.find((c) => c.userId === u.id)?.n ?? 0,
      };
    }),
  };
}

export async function userDetail(id: string) {
  const db = getDb();
  const reviewer = alias(users, 'reviewer');
  const [[user], reports, log] = await Promise.all([
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        role: users.role,
        reviewCategories: users.reviewCategories,
        strikes: users.strikes,
        suspendedUntil: users.suspendedUntil,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, id)),
    db
      .select({
        id: riskReports.id,
        category: riskReports.category,
        status: riskReports.status,
        detail: riskReports.detail,
        note: riskReports.moderatorNote,
        createdAt: riskReports.createdAt,
        reviewedAt: riskReports.reviewedAt,
        reviewer: reviewer.username,
      })
      .from(riskReports)
      .leftJoin(reviewer, eq(reviewer.id, riskReports.reviewedBy))
      .where(eq(riskReports.userId, id))
      .orderBy(desc(riskReports.createdAt))
      .limit(50),
    db
      .select({ id: auditLog.id, summary: auditLog.summary, createdAt: auditLog.createdAt, actor: users.username })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.actorId))
      .where(and(eq(auditLog.targetType, 'user'), eq(auditLog.targetId, id)))
      .orderBy(desc(auditLog.createdAt))
      .limit(8),
  ]);
  return user ? { ...user, reviewCategories: (user.reviewCategories ?? []) as Category[], reports, log } : null;
}
