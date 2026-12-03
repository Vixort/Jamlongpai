/**
 * The small markup a news body (and summary) is written in. Blocks are separated by blank lines:
 *
 *   ## หัวข้อ                       a heading
 *   - ข้อ / 1. ข้อ                  lists, one item per line
 *   ![quakeEvacuate, quakeUsar]     one or two pictures from photos.ts, credited automatically
 *   : เวลา = ราว 13.20 น.           facts for the side column, one per line
 *
 * In any text: ==ประเด็น==, ^^ตัวเลข^^, ++สิ่งที่ต้องทำ++ and [ลิงก์](/path). A highlight written as
 * ==ข้อความ|ป้ายสั้น== is also listed under "ประเด็นในเรื่องนี้". Plain paragraphs need no markup.
 */
export type MarkKind = 'k' | 'n' | 'd';
export type Inline =
  | { t: 'text'; text: string }
  | { t: 'mark'; kind: MarkKind; text: string; id?: string }
  | { t: 'link'; text: string; href: string };
export type Block =
  | { t: 'h'; inline: Inline[] }
  | { t: 'p'; inline: Inline[] }
  | { t: 'ol'; items: Inline[][] }
  | { t: 'ul'; items: Inline[][] }
  | { t: 'photos'; ids: string[] };
export interface Point {
  id: string;
  kind: MarkKind;
  label: string;
}
export interface Article {
  blocks: Block[];
  points: Point[];
  facts: { name: string; value: string }[];
  hasMarks: boolean;
}

const INLINE = /==(.+?)==|\^\^(.+?)\^\^|\+\+(.+?)\+\+|\[([^\]]+)\]\(([^)\s]+)\)/g;
const safeHref = (href: string) => /^(https?:\/\/|\/(?!\/))/.test(href);

export function parseInline(src: string, points: Point[] = []): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of src.matchAll(INLINE)) {
    if (m.index > at) out.push({ t: 'text', text: src.slice(at, m.index) });
    at = m.index + m[0].length;
    const [, k, n, d, linkText, href] = m;
    if (linkText !== undefined && href !== undefined) {
      out.push(safeHref(href) ? { t: 'link', text: linkText, href } : { t: 'text', text: linkText });
      continue;
    }
    const kind: MarkKind = k !== undefined ? 'k' : n !== undefined ? 'n' : 'd';
    const [text = '', label] = (k ?? n ?? d ?? '').split('|');
    const id = label ? `point-${points.length + 1}` : undefined;
    if (id && label) points.push({ id, kind, label: label.trim() });
    out.push({ t: 'mark', kind, text, id });
  }
  if (at < src.length) out.push({ t: 'text', text: src.slice(at) });
  return out;
}

/** The same text without any markup, for metadata and plain cards. */
export const plainText = (src: string) =>
  parseInline(src)
    .map((i) => i.text)
    .join('');

export function parseArticle(body: string): Article {
  const blocks: Block[] = [];
  const points: Point[] = [];
  const facts: Article['facts'] = [];
  for (const raw of body.split(/\n\s*\n/)) {
    const text = raw.trim();
    if (!text) continue;
    const lines = text.split('\n').map((l) => l.trim());
    const all = (re: RegExp) => lines.every((l) => re.test(l));
    const items = (re: RegExp) => lines.map((l) => parseInline(l.replace(re, ''), points));
    const pics = text.match(/^!\[([^\]]+)\]$/)?.[1];
    if (pics) blocks.push({ t: 'photos', ids: pics.split(',').map((s) => s.trim()) });
    else if (text.startsWith('## ')) blocks.push({ t: 'h', inline: parseInline(text.slice(3)) });
    else if (all(/^- /)) blocks.push({ t: 'ul', items: items(/^- /) });
    else if (all(/^\d+\. /)) blocks.push({ t: 'ol', items: items(/^\d+\. /) });
    else if (all(/^: .+ = /)) {
      for (const l of lines) {
        const [name = '', ...value] = l.slice(2).split(' = ');
        facts.push({ name, value: value.join(' = ') });
      }
    } else blocks.push({ t: 'p', inline: parseInline(text, points) });
  }
  const marked = (xs: Inline[]) => xs.some((i) => i.t === 'mark');
  const hasMarks = blocks.some((b) => ('inline' in b ? marked(b.inline) : 'items' in b ? b.items.some(marked) : false));
  return { blocks, points, facts, hasMarks };
}
