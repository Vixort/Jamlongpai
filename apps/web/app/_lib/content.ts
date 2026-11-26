import 'server-only';
import { getDb, hazardEvents, news } from '@jamlongpai/db';
import { and, asc, desc, eq, lte } from 'drizzle-orm';
import { cache } from 'react';
import { events as fallbackEvents, type HazardEvent, toEvent } from '../_home/content';

/** How long a public page keeps its database content before rebuilding it (seconds). */
export const CONTENT_REVALIDATE = 300;

export interface NewsItem {
  slug: string;
  title: string;
  summary: string;
  /** Paragraphs, in order. */
  paragraphs: string[];
  hazard: string | null;
  coverUrl: string | null;
  coverCredit: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  publishedAt: Date;
}

// Public pages must still render when the database is down (or not started on a dev machine):
// news is then empty and the events fall back to the copy the seed came from.
async function orElse<T>(what: string, run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch (err) {
    console.error(`[content] could not read ${what}:`, err instanceof Error ? err.message : err);
    return fallback;
  }
}

const visible = () => and(eq(news.status, 'published'), lte(news.publishedAt, new Date()));

function toNews(r: typeof news.$inferSelect): NewsItem {
  return {
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    paragraphs: r.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean),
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

/** Real hazard events: recurring ones first ("ทุกปี" sorts after digits), then the most recent year. */
export const listEvents = cache(
  (): Promise<HazardEvent[]> =>
    orElse(
      'hazard events',
      async () => {
        const rows = await getDb()
          .select()
          .from(hazardEvents)
          .orderBy(desc(hazardEvents.yearLabel), asc(hazardEvents.title));
        return rows.length ? rows.map(toEvent) : fallbackEvents;
      },
      fallbackEvents,
    ),
);

const dateFmt = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' });
/** "26 พ.ย. 2569" */
export const thaiDate = (d: Date) => dateFmt.format(d);
