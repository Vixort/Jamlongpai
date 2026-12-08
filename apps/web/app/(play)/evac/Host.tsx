'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { qrJoinLink, RoomQr } from '../_party/RoomQr';
import { type Channel, Realtime } from '../_party/realtime';
import { answerWho } from '../_party/room';
import { Splash } from '../_party/Splash';
import { Figure } from '../flood/_game/Figure';
import { cleanLook, cleanName, type Look, randomLook } from '../flood/_game/look';
import { sound } from '../flood/_game/sound';
import { Bot } from './_game/bot';
import { loadArt, type Pop, scene } from './_game/draw';
import {
  cleanInput,
  type Hello,
  isPid,
  isTeam,
  lobbyName,
  MAX_PLAYERS,
  MAX_TEAM,
  newCode,
  newPid,
  playerName,
  type ResMsg,
  type Room,
  type RoomPhase,
  type StMsg,
  TIPS,
  tipsFor,
} from './_game/protocol';
import { SupplyIcon } from './_game/SupplyIcon';
import {
  AWARDS,
  EVENT_NAMES,
  EvacSim,
  H,
  type Input,
  NO_INPUT,
  type Result,
  ROUND,
  type Team,
  W,
  WARN,
} from './_game/sim';
import { TEAM_COLORS, TEAM_INK, TEAM_NAMES } from './_game/supplies';
import { saveEvacRound } from './actions';
import { HowToStrip } from './HowTo';

interface Seat {
  pid: string;
  name: string;
  look: Look;
  team: Team;
  kind: 'phone' | 'bot' | 'keys';
  ch?: Channel;
  sent?: string;
  sentAt?: number;
  ready?: boolean;
  /** When the big screen last heard from this phone. */
  seen?: number;
}

const READY_WAIT = 25_000;
/** A phone not heard from for this long has left: out of the lobby, or standing still in a round. */
const GONE_AFTER = 10_000;
/** How long a phone the host took out is kept from coming straight back. */
const KICK_FOR = 60_000;
const STEP = 1 / 60;
const BOT_NAMES = ['บอตฝน', 'บอตจ๋า', 'บอตต้น', 'บอตเมย์', 'บอตบอส', 'บอตมิว', 'บอตแก้ม', 'บอตโอ๊ต'];
const TEAM_BG = ['#f6c79a', '#a9c8e6'] as const;
const OUTLINE = { WebkitTextStroke: '4px #1d1b18', paintOrder: 'stroke fill', textShadow: '0 8px 0 #1d1b18' } as const;

/** Players wear their team's colour, so the big screen reads at a glance. */
export const dressed = (look: Look, team: Team): Look => ({ ...look, shirt: TEAM_COLORS[team] });
const count = (list: Seat[], team: Team) => list.filter((s) => s.team === team).length;

/** The big screen, with the game's poster over it for the first seconds while the room opens. */
export function Host() {
  return (
    <>
      <HostGame />
      <Splash game="evac" />
    </>
  );
}

interface Over {
  results: Result[];
  score: [number, number];
  win: Team | -1;
  bags: [number, number];
  walked: [number, number];
}

