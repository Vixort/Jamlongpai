'use server';

import { randomBytes } from 'node:crypto';
import { getDb, hazardType, news } from '@jamlongpai/db';
import { and, eq, ne } from 'drizzle-orm';
import { revalidatePath, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '../auth/session';
import { NEWS_TAG } from '../content';
import { photoBySrc } from '../photos';
import { PhotoError } from '../reports/photos';
import { UUID } from '../reports/queries';
import { cleanText } from '../reports/text';
import { isEditor } from '../roles';
import { audit } from './audit';
import { deleteCover, saveCover } from './covers';
import { newsState } from './news';
import { type NewsFields, newsChecks, SLUG, UPLOADED } from './news-check';

export type NewsIntent = 'save' | 'publish' | 'schedule' | 'hide' | 'draft';
export interface NewsResult {
  error?: string;
  ok?: string;
  /** When the row was last written, for the next save's conflict check. */
  base?: number;
}

async function editor() {
  const me = await getCurrentUser();
  if (!me) redirect('/login?next=/admin/news');
  return isEditor(me.role) ? me : null;
}

function refreshPublic() {
  updateTag(NEWS_TAG);
  revalidatePath('/news');
  // "Read more" at the end of every story lists the newest ones.
  revalidatePath('/(site)/news/[slug]', 'page');
  revalidatePath('/menu');
  revalidatePath('/');
  revalidatePath('/admin', 'layout');
}

/** Starts a story, or goes back to the one its author opened earlier and never wrote in. */
export async function createNews() {
  const me = await editor();
  if (!me) redirect('/admin');
  const db = getDb();
  const [blank] = await db
    .select({ id: news.id })
    .from(news)
    .where(
      and(
        eq(news.status, 'draft'),
        eq(news.authorId, me.id),
        eq(news.title, ''),
        eq(news.body, ''),
        eq(news.summary, ''),
      ),
    )
    .limit(1);
  let id = blank?.id;
  if (!id) {
    const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }).replaceAll('-', '');
    const [row] = await db
      .insert(news)
      .values({
        slug: `news-${day}-${randomBytes(3).toString('hex')}`,
        title: '',
        summary: '',
        body: '',
        authorId: me.id,
      })
      .returning({ id: news.id });
    id = row?.id;
  }
  redirect(`/admin/news/${id}`);
}

const DONE: Record<NewsIntent, string> = {
  save: 'แก้ไขข่าว',
  publish: 'เผยแพร่ข่าว',
  schedule: 'ตั้งเวลาเผยแพร่ข่าว',
  hide: 'ซ่อนข่าว',
  draft: 'ยกเลิกการตั้งเวลาข่าว',
};

/**
 * Saves the editor's fields and, depending on `intent`, publishes, schedules, hides or unschedules.
 * Whatever the public can see (now or at its scheduled time) must pass every check in news-check.ts.
 * `base` is when the editor last saw the row: if someone else has saved since, nothing is overwritten.
 */
