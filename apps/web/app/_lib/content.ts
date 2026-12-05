import 'server-only';
import { getDb, hazardEvents, news } from '@jamlongpai/db';
import { EVENTS, type EventEntry } from '@jamlongpai/db/events';
import { and, desc, eq, lte } from 'drizzle-orm';
import { cache } from 'react';
import { type HazardEvent, look } from '../_home/content';
import { type Article, type Inline, parseArticle, parseInline, plainText } from './article';

/** How long a public page keeps its database content before rebuilding it (seconds). */
export const CONTENT_REVALIDATE = 300;

export interface NewsItem {
  slug: string;
  title: string;
  /** Without markup. */
  summary: string;
  /** The same summary with its highlights (see article.ts). */
  summaryMarked: Inline[];
  article: Article;
  hazard: string | null;
  coverUrl: string | null;
  coverCredit: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  publishedAt: Date;
}

// Public pages must still render when the database is down (or not started on a dev machine):
// news is then empty and the events fall back to the list the seed came from.
async function orElse<T>(what: string, run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch (err) {
    console.error(`[content] could not read ${what}:`, err instanceof Error ? err.message : err);
    return fallback;
  }
}

const visible = () => and(eq(news.status, 'published'), lte(news.publishedAt, new Date()));

/** A stored story as the pages show it, whatever its status (the editor previews drafts). */
export function toNews(r: typeof news.$inferSelect): NewsItem {
  return {
    slug: r.slug,
    title: r.title,
    summary: plainText(r.summary),
    summaryMarked: parseInline(r.summary),
    article: parseArticle(r.body),
    hazard: r.hazard,
    coverUrl: r.coverUrl,
    // A picture is shown only with its credit.
    coverCredit: r.coverCredit,
    sourceName: r.sourceName,
    sourceUrl: r.sourceUrl,
    publishedAt: r.publishedAt ?? r.createdAt,
  };
}

/** Published news, newest first. */
export const listNews = cache(
  (limit = 50): Promise<NewsItem[]> =>
    orElse('news', async () => {
      const rows = await getDb().select().from(news).where(visible()).orderBy(desc(news.publishedAt)).limit(limit);
      return rows.map(toNews);
    }, []),
);

/** One published news item, or null. */
export const getNews = cache(
  (slug: string): Promise<NewsItem | null> =>
    orElse(
      `news ${slug}`,
      async () => {
        const [row] = await getDb()
          .select()
          .from(news)
          .where(and(visible(), eq(news.slug, slug)))
          .limit(1);
        return row ? toNews(row) : null;
      },
      null,
    ),
);

/** Every real event of /history, newest first. */
export const listHistory = cache(
  (): Promise<EventEntry[]> =>
    orElse(
      'hazard events',
      async () => {
        const rows = await getDb().select().from(hazardEvents).orderBy(desc(hazardEvents.startedOn));
        const entries = rows.flatMap((r) =>
          r.details
            ? {
                ...r.details,
                slug: r.slug,
                hazard: r.hazard,
                year: r.yearLabel,
                startedOn: r.startedOn ?? '',
                place: r.placeName ?? '',
                title: r.title,
                summary: r.summary,
              }
            : [],
        );
        return entries.length ? entries : EVENTS;
      },
      EVENTS,
    ),
);

/** The few events the home page and the menu show. */
export const listFeaturedEvents = async (): Promise<HazardEvent[]> =>
  (await listHistory())
    .filter((e) => e.featured)
    .map((e) => ({
      slug: e.slug,
      hazard: e.hazard,
      ...look(e.hazard),
      year: e.year,
      title: e.title,
      desc: plainText(e.summary),
      source: e.sources.map(([name]) => name).join(', '),
    }));

const dateFmt = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' });
/** "26 พ.ย. 2569" */
export const thaiDate = (d: Date) => dateFmt.format(d);