function HostGame() {
  const [code, setCode] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  const [phase, setPhase] = useState<RoomPhase>('lobby');
  const [seats, setSeats] = useState<Seat[]>([]);
  const [netState, setNetState] = useState<'connecting' | 'open' | 'closed' | 'off'>('connecting');
  const [over, setOver] = useState<Over | null>(null);
  const seatsRef = useRef<Seat[]>([]);
  const phaseRef = useRef<RoomPhase>('lobby');
  const lobby = useRef<Channel | null>(null);
  const sim = useRef<EvacSim | null>(null);
  const kicked = useRef(new Map<string, number>());
  const [, setNow] = useState(0);

  const roomMsg = useCallback((): Room => {
    const list = seatsRef.current;
    const side: Record<string, Team> = {};
    for (const s of list) if (s.kind === 'phone') side[s.pid] = s.team;
    return {
      phase: phaseRef.current,
      n: list.length,
      teams: [list.filter((s) => s.team === 0).map((s) => s.name), list.filter((s) => s.team === 1).map((s) => s.name)],
      side,
    };
  }, []);
  const update = useCallback(
    (next: Seat[]) => {
      seatsRef.current = next;
      setSeats(next);
      lobby.current?.send('room', roomMsg());
    },
    [roomMsg],
  );
  const go = useCallback(
    (p: RoomPhase) => {
      phaseRef.current = p;
      setPhase(p);
      lobby.current?.send('room', roomMsg());
    },
    [roomMsg],
  );

  /** Makes room on `team` by moving one of its bots across, or taking it out. */
  const freeUp = useCallback((list: Seat[], team: Team) => {
    if (count(list, team) < MAX_TEAM) return true;
    const bot = [...list].reverse().find((s) => s.kind === 'bot' && s.team === team);
    if (!bot) return false;
    if (count(list, (1 - team) as Team) < MAX_TEAM) bot.team = (1 - team) as Team;
    else list.splice(list.indexOf(bot), 1);
    return true;
  }, []);

  useEffect(() => {
    loadArt();
    const room = newCode();
    setCode(room);
    setOrigin(window.location.origin);
    const rt = Realtime.fromEnv();
    if (!rt) {
      setNetState('off');
      return;
    }
    rt.onState = setNetState;
    setNetState(rt.state);

    /** A sign of life from a phone; one that had dropped out of a round gets its player back. */
    const heard = (pid: string) => {
      const seat = seatsRef.current.find((s) => s.pid === pid);
      if (!seat) return;
      const was = seat.seen ?? 0;
      seat.seen = Date.now();
      if (phaseRef.current === 'play' && Date.now() - was > GONE_AFTER) sim.current?.back(pid);
    };
    const joinSeat = (pid: string) =>
      rt.channel(playerName(room, pid), (event, payload) => {
        heard(pid);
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
      game: 'evac',
      phase: phaseRef.current,
      names: seatsRef.current.slice(0, 8).map((s) => s.name),
      n: seatsRef.current.length,
    }));

    lobby.current = rt.channel(lobbyName(room), (event, payload) => {
      const o = (payload ?? {}) as Partial<Hello> & { team?: unknown };
      if (!isPid(o.pid)) return;
      const pid = o.pid;
      const list = [...seatsRef.current];
      const seat = list.find((s) => s.pid === pid);
      if (event === 'ping') {
        // A phone the big screen has lost (it went on to a new round, or was taken out) hears so.
        if (seat) heard(pid);
        else lobby.current?.send('welcome', { pid, ok: false, why: 'ไม่ได้อยู่ในห้องนี้แล้ว เข้าห้องใหม่อีกครั้งนะ' });
        return;
      }
      if ((kicked.current.get(pid) ?? 0) > Date.now()) {
        lobby.current?.send('welcome', { pid, ok: false, why: 'เจ้าของห้องเชิญออกจากห้องแล้ว' });
        return;
      }
      if (event === 'bye') {
        if (!seat) return;
        if (phaseRef.current === 'lobby') {
          seat.ch?.leave();
          update(list.filter((s) => s !== seat));
        } else sim.current?.leave(pid);
        return;
      }
      if (seat) heard(pid);
      if (event === 'team') {
        if (!seat || phaseRef.current !== 'lobby' || !isTeam(o.team) || seat.team === o.team) return;
        if (!freeUp(list, o.team)) {
          lobby.current?.send('room', roomMsg());
          return;
        }
        seat.team = o.team;
        update(list);
        sound('pick');
        return;
      }
      if (event !== 'hello') return;
      if (seat) {
        if (phaseRef.current === 'lobby') {
          seat.name = cleanName(o.name);
          seat.look = cleanLook(o.look);
          update(list);
        }
        lobby.current?.send('welcome', { pid, ok: true });
        lobby.current?.send('room', roomMsg());
        return;
      }
      if (phaseRef.current !== 'lobby') {
        lobby.current?.send('welcome', { pid, ok: false, why: 'เกมเริ่มไปแล้ว รอรอบหน้านะ' });
        return;
      }
      if (list.filter((s) => s.kind !== 'bot').length >= MAX_PLAYERS) {
        lobby.current?.send('welcome', { pid, ok: false, why: `ห้องเต็มแล้ว (${MAX_PLAYERS} คน)` });
        return;
      }
      if (list.length >= MAX_PLAYERS) {
        const bot = [...list].reverse().find((s) => s.kind === 'bot');
        if (bot) list.splice(list.indexOf(bot), 1);
      }
      // The smaller side, by people first.
      const people = (t: Team) => list.filter((s) => s.team === t && s.kind !== 'bot').length;
      let team: Team = people(0) <= people(1) ? 0 : 1;
      if (!freeUp(list, team)) team = (1 - team) as Team;
      freeUp(list, team);
      list.push({
        pid,
        name: cleanName(o.name),
        look: cleanLook(o.look),
        team,
        kind: 'phone',
        ch: joinSeat(pid),
        seen: Date.now(),
      });
      update(list);
      lobby.current?.send('welcome', { pid, ok: true });
      sound('pick');
    });

    const tick = setInterval(() => lobby.current?.send('room', roomMsg()), 4000);
    // Phones that have gone quiet: out of the room between rounds, standing still during one.
    const sweep = setInterval(() => {
      const now = Date.now();
      const quiet = (s: Seat) => s.kind === 'phone' && now - (s.seen ?? now) > GONE_AFTER;
      if (phaseRef.current === 'play') {
        for (const s of seatsRef.current) if (quiet(s)) sim.current?.leave(s.pid);
      } else if (seatsRef.current.some(quiet)) {
        for (const s of seatsRef.current) if (quiet(s)) s.ch?.leave();
        update(seatsRef.current.filter((s) => !quiet(s)));
      }
      setNow(now);
    }, 2000);
    return () => {
      clearInterval(tick);
      clearInterval(sweep);
      rt.close();
    };
  }, [update, roomMsg, freeUp]);

  const addBot = (team: Team) => {
    const list = seatsRef.current;
    if (list.length >= MAX_PLAYERS || count(list, team) >= MAX_TEAM) return;
    const name = BOT_NAMES.find((n) => !list.some((s) => s.name === n)) ?? 'บอต';
    update([...list, { pid: newPid(), name, look: randomLook(), team, kind: 'bot' }]);
  };
  const addKeys = () => {
    const list = seatsRef.current;
    if (list.length >= MAX_PLAYERS || list.some((s) => s.kind === 'keys')) return;
    const team: Team = count(list, 0) <= count(list, 1) ? 0 : 1;
    if (count(list, team) >= MAX_TEAM) return;
    update([...list, { pid: newPid(), name: 'คีย์บอร์ด', look: randomLook(), team, kind: 'keys' }]);
  };
  const kick = (pid: string) => {
    const list = seatsRef.current;
    const seat = list.find((s) => s.pid === pid);
    if (!seat) return;
    if (seat.kind === 'phone') {
      kicked.current.set(pid, Date.now() + KICK_FOR);
      lobby.current?.send('welcome', { pid, ok: false, why: 'เจ้าของห้องเชิญออกจากห้องแล้ว' });
    }
    seat.ch?.leave();
    update(list.filter((s) => s !== seat));
  };
  const swap = (pid: string) => {
    const list = [...seatsRef.current];
    const seat = list.find((s) => s.pid === pid);
    if (!seat) return;
    const to = (1 - seat.team) as Team;
    if (!freeUp(list, to)) return;
    seat.team = to;
    update(list);
  };
  const shuffle = () => {
    const list = [...seatsRef.current];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j] as Seat, list[i] as Seat];
    }
    list.forEach((s, i) => {
      s.team = (i % 2) as Team;
    });
    update(list);
  };

  const start = () => {
    let list = [...seatsRef.current];
    if (!list.length) return;
    // A side with nobody on it gets a bot, so there is always a match.
    for (const team of [0, 1] as Team[])
      if (!count(list, team)) {
        const name = BOT_NAMES.find((n) => !list.some((s) => s.name === n)) ?? 'บอต';
        list = [...list, { pid: newPid(), name, look: randomLook(), team, kind: 'bot' }];
      }
    seatsRef.current = list;
    setSeats(list);
    const s = new EvacSim();
    for (const seat of list)
      s.addPlayer(seat.pid, seat.name, dressed(seat.look, seat.team), seat.team, seat.kind === 'bot');
    for (const seat of list) {
      seat.sent = undefined;
      seat.ready = seat.kind !== 'phone';
      // Everyone starts the round counted as here; the sweep notices who is not.
      if (seat.kind === 'phone') seat.seen = Date.now();
    }
    sim.current = s;
    setOver(null);
    go('play');
  };

  const finish = useCallback(
    (s: EvacSim, walked: [number, number]) => {
      const results = s.results();
      const win = s.winner();
      const bags: [number, number] = [0, 0];
      for (const r of results) bags[r.team] += r.stats.bags;
      setOver({ results, score: [...s.score], win, bags, walked });
      results.forEach((r, i) => {
        const seat = seatsRef.current.find((x) => x.pid === r.id);
        const msg: ResMsg = { me: r, win, score: s.score, award: r.award, tips: tipsFor(i) };
        seat?.ch?.send('res', msg);
      });
      sound('win');
      const list = seatsRef.current;
      const kind = (id: string) => list.find((x) => x.pid === id)?.kind;
      void saveEvacRound({
        people: list.filter((x) => x.kind !== 'bot').length,
        bots: list.filter((x) => x.kind === 'bot').length,
        seconds: ROUND,
        score: s.score,
        results: results.map((r, i) => ({
          place: i + 1,
          name: r.name,
          score: r.points,
          color: TEAM_COLORS[r.team],
          bot: kind(r.id) === 'bot',
          survived: r.team === win,
          stats: { ...r.stats },
        })),
      }).catch(() => {});
      go('over');
    },
    [go],
  );

  if (phase === 'play' && sim.current) return <Play sim={sim.current} seats={seats} onEnd={finish} />;
  if (phase === 'over' && over)
    return (
      <Results
        over={over}
        onAgain={() => {
          for (const seat of seatsRef.current) seat.sent = undefined;
          // Bots added only to fill an empty side go again with the room.
          go('lobby');
        }}
      />
    );
  return (
    <Lobby
      code={code}
      origin={origin}
      seats={seats}
      netState={netState}
      onBot={addBot}
      onKeys={addKeys}
      onKick={kick}
      onSwap={swap}
      onShuffle={shuffle}
      onStart={start}
    />
  );
}