export async function saveNews(
  id: string,
  base: number,
  fields: NewsFields,
  intent: NewsIntent,
  at?: string,
): Promise<NewsResult> {
  const me = await editor();
  if (!me || !UUID.test(id)) return { error: 'เฉพาะผู้เขียนข่าว' };
  if (!Object.hasOwn(DONE, intent)) return { error: 'ลองโหลดหน้านี้ใหม่' };
  const coverUrl = cleanText(fields.coverUrl, 300);
  const photo = photoBySrc(coverUrl);
  const f: NewsFields = {
    title: cleanText(fields.title, 200).slice(0, 200),
    slug: cleanText(fields.slug, 80),
    summary: cleanText(fields.summary, 500).slice(0, 500),
    body: cleanText(fields.body, 50_000).slice(0, 50_000),
    hazard: (hazardType.enumValues as string[]).includes(fields.hazard) ? fields.hazard : '',
    coverUrl,
    // Our own photos always carry the credit their licence asks for.
    coverCredit: !coverUrl ? '' : photo ? `${photo.author} · ${photo.license}` : cleanText(fields.coverCredit, 200),
    sourceName: cleanText(fields.sourceName, 100),
    sourceUrl: cleanText(fields.sourceUrl, 500),
  };
  if (f.sourceUrl && !/^https?:\/\/\S+$/.test(f.sourceUrl)) return { error: 'ลิงก์ที่มาต้องขึ้นต้นด้วย https://' };
  if (!SLUG.test(f.slug)) return { error: 'ที่อยู่หน้าเว็บใช้ได้เฉพาะ a-z 0-9 และ - ยาว 3-80 ตัว' };

  let oldCover: string | null = null;
  let visible = false;
  const result = await getDb().transaction(async (tx): Promise<NewsResult> => {
    const [row] = await tx.select().from(news).where(eq(news.id, id)).for('update');
    if (!row) return { error: 'ไม่พบข่าวนี้ อาจถูกลบไปแล้ว' };
    if (row.updatedAt.getTime() !== base) return { error: 'มีคนอื่นแก้ข่าวนี้หลังจากที่คุณเปิด คัดลอกส่วนที่คุณเขียนไว้ แล้วโหลดหน้านี้ใหม่' };
    if (coverUrl && coverUrl !== row.coverUrl && !photo && !UPLOADED.test(coverUrl)) return { error: 'เลือกรูปปกใหม่' };
    const state = newsState(row);
    const now = new Date();
    // Once the public may have seen the address, links to it must keep working.
    const seen = row.publishedAt !== null && row.publishedAt <= now;
    if (seen) f.slug = row.slug;
    if (f.slug !== row.slug) {
      const [taken] = await tx
        .select({ id: news.id })
        .from(news)
        .where(and(eq(news.slug, f.slug), ne(news.id, id)));
      if (taken) return { error: 'มีข่าวอื่นใช้ที่อยู่หน้าเว็บนี้แล้ว' };
    }

    let { status, publishedAt } = row;
    if (intent === 'publish') {
      status = 'published';
      if (!seen) publishedAt = now;
    } else if (intent === 'schedule') {
      const time = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at ?? '') ? new Date(`${at}:00+07:00`) : null;
      if (!time || Number.isNaN(time.getTime()) || time <= now) return { error: 'เลือกเวลาในอนาคต' };
      if (seen) return { error: 'ข่าวนี้เผยแพร่ไปแล้ว ตั้งเวลาใหม่ไม่ได้' };
      status = 'published';
      publishedAt = time;
    } else if (intent === 'hide') {
      if (state !== 'published') return { error: 'ซ่อนได้เฉพาะข่าวที่เผยแพร่แล้ว' };
      status = 'hidden';
    } else if (intent === 'draft') {
      if (state !== 'scheduled') return { error: 'ข่าวนี้ไม่ได้ตั้งเวลาไว้แล้ว ลองโหลดหน้าใหม่' };
      status = 'draft';
      publishedAt = null;
    }
    const failed = newsChecks(f).filter((c) => !c.ok);
    if (status === 'published' && failed.length)
      return { error: `ยังเผยแพร่ไม่ได้: ${failed.map((c) => c.label).join(', ')}` };

    await tx
      .update(news)
      .set({
        ...f,
        hazard: (f.hazard || null) as typeof row.hazard,
        coverUrl: f.coverUrl || null,
        coverCredit: f.coverCredit || null,
        sourceName: f.sourceName || null,
        sourceUrl: f.sourceUrl || null,
        status,
        publishedAt,
        updatedAt: now,
      })
      .where(eq(news.id, id));
    visible = row.status === 'published' || status === 'published';
    if (row.coverUrl !== (f.coverUrl || null)) oldCover = row.coverUrl;
    // Drafts save themselves while someone types; only what the public sees is worth a line in the log.
    if (intent !== 'save' || status === 'published')
      await audit(tx, {
        actorId: me.id,
        action: `news.${intent}`,
        targetType: 'news',
        targetId: id,
        summary: `${DONE[intent]} “${f.title.slice(0, 80)}”`,
      });
    return { ok: intent === 'save' ? 'บันทึกแล้ว' : `${DONE[intent]}แล้ว`, base: now.getTime() };
  });
  if (result.ok) {
    await deleteCover(oldCover);
    if (visible) refreshPublic();
  }
  return result;
}

/** Deletes a draft. Anything the public has seen can only be hidden. */
export async function deleteDraft(id: string): Promise<NewsResult> {
  const me = await editor();
  if (!me || !UUID.test(id)) return { error: 'เฉพาะผู้เขียนข่าว' };
  const gone = await getDb().transaction(async (tx) => {
    const [row] = await tx
      .delete(news)
      .where(and(eq(news.id, id), eq(news.status, 'draft')))
      .returning({ title: news.title, coverUrl: news.coverUrl });
    if (row)
      await audit(tx, {
        actorId: me.id,
        action: 'news.deleted',
        targetType: 'news',
        summary: `ลบฉบับร่าง “${row.title.slice(0, 80) || 'ไม่มีหัวข้อ'}”`,
      });
    return row;
  });
  if (!gone) return { error: 'ลบได้เฉพาะฉบับร่าง' };
  await deleteCover(gone.coverUrl);
  revalidatePath('/admin', 'layout');
  redirect('/admin/news');
}

/** Stores an uploaded cover; it belongs to the story once the story is saved. */
export async function uploadCover(form: FormData): Promise<{ url?: string; error?: string }> {
  const me = await editor();
  if (!me) return { error: 'เฉพาะผู้เขียนข่าว' };
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return { error: 'เลือกรูปก่อน' };
  try {
    return { url: await saveCover(file) };
  } catch (err) {
    if (err instanceof PhotoError) return { error: err.message };
    throw err;
  }
}
