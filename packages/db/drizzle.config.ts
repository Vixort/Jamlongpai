import { defineConfig } from 'drizzle-kit';
import { databaseUrl } from './src/env';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './migrations',
  // Only `studio` and `push` connect; `generate` reads the schema file alone.
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      (() => {
        try {
          return databaseUrl();
        } catch {
          return 'postgres://localhost/unset';
        }
      })(),
  },
  strict: true,
});
