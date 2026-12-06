'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { qrJoinLink, RoomQr } from '../_party/RoomQr';
import { type Channel, Realtime } from '../_party/realtime';
import { answerWho } from '../_party/room';
import { Splash } from '../_party/Splash';
import { Bot } from './_game/bot';
import { type Pop, scene } from './_game/draw';
import { Figure } from './_game/Figure';
import { cleanLook, cleanName, type Look, PLAYER_COLORS, randomLook } from './_game/look';
import { type Hl, isScene, pickPotg, type SceneId, worth } from './_game/potg/pick';
import {
  cleanInput,
  type Hello,
  isPid,
  lobbyName,
  MAX_PLAYERS,
  newCode,
  newPid,
  playerName,
  type ResMsg,
  type RoomPhase,
  roomTips,
  type StMsg,
  tipsFor,
} from './_game/protocol';
import {
  BULL,
  CAUGHT,
  FloodSim,
  H,
  type Input,
  NO_INPUT,
  PRANK,
  type Result,
  ROUND,
  SAVE,
  SURVIVE,
  W,
} from './_game/sim';
import { sound } from './_game/sound';
import { saveFloodRound } from './actions';
import { type Freeze, HighlightReel } from './HighlightReel';

interface Seat {
  pid: string;
  name: string;
  look: Look;
  kind: 'phone' | 'bot' | 'keys';
  ch?: Channel;
  sent?: string;
  sentAt?: number;
  /** The phone has opened its buttons for this round. */
  ready?: boolean;
}

/** How long the big screen waits for every phone before starting anyway. */
const READY_WAIT = 25_000;

const BOT_NAMES = ['บอตฝน', 'บอตจ๋า', 'บอตต้น', 'บอตเมย์', 'บอตบอส', 'บอตมิว', 'บอตแก้ม', 'บอตโอ๊ต'];
const STEP = 1 / 60;

/** Frozen frames of throws, by elder id, for the highlight's first shot. */
type Shots = Map<number, Freeze>;
const SHOT_W = 800;
const SHOT_H = 450;

const colorAt = (i: number) => PLAYER_COLORS[i % PLAYER_COLORS.length] as string;

/** The big screen, with the game's poster over it for the first seconds while the room opens. */
export function Host() {
  return (
    <>
      <HostGame />
      <Splash game="flood" />
    </>
  );
}

