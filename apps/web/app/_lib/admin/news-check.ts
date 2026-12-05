import { plainText } from '../article';

/** What the editor sends and the publish check reads; shared by the form and the server. */
export interface NewsFields {
  title: string;
  slug: string;
  summary: string;
  body: string;
  hazard: string;
  coverUrl: string;
  coverCredit: string;
  sourceName: string;
  sourceUrl: string;
}
export const SUMMARY_MAX = 160;
export const SLUG = /^[a-z0-9-]{3,80}$/;
/** A cover uploaded in the editor (the library's photos live under /photos). */
export const UPLOADED = /^\/api\/news-cover\/([0-9a-f-]{36}\.webp)$/;

const isUrl = (s: string) => /^https?:\/\/\S+$/.test(s);

/** Everything a story needs before the public sees it. An uploaded cover names its author and its licence. */
export function newsChecks(n: NewsFields): { label: string; ok: boolean }[] {
  const summary = plainText(n.summary).trim().length;
  const [author, licence] = n.coverCredit.split(' · ').map((s) => s.trim());
  return [
    { label: 'มีหัวข้อ', ok: n.title.trim().length >= 5 },
    { label: `มีสรุป ไม่เกิน ${SUMMARY_MAX} ตัวอักษร`, ok: summary > 0 && summary <= SUMMARY_MAX },
    { label: 'มีเนื้อข่าว', ok: n.body.trim().length > 0 },
    { label: 'บอกที่มา', ok: Boolean(n.sourceName.trim()) && (!n.sourceUrl || isUrl(n.sourceUrl)) },
    {
      label: n.coverUrl ? 'รูปปกมีผู้ถ่ายและสัญญาอนุญาต' : 'ไม่มีรูปปก (เผยแพร่ได้)',
      ok: !n.coverUrl || (UPLOADED.test(n.coverUrl) ? Boolean(author && licence) : Boolean(author)),
    },
    { label: 'ที่อยู่หน้าเว็บใช้ a-z 0-9 และ -', ok: SLUG.test(n.slug) },
  ];
}
