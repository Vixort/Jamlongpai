import { useEffect, useRef, useState } from 'react';
import { useGSAP } from './gsap';
import { canType, createTyper, type Typer } from './typer';

/**
 * Text that types itself in, and is deleted and typed again when `id` changes. Put `root` on the element that
 * holds it and render `shown`, which stays on the old value until that has been deleted.
 * Changes in quick succession (a held arrow key) skip the animation.
 * With `inView`, text below the first screen waits until it is scrolled to, and text already visible is left as is.
 */
export function useTyped<T, E extends HTMLElement>(value: T, id: string | undefined, inView = false) {
  const root = useRef<E>(null);
  const typer = useRef<Typer | null>(null);
  const [state, setState] = useState({ value, id, typed: true, first: true });
  const asked = useRef({ id, at: 0 });
  const erasing = useRef(false);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      el.removeAttribute('data-hold');
      if (!canType()) return;
      const t = createTyper(el);
      typer.current = t;
      let seen: IntersectionObserver | undefined;
      const wait = inView && state.first;
      if (state.typed && !wait) t.type();
      else if (wait && el.getBoundingClientRect().top > window.innerHeight) {
        t.hide();
        seen = new IntersectionObserver(
          ([e]) => {
            if (!e?.isIntersecting) return;
            seen?.disconnect();
            t.type();
          },
          { rootMargin: '0px 0px -8% 0px' },
        );
        seen.observe(el);
      }
      return () => {
        seen?.disconnect();
        t.stop();
        typer.current = null;
      };
    },
    { dependencies: [state], revertOnUpdate: true },
  );

  useEffect(() => {
    if (asked.current.id === id) return;
    const now = performance.now();
    const quick = erasing.current || now - asked.current.at < 350;
    asked.current = { id, at: now };
    const swap = () => {
      erasing.current = false;
      setState({ value, id, typed: !quick, first: false });
    };
    if (quick || !typer.current) swap();
    else {
      erasing.current = true;
      typer.current.erase(swap);
    }
  }, [id, value]);

  return { root, shown: state.id === id ? value : state.value };
}
