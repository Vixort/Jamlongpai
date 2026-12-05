/** Applies every migration in ../migrations that the database has not run yet. */
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { databaseUrl } from './env';

const client = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
try {
  await migrate(drizzle(client), { migrationsFolder: new URL('../migrations', import.meta.url).pathname });
  console.log('migrations applied');
} finally {
  await client.end();
}
