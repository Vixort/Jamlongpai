import 'server-only';
import { getDb, news, users } from '@jamlongpai/db';
import { and, count, desc, eq, gt, ilike, lte, or } from 'drizzle-orm';

export const NEWS_TABS = {
  all: 'ทั้งหมด',
  draft: 'ฉบับร่าง',
  scheduled: 'ตั้งเวลา',
  published: 'เผยแพร่แล้ว',
  hidden: 'ซ่อน',
} as const;
export type NewsTab = keyof typeof NEWS_TABS;
export const NEWS_TAB_IDS = Object.keys(NEWS_TABS) as NewsTab[];
export type NewsState = Exclude<NewsTab, 'all'>;

/** "Scheduled" isn't stored: it is a published item whose time hasn't come. */
export const newsState = (n: { status: 'draft' | 'published' | 'hidden'; publishedAt: Date | null }): NewsState =>
  n.status === 'published' && n.publishedAt && n.publishedAt > new Date() ? 'scheduled' : n.status;

const where = (tab: NewsTab) =>
  ({
    all: undefined,
    draft: eq(news.status, 'draft'),
    hidden: eq(news.status, 'hidden'),
    scheduled: and(eq(news.status, 'published'), gt(news.publishedAt, new Date())),
    published: and(eq(news.status, 'published'), lte(news.publishedAt, new Date())),
  })[tab];

export async function newsCounts(): Promise<Record<NewsTab, number>> {
  const entries = await Promise.all(
    NEWS_TAB_IDS.map(async (t) => {
      const [row] = await getDb().select({ n: count() }).from(news).where(where(t));
      return [t, row?.n ?? 0] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<NewsTab, number>;
}

export async function listAllNews(tab: NewsTab, search: string) {
  const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  const rows = await getDb()
    .select({ n: news, author: users.username })
    .from(news)
    .leftJoin(users, eq(users.id, news.authorId))
    .where(
      and(
        where(tab),
        search ? or(ilike(news.title, like), ilike(news.summary, like), ilike(news.body, like)) : undefined,
      ),
    )
    .orderBy(desc(news.updatedAt))
    .limit(200);
  return rows.map(({ n, author }) => ({ ...n, author, state: newsState(n) }));
}

export async function newsForEdit(id: string) {
  const [row] = await getDb()
    .select({ n: news, author: users.username })
    .from(news)
    .leftJoin(users, eq(users.id, news.authorId))
    .where(eq(news.id, id));
  return row ? { ...row.n, author: row.author } : null;
}
