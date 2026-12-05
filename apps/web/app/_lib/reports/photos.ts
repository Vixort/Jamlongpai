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

/** Checks an uploaded picture and re-encodes it as WebP without any of the original's metadata. */
export async function cleanPhoto(file: File, maxSide = 1600): Promise<Buffer> {
  if (file.size > PHOTO_MAX_BYTES) throw new PhotoError('รูปใหญ่เกิน 5 MB');
  const input = Buffer.from(await file.arrayBuffer());
  try {
    const img = sharp(input, { limitInputPixels: 40_000_000, failOn: 'error' });
    const meta = await img.metadata();
    if (!meta.format || !['jpeg', 'png', 'webp'].includes(meta.format))
      throw new PhotoError('รองรับเฉพาะรูป JPG, PNG หรือ WebP');
    return await img
      .rotate() // apply the camera's orientation before the EXIF that holds it is dropped
      .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer(); // no withMetadata(): nothing from the original file is kept
  } catch (err) {
    if (err instanceof PhotoError) throw err;
    throw new PhotoError('เปิดรูปนี้ไม่ได้ ลองรูปอื่น');
  }
}

/**
 * What the picture looks like in 64 bits (a "difference hash"): each bit says whether a pixel of a
 * 9×8 grey thumbnail is brighter than the next. Resizing or re-saving the picture barely changes it.
 */
async function lookHash(image: Buffer): Promise<string> {
  const px = await sharp(image).removeAlpha().greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  let bits = '';
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) bits += (px[y * 9 + x] ?? 0) > (px[y * 9 + x + 1] ?? 0) ? 1 : 0;
  return bits;
}

/** Stores an uploaded photo; returns its file name and what it looks like. */
export async function savePhoto(file: File): Promise<{ name: string; hash: string }> {
  const out = await cleanPhoto(file);
  const name = `${randomUUID()}.webp`;
  await mkdir(DIR, { recursive: true });
  await writeFile(join(DIR, name), out, { mode: 0o600 });
  return { name, hash: await lookHash(out) };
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
