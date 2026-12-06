/**
 * The database tables (PostgreSQL + PostGIS). Plain Postgres on purpose, so the same migrations run
 * on the local Docker database now and on a hosted one (Supabase or any Postgres) later.
 * Change a table here, then `pnpm --filter @jamlongpai/db generate` writes the migration.
 */
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  date,
  geometry,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { EventDetails } from './events';

/**
 * user = anyone who signed up; moderator = our team and volunteers from other agencies who check
 * reports; editor = writes the news; agency = API access (later).
 */
export const userRole = pgEnum('user_role', ['user', 'moderator', 'admin', 'agency', 'editor']);
export const hazardType = pgEnum('hazard_type', [
  'flood',
  'fire',
  'wildfire',
  'quake',
  'pm25',
  'landslide',
  'tsunami',
  'accident',
  'storm',
]);
export const newsStatus = pgEnum('news_status', ['draft', 'published', 'hidden']);
/** What a citizen saw (N1). Labels in Thai live in apps/web/app/_lib/reports/labels.ts. */
export const reportCategory = pgEnum('report_category', [
  'flood_repeat',
  'drain_blocked',
  'road_damage',
  'low_wire',
  'dark_spot',
  'other',
]);
/**
 * pending → verified → forwarded → resolved; needs_info waits for the reporter; rejected = "no problem
 * found" (honest mistake); spam = false or abusive report (gives the reporter a strike); merged = the
 * same thing as an earlier report (`merged_into`), which carries on for both.
 */
export const reportStatus = pgEnum('report_status', [
  'pending',
  'verified',
  'forwarded',
  'resolved',
  'rejected',
  'needs_info',
  'spam',
  'merged',
]);

const created = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updated = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Shown publicly instead of the real name; 3–24 of a–z, 0–9, _ (checked in the app). */
    username: text('username').notNull(),
    email: text('email').notNull(),
    /** scrypt hash (see apps/web/app/_lib/auth/password.ts); null for an account that only signs in with Google or ThaiID. */
    passwordHash: text('password_hash'),
    displayName: text('display_name'),
    role: userRole('role').notNull().default('user'),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    /** When the user accepted the privacy policy and terms (PDPA consent record). */
    termsAcceptedAt: timestamp('terms_accepted_at', { withTimezone: true }).notNull(),
    /** False or abusive reports marked by moderators; three in a row suspend reporting (see admin-plan.md). */
    strikes: integer('strikes').notNull().default(0),
    /** No new reports or confirmations until then. */
    suspendedUntil: timestamp('suspended_until', { withTimezone: true }),
    /** A moderator who only checks these report categories (a volunteer from an agency); null = all. */
    reviewCategories: jsonb('review_categories').$type<string[]>(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    // Case-insensitive: "Somchai" and "somchai" are the same person.
    uniqueIndex('users_username_lower_idx').on(sql`lower(${t.username})`),
    uniqueIndex('users_email_lower_idx').on(sql`lower(${t.email})`),
  ],
);

/** A signed-in browser. `id` is the SHA-256 of the cookie's token, so a leaked table can't sign anyone in. */
export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** Browser and OS only, for the "signed-in devices" list; no IP address is kept. */
    userAgent: text('user_agent'),
    createdAt: created(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

/** Outside sign-in methods linked to an account: Google now-ish, ThaiID (DOPA) later. */
export const authIdentities = pgTable(
  'auth_identities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider', { enum: ['google', 'thaid'] }).notNull(),
    /** The provider's stable id for the person (OIDC `sub`). */
    subject: text('subject').notNull(),
    createdAt: created(),
  },
  (t) => [uniqueIndex('auth_identities_provider_subject_idx').on(t.provider, t.subject)],
);

