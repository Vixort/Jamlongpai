'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { EvacRush } from '../../_components/games/EvacRush';
import { GrandmaToss } from '../../_components/games/GrandmaToss';
import { RescueRally } from '../../_components/games/RescueRally';
import { PARTY_GAMES } from './games';
import type { GameId } from './room';

/** How long the poster stays up, so everyone in the room gets a look at it. */
export const SPLASH_MS = 5000;

const ART: Record<GameId, ReactNode> = {
  flood: <GrandmaToss className="block h-auto w-full" />,
  evac: <EvacRush className="block h-auto w-full" />,
  rally: <RescueRally className="block h-auto w-full" />,
};

/**
 * "กำลังเข้าเกม": the game's poster over everything for five seconds while the room connects underneath,
 * on the big screen when a room opens and on a phone when it joins. Then it fades away.
 */
export function Splash({ game }: { game: GameId }) {
  const [state, setState] = useState<'start' | 'run' | 'fade' | 'gone'>('start');
  useEffect(() => {
    // A timer, not a frame: a page in a background tab still starts the bar.
    const go = setTimeout(() => setState('run'), 30);
    const fade = setTimeout(() => setState('fade'), SPLASH_MS);
    const gone = setTimeout(() => setState('gone'), SPLASH_MS + 400);
    return () => {
      clearTimeout(go);
      clearTimeout(fade);
      clearTimeout(gone);
    };
  }, []);
  if (state === 'gone') return null;
  const g = PARTY_GAMES[game];
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-hz-flood p-4 text-white transition-opacity duration-400 md:p-10 ${state === 'fade' ? 'opacity-0' : 'opacity-100'}`}
    >
      <div className="flex w-full max-w-[1400px] flex-col items-center gap-5 landscape:md:flex-row landscape:md:gap-10">
        <div className="w-full overflow-hidden rounded-2xl border-4 border-ink shadow-[0_10px_0_#1d1b18] landscape:md:flex-[1.6]">
          {ART[game]}
        </div>
        <div className="flex w-full flex-col gap-3 landscape:md:flex-1">
          <span className="font-semibold text-white/85 md:text-lg">กำลังเข้าเกม…</span>
          <h1 className="font-bold font-display text-[56px] leading-none md:text-[88px]">{g.name}</h1>
          <p className="text-lg leading-relaxed md:text-2xl">{g.blurb}</p>
          <div className="mt-2 h-4 overflow-hidden rounded-full border-[3px] border-ink bg-white/25">
            <div
              className="h-full bg-[#f2c230] ease-linear"
              style={{
                width: state === 'start' ? '0%' : '100%',
                transitionProperty: 'width',
                transitionDuration: `${SPLASH_MS}ms`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
