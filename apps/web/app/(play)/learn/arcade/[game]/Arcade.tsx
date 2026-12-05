'use client';

import Link from 'next/link';
import { type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import type { StampArt } from '../../../../_components/games/Stamp';
import type { ArcadeGame, ArcadeId } from '../../../../_lib/games';
import { saveRecord, useRecords } from '../../../../_lib/records';
import { earnStamp } from '../../../../_lib/stamps';
import { Pen } from './games/pen';
import { Practice } from './games/practice';
import type { Ask, Btn, Hud, Lesson, Reply, Sim, Spot, View } from './games/sim';
import { play } from './games/sound';
import { Choice, Intro, Paused, Ready, Result } from './sheets';

type SimClass = new (level: number) => Sim;

/** Each game is its own download. */
const LOAD: Record<ArcadeId, () => Promise<SimClass>> = {
  rising: () => import('./games/rising').then((m) => m.Rising),
  beat: () => import('./games/beat').then((m) => m.Beat),
  smoke: () => import('./games/smoke').then((m) => m.Smoke),
  climb: () => import('./games/climb').then((m) => m.Climb),
  dustguard: () => import('./games/dustguard').then((m) => m.Dustguard),
};

/** How long the last scene stays before the score. */
const LINGER = 1100;

type Phase = 'intro' | 'play' | 'pause' | 'ready' | 'end';
interface Shown {
  score: number;
  hud: Hud;
  buttons: Btn[];
  spots: Spot[];
  ask: Ask | null;
  lesson: Lesson | null;
}

const ICONS = {
  close: 'M5 5l14 14M19 5L5 19',
  pause: 'M8 5v14M16 5v14',
  sound: 'M4 10v4h4l5 4V6L8 10zM17 9q2.500 3 0 6',
  mute: 'M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4',
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className="size-6"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.4}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={ICONS[name]} />
  </svg>
);
const ROUND =
  'grid size-12 flex-none cursor-pointer place-items-center rounded-full bg-surface text-ink hover:bg-white focus-visible:outline-white';
const SMALL = 'min-h-11 cursor-pointer rounded-xl px-4 font-bold text-[16px]';

