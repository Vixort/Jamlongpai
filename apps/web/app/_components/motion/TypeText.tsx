'use client';

import type { ReactNode } from 'react';
import { useTyped } from './useTyped';

/** A heading or line that types itself in, and retypes when its text changes. */
export function TypeText({
  as = 'h2',
  text,
  inView,
  ...rest
}: {
  as?: 'h1' | 'h2' | 'p' | 'span';
  text: string;
  /** Type when scrolled to, for text further down the page. */
  inView?: boolean;
  id?: string;
  className?: string;
}) {
  const { root, shown } = useTyped<string, HTMLHeadingElement>(text, text, inView);
  const Tag = as as 'h2';
  return (
    <Tag ref={root} data-type="" data-hold={inView ? undefined : ''} {...rest}>
      {shown}
    </Tag>
  );
}

/** Types every `data-type` inside it when the page opens, and fades in every `data-fade`. */
export function TypeGroup({ className, children }: { className?: string; children: ReactNode }) {
  const { root } = useTyped<null, HTMLDivElement>(null, undefined);
  return (
    <div ref={root} data-hold="" className={className}>
      {children}
    </div>
  );
}
