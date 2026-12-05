import { readCover } from '../../../_lib/admin/covers';

/** A cover picture uploaded in the news editor. The name is random and never reused, so it can be kept forever. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const file = await readCover((await params).name);
  if (!file) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
