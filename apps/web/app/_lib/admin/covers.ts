import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cleanPhoto } from '../reports/photos';
import { UPLOADED } from './news-check';

/** Covers uploaded in the news editor; served to everyone by /api/news-cover/<name>. */
const DIR = process.env.NEWS_COVER_DIR ?? join(process.cwd(), 'storage', 'news-covers');
const NAME = /^[0-9a-f-]{36}\.webp$/;

export async function saveCover(file: File): Promise<string> {
  const out = await cleanPhoto(file, 1920);
  const name = `${randomUUID()}.webp`;
  await mkdir(DIR, { recursive: true });
  await writeFile(join(DIR, name), out);
  return `/api/news-cover/${name}`;
}

export async function readCover(name: string): Promise<Buffer | null> {
  if (!NAME.test(name)) return null;
  return readFile(join(DIR, name)).catch(() => null);
}

/** Deletes the file behind a cover path; photos of the library are left alone. */
export async function deleteCover(url: string | null) {
  const name = url?.match(UPLOADED)?.[1];
  if (name) await rm(join(DIR, name), { force: true });
}
