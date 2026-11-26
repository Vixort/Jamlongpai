import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * The repo's `.env.local` holds DATABASE_URL for the app and the scripts alike. Found by walking up
 * from the working directory to the workspace root, because inside the Next.js bundle this file's own
 * location is not where it sits on disk.
 */
export function rootEnvFile(): string | null {
  let dir = process.cwd();
  for (;;) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) {
      const file = join(dir, '.env.local');
      return existsSync(file) ? file : null;
    }
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

export function databaseUrl(): string {
  if (!process.env.DATABASE_URL) {
    const file = rootEnvFile();
    if (file) process.loadEnvFile(file);
  }
  const url = process.env.DATABASE_URL;
  if (!url)
    throw new Error('DATABASE_URL is not set. Copy it from .env.example into .env.local (see docs/database.md).');
  return url;
}