/** The page around an arcade game: it runs the game's clock, shows the score and the questions, and keeps records. */
export function Arcade({ game, stamp }: { game: ArcadeGame; stamp: StampArt }) {
  const [Make, setMake] = useState<SimClass>();
  const [sim, setSim] = useState<Sim>();
  /** Set during the practice round. */
  const [coach, setCoach] = useState<Practice>();
  const [phase, setPhase] = useState<Phase>('intro');
  const [shown, setShown] = useState<Shown>();
  const [reply, setReply] = useState<Reply>();
  const [muted, setMuted] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const view = useRef<View>(undefined);
  const quiet = useRef(false);
  quiet.current = muted;
  /** Takes the taps and buttons. */
  const run = coach ?? sim;
  const taught = useRef(false);
  const played = useRecords(game.id).some(Boolean);

  useEffect(() => {
    let gone = false;
    LOAD[game.id]().then((C) => {
      if (gone) return;
      setMake(() => C);
      setSim(new C(0));
    });
    return () => {
      gone = true;
    };
  }, [game.id]);

  const start = useCallback(
    (level: number, practice = false) => {
      if (!Make) return;
      const next = new Make(practice ? 0 : level);
      next.sound = (s) => {
        if (!quiet.current) play(s);
      };
      if (!quiet.current) play('tap');
      if (practice) taught.current = true;
      setCoach(practice ? new Practice(next, level) : undefined);
      setReply(undefined);
      setSim(next);
      setPhase('play');
    },
    [Make],
  );

  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext('2d');
    if (!sim || !el || !c) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pen = new Pen(c, getComputedStyle(document.body).getPropertyValue('--font-heading') || 'sans-serif');
    let frame = 0;
    let last = performance.now();
    let key = '';
    let ended = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // A frame can be stamped just before `last`; time must not run backwards.
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      if (phase === 'play' || phase === 'end') (coach ?? sim).step(dt);
      else if (phase === 'intro') sim.clock += dt;

      const W = el.clientWidth;
      const H = el.clientHeight;
      const ratio = Math.min(2, devicePixelRatio);
      if (el.width !== Math.round(W * ratio) || el.height !== Math.round(H * ratio)) {
        el.width = Math.round(W * ratio);
        el.height = Math.round(H * ratio);
      }
      const head = top.current?.offsetHeight ?? 0;
      const room = H - head - (bottom.current?.offsetHeight ?? 0);
      sim.wide = W > room * 1.15;
      const safe = sim.safe();
      const s = Math.min(W / safe.w, room / safe.h);
      const v: View = {
        x: safe.x + safe.w / 2 - W / 2 / s,
        y: safe.y + safe.h / 2 - (head + room / 2) / s,
        w: W / s,
        h: H / s,
        s,
        wide: sim.wide,
        calm,
      };
      view.current = v;
      c.setTransform(ratio * s, 0, 0, ratio * s, -v.x * s * ratio, -v.y * s * ratio);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      sim.draw(pen, v);
      if (phase === 'play') coach?.draw(pen);

      const hud = sim.hud();
      if (bar.current) bar.current.style.transform = `scaleX(${Math.max(0, Math.min(1, hud.bar.fill))})`;
      const buttons = sim.buttons();
      const spots = sim.spots();
      const next = [
        sim.score,
        hud.note,
        hud.bar.value,
        sim.ask?.q,
        coach?.now?.text,
        ...buttons.map((b) => b.label + b.cls),
        ...spots.map((x) => x.id + x.label),
      ].join('|');
      if (next !== key) {
        key = next;
        setShown({ score: sim.score, hud, buttons, spots, ask: sim.ask, lesson: coach?.now ?? null });
      }
      if (coach?.done && phase === 'play') setPhase('ready');
      if (sim.end && phase === 'play') {
        ended ||= now;
        if (now - ended > LINGER) {
          if (sim.end.won) {
            saveRecord(game.id, sim.level, sim.score);
            earnStamp(game.id);
          }
          setPhase('end');
        }
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [sim, coach, phase, game.id]);

  const playing = phase === 'play' && !shown?.ask;

  useEffect(() => {
    if (!sim || !run || !playing) return;
    const find = (e: KeyboardEvent) => sim.buttons().find((b) => b.keys.includes(e.key));
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPhase('pause');
      const b = find(e);
      // A focused button already answers to Space and Enter.
      if (!b || e.repeat || (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter'))) return;
      e.preventDefault();
      run.press(b.id);
    };
    const up = (e: KeyboardEvent) => {
      const b = find(e);
      if (b) run.release(b.id);
    };
    const hide = () => {
      if (document.hidden) setPhase('pause');
    };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    document.addEventListener('visibilitychange', hide);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      document.removeEventListener('visibilitychange', hide);
      // A question or a pause lets go of everything that was held.
      for (const b of sim.buttons()) run.release(b.id);
      run.release('screen');
    };
  }, [sim, run, playing]);

  const touch = (e: PointerEvent) => {
    const v = view.current;
    if (!playing || !run || !v) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    run.tap(v.x + e.nativeEvent.offsetX / v.s, v.y + e.nativeEvent.offsetY / v.s);
  };

  const lesson = phase === 'play' ? shown?.lesson : null;
  let sheet: ReactNode = null;
  if (phase === 'intro')
    sheet = (
      <Intro
        game={game}
        ready={!!Make}
        onStart={(level) => start(level, !played && !taught.current)}
        onTeach={() => start(0, true)}
      />
    );
  else if (phase === 'pause')
    sheet = (
      <Paused
        onResume={() => setPhase('play')}
        onAgain={() => start(coach?.level ?? sim?.level ?? 0, !!coach)}
        onLevels={() => setPhase('intro')}
      />
    );
  else if (phase === 'ready' && coach)
    sheet = <Ready game={game} level={coach.level} onStart={start} onTeach={() => start(coach.level, true)} />;
  else if (phase === 'end' && sim?.end)
    sheet = (
      <Result game={game} stamp={stamp} sim={sim} end={sim.end} onStart={start} onLevels={() => setPhase('intro')} />
    );
  else if (shown?.ask && sim) {
    const { ask } = shown;
    sheet = (
      <Choice
        key={ask.q}
        ask={ask}
        reply={reply}
        onPick={(i) => setReply(ask.pick(i))}
        onNext={() => {
          sim.ask = null;
          ask.after?.();
          setReply(undefined);
        }}
      />
    );
  }

  return (
    <main
      id="main"
      className="fixed inset-0 touch-none select-none overflow-hidden bg-ink font-display text-white [-webkit-touch-callout:none]"
    >
      <h1 className="sr-only">{game.title}</h1>
      <canvas
        ref={canvas}
        className="absolute inset-0 size-full touch-none"
        onPointerDown={touch}
        onPointerUp={() => run?.release('screen')}
        onPointerCancel={() => run?.release('screen')}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div
        ref={top}
        inert={phase === 'play' && !!sheet}
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-1.5 px-3 pt-[max(10px,env(safe-area-inset-top))] pb-2 *:pointer-events-auto md:px-6"
      >
        <div className="flex items-center gap-2">
          <Link href="/learn" aria-label="ออกจากเกม กลับคลังเกม" className={ROUND}>
            <Icon name="close" />
          </Link>
          <div className="mr-auto min-w-0 flex-1 rounded-full bg-ink/75 px-4 py-1 md:max-w-[440px] [@media(max-height:480px)]:max-w-[270px]">
            <p className="flex items-baseline gap-3">
              <span className="font-bold text-[26px] tabular-nums leading-tight">
                {(shown?.score ?? 0).toLocaleString('th-TH')}
              </span>
              <span className="min-w-0 truncate font-semibold text-[#FFD98A] text-[15px] md:text-[17px]">
                {shown?.hud.note}
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
            className={`${ROUND} ${phase === 'play' ? 'max-md:hidden' : ''}`}
            onClick={() => setMuted(!muted)}
          >
            <Icon name={muted ? 'mute' : 'sound'} />
          </button>
          {phase === 'play' && (
            <button type="button" aria-label="หยุดเกมชั่วคราว" className={ROUND} onClick={() => setPhase('pause')}>
              <Icon name="pause" />
            </button>
          )}
        </div>
        {shown && phase !== 'intro' && (
          <div
            className={`relative mx-auto flex w-full max-w-[560px] justify-between overflow-hidden rounded-full bg-ink/75 px-4 py-0.5 font-semibold text-[15px] [@media(max-height:480px)]:absolute [@media(max-height:480px)]:top-5 [@media(max-height:480px)]:right-36 [@media(max-height:480px)]:left-[360px] [@media(max-height:480px)]:w-auto ${phase === 'end' ? 'invisible' : ''}`}
          >
            <div
              ref={bar}
              className="absolute inset-0 origin-left opacity-60"
              style={{ background: shown.hud.bar.color }}
            />
            <span className="relative">{shown.hud.bar.name}</span>
            <span className="relative tabular-nums">{shown.hud.bar.value}</span>
          </div>
        )}
        {coach && lesson && (
          <div className="absolute inset-x-3 top-full mx-auto flex max-w-[560px] flex-wrap items-center justify-end gap-x-3 gap-y-1 rounded-2xl bg-surface px-5 py-3 text-ink motion-safe:animate-[jlpin_.3s_ease-out] [@media(max-height:480px)]:py-1.5">
            <p role="status" className="min-w-[200px] flex-1 text-pretty font-bold text-[20px] leading-snug">
              {lesson.text}
            </p>
            {!lesson.id && (
              <button type="button" onClick={() => coach.press('')} className={`${SMALL} bg-[#FFB547]`}>
                ไปต่อ
              </button>
            )}
            <button type="button" onClick={() => start(coach.level)} className={`${SMALL} hover:bg-ink/10`}>
              ข้ามสอนเล่น
            </button>
          </div>
        )}
      </div>

      <div
        ref={bottom}
        inert={!!sheet}
        className="absolute inset-x-0 bottom-0 px-3 pb-[max(12px,env(safe-area-inset-bottom))] md:px-6"
      >
        {/* Things in the scene, for keyboards and screen readers. Each shows up when it has the focus. */}
        {phase === 'play' && (
          <ul className="absolute bottom-full left-3">
            {shown?.spots.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => run?.press(x.id)}
                  className="sr-only rounded-xl bg-surface px-5 font-semibold text-ink focus:not-sr-only focus:min-h-12"
                >
                  {x.label}
                </button>
              </li>
            ))}
          </ul>
        )}
        {phase !== 'intro' && !!shown?.buttons.length && (
          <div className="mx-auto flex max-w-[860px] gap-2.5 pt-2">
            {shown.buttons.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`min-h-[76px] flex-1 cursor-pointer [@media(max-height:480px)]:min-h-14 touch-none rounded-2xl px-2 font-bold text-[21px] leading-tight focus-visible:outline-white active:translate-y-0.5 active:brightness-90 md:text-[25px] ${b.cls} ${!lesson ? '' : lesson.id === b.id ? 'ring-4 ring-white ring-offset-4 ring-offset-ink' : 'opacity-30'}`}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  run?.press(b.id);
                }}
                onPointerUp={() => run?.release(b.id)}
                onPointerCancel={() => run?.release(b.id)}
                onKeyDown={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) run?.press(b.id);
                }}
                onKeyUp={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') run?.release(b.id);
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {sheet}
    </main>
  );
}
