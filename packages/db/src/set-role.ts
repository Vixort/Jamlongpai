/**
 * Gives an account a role: `pnpm db:role <username or email> <user|moderator|admin|agency>`.
 * Moderators check risk reports at /admin/reports. There is no screen for this yet (P14 users).
 */
import { eq, or, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { databaseUrl } from './env';
import { users } from './schema';

const ROLES = ['user', 'moderator', 'admin', 'agency'] as const;
const [who, role] = process.argv.slice(2);
if (!who || !ROLES.includes(role as (typeof ROLES)[number])) {
  console.error(`usage: pnpm db:role <username or email> <${ROLES.join('|')}>`);
  process.exit(1);
}
const client = postgres(databaseUrl(), { max: 1 });
try {
  const name = who.toLowerCase();
  const rows = await drizzle(client)
    .update(users)
    .set({ role: role as (typeof ROLES)[number] })
    .where(or(eq(sql`lower(${users.username})`, name), eq(sql`lower(${users.email})`, name)))
    .returning({ username: users.username });
  if (!rows.length) {
    console.error(`no account "${who}"`);
    process.exitCode = 1;
  } else console.log(`@${rows[0]?.username} is now ${role}`);
} finally {
  await client.end();
}