/** Real disasters, each with its source. The home page timeline, /history and the news photo strip. */
export const hazardEvents = pgTable(
  'hazard_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** URL name: /history/<slug>. */
    slug: text('slug').notNull().unique(),
    hazard: hazardType('hazard').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    /** As shown: "2554", or "ทุกปี" for a recurring hazard. */
    yearLabel: text('year_label').notNull(),
    startedOn: date('started_on'),
    endedOn: date('ended_on'),
    placeName: text('place_name'),
    /** WGS84 point or area; optional until the history map (P4). */
    geom: geometry('geom', { type: 'point', mode: 'xy', srid: 4326 }),
    imageUrl: text('image_url'),
    /** Photographer and licence; required whenever there is an image. */
    imageCredit: text('image_credit'),
    sourceName: text('source_name').notNull(),
    sourceUrl: text('source_url'),
    /** Figures, what to do, photo and every source. /history lists only events that have this. */
    details: jsonb('details').$type<EventDetails>(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index('hazard_events_hazard_idx').on(t.hazard), index('hazard_events_geom_idx').using('gist', t.geom)],
);

/** News and notices, readable without signing in. Written at /admin/news. */
export const news = pgTable(
  'news',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** URL name: /news/<slug>. */
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    /** One or two sentences, shown in cards. */
    summary: text('summary').notNull(),
    /** In the small markup of apps/web/app/_lib/article.ts. */
    body: text('body').notNull(),
    hazard: hazardType('hazard'),
    coverUrl: text('cover_url'),
    coverCredit: text('cover_credit'),
    sourceName: text('source_name'),
    sourceUrl: text('source_url'),
    status: newsStatus('status').notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index('news_published_idx').on(t.status, t.publishedAt)],
);

/**
 * A risk point reported by a signed-in citizen (N1). Others see it on the map only once a moderator
 * has verified it, and never with the reporter's name. The photo is kept outside `public/` and shown
 * only to the reporter and moderators. Deleting the account deletes the reports (and the app deletes
 * the photo files).
 */
export const riskReports = pgTable(
  'risk_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    category: reportCategory('category').notNull(),
    detail: text('detail').notNull(),
    /** Rough water depth in cm, for flood reports only. */
    depthCm: integer('depth_cm'),
    /** When the reporter saw it (not when they sent the report). */
    observedAt: timestamp('observed_at', { withTimezone: true }).notNull(),
    geom: geometry('geom', { type: 'point', mode: 'xy', srid: 4326 }).notNull(),
    /** File name in the upload folder (see apps/web/app/_lib/reports/photos.ts); EXIF already removed. */
    photo: text('photo'),
    /** What the photo looks like, as 64 bits (0/1 characters), to spot the same picture sent twice. */
    photoHash: text('photo_hash'),
    status: reportStatus('status').notNull().default('pending'),
    /** From the moderator, shown to the reporter. */
    moderatorNote: text('moderator_note'),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    /** How many other people pressed "เจอเหมือนกัน" (kept in step with report_confirms). */
    confirmCount: integer('confirm_count').notNull().default(0),
    /** Moderators only; the reporter never sees it. */
    internalNote: text('internal_note'),
    /** From a new account, or one sending unusually many: two different moderators must verify it. */
    needsTwoReviews: boolean('needs_two_reviews').notNull().default(false),
    /** The report this one was merged into (status = merged). */
    mergedInto: uuid('merged_into').references((): AnyPgColumn => riskReports.id, { onDelete: 'set null' }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    index('risk_reports_geom_idx').using('gist', t.geom),
    index('risk_reports_status_idx').on(t.status, t.createdAt),
    index('risk_reports_user_idx').on(t.userId, t.createdAt),
  ],
);

/** "เจอเหมือนกัน": one per person per report, so the count can't be pumped. */
export const reportConfirms = pgTable(
  'report_confirms',
  {
    reportId: uuid('report_id')
      .notNull()
      .references(() => riskReports.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.reportId, t.userId] })],
);

