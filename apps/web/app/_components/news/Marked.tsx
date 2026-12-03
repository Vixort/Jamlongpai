import Link from 'next/link';
import type { Inline, MarkKind } from '../../_lib/article';

export const MARK_SWATCH: Record<MarkKind, string> = { k: '#FFDE8A', n: '#8FC0E8', d: '#8CCDB5' };

/** News text with its highlights and links. */
export function Marked({ inline }: { inline: Inline[] }) {
  return inline.map((i, at) => {
    const key = `${at}-${i.text.slice(0, 12)}`;
    if (i.t === 'mark')
      return (
        <mark key={key} id={i.id} data-kind={i.kind} className="jlp-mark">
          {i.text}
        </mark>
      );
    if (i.t === 'link')
      return i.href.startsWith('/') ? (
        <Link key={key} href={i.href} className="font-semibold text-primary">
          {i.text}
        </Link>
      ) : (
        <a key={key} href={i.href} target="_blank" rel="noopener noreferrer" className="text-primary">
          {i.text}
        </a>
      );
    return <span key={key}>{i.text}</span>;
  });
}
