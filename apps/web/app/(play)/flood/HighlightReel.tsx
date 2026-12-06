'use client';

import { useEffect, useRef, useState } from 'react';
import type { Hl } from './_game/potg/pick';
import type { Stage, StageOpts } from './_game/potg/scenes';
import { sound } from './_game/sound';

export type Freeze = NonNullable<StageOpts['freeze']>;

/** The page's display font, for words drawn on a canvas. */
export function displayFont() {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-heading').trim();
  return v ? `${v}, sans-serif` : 'sans-serif';
}

/**
 * The Play of the Game on the big screen: the winner in one of four ready-made 3D scenes. three.js
 * is only loaded here, after the round, so the game itself stays light. Calls `onDone` at the end,
 * or when the host skips it.
 */
export function HighlightReel({ hl, freeze, onDone }: { hl: Hl; freeze?: Freeze; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    let raf = 0;
    let gone = false;
    let stage: Stage | null = null;
    import('./_game/potg/scenes')
      .then(({ makeStage }) => {
        if (gone || !box.current) return;
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        stage = makeStage(hl, { width: 1280, height: 720, font: displayFont(), freeze, calm });
        const cv = stage.canvas;
        cv.className = 'h-full w-full object-cover';
        cv.setAttribute('role', 'img');
        cv.setAttribute('aria-label', `ฉากเด็ดประจำเกม: ${hl.name} ช่วยคุณยายขึ้นรถกู้ภัย`);
        box.current.appendChild(cv);
        const cues = [...stage.cues].sort((a, b) => a[0] - b[0]);
        const end = stage.seconds;
        const start = performance.now();
        const frame = (now: number) => {
          const t = (now - start) / 1000;
          stage?.draw(Math.min(t, end));
          while (cues.length && t >= (cues[0] as (typeof cues)[number])[0])
            sound((cues.shift() as (typeof cues)[number])[1]);
          if (t >= end) {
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
      stage?.canvas.remove();
      stage?.dispose();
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
