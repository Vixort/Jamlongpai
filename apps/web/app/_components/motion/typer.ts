import { gsap, MOTION } from './gsap';

/**
 * Typing and deleting text that is already on the page. The words never leave the document: the part not yet
 * typed is only painted transparent (`::highlight(untyped)`). So nothing moves around, links and marks keep
 * working, and a screen reader hears the sentence once.
 *
 * Inside the root, `data-type="<track>"` marks text to type. One track types its lines in turn, and tracks run
 * side by side. `data-fade` marks what fades in with them.
 */
export type Typer = ReturnType<typeof createTyper>;

export const canType = () => typeof Highlight === 'function' && 'highlights' in CSS && matchMedia(MOTION).matches;

function untyped() {
  let h = CSS.highlights.get('untyped');
  if (!h) {
    h = new Highlight();
    CSS.highlights.set('untyped', h);
  }
  return h;
}

// Whole Thai characters: a vowel or tone mark must appear together with its consonant.
const characters = new Intl.Segmenter('th', { granularity: 'grapheme' });

function createLine(el: HTMLElement) {
  const at: [Text, number][] = [];
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null)
    for (const { index } of characters.segment(n.data)) at.push([n, index]);

  const rest = document.createRange();
  const line = {
    el,
    length: at.length,
    /** How many characters are showing. */
    n: at.length,
    draw() {
      const next = at[Math.round(line.n)];
      if (!next) {
        line.clear();
        return;
      }
      rest.setStart(...next);
      rest.setEnd(el, el.childNodes.length);
      untyped().add(rest);
      el.dataset.typing = '';
    },
    clear() {
      untyped().delete(rest);
      delete el.dataset.typing;
    },
    /** Where the last typed character ends. */
    tip() {
      const last = at[Math.max(0, Math.round(line.n) - 1)];
      if (!last) return null;
      const r = document.createRange();
      r.setStart(...last);
      r.setEnd(last[0], Math.min(last[0].data.length, last[1] + 1));
      const box = r.getBoundingClientRect();
      return { x: line.n < 1 ? box.left : box.right, y: box.top, height: box.height };
    },
  };
  return line;
}

export function createTyper(root: HTMLElement) {
  const tracks = new Map<string, ReturnType<typeof createLine>[]>();
  for (const el of [root, ...root.querySelectorAll<HTMLElement>('[data-type]')]) {
    const track = el.dataset.type;
    if (track !== undefined) tracks.set(track, [...(tracks.get(track) ?? []), createLine(el)]);
  }
  const lines = [...tracks.values()].flat();
  const fades = root.querySelectorAll('[data-fade]');
  const carets: HTMLElement[] = [];
  let tl: gsap.core.Timeline | undefined;

  const reset = () => {
    tl?.kill();
    for (const c of carets.splice(0)) c.remove();
  };

  return {
    hide() {
      for (const l of lines) {
        l.n = 0;
        l.draw();
      }
      gsap.set(fades, { opacity: 0 });
    },
    type() {
      reset();
      this.hide();
      tl = gsap.timeline();
      tl.to(fades, { opacity: 1, duration: 0.5, stagger: 0.08, clearProps: 'opacity' }, 0.3);
      for (const track of tracks.values()) {
        const caret = document.createElement('i');
        caret.className = 'jlp-caret';
        caret.ariaHidden = 'true';
        document.body.append(caret);
        carets.push(caret);
        const run = gsap.timeline();
        for (const l of track)
          run.to(l, {
            n: l.length,
            duration: gsap.utils.clamp(0.25, 1.4, l.length * 0.02),
            ease: 'none',
            onStart: () => {
              caret.style.color = getComputedStyle(l.el).color;
            },
            onUpdate: () => {
              l.draw();
              const tip = l.tip();
              if (tip) gsap.set(caret, { x: tip.x + window.scrollX, y: tip.y + window.scrollY, height: tip.height });
            },
          });
        run.call(() => caret.remove(), undefined, '+=0.8');
        tl.add(run, 0);
      }
    },
    /** Delete what is showing, then call back. */
    erase(done: () => void) {
      reset();
      tl = gsap.timeline({ onComplete: done });
      tl.to(fades, { opacity: 0, duration: 0.2 }, 0);
      for (const l of lines) tl.to(l, { n: 0, duration: 0.28, ease: 'power1.in', onUpdate: l.draw }, 0);
    },
    /** Back to plain, fully visible text. */
    stop() {
      reset();
      for (const l of lines) l.clear();
      gsap.set(fades, { clearProps: 'opacity' });
    },
  };
}