/** Each moderator's decision on a report, with the checklist they ticked (for the two-reviewer rule and the audit). */
export const reportReviews = pgTable(
  'report_reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reportId: uuid('report_id')
      .notNull()
      .references(() => riskReports.id, { onDelete: 'cascade' }),
    reviewerId: uuid('reviewer_id').references(() => users.id, { onDelete: 'set null' }),
    decision: reportStatus('decision').notNull(),
    /** Ids of the checklist items ticked (see apps/web/app/_lib/reports/labels.ts). */
    checklist: jsonb('checklist').$type<string[]>().notNull().default([]),
    createdAt: created(),
  },
  (t) => [index('report_reviews_report_idx').on(t.reportId, t.createdAt)],
);

/** Who takes care of which kind of problem. Never deleted, only switched off, so past forwards keep their name. */
export const agencies = pgTable('agencies', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().unique(),
  /** How the team reaches them, e.g. "โทร 1130". */
  contact: text('contact').notNull(),
  /** Report categories they look after; used to suggest them when forwarding. */
  categories: jsonb('categories').$type<string[]>().notNull().default([]),
  active: boolean('active').notNull().default(true),
  createdAt: created(),
  updatedAt: updated(),
});

/** A report passed on to an agency: by whom, how and when. The team sends it; this is the record. */
export const reportForwards = pgTable(
  'report_forwards',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reportId: uuid('report_id')
      .notNull()
      .references(() => riskReports.id, { onDelete: 'cascade' }),
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id),
    channel: text('channel', { enum: ['traffy', 'phone', 'email', 'letter'] }).notNull(),
    /** The agency's own case number, for following up. */
    reference: text('reference'),
    sentBy: uuid('sent_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: created(),
  },
  (t) => [index('report_forwards_report_idx').on(t.reportId, t.createdAt)],
);

/**
 * Who did what in the admin pages, kept for good: report decisions, strikes, suspensions, role
 * changes, news publishing. Rows are only ever added.
 */
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    /** e.g. report.verified, report.spam, user.suspended, news.published */
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id'),
    /** A short human-readable line, in Thai. */
    summary: text('summary').notNull(),
    createdAt: created(),
  },
  (t) => [index('audit_log_created_idx').on(t.createdAt)],
);

/** One player's line in a finished round of a party game. Players join with a room code, not an account. */
export interface RoundPlayer {
  place: number;
  name: string;
  score: number;
  color: string;
  bot: boolean;
  survived: boolean;
  /** The game's own counters, e.g. elders saved, pranks, slips. */
  stats: Record<string, number>;
}

/** Rounds of the multiplayer games on a big screen (น้ำมา! first), saved by the host's account. */
export const gameRounds = pgTable(
  'game_rounds',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Which game, e.g. flood. */
    game: text('game').notNull(),
    hostId: uuid('host_id').references(() => users.id, { onDelete: 'set null' }),
    /** People on phones; bots and the keyboard seat are counted apart. */
    people: integer('people').notNull(),
    bots: integer('bots').notNull(),
    seconds: integer('seconds').notNull(),
    results: jsonb('results').$type<RoundPlayer[]>().notNull(),
    /** Name of the player whose save was shown as the highlight. */
    highlight: text('highlight'),
    createdAt: created(),
  },
  (t) => [index('game_rounds_game_idx').on(t.game, t.createdAt), index('game_rounds_host_idx').on(t.hostId)],
);

/** Stamps from finishing games and drills. Only signed-in people collect them; one row per stamp. */
export const userStamps = pgTable(
  'user_stamps',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The game's or drill's id, e.g. rumor or home-dindaeng. */
    stampId: text('stamp_id').notNull(),
    /** The day it was first earned, Bangkok time. */
    earnedOn: date('earned_on').notNull(),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.stampId] })],
);

export type GameRound = typeof gameRounds.$inferSelect;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type HazardEvent = typeof hazardEvents.$inferSelect;
export type News = typeof news.$inferSelect;
export type RiskReport = typeof riskReports.$inferSelect;
