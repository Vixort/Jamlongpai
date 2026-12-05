'use client';

import { type ComponentProps, useRef } from 'react';
import { gsap, MOTION, useGSAP } from './gsap';

/** Its children rise into place one after another when scrolled to. What the first screen shows stays still. */
export function Reveal({
  as = 'div',
  replay,
  ...props
}: ComponentProps<'div'> & {
  as?: 'div' | 'ul' | 'ol' | 'dl';
  /** When this changes, the children rise in again. */
  replay?: string | null;
}) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    gsap.matchMedia().add(MOTION, () => {
      const waiting = [...(root.current?.children ?? [])].filter(
        (c) => c.getBoundingClientRect().top > window.innerHeight,
      );
      if (!waiting.length) return;
      // A row that scrolls sideways would start to scroll up and down too if its cards moved.
      const y = getComputedStyle(waiting[0]?.parentElement as Element).overflowX === 'visible' ? 28 : 0;
      gsap.set(waiting, { opacity: 0, y });
      const seen = new IntersectionObserver(
        (entries) => {
          const now = entries.filter((e) => e.isIntersecting).map((e) => e.target);
          if (!now.length) return;
          for (const el of now) seen.unobserve(el);
          gsap.to(now, {
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: 'power2.out',
            stagger: 0.08,
            clearProps: 'opacity,transform',
          });
        },
        { rootMargin: '0px 0px -5% 0px' },
      );
      for (const el of waiting) seen.observe(el);
      return () => seen.disconnect();
    });
  });
  const played = useRef(replay);
  useGSAP(
    () => {
      if (played.current === replay || !root.current || !matchMedia(MOTION).matches) return;
      played.current = replay;
      gsap.fromTo(
        root.current.children,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', stagger: 0.05, clearProps: 'opacity,transform' },
      );
    },
    { dependencies: [replay] },
  );
  const Tag = as as 'div';
  return <Tag ref={root} data-reveal="" {...props} />;
}
