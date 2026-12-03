import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { PHOTO_MAX_BYTES } from './labels';

/**
 * Report photos live outside `public/`, so only the photo route (reporter and moderators) can serve
 * them. Every photo is decoded and re-encoded here, which drops EXIF (GPS position, camera, time)
 * whatever the browser sent; the browser also shrinks it first so phones upload less.
 */
const DIR = process.env.REPORT_PHOTO_DIR ?? join(process.cwd(), 'storage', 'report-photos');
const NAME = /^[0-9a-f-]{36}\.webp$/;

export class PhotoError extends Error {}

/** Checks, cleans and stores an uploaded photo; returns its file name. */
export async function savePhoto(file: File): Promise<string> {
  if (file.size > PHOTO_MAX_BYTES) throw new PhotoError('รูปใหญ่เกิน 5 MB');
  const input = Buffer.from(await file.arrayBuffer());
  let out: Buffer;
  try {
    const img = sharp(input, { limitInputPixels: 40_000_000, failOn: 'error' });
    const meta = await img.metadata();
    if (!meta.format || !['jpeg', 'png', 'webp'].includes(meta.format))
      throw new PhotoError('รองรับเฉพาะรูป JPG, PNG หรือ WebP');
    out = await img
      .rotate() // apply the camera's orientation before the EXIF that holds it is dropped
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer(); // no withMetadata(): nothing from the original file is kept
  } catch (err) {
    if (err instanceof PhotoError) throw err;
    throw new PhotoError('เปิดรูปนี้ไม่ได้ ลองรูปอื่น');
  }
  const name = `${randomUUID()}.webp`;
  await mkdir(DIR, { recursive: true });
  await writeFile(join(DIR, name), out, { mode: 0o600 });
  return name;
}

export async function readPhoto(name: string): Promise<Buffer | null> {
  if (!NAME.test(name)) return null;
  try {
    return await readFile(join(DIR, name));
  } catch {
    return null;
  }
}

export async function deletePhoto(name: string | null | undefined) {
  if (!name || !NAME.test(name)) return;
  await rm(join(DIR, name), { force: true });
}