function HostGame() {
  const [code, setCode] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  const [phase, setPhase] = useState<RoomPhase>('lobby');
  const [reel, setReel] = useState<{ hl: Hl; freeze?: Freeze; done?: boolean } | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [netState, setNetState] = useState<'connecting' | 'open' | 'closed' | 'off'>('connecting');
  const [results, setResults] = useState<Result[]>([]);
  const seatsRef = useRef<Seat[]>([]);
  const phaseRef = useRef<RoomPhase>('lobby');
  const net = useRef<Realtime | null>(null);
  const lobby = useRef<Channel | null>(null);
  const sim = useRef<FloodSim | null>(null);

  const update = useCallback((next: Seat[]) => {
    seatsRef.current = next;
    setSeats(next);
  }, []);
  const go = useCallback((p: RoomPhase) => {
    phaseRef.current = p;
    setPhase(p);
    lobby.current?.send('room', { phase: p, n: seatsRef.current.length });
  }, []);

  // The room and its network.
  useEffect(() => {
    const room = newCode();
    setCode(room);
    setOrigin(window.location.origin);
    const rt = Realtime.fromEnv();
    if (!rt) {
      setNetState('off');
      return;
    }
    net.current = rt;
    rt.onState = setNetState;
    setNetState(rt.state);

    const joinSeat = (pid: string) =>
      rt.channel(playerName(room, pid), (event, payload) => {
        if (event === 'rd') {
          const seat = seatsRef.current.find((s) => s.pid === pid);
          if (seat) seat.ready = true;
          return;
        }
        if (event !== 'in') return;
        const input = cleanInput(payload);
        if (input) sim.current?.setInput(pid, input);
      });

    answerWho(rt, room, () => ({
      game: 'flood',
      phase: phaseRef.current,
      names: seatsRef.current.slice(0, 8).map((s) => s.name),
      n: seatsRef.current.length,
    }));

    lobby.current = rt.channel(lobbyName(room), (event, payload) => {
      const o = (payload ?? {}) as Partial<Hello>;
      if (!isPid(o.pid)) return;
      const pid = o.pid;
      const list = seatsRef.current;
      const seat = list.find((s) => s.pid === pid);
      if (event === 'bye') {
        if (!seat) return;
        if (phaseRef.current === 'lobby') {
          seat.ch?.leave();
          update(list.filter((s) => s !== seat));
        } else sim.current?.drop(pid);
        return;
      }
      if (event !== 'hello') return;
      if (seat) {
        if (phaseRef.current === 'lobby') {
          seat.name = cleanName(o.name);
          seat.look = cleanLook(o.look);
          update([...list]);
        }
        lobby.current?.send('welcome', { pid, ok: true, color: colorAt(list.indexOf(seat)) });
        lobby.current?.send('room', { phase: phaseRef.current, n: list.length });
        return;
      }
      if (phaseRef.current !== 'lobby') {
        lobby.current?.send('welcome', { pid, ok: false, why: 'เกมเริ่มไปแล้ว รอรอบหน้านะ' });
        return;
      }
      if (list.length >= MAX_PLAYERS) {
        // A bot gives up its place to a person.
        const bot = [...list].reverse().find((s) => s.kind === 'bot');
        if (!bot) {
          lobby.current?.send('welcome', { pid, ok: false, why: `ห้องเต็มแล้ว (${MAX_PLAYERS} คน)` });
          return;
        }
        list.splice(list.indexOf(bot), 1);
      }
      const next: Seat = { pid, name: cleanName(o.name), look: cleanLook(o.look), kind: 'phone', ch: joinSeat(pid) };
      update([...list, next]);
      lobby.current?.send('welcome', { pid, ok: true, color: colorAt(list.length) });
      sound('pick');
    });

    const tick = setInterval(
      () => lobby.current?.send('room', { phase: phaseRef.current, n: seatsRef.current.length }),
      4000,
    );
    return () => {
      clearInterval(tick);
      rt.close();
      net.current = null;
    };
  }, [update]);

  const addBot = () => {
    const list = seatsRef.current;
    if (list.length >= MAX_PLAYERS) return;
    const name = BOT_NAMES.find((n) => !list.some((s) => s.name === n)) ?? 'บอต';
    update([...list, { pid: newPid(), name, look: randomLook(), kind: 'bot' }]);
  };
  const addKeys = () => {
    const list = seatsRef.current;
    if (list.length >= MAX_PLAYERS || list.some((s) => s.kind === 'keys')) return;
    update([...list, { pid: newPid(), name: 'คีย์บอร์ด', look: randomLook(), kind: 'keys' }]);
  };
  const kick = (pid: string) => {
    const list = seatsRef.current;
    const seat = list.find((s) => s.pid === pid);
    seat?.ch?.leave();
    update(list.filter((s) => s.pid !== pid));
  };

  const start = () => {
    if (!seatsRef.current.length) return;
    const s = new FloodSim();
    for (const seat of seatsRef.current) s.addPlayer(seat.pid, seat.name, seat.look, seat.kind === 'bot');
    for (const seat of seatsRef.current) {
      seat.sent = undefined;
      seat.ready = seat.kind !== 'phone';
    }
    sim.current = s;
    setResults([]);
    go('play');
  };

  const finish = useCallback(
    (s: FloodSim, shots: Shots) => {
      const res = s.results();
      setResults(res);
      // The Play of the Game goes to 1st place, each scene in turn from a shuffled bag; `?potg=1`–`4` on the page picks one.
      const ask = new URLSearchParams(window.location.search).get('potg');
      const hl = pickPotg(s.moments, res, isScene(ask) ? (Number(ask) as SceneId) : undefined);
      setReel(hl ? { hl, freeze: shots.get(hl.id) } : null);
      const top = res.slice(0, 3).map((r) => ({ name: r.name, score: r.score, color: r.color }));
      res.forEach((r, i) => {
        const seat = seatsRef.current.find((x) => x.pid === r.id);
        const msg: ResMsg = { me: r, top, tips: tipsFor(r.stats, i) };
        seat?.ch?.send('res', msg);
      });
      if (!hl) sound('win');
      const seats = seatsRef.current;
      const kind = (id: string) => seats.find((x) => x.pid === id)?.kind;
      // Kept under the host's account; if it fails the round simply is not saved.
      void saveFloodRound({
        people: seats.filter((x) => x.kind !== 'bot').length,
        bots: seats.filter((x) => x.kind === 'bot').length,
        seconds: ROUND,
        highlight: hl?.name ?? null,
        results: res.map((r) => ({
          place: r.rank,
          name: r.name,
          score: r.score,
          color: r.color,
          bot: kind(r.id) === 'bot',
          survived: r.survived,
          // Only the counts; which items were used is not kept.
          stats: Object.fromEntries(
            Object.entries(r.stats).filter((e): e is [string, number] => typeof e[1] === 'number'),
          ),
        })),
      }).catch(() => {});
      go('over');
    },
    [go],
  );

  if (phase === 'play' && sim.current) return <Play sim={sim.current} seats={seats} onEnd={finish} />;
  if (phase === 'over') {
    const podium = (
      <Podium
        results={results}
        onAgain={() => {
          for (const seat of seatsRef.current) seat.sent = undefined;
          setReel(null);
          go('lobby');
        }}
      />
    );
    if (!reel) return podium;
    // The highlight, then the whole picture slides left and the results come in from the right.
    return (
      <div className="fixed inset-0 overflow-hidden bg-ink">
        <div
          className="flex h-full w-[200vw] transition-transform duration-[1100ms] ease-[cubic-bezier(.75,0,.2,1)] motion-reduce:transition-none"
          style={{ transform: reel.done ? 'translateX(-100vw)' : 'none' }}
        >
          <div className="h-full w-screen shrink-0">
            <HighlightReel
              hl={reel.hl}
              freeze={reel.freeze}
              onDone={() => setReel((r) => (r && !r.done ? { ...r, done: true } : r))}
            />
          </div>
          <div className="h-full w-screen shrink-0 overflow-y-auto">{reel.done && podium}</div>
        </div>
      </div>
    );
  }
  return (
    <Lobby
      code={code}
      origin={origin}
      seats={seats}
      netState={netState}
      onBot={addBot}
      onKeys={addKeys}
      onKick={kick}
      onStart={start}
    />
  );
}

