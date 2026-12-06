'use client';

import { useEffect, useRef, useState } from 'react';
import type { Hl } from './_game/highlight';
import type { ReelOpts } from './_game/reel';
import { sound } from './_game/sound';

export type Freeze = NonNullable<ReelOpts['freeze']>;

/** The page's display font, for words drawn on a canvas. */
export function displayFont() {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-heading').trim();
  return v ? `${v}, sans-serif` : 'sans-serif';
}

/**
 * The 3D highlight on the big screen. three.js is only loaded here, after the round, so the game
 * itself stays light. Calls `onDone` at the end, or when the host skips it.
 */
export function HighlightReel({ hl, freeze, onDone }: { hl: Hl; freeze?: Freeze; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    let raf = 0;
    let gone = false;
    let reel: import('./_game/reel').Reel | null = null;
    import('./_game/reel')
      .then(({ Reel, REEL_SECONDS, FREEZE }) => {
        if (gone || !box.current) return;
        reel = new Reel(hl, { width: 1280, height: 720, font: displayFont(), freeze });
        const cv = reel.canvas;
        cv.className = 'h-full w-full object-cover';
        cv.setAttribute('role', 'img');
        cv.setAttribute('aria-label', `ไฮไลต์: ${hl.name} โยนคุณยายขึ้นรถกู้ภัย`);
        box.current.appendChild(cv);
        const cues: [number, Parameters<typeof sound>[0]][] = [
          [0.05, 'hit'],
          [FREEZE + 1.15, 'throw'],
          [5.5, 'save'],
          [6.2, 'win'],
        ];
        const start = performance.now();
        const frame = (now: number) => {
          const t = (now - start) / 1000;
          reel?.draw(Math.min(t, REEL_SECONDS));
          while (cues.length && t >= (cues[0] as [number, string])[0]) sound((cues.shift() as [number, 'win'])[1]);
          if (t >= REEL_SECONDS) {
            done.current();
            return;
          }
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      })
      .catch(() => {
        setFailed(true);
        done.current();
      });
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      reel?.canvas.remove();
      reel?.dispose();
    };
  }, [hl, freeze]);

  return (
    <div className="relative h-full w-full bg-ink">
      <div ref={box} className="absolute inset-0" />
      {!failed && (
        <button
          type="button"
          onClick={() => done.current()}
          className="absolute right-6 bottom-6 cursor-pointer rounded-xl border-[3px] border-[#fbf8f2] bg-ink/70 px-4 py-2 font-display text-lg font-bold text-[#fbf8f2]"
        >
          ข้ามไปดูผล
        </button>
      )}
    </div>
  );
}