// ——— lobby ———

function Lobby({
  code,
  origin,
  seats,
  netState,
  onBot,
  onKeys,
  onKick,
  onSwap,
  onShuffle,
  onStart,
}: {
  code: string | null;
  origin: string;
  seats: Seat[];
  netState: string;
  onBot: (t: Team) => void;
  onKeys: () => void;
  onKick: (pid: string) => void;
  onSwap: (pid: string) => void;
  onShuffle: () => void;
  onStart: () => void;
}) {
  const join = origin ? `${origin.replace(/^https?:\/\//, '')}/join` : '/join';
  const side = (team: Team) => {
    const list = seats.filter((s) => s.team === team);
    const bots = list.filter((s) => s.kind === 'bot').length;
    return (
      <section
        aria-label={TEAM_NAMES[team]}
        className="flex min-h-0 flex-1 flex-col gap-4 px-6 pt-6 pb-4 md:px-10"
        style={{ background: TEAM_BG[team] }}
      >
        <div className={`flex items-baseline gap-3 ${team === 1 ? 'flex-row-reverse text-right' : ''}`}>
          <b
            className="rounded-2xl border-4 border-ink px-4 py-1 font-display text-3xl font-bold shadow-[0_5px_0_#1d1b18]"
            style={{ background: TEAM_COLORS[team], color: TEAM_INK[team] }}
          >
            {TEAM_NAMES[team]}
          </b>
          <span className="text-lg font-semibold text-ink">
            {list.length} คน{bots ? ` · บอต ${bots}` : ''}
            {list.length >= MAX_TEAM ? ' · เต็มแล้ว' : ''}
          </span>
        </div>
        <div className={`flex flex-1 flex-wrap content-end items-end gap-3 ${team === 1 ? 'justify-end' : ''}`}>
          {list.map((s) => (
            <div key={s.pid} className="flex flex-col items-center gap-1">
              <span
                className="rounded-xl border-[3px] border-ink px-3 font-display text-lg font-bold"
                style={{ background: TEAM_COLORS[team], color: TEAM_INK[team] }}
              >
                {s.name}
              </span>
              <Figure
                look={dressed(s.look, team)}
                pose="idle"
                face={team === 0 ? 1 : -1}
                height={140}
                label={`ตัวละครของ${s.name}`}
              />
              <span className="text-sm font-semibold text-ink">
                {s.kind === 'phone'
                  ? Date.now() - (s.seen ?? 0) > 5000
                    ? 'มือถือ · สัญญาณหาย'
                    : 'มือถือ'
                  : s.kind === 'bot'
                    ? 'บอต'
                    : 'ลูกศร Z X C'}
              </span>
              <span className="flex gap-1.5">
                <button
                  type="button"
                  aria-label={`ย้าย${s.name}ไปอีกทีม`}
                  className="h-9 cursor-pointer rounded-xl border-[3px] border-ink bg-surface px-2.5 text-sm font-bold"
                  onClick={() => onSwap(s.pid)}
                >
                  ⇄ ย้ายฝั่ง
                </button>
                <button
                  type="button"
                  aria-label={`เอา${s.name}ออกจากห้อง`}
                  className="h-9 cursor-pointer rounded-xl border-[3px] border-ink bg-[#e5482e] px-2.5 text-sm font-bold text-[#fbf8f2]"
                  onClick={() => onKick(s.pid)}
                >
                  ✕ เตะออก
                </button>
              </span>
            </div>
          ))}
          {!list.length && <p className="pb-24 text-lg text-ink-2">ยังไม่มีใคร · ถ้าว่างตอนเริ่ม บอตจะลงแทน</p>}
        </div>
        <button
          type="button"
          onClick={() => onBot(team)}
          disabled={seats.length >= MAX_PLAYERS || list.length >= MAX_TEAM}
          className={`h-12 w-fit cursor-pointer rounded-2xl border-[3px] border-ink bg-surface px-5 font-display text-lg font-bold text-ink disabled:opacity-50 ${team === 1 ? 'self-end' : ''}`}
        >
          + บอต{TEAM_NAMES[team].replace('ทีม', '')}
        </button>
      </section>
    );
  };

  return (
    <main className="flex min-h-dvh flex-col bg-[#efe6d4] text-ink">
      <header className="relative flex flex-wrap items-center justify-between gap-6 border-ink border-b-4 bg-[#d8c8a8] px-6 py-6 md:px-12">
        <div>
          <Link href="/learn" className="text-sm font-semibold underline">
            ← คลังเกม
          </Link>
          <p className="mt-2 font-semibold text-ink-2">เกมทีม · 2:30 นาที · 2–8 คน</p>
          <h1 className="font-display text-6xl font-bold leading-[1.1] text-[#fbf8f2] md:text-[96px]" style={OUTLINE}>
            ศูนย์อพยพป่วน!
          </h1>
          <p className="mt-2 max-w-2xl text-lg md:text-xl">
            จัดถุงยังชีพให้ผู้อพยพทันใจกว่าอีกทีม ระหว่างหลังคารั่ว ไฟดับ และเพื่อนที่แอบมาขโมยของ
          </p>
        </div>
        <div className="flex items-center gap-5 rounded-3xl border-4 border-ink bg-surface py-4 pr-6 pl-4 shadow-[0_6px_0_#1d1b18]">
          {code && origin && (
            <div className="flex flex-none flex-col items-center gap-1">
              <RoomQr
                text={qrJoinLink(origin, code)}
                label={`QR เข้าห้อง ${code.slice(0, 3)} ${code.slice(3)}`}
                className="size-40 rounded-xl border-[3px] border-ink md:size-44"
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

      <div className="flex flex-1 flex-col md:flex-row">
        {side(0)}
        <div aria-hidden className="w-full border-ink border-y-4 md:w-0 md:border-y-0 md:border-x-[3px]" />
        {side(1)}
      </div>

      <HowToStrip />

      <footer className="flex flex-wrap items-center gap-3 border-ink border-t-4 bg-[#d8c8a8] px-6 py-4 md:px-12">
        <span className="rounded-xl border-[3px] border-ink bg-surface px-4 py-2">
          <b>ย้ายฝั่ง</b> กดบนมือถือ หรือกดใต้ตัวละครบนจอนี้
        </span>
        <span className="rounded-xl border-[3px] border-ink bg-surface px-4 py-2">
          <b>ทีมละไม่เกิน</b> {MAX_TEAM} คน
        </span>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onShuffle}
          disabled={seats.length < 2}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-ink bg-surface px-5 font-display text-lg font-bold disabled:opacity-50"
        >
          สุ่มทีมใหม่
        </button>
        <button
          type="button"
          onClick={onKeys}
          disabled={seats.length >= MAX_PLAYERS || seats.some((s) => s.kind === 'keys')}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-ink bg-surface px-5 font-display text-lg font-bold disabled:opacity-50"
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
    </main>
  );
}

// ——— the round ———

interface Toast {
  id: number;
  text: string;
}

const KEYS: Record<string, 'l' | 'r' | 'u' | 'd' | 'a' | 'b' | 'c'> = {
  arrowleft: 'l',
  arrowright: 'r',
  arrowup: 'u',
  arrowdown: 'd',
  z: 'a',
  x: 'b',
  c: 'c',
};

function Play({
  sim,
  seats,
  onEnd,
}: {
  sim: EvacSim;
  seats: Seat[];
  onEnd: (s: EvacSim, walked: [number, number]) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(1);
  const [hud, setHud] = useState({ left: ROUND, count: 3, score: [0, 0] as [number, number], event: '', warn: '' });
  const [banner, setBanner] = useState<Toast | null>(null);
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
    const bots = seats.filter((s) => s.kind === 'bot').map((s, i) => new Bot(s.pid, 0.4 + (i % 4) * 0.15));
    const keysSeat = seats.find((s) => s.kind === 'keys');
    const held = new Set<string>();
    const onKey = (e: KeyboardEvent) => {
      const k = KEYS[e.key.toLowerCase()];
      if (!k || !keysSeat) return;
      e.preventDefault();
      if (e.type === 'keydown') held.add(k);
      else held.delete(k);
      const inp: Input = {
        x: (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0),
        y: (held.has('d') ? 1 : 0) - (held.has('u') ? 1 : 0),
        a: held.has('a'),
        b: held.has('b'),
        c: held.has('c'),
      };
      sim.setInput(keysSeat.pid, inp.x || inp.y || inp.a || inp.b || inp.c ? inp : NO_INPUT);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudAt = 0;
    let lastCount = 4;
    let toastId = 0;
    let wait = true;
    const walked: [number, number] = [0, 0];
    const pops: Pop[] = [];
    const start = last;

    const frame = (now: number) => {
      acc += Math.min(0.25, (now - last) / 1000);
      last = now;
      if (wait) {
        if (!seats.some((s) => !s.ready) || goNow.current || now - start > READY_WAIT) {
          wait = false;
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
        if (ev.k === 'pop') {
          pops.push({ ...ev, age: 0 });
          if (ev.text.startsWith('รอนาน')) walked[ev.x < W / 2 ? 0 : 1]++;
        } else if (ev.k === 'toast') {
          const id = ++toastId;
          setBanner({ id, text: ev.text });
          setTimeout(() => setBanner((t) => (t?.id === id ? null : t)), 3500);
          sound('whoosh');
        } else sound(ev.s);
      }
      sim.events.length = 0;
      for (const p of pops) p.age += 1 / 60;
      while (pops.length && (pops[0] as Pop).age > 1.2) pops.shift();

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene(c, sim, (now - start) / 1000, pops, calm);

      if (now - hudAt > 120) {
        hudAt = now;
        const n = Math.ceil(-sim.t);
        if (n !== lastCount && n >= 0) {
          sound(n === 0 ? 'go' : 'tick');
          lastCount = n;
        }
        if (wait) setWaiting(seats.filter((s) => !s.ready));
        const next = sim.next;
        setHud({
          left: Math.ceil(sim.left),
          count: n,
          score: [...sim.score],
          event: sim.event ? EVENT_NAMES[sim.event.k] : sim.rush ? 'โค้งสุดท้าย! คนมาถี่ขึ้น' : '',
          warn:
            next && next.at - sim.t <= WARN
              ? `${EVENT_NAMES[next.k].replace('!', '')} ใน ${Math.ceil(next.at - sim.t)} วิ`
              : '',
        });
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
        onEnd(sim, walked);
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

  const mm = `${Math.floor(hud.left / 60)}:${String(hud.left % 60).padStart(2, '0')}`;
  const scoreBox = (team: Team) => (
    <div
      className={`absolute top-4 flex w-[300px] items-center justify-between rounded-[18px] border-4 border-ink px-[18px] py-2.5 shadow-[0_6px_0_#1d1b18] ${team === 0 ? 'left-6' : 'right-6'}`}
      style={{ background: TEAM_COLORS[team], color: TEAM_INK[team] }}
    >
      <b className="font-display text-2xl">{TEAM_NAMES[team]}</b>
      <b className="font-display text-5xl tabular-nums">{hud.score[team].toLocaleString('th-TH')}</b>
    </div>
  );
  return (
    <main className="fixed inset-0 overflow-hidden bg-ink">
      <div
        className="absolute left-1/2 top-1/2 origin-center"
        style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        <canvas ref={canvas} style={{ width: W, height: H }} className="block" aria-label="ห้องศูนย์อพยพ" />
        {scoreBox(0)}
        {scoreBox(1)}
        <div className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-3.5 rounded-[18px] border-4 border-ink bg-surface py-2 pr-2.5 pl-5 shadow-[0_6px_0_#1d1b18]">
          <b className={`font-display text-4xl tabular-nums ${hud.left <= 30 ? 'text-alert' : ''}`}>{mm}</b>
          {(hud.warn || hud.event) && (
            <span className="rounded-xl border-[3px] border-ink bg-[#f2c230] px-3 py-1 font-display text-lg font-bold">
              {hud.event || hud.warn}
            </span>
          )}
        </div>

        {banner && (
          <div className="absolute left-1/2 top-[250px] flex -translate-x-1/2 -rotate-2 flex-col items-center whitespace-nowrap rounded-[20px] border-[5px] border-ink bg-[#f2c230] px-9 py-3.5 shadow-[0_8px_0_#1d1b18]">
            <b className="font-display text-6xl">{banner.text.split(' ')[0]}</b>
            <span className="text-xl font-semibold">{banner.text.split(' ').slice(1).join(' ')}</span>
          </div>
        )}

        {waiting && (
          <div className="absolute inset-0 grid place-items-center bg-ink/55">
            <div className="flex w-[640px] flex-col items-center gap-5 rounded-3xl border-4 border-ink bg-surface px-10 py-8 text-ink shadow-[0_8px_0_#1d1b18]">
              <p className="font-display text-4xl font-bold">รอทุกคนพร้อมก่อนเริ่ม</p>
              <p className="text-lg text-ink-2">
                พร้อมแล้ว {seats.length - waiting.length}/{seats.length} คน · ให้ทุกคนเปิดหน้าปุ่มบนมือถือไว้
              </p>
              <ul className="flex flex-wrap justify-center gap-2.5">
                {seats.map((s) => {
                  const ok = !waiting.includes(s);
                  return (
                    <li
                      key={s.pid}
                      className={`flex items-center gap-2 rounded-xl border-[3px] border-ink px-3 py-1 font-display text-lg font-bold ${ok ? '' : 'opacity-45'}`}
                      style={{ background: TEAM_COLORS[s.team], color: TEAM_INK[s.team] }}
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
          <div className="absolute inset-0 grid place-items-center bg-ink/40">
            <div className="flex max-w-[1000px] flex-col items-center gap-4 text-center text-[#fbf8f2]">
              <p className="font-display text-[180px] font-bold leading-none [text-shadow:0_8px_0_#1d1b18]">
                {hud.count}
              </p>
              <p className="font-display text-3xl font-bold">
                ดูว่าผู้อพยพที่เคาน์เตอร์อยากได้อะไร หยิบจากชั้นกลาง ใส่ถุงบนโต๊ะแพ็ก แล้วยกไปส่ง
              </p>
              <p className="text-xl">ถือของอยู่ ลูกศรสีทีมจะชี้ว่าต้องเอาไปไหน</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

// ——— the end ———

function Results({ over, onAgain }: { over: Over; onAgain: () => void }) {
  const { results, score, win, bags, walked } = over;
  const winners = results.filter((r) => (win === -1 ? true : r.team === win)).slice(0, 4);
  const awards = results.filter((r) => r.award);
  const total = bags[0] + bags[1];
  const card = (team: Team) => (
    <div
      className="flex flex-1 flex-col gap-1 rounded-3xl border-4 border-ink px-6 py-4 shadow-[0_6px_0_#1d1b18]"
      style={{ background: TEAM_COLORS[team], color: TEAM_INK[team] }}
    >
      <b className="font-display text-2xl">
        {TEAM_NAMES[team]}
        {win === team ? ' 🏆' : ''}
      </b>
      <b className="font-display text-6xl tabular-nums">{score[team].toLocaleString('th-TH')}</b>
      <span className="text-base">
        ส่งครบ {bags[team]} ถุง · เดินหนี {walked[team]} คน
      </span>
    </div>
  );
  return (
    <main className="min-h-dvh text-ink" style={{ background: win === -1 ? '#efe6d4' : TEAM_BG[win] }}>
      <div className="mx-auto grid min-h-dvh max-w-[1600px] gap-8 px-6 py-8 lg:grid-cols-[1fr_720px] lg:px-10">
        <div className="flex flex-col gap-6">
          <div>
            <p className="text-xl font-semibold">หมดเวลา! ผู้อพยพได้ของครบ {total} คน</p>
            <h1
              className="font-display text-7xl font-bold leading-[1.15] text-[#fbf8f2] md:text-[104px]"
              style={OUTLINE}
            >
              {win === -1 ? 'เสมอกัน!' : `${TEAM_NAMES[win]}ชนะ!`}
            </h1>
          </div>
          <div className="flex flex-1 flex-wrap items-end justify-center gap-4">
            {winners.map((r) => (
              <div key={r.id} className="flex flex-col items-center">
                <span
                  className="rounded-xl border-[3px] border-ink px-3 font-display text-xl font-bold"
                  style={{ background: TEAM_COLORS[r.team], color: TEAM_INK[r.team] }}
                >
                  {r.name}
                </span>
                <Figure look={r.look} pose="jump" height={220} label={`ตัวละครของ${r.name}`} />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-4">
            {card(0)}
            {card(1)}
          </div>
        </div>
        <section className="flex flex-col gap-4 self-start rounded-3xl border-4 border-ink bg-surface p-7 shadow-[0_8px_0_#1d1b18]">
          <h2 className="font-display text-3xl font-bold">รางวัลประจำรอบ</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {awards.map((r) => {
              const [title, why] = AWARDS[r.award as keyof typeof AWARDS];
              return (
                <div
                  key={r.id}
                  className="flex items-center gap-3 rounded-2xl border-[3px] border-ink bg-[#efe6d4] p-2.5"
                >
                  <Figure look={r.look} pose="idle" height={96} />
                  <div className="flex min-w-0 flex-col">
                    <b className="font-display text-lg leading-tight">{title}</b>
                    <span className="font-semibold">{r.name}</span>
                    <span className="text-sm text-ink-2">{why}</span>
                  </div>
                </div>
              );
            })}
            {!awards.length && <p className="text-ink-2">รอบนี้ยังไม่มีใครได้รางวัล</p>}
          </div>
          <div className="rounded-2xl border-[3px] border-ink bg-ink p-5 text-[#fbf8f2]">
            <b className="font-display text-xl text-[#f2c230]">ถุงยังชีพจริงที่บ้านควรมี</b>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {TIPS.slice(0, 6).map((t) => (
                <div key={t.kind} className="flex items-center gap-2.5">
                  <span className="grid size-11 flex-none place-items-center rounded-lg bg-[#fbf8f2]">
                    <SupplyIcon kind={t.kind} size={32} />
                  </span>
                  <span className="text-[15px] leading-snug">{t.text}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <span className="mr-auto text-ink-2">ทุกคนดูผลของตัวเองบนมือถือ</span>
            <Link
              href="/learn"
              className="grid h-14 place-items-center rounded-2xl border-[3px] border-ink bg-surface px-6 font-display text-lg font-bold"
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
