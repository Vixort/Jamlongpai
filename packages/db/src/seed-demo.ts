/**
 * A demo account for trying the member pages on a local database: username `demo`.
 * The password lives in the repo's `.env.local` as DEMO_PASSWORD (gitignored). If it isn't there, a
 * random one is made and added to that file. Running again resets the account's password to it.
 * Local databases only: it refuses to run with NODE_ENV=production.
 */
import { randomBytes } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { databaseUrl, rootEnvFile } from './env';
import { hashPassword } from './password';
import { users } from './schema';

const USERNAME = 'demo';
const EMAIL = 'demo@jamlongpai.test';

if (process.env.NODE_ENV === 'production') throw new Error('seed:demo is for local databases only');

const url = databaseUrl(); // also loads .env.local
let password = process.env.DEMO_PASSWORD;
if (!password) {
  const file = rootEnvFile();
  if (!file) throw new Error('No .env.local found at the repo root (see docs/database.md)');
  password = randomBytes(12).toString('base64url');
  appendFileSync(
    file,
    `\n# Local demo account (pnpm db:seed:demo)\nDEMO_USERNAME=${USERNAME}\nDEMO_PASSWORD=${password}\n`,
  );
}

const client = postgres(url, { max: 1, prepare: false });
const db = drizzle(client);
try {
  const passwordHash = await hashPassword(password);
  const [found] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(sql`lower(${users.username})`, USERNAME));
  if (found) await db.update(users).set({ passwordHash }).where(eq(users.id, found.id));
  else
    await db.insert(users).values({
      username: USERNAME,
      email: EMAIL,
      passwordHash,
      displayName: 'บัญชีทดลอง',
      termsAcceptedAt: new Date(),
    });
  console.log(`demo account ready: username "${USERNAME}" (or ${EMAIL}); password is DEMO_PASSWORD in .env.local`);
} finally {
  await client.end();
}
