import 'server-only';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Where uploaded pictures are kept. With SUPABASE_SECRET_KEY set they go to a private Supabase
 * Storage bucket, because a hosted server's disk (Netlify) is wiped between requests. Without it,
 * to `storage/<bucket>` on this machine's disk, as in local development.
 * Both buckets are private: pictures are only ever served through our own routes.
 */
export type Bucket = 'report-photos' | 'news-covers';

const DIRS: Record<Bucket, string | undefined> = {
  'report-photos': process.env.REPORT_PHOTO_DIR,
  'news-covers': process.env.NEWS_COVER_DIR,
};

function supabase(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return url && key ? { url: url.replace(/\/$/, ''), key } : null;
}

const dir = (bucket: Bucket) => DIRS[bucket] ?? join(process.cwd(), 'storage', bucket);

/** `name` must already be checked by the caller (a UUID file name). */
export async function putFile(bucket: Bucket, name: string, data: Buffer, type = 'image/webp') {
  const sb = supabase();
  if (!sb) {
    await mkdir(dir(bucket), { recursive: true });
    await writeFile(join(dir(bucket), name), data, { mode: 0o600 });
    return;
  }
  const res = await fetch(`${sb.url}/storage/v1/object/${bucket}/${name}`, {
    method: 'POST',
    headers: { apikey: sb.key, 'content-type': type, 'cache-control': '31536000' },
    body: new Uint8Array(data),
  });
  if (!res.ok) throw new Error(`storage upload failed: ${res.status} ${await res.text()}`);
}

export async function getFile(bucket: Bucket, name: string): Promise<Buffer | null> {
  const sb = supabase();
  if (!sb) return readFile(join(dir(bucket), name)).catch(() => null);
  const res = await fetch(`${sb.url}/storage/v1/object/${bucket}/${name}`, {
    headers: { apikey: sb.key },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

export async function removeFile(bucket: Bucket, name: string) {
  const sb = supabase();
  if (!sb) {
    await rm(join(dir(bucket), name), { force: true });
    return;
  }
  const res = await fetch(`${sb.url}/storage/v1/object/${bucket}/${name}`, {
    method: 'DELETE',
    headers: { apikey: sb.key },
  });
  if (!res.ok && res.status !== 404) throw new Error(`storage delete failed: ${res.status}`);
}
