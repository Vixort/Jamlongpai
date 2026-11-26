import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { databaseUrl } from './env';
import * as schema from './schema';

export * from './schema';
export { schema };

export type Db = PostgresJsDatabase<typeof schema>;

// One pool per server process; kept on globalThis so dev hot-reload doesn't open a new one per edit.
const g = globalThis as unknown as { __jlpDb?: Db };

/** The app's database, connected on first use (server code only). */
export function getDb(): Db {
  if (!g.__jlpDb) {
    const client = postgres(databaseUrl(), { max: 10 });
    g.__jlpDb = drizzle(client, { schema });
  }
  return g.__jlpDb;
}