// ——— lobby ———

/** Heights of the buildings behind the lobby, from the design; repeated to fill a wide screen. */
const SKYLINE = [160, 240, 120, 210, 260, 150, 220, 180, 250].flatMap((h, i, a) => [
  h,
  a[(i + 4) % a.length] as number,
]);

function Lobby({
  code,
  origin,
  seats,
  netState,
  onBot,
  onKeys,
  onKick,
  onStart,
}: {
  code: string | null;
  origin: string;
  seats: Seat[];
  netState: string;
  onBot: () => void;
  onKeys: () => void;
  onKick: (pid: string) => void;
  onStart: () => void;
}) {
  const join = origin ? `${origin.replace(/^https?:\/\//, '')}/join` : '/join';
  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#435367] text-[#fbf8f2]">
      {/* The scene behind the lobby: a city skyline, the flood water, the street the players stand on, rain. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-x-0 bottom-[220px] flex h-[260px] items-end gap-4">
          {SKYLINE.map((h, i) => (
            <div key={i} className="shrink-0 bg-[#34404f]" style={{ width: 100 + ((i * 37) % 90), height: h }} />
          ))}
        </div>
        <div className="absolute inset-x-0 bottom-[200px] h-[60px] bg-[#2f6fae]" />
        <div className="absolute inset-x-0 bottom-0 h-[220px] border-ink border-t-4 bg-[#8c8172]" />
        <div className="absolute inset-x-0 bottom-[216px] h-5 border-ink border-t-4 bg-[repeating-linear-gradient(90deg,#1d1b18_0_6px,transparent_6px_60px)]" />
        <div className="lobby-rain absolute inset-0 bg-[repeating-linear-gradient(105deg,transparent_0_22px,rgba(255,255,255,0.14)_22px_24px)] bg-[length:60px_240px]" />
        <style>{`@keyframes lobbyRain{from{background-position:0 0}to{background-position:-60px 240px}}.lobby-rain{animation:lobbyRain .5s linear infinite}@media (prefers-reduced-motion:reduce){.lobby-rain{animation:none}}`}</style>
      </div>
      <div className="relative mx-auto flex min-h-dvh max-w-[1600px] flex-col gap-8 px-6 py-8 md:px-12">
        <header className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <Link href="/learn" className="text-sm font-semibold text-[#dcebf7] underline">
              ← คลังเกม
            </Link>
            <h1
              className="mt-2 font-display text-7xl font-bold leading-[1.1] md:text-[120px]"
              style={{ WebkitTextStroke: '4px #1d1b18', paintOrder: 'stroke fill', textShadow: '0 8px 0 #1d1b18' }}
            >
              น้ำมา!
            </h1>
            <p className="mt-2 max-w-xl text-lg text-[#dcebf7] md:text-xl">
              วิ่งหนีคลื่น 90 วินาที เก็บของป่วนเพื่อน อุ้มคนแก่ไปโยนขึ้นรถกู้ภัย ใครได้คะแนนมากสุดชนะ
            </p>
          </div>
          <div className="flex items-center gap-5 rounded-3xl border-4 border-ink bg-surface py-4 pr-6 pl-4 text-ink shadow-[0_6px_0_#1d1b18]">
            {code && origin && (
              <div className="flex flex-none flex-col items-center gap-1">
                <RoomQr
                  text={qrJoinLink(origin, code)}
                  label={`QR เข้าห้อง ${code.slice(0, 3)} ${code.slice(3)}`}
                  className="size-40 rounded-xl border-[3px] border-ink md:size-48"
                />
                <span className="text-sm font-semibold">สแกนเข้าห้องเลย</span>
              </div>
            )}
            <div>
              <p className="text-base font-semibold">
                {code && origin ? 'หรือเปิดมือถือไปที่' : 'เปิดมือถือไปที่'} <b className="font-display text-xl">{join}</b>
              </p>
              <p className="mt-1 text-sm text-ink-2">แล้วใส่รหัสห้อง</p>
              <p className="font-mono text-6xl tracking-[0.2em]">
                {code ? `${code.slice(0, 3)} ${code.slice(3)}` : '··· ···'}
              </p>
              <p className="mt-1 text-sm">
                {netState === 'open'
                  ? 'พร้อมรับผู้เล่น'
                  : netState === 'off'
                    ? 'ไม่ได้ตั้งค่า Supabase เล่นได้แค่บอตกับคีย์บอร์ด'
                    : netState === 'closed'
                      ? 'หลุดการเชื่อมต่อ กำลังต่อใหม่…'
                      : 'กำลังเชื่อมต่อ…'}
              </p>
            </div>
          </div>
        </header>

        <section aria-label="ผู้เล่นในห้อง" className="flex flex-1 flex-wrap items-end gap-4 pb-28">
          {seats.map((s, i) => (
            <div key={s.pid} className="flex flex-col items-center gap-1">
              <span
                className="rounded-xl border-[3px] border-ink px-3 font-display text-lg font-bold text-ink"
                style={{ background: PLAYER_COLORS[i % PLAYER_COLORS.length] }}
              >
                {s.name}
              </span>
              <Figure look={s.look} pose="idle" height={170} label={`ตัวละครของ${s.name}`} />
              <span className="text-sm text-[#dcebf7]">
                {s.kind === 'phone' ? 'มือถือ' : s.kind === 'bot' ? 'บอต' : '← → ↑ Z X'}
                {s.kind !== 'phone' && (
                  <button type="button" className="ml-2 cursor-pointer underline" onClick={() => onKick(s.pid)}>
                    เอาออก
                  </button>
                )}
              </span>
            </div>
          ))}
          {seats.length === 0 && (
            <p className="w-full pb-40 text-center text-xl text-[#dcebf7]">รอเพื่อนเข้าห้อง หรือเพิ่มบอตเพื่อลองเล่น</p>
          )}
        </section>

        <footer className="relative flex flex-wrap items-center gap-3 pb-4">
          <span className="rounded-xl border-[3px] border-ink bg-surface px-4 py-2 text-ink">
            <b>วิ่ง</b> หนีคลื่นไปทางขวา
          </span>
          <span className="rounded-xl border-[3px] border-ink bg-surface px-4 py-2 text-ink">
            <b>อุ้มคนแก่</b> โยนขึ้นรถกู้ภัย +{SAVE}
          </span>
          <span className="rounded-xl border-[3px] border-ink bg-surface px-4 py-2 text-ink">
            <b>หยิบของบนพื้น</b> ป่วนเพื่อน +{PRANK}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={onBot}
            disabled={seats.length >= MAX_PLAYERS}
            className="h-14 cursor-pointer rounded-2xl border-[3px] border-ink bg-surface px-5 font-display text-lg font-bold text-ink disabled:opacity-50"
          >
            + บอต
          </button>
          <button
            type="button"
            onClick={onKeys}
            disabled={seats.length >= MAX_PLAYERS || seats.some((s) => s.kind === 'keys')}
            className="h-14 cursor-pointer rounded-2xl border-[3px] border-ink bg-surface px-5 font-display text-lg font-bold text-ink disabled:opacity-50"
          >
            + เล่นด้วยคีย์บอร์ด
          </button>
          <button
            type="button"
            onClick={onStart}
            disabled={!seats.length}
            className="h-14 cursor-pointer rounded-2xl border-[3px] border-ink bg-[#3ecf8e] px-8 font-display text-xl font-bold text-[#0a2a1c] shadow-[0_5px_0_#1d1b18] disabled:cursor-not-allowed disabled:opacity-50"
          >
            เริ่มเกม ({seats.length}/{MAX_PLAYERS})
          </button>
        </footer>
      </div>
    </main>
  );
}

// ——— the round ———

interface Toast {
  id: number;
  text: string;
}

const KEYS: Record<string, keyof Input> = {
  ArrowLeft: 'l',
  a: 'l',
  ArrowRight: 'r',
  d: 'r',
  ArrowUp: 'j',
  w: 'j',
  ' ': 'j',
  z: 'u',
  j: 'u',
  x: 'd',
  k: 'd',
};

function Play({ sim, seats, onEnd }: { sim: FloodSim; seats: Seat[]; onEnd: (s: FloodSim, shots: Shots) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(1);
  const [hud, setHud] = useState({
    left: 90,
    count: 3,
    dist: 0,
    truck: false,
    board: [] as { name: string; score: number; color: string }[],
  });
  const [toasts, setToasts] = useState<Toast[]>([]);
  /** Phones not ready yet; null once the round is under way. */
  const [waiting, setWaiting] = useState<Seat[] | null>(() => seats.filter((s) => !s.ready));
  const goNow = useRef(false);

  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    const cv = canvas.current;
    const c = cv?.getContext('2d');
    if (!cv || !c) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bots = seats.filter((s) => s.kind === 'bot').map((s, i) => new Bot(s.pid, 0.35 + (i % 4) * 0.15));
    const keysSeat = seats.find((s) => s.kind === 'keys');
    const keys: Input = { ...NO_INPUT };
    const onKey = (e: KeyboardEvent) => {
      const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!k || !keysSeat) return;
      e.preventDefault();
      keys[k] = e.type === 'keydown';
      sim.setInput(keysSeat.pid, keys);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudAt = 0;
    let lastCount = 4;
    let toastId = 0;
    const pops: Pop[] = [];
    const shots: Shots = new Map();
    const start = last;
    let held = true;

    const frame = (now: number) => {
      acc += Math.min(0.25, (now - last) / 1000);
      last = now;
      // Nothing moves, and the countdown does not start, until every phone has its buttons open.
      if (held) {
        const late = seats.filter((s) => !s.ready);
        if (!late.length || goNow.current || now - start > READY_WAIT) {
          held = false;
          setWaiting(null);
        }
        acc = 0;
      }
      while (acc >= STEP) {
        for (const b of bots) sim.setInput(b.id, b.input(sim, STEP));
        sim.step(STEP);
        acc -= STEP;
      }
      for (const ev of sim.events) {
        if (ev.k === 'pop') pops.push({ ...ev, age: 0 });
        else if (ev.k === 'toast') {
          const id = ++toastId;
          setToasts((t) => [...t.slice(-2), { id, text: ev.text }]);
          setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
        } else if (ev.k === 'throw') {
          // Keep a small copy of this frame: if the throw becomes the highlight, it opens on it.
          const img = document.createElement('canvas');
          img.width = SHOT_W;
          img.height = SHOT_H;
          img.getContext('2d')?.drawImage(cv, 0, 0, SHOT_W, SHOT_H);
          shots.set(ev.id, { img, w: W, h: H, x: ev.x, y: ev.y });
        } else sound(ev.s);
      }
      sim.events.length = 0;
      for (const p of pops) p.age += 1 / 60;
      while (pops.length && (pops[0] as Pop).age > 1.2) pops.shift();

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene(c, sim, (now - start) / 1000, pops, calm);

      if (now - hudAt > 120) {
        hudAt = now;
        const count = Math.ceil(-sim.t);
        if (count !== lastCount && count >= 0) {
          sound(count === 0 ? 'go' : 'tick');
          lastCount = count;
        }
        if (held) setWaiting(seats.filter((s) => !s.ready));
        pruneShots(shots, sim);
        setHud({
          left: Math.ceil(sim.left),
          count,
          dist: Math.max(0, Math.round((sim.wave - 120) / 10)),
          truck: sim.truckHere,
          board: sim.ranking().map((p) => ({ name: p.name, score: p.score, color: p.color })),
        });
        // Each phone hears about its own player only, and only when something it shows has changed.
        for (const seat of seats) {
          if (!seat.ch) continue;
          const status = sim.status(seat.pid);
          if (!status) continue;
          const st: StMsg = { ...status, rdy: !!seat.ready };
          const json = JSON.stringify(st);
          if (json !== seat.sent || now - (seat.sentAt ?? 0) > 2500) {
            if (seat.ch.send('st', st)) {
              seat.sent = json;
              seat.sentAt = now;
            }
          }
        }
      }
      if (sim.over) {
        onEnd(sim, shots);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  }, [sim, seats, onEnd]);

  const deg = Math.round((hud.left / 90) * 360);
  return (
    <main className="fixed inset-0 overflow-hidden bg-ink">
      <div
        className="absolute left-1/2 top-1/2 origin-center"
        style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        <canvas ref={canvas} style={{ width: W, height: H }} className="block" aria-label="ฉากวิ่งหนีคลื่น" />

        <div className="absolute left-8 top-7 flex items-center gap-4">
          <div
            className="grid size-[108px] place-items-center rounded-full border-4 border-ink"
            style={{ background: `conic-gradient(#e89b2d 0 ${deg}deg, rgba(251,248,242,.25) 0 360deg)` }}
          >
            <div className="grid size-20 place-items-center rounded-full bg-ink font-display text-3xl font-bold text-[#fbf8f2]">
              {Math.floor(hud.left / 60)}:{String(hud.left % 60).padStart(2, '0')}
            </div>
          </div>
          <div className="flex flex-col text-[#fbf8f2]">
            <b className="font-display text-2xl">ระยะ {hud.dist} ม.</b>
            <span className="text-base">
              {hud.left > 60
                ? `คลื่นเร่งขึ้นในอีก ${hud.left - 60} วิ`
                : hud.left > 30
                  ? `คลื่นเร่งขึ้นในอีก ${hud.left - 30} วิ`
                  : 'คลื่นเร็วสุดแล้ว!'}
            </span>
          </div>
        </div>

        {hud.truck && (
          <div className="absolute left-1/2 top-8 flex -translate-x-1/2 items-center gap-3 rounded-2xl border-4 border-ink bg-[#e89b2d] px-5 py-3 shadow-[0_6px_0_#1d1b18]">
            <span className="size-4 animate-pulse rounded-full border-[3px] border-ink bg-[#d6332b]" />
            <span className="font-display text-2xl font-bold text-ink">
              รถกู้ภัยมาแล้ว! อุ้มคนแก่อยู่ กด “ใช้ของ” ค้างเพื่อเล็ง ปล่อยเพื่อโยน
            </span>
          </div>
        )}

        <div className="absolute right-7 top-7 flex w-64 flex-col gap-1.5 rounded-2xl border-[3px] border-ink bg-ink/80 px-4 py-3 text-[#fbf8f2]">
          <b className="font-display text-lg">คะแนนสด</b>
          {hud.board.map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the rows are places on the board, re-sorted every update
            <div key={i} className="flex items-center gap-2.5 text-[17px]">
              <span className="w-4 text-[#c9c0b2]">{i + 1}</span>
              <span className="size-3.5 rounded border-2 border-[#fbf8f2]" style={{ background: r.color }} />
              <span className="flex-1 truncate">{r.name}</span>
              <b className="font-display">{r.score}</b>
            </div>
          ))}
        </div>

        <div
          className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div key={t.id} className="rounded-full border-[3px] border-ink bg-surface px-5 py-2 text-[19px] text-ink">
              {t.text}
            </div>
          ))}
        </div>

        {waiting && (
          <div className="absolute inset-0 grid place-items-center bg-ink/55">
            <div className="flex w-[640px] flex-col items-center gap-5 rounded-3xl border-4 border-ink bg-surface px-10 py-8 text-ink shadow-[0_8px_0_#1d1b18]">
              <p className="font-display text-4xl font-bold">รอทุกคนพร้อมก่อนเริ่ม</p>
              <p className="text-lg text-ink-2">
                พร้อมแล้ว {seats.length - waiting.length}/{seats.length} คน · ให้ทุกคนเปิดหน้าปุ่มบนมือถือไว้
              </p>
              <ul className="flex flex-wrap justify-center gap-2.5">
                {seats.map((s, i) => {
                  const ok = !waiting.includes(s);
                  return (
                    <li
                      key={s.pid}
                      className={`flex items-center gap-2 rounded-xl border-[3px] border-ink px-3 py-1 font-display text-lg font-bold ${ok ? '' : 'opacity-45'}`}
                      style={{ background: PLAYER_COLORS[i % PLAYER_COLORS.length] }}
                    >
                      {ok ? '✓' : '…'} {s.name}
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={() => {
                  goNow.current = true;
                }}
                className="cursor-pointer rounded-xl border-[3px] border-ink bg-[#fbf8f2] px-5 py-2 font-display text-lg font-bold"
              >
                เริ่มเลย ไม่รอ
              </button>
            </div>
          </div>
        )}

        {!waiting && hud.count > 0 && (
          <div className="absolute inset-0 grid place-items-center bg-ink/30">
            <div className="text-center text-[#fbf8f2]">
              <p className="font-display text-[200px] font-bold leading-none [text-shadow:0_8px_0_#1d1b18]">
                {hud.count}
              </p>
              <p className="font-display text-3xl font-bold">เตรียมวิ่ง! คลื่นมาจากทางซ้าย</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

/** Keeps frames only for throws still in the air and for each player's two best saves. */
function pruneShots(shots: Shots, sim: FloodSim) {
  const keep = new Set(sim.elders.filter((e) => e.state === 'fly').map((e) => e.id));
  const by = new Map<string, typeof sim.moments>();
  for (const m of sim.moments) by.set(m.by, [...(by.get(m.by) ?? []), m]);
  for (const list of by.values()) for (const m of list.sort((a, b) => worth(b) - worth(a)).slice(0, 2)) keep.add(m.id);
  for (const id of shots.keys()) if (!keep.has(id)) shots.delete(id);
}

// ——— the end ———

function Podium({ results, onAgain }: { results: Result[]; onAgain: () => void }) {
  const [first, second, third] = results;
  const most = (k: 'elders' | 'pranks' | 'slips') =>
    results.reduce<Result | null>((a, b) => (b.stats[k] > (a?.stats[k] ?? 0) ? b : a), null);
  const hero = most('elders');
  const prank = most('pranks');
  const slip = most('slips');
  // A different three each time the board comes up; the board only ever renders in the browser.
  const [tips] = useState(() => roomTips(Math.floor(Math.random() * 1000)));
  const block = (r: Result | undefined, h: number, place: number, big = false) =>
    r ? (
      <div className="flex flex-col items-center">
        <span
          className={`rounded-xl border-[3px] border-ink px-3 font-display font-bold text-ink ${big ? 'text-2xl' : 'text-xl'}`}
          style={{ background: r.color }}
        >
          {r.name} {r.score}
        </span>
        <Figure look={r.look} pose={big ? 'jump' : 'idle'} height={big ? 200 : 170} label={`ตัวละครของ${r.name}`} />
        <div
          className="grid w-40 place-items-start justify-center border-[3px] border-b-0 border-ink bg-[#d9c3a0] pt-2 font-display text-5xl font-bold text-ink"
          style={{ height: h }}
        >
          {place}
        </div>
      </div>
    ) : null;

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#5d7a93]">
      <div className="mx-auto grid min-h-dvh max-w-[1600px] gap-8 px-6 py-8 lg:grid-cols-[1fr_760px] lg:px-10">
        <div className="relative flex flex-col justify-end">
          <h1 className="absolute left-0 top-0 font-display text-5xl font-bold text-[#fbf8f2]">หมดเวลา!</h1>
          <div className="flex items-end justify-center gap-2">
            {block(second, 170, 2)}
            {block(first, 250, 1, true)}
            {block(third, 110, 3)}
          </div>
          <div className="h-10 border-t-[3px] border-[#fbf8f2] bg-[#2f6fae]/85" />
        </div>
        <section className="flex flex-col gap-4 self-start rounded-3xl border-4 border-ink bg-surface p-7 shadow-[0_8px_0_#1d1b18]">
          <h2 className="font-display text-3xl font-bold">กระดานคะแนน</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[17px]">
              <thead>
                <tr className="text-right text-sm text-ink-2">
                  <th className="px-1.5 py-2 text-left font-semibold">#</th>
                  <th className="px-1.5 py-2 text-left font-semibold">ผู้เล่น</th>
                  <th className="px-1.5 py-2 font-semibold">ส่งขึ้นรถ</th>
                  <th className="px-1.5 py-2 font-semibold">กลางที่นอน</th>
                  <th className="px-1.5 py-2 font-semibold">แกล้งโดน</th>
                  <th className="px-1.5 py-2 font-semibold">รอด</th>
                  <th className="px-1.5 py-2 font-semibold">คลื่นทัน</th>
                  <th className="px-1.5 py-2 font-semibold">รวม</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.id} className="border-t-2 border-line text-right">
                    <td className="px-1.5 py-3 text-left font-display text-xl font-bold">{r.rank}</td>
                    <td className="px-1.5 py-3 text-left font-semibold">
                      <span className="inline-flex items-center gap-2">
                        <span className="size-4 rounded-full border-2 border-ink" style={{ background: r.color }} />
                        {r.name}
                      </span>
                    </td>
                    <td className="px-1.5 py-3">{r.stats.elders} คน</td>
                    <td className="px-1.5 py-3">{r.stats.bulls}</td>
                    <td className="px-1.5 py-3">{r.stats.pranks}</td>
                    <td className="px-1.5 py-3">{r.survived ? `+${SURVIVE}` : '—'}</td>
                    <td className="px-1.5 py-3 text-alert">{r.stats.caught ? `−${r.stats.caught * CAUGHT}` : '0'}</td>
                    <td className="px-1.5 py-3 font-display text-2xl font-bold">{r.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-ink-2">
            ส่งคนแก่ขึ้นรถ +{SAVE} · ลงกลางที่นอน +{BULL} · แกล้งโดน +{PRANK} · รอดถึงหมดเวลา +{SURVIVE} · คลื่นทัน −{CAUGHT} ต่อครั้ง
          </p>
          <div className="flex flex-wrap gap-2.5 text-[15px]">
            {hero && hero.stats.elders > 0 && (
              <span className="rounded-full border-2 border-ink bg-[#dcebe6] px-3.5 py-2">
                <b>ฮีโร่ของชุมชน</b> {hero.name} · ส่งคนแก่ {hero.stats.elders} คน
              </span>
            )}
            {prank && prank.stats.pranks > 0 && (
              <span className="rounded-full border-2 border-ink bg-[#ece3f7] px-3.5 py-2">
                <b>จอมแกล้ง</b> {prank.name} · แกล้งโดน {prank.stats.pranks} ครั้ง
              </span>
            )}
            {slip && slip.stats.slips > 0 && (
              <span className="rounded-full border-2 border-ink bg-[#fcebe4] px-3.5 py-2">
                <b>ลื่นบ่อยสุด</b> {slip.name} · {slip.stats.slips} ครั้ง
              </span>
            )}
          </div>
          <div className="rounded-2xl border-[3px] border-ink bg-primary-tint px-5 py-4">
            <b className="font-display text-xl text-primary-strong">ก่อนน้ำมาจริง</b>
            <ol className="mt-1.5 flex list-decimal flex-col gap-1 pl-5 text-[17px] leading-snug">
              {tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Link
              href="/learn"
              className="grid h-14 place-items-center rounded-2xl border-[3px] border-ink bg-surface px-6 font-display text-lg font-bold text-ink"
            >
              กลับคลังเกม
            </Link>
            <button
              type="button"
              onClick={onAgain}
              className="h-14 cursor-pointer rounded-2xl border-[3px] border-ink bg-[#3ecf8e] px-8 font-display text-xl font-bold text-[#0a2a1c] shadow-[0_5px_0_#1d1b18]"
            >
              เล่นอีกรอบ
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
