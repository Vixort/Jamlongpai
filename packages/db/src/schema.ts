/**
 * The database tables (PostgreSQL + PostGIS). Plain Postgres on purpose, so the same migrations run
 * on the local Docker database now and on a hosted one (Supabase or any Postgres) later.
 * Change a table here, then `pnpm --filter @jamlongpai/db generate` writes the migration.
 */
import { sql } from 'drizzle-orm';
import { date, geometry, index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

/** user = anyone who signed up; moderator = our team and volunteers from other agencies who check reports; agency = API access (later). */
export const userRole = pgEnum('user_role', ['user', 'moderator', 'admin', 'agency']);
export const hazardType = pgEnum('hazard_type', [
  'flood',
  'fire',
  'wildfire',
  'quake',
  'pm25',
  'landslide',
  'tsunami',
  'accident',
]);
export const newsStatus = pgEnum('news_status', ['draft', 'published', 'hidden']);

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
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index('hazard_events_hazard_idx').on(t.hazard), index('hazard_events_geom_idx').using('gist', t.geom)],
);

/** News and notices, readable without signing in. Written by admins (an editor comes with N1). */
export const news = pgTable(
  'news',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** URL name: /news/<slug>. */
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    /** One or two sentences, shown in cards. */
    summary: text('summary').notNull(),
    /** Plain paragraphs separated by blank lines. */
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

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type HazardEvent = typeof hazardEvents.$inferSelect;
export type News = typeof news.$inferSelect;
