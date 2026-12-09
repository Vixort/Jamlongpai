'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RescueRally } from '../../_components/games/RescueRally';
import { cleanSig, hostPeer, type Link as PeerLink } from '../_party/peer';
import { qrJoinLink, RoomQr } from '../_party/RoomQr';
import { type Channel, Realtime } from '../_party/realtime';
import { answerWho } from '../_party/room';
import { Splash } from '../_party/Splash';
import { Figure } from '../flood/_game/Figure';
import { cleanLook, cleanName, type Look, randomLook } from '../flood/_game/look';
import { sound } from '../flood/_game/sound';
import { DriverBot, ThrowerBot } from './_game/bot';
import { MAP_LIST, MAPS, type MapId } from './_game/maps';
import { Minimap } from './_game/Minimap';
import {
  cleanDriver,
  cleanThrower,
  type Hello,
  hudOf,
  isPid,
  lobbyName,
  MAX_PLAYERS,
  MAX_TEAMS,
  newCode,
  newPid,
  packView,
  playerName,
  type ResMsg,
  ROLE_NAMES,
  type Role,
  type Room,
  type RoomPhase,
  type StMsg,
  tipsFor,
  type View,
  viewOf,
} from './_game/protocol';
import { REPLAY_AFTER, REPLAY_BEFORE, REPLAY_FILTER, replaySpeed, viewAt } from './_game/replay';
import {
  type Award,
  type DriverInput,
  LIMIT,
  NO_DRIVER,
  RallySim,
  type Result,
  STEP,
  TEAM_COLORS,
  TEAM_NAMES,
} from './_game/sim';
import { type Cam, World } from './_game/world3d';
import { saveRallyRound } from './actions';

interface Seat {
  pid: string;
  name: string;
  look: Look;
  team: number;
  role: Role;
  kind: 'phone' | 'bot' | 'keys';
  ch?: Channel;
  link?: PeerLink | null;
  sent?: string;
  sentAt?: number;
  snapAt?: number;
  ready?: boolean;
  seen?: number;
}

const READY_WAIT = 25_000;
const GONE_AFTER = 10_000;
const KICK_FOR = 60_000;
/** Snapshots a second over the direct link, and the budget for all phones without one (Broadcast). */
const RTC_HZ = 20;
const BROADCAST_BUDGET = 36;
const BOT_NAMES = [
  'บอตฝน',
  'บอตจ๋า',
  'บอตต้น',
  'บอตเมย์',
  'บอตบอส',
  'บอตมิว',
  'บอตแก้ม',
  'บอตโอ๊ต',
  'บอตนก',
  'บอตเปา',
  'บอตไข่',
  'บอตกล้า',
  'บอตแพร',
  'บอตปั้น',
  'บอตอุ้ม',
  'บอตจุ๊บ',
];
const OUTLINE = { WebkitTextStroke: '4px #1d1b18', paintOrder: 'stroke fill', textShadow: '0 8px 0 #1d1b18' } as const;
const ROLES: Role[] = ['driver', 'thrower'];

const dressed = (look: Look, team: number): Look => ({ ...look, shirt: TEAM_COLORS[team] ?? look.shirt });
const teamCount = (list: Seat[]) => list.reduce((m, s) => Math.max(m, s.team + 1), 0);
const botName = (list: Seat[]) => BOT_NAMES.find((n) => !list.some((s) => s.name === n)) ?? 'บอต';

/** Renumber teams 0..n−1 in order, dropping empty ones. */
function compact(list: Seat[]) {
  const used = [...new Set(list.map((s) => s.team))].sort((a, b) => a - b);
  for (const s of list) s.team = used.indexOf(s.team);
  return list;
}
/** A seat for a new person: an empty one, else one a bot holds, else a new team. */
function freeSeat(list: Seat[]): { team: number; role: Role; bot?: Seat } | null {
  const n = teamCount(list);
  for (let t = 0; t < n; t++)
    for (const role of ROLES) if (!list.some((s) => s.team === t && s.role === role)) return { team: t, role };
  for (let t = 0; t < n; t++) {
    const mates = list.filter((s) => s.team === t);
    if (mates.some((s) => s.kind !== 'bot')) {
      const bot = mates.find((s) => s.kind === 'bot');
      if (bot) return { team: t, role: bot.role, bot };
    }
  }
  if (n < MAX_TEAMS) return { team: n, role: 'driver' };
  for (let t = 0; t < n; t++) {
    const bot = list.find((s) => s.team === t && s.kind === 'bot');
    if (bot) return { team: t, role: bot.role, bot };
  }
  return null;
}

export function Host() {
  return (
    <>
      <HostGame />
      <Splash game="rally" />
    </>
  );
}

interface Over {
  results: Result[];
  awards: Award[];
  names: [string, string][];
}

type Screen = 'map' | RoomPhase;

function HostGame() {
  const [code, setCode] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  const [screen, setScreen] = useState<Screen>('map');
  const [map, setMap] = useState<MapId>('flood');
  const [seats, setSeats] = useState<Seat[]>([]);
  const [netState, setNetState] = useState<'connecting' | 'open' | 'closed' | 'off'>('connecting');
  const [over, setOver] = useState<Over | null>(null);
  const seatsRef = useRef<Seat[]>([]);
  const phaseRef = useRef<RoomPhase>('lobby');
  const mapRef = useRef<MapId>('flood');
  const lobby = useRef<Channel | null>(null);
  const sim = useRef<RallySim | null>(null);
  const kicked = useRef(new Map<string, number>());
  const [, setNow] = useState(0);

  const names = useCallback((list: Seat[]): [string, string][] => {
    const out: [string, string][] = [];
    for (let t = 0; t < teamCount(list); t++)
      out.push([
        list.find((s) => s.team === t && s.role === 'driver')?.name ?? '',
        list.find((s) => s.team === t && s.role === 'thrower')?.name ?? '',
      ]);
    return out;
  }, []);
  const roomMsg = useCallback((): Room => {
    const list = seatsRef.current;
    const seat: Record<string, [number, Role]> = {};
    for (const s of list) if (s.kind === 'phone') seat[s.pid] = [s.team, s.role];
    return { phase: phaseRef.current, map: mapRef.current, teams: names(list), seat };
  }, [names]);
  const update = useCallback(
    (next: Seat[]) => {
      compact(next);
      seatsRef.current = next;
      setSeats([...next]);
      lobby.current?.send('room', roomMsg());
    },
    [roomMsg],
  );
  const go = useCallback(
    (p: RoomPhase) => {
      phaseRef.current = p;
      setScreen(p);
      lobby.current?.send('room', roomMsg());
    },
    [roomMsg],
  );

  useEffect(() => {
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

    const heard = (pid: string) => {
      const seat = seatsRef.current.find((s) => s.pid === pid);
      if (seat) seat.seen = Date.now();
    };
    const control = (pid: string, o: { d?: unknown; t?: unknown }) => {
      const seat = seatsRef.current.find((s) => s.pid === pid);
      const s = sim.current;
      if (!seat || !s || phaseRef.current !== 'play') return;
      if (seat.role === 'driver' && o.d) {
        const d = cleanDriver(o.d);
        if (d) s.setDriver(seat.team, d);
      } else if (seat.role === 'thrower' && o.t) {
        const t = cleanThrower(o.t);
        if (t) s.setThrower(seat.team, t);
      }
    };
    const joinSeat = (pid: string) => {
      const ch = rt.channel(playerName(room, pid), (event, payload) => {
        heard(pid);
        const seat = seatsRef.current.find((s) => s.pid === pid);
        if (event === 'rd') {
          if (seat) seat.ready = true;
        } else if (event === 'in') control(pid, (payload ?? {}) as { d?: unknown; t?: unknown });
        else if (event === 'sig') {
          const sig = cleanSig(payload);
          if (!sig || !seat) return;
          seat.link?.close();
          seat.link = null;
          void hostPeer(
            sig,
            (answer) => ch.send('sig', answer),
            (text) => {
              heard(pid);
              try {
                control(pid, JSON.parse(text));
              } catch {
                // Not ours.
              }
            },
          ).then((link) => {
            const now = seatsRef.current.find((s) => s.pid === pid);
            if (now) now.link = link;
            else link?.close();
          });
        }
      });
      return ch;
    };

    answerWho(rt, room, () => ({
      game: 'rally',
      phase: phaseRef.current,
      names: seatsRef.current.slice(0, 8).map((s) => s.name),
      n: seatsRef.current.length,
    }));

    lobby.current = rt.channel(lobbyName(room), (event, payload) => {
      const o = (payload ?? {}) as Partial<Hello>;
      if (!isPid(o.pid)) return;
      const pid = o.pid;
      const list = [...seatsRef.current];
      const seat = list.find((s) => s.pid === pid);
      if (event === 'ping') {
        if (seat) heard(pid);
        else lobby.current?.send('welcome', { pid, ok: false, why: 'ไม่ได้อยู่ในห้องนี้แล้ว เข้าห้องใหม่อีกครั้งนะ' });
        return;
      }
      if ((kicked.current.get(pid) ?? 0) > Date.now()) {
        lobby.current?.send('welcome', { pid, ok: false, why: 'เจ้าของห้องเชิญออกจากห้องแล้ว' });
        return;
      }
      if (event === 'bye') {
        if (!seat || phaseRef.current === 'play') return;
        seat.ch?.leave();
        seat.link?.close();
        update(list.filter((s) => s !== seat));
        return;
      }
      if (seat) heard(pid);
      if (event === 'role') {
        if (!seat || phaseRef.current !== 'lobby') return;
        const mate = list.find((s) => s.team === seat.team && s !== seat);
        if (mate) mate.role = seat.role;
        seat.role = seat.role === 'driver' ? 'thrower' : 'driver';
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
      const spot = freeSeat(list);
      if (!spot || list.filter((s) => s.kind !== 'bot').length >= MAX_PLAYERS) {
        lobby.current?.send('welcome', { pid, ok: false, why: `ห้องเต็มแล้ว (${MAX_PLAYERS} คน)` });
        return;
      }
      if (spot.bot) list.splice(list.indexOf(spot.bot), 1);
      list.push({
        pid,
        name: cleanName(o.name),
        look: cleanLook(o.look),
        team: spot.team,
        role: spot.role,
        kind: 'phone',
        ch: joinSeat(pid),
        seen: Date.now(),
      });
      update(list);
      lobby.current?.send('welcome', { pid, ok: true });
      sound('pick');
    });

    const tick = setInterval(() => lobby.current?.send('room', roomMsg()), 4000);
    const sweep = setInterval(() => {
      const now = Date.now();
      const quiet = (s: Seat) => s.kind === 'phone' && now - (s.seen ?? now) > GONE_AFTER;
      // During a round a quiet phone's boat just keeps going; between rounds it leaves the room.
      if (phaseRef.current !== 'play' && seatsRef.current.some(quiet)) {
        for (const s of seatsRef.current)
          if (quiet(s)) {
            s.ch?.leave();
            s.link?.close();
          }
        update(seatsRef.current.filter((s) => !quiet(s)));
      }
      setNow(now);
    }, 2000);
    return () => {
      clearInterval(tick);
      clearInterval(sweep);
      for (const s of seatsRef.current) s.link?.close();
      rt.close();
    };
  }, [update, roomMsg]);

  const addBotTeam = () => {
    const list = seatsRef.current;
    if (teamCount(list) >= MAX_TEAMS) return;
    const team = teamCount(list);
    const a: Seat = { pid: newPid(), name: botName(list), look: randomLook(), team, role: 'driver', kind: 'bot' };
    const b: Seat = {
      pid: newPid(),
      name: botName([...list, a]),
      look: randomLook(),
      team,
      role: 'thrower',
      kind: 'bot',
    };
    update([...list, a, b]);
  };
  const addKeys = () => {
    const list = seatsRef.current;
    if (list.some((s) => s.kind === 'keys') || teamCount(list) >= MAX_TEAMS) return;
    const team = teamCount(list);
    update([
      ...list,
      { pid: newPid(), name: 'คีย์บอร์ด', look: randomLook(), team, role: 'driver', kind: 'keys' },
      { pid: newPid(), name: botName(list), look: randomLook(), team, role: 'thrower', kind: 'bot' },
    ]);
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
    seat.link?.close();
    // A bot left alone in its team goes too.
    let next = list.filter((s) => s !== seat);
    if (next.filter((s) => s.team === seat.team).every((s) => s.kind === 'bot'))
      next = next.filter((s) => s.team !== seat.team || seat.kind === 'bot');
    update(next);
  };
  const swapRoles = (team: number) => {
    const list = [...seatsRef.current];
    for (const s of list) if (s.team === team) s.role = s.role === 'driver' ? 'thrower' : 'driver';
    update(list);
  };
  const shuffle = () => {
    const people = seatsRef.current.filter((s) => s.kind !== 'bot');
    for (let i = people.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [people[i], people[j]] = [people[j] as Seat, people[i] as Seat];
    }
    people.forEach((s, i) => {
      s.team = Math.floor(i / 2);
      s.role = i % 2 ? 'thrower' : 'driver';
    });
    update(people);
  };

  const start = () => {
    let list = [...seatsRef.current];
    // Every team gets both seats filled, and nobody races alone.
    if (teamCount(list) < 2) {
      const team = teamCount(list);
      list.push({ pid: newPid(), name: botName(list), look: randomLook(), team, role: 'driver', kind: 'bot' });
      list.push({ pid: newPid(), name: botName(list), look: randomLook(), team, role: 'thrower', kind: 'bot' });
    }
    for (let t = 0; t < teamCount(list); t++)
      for (const role of ROLES)
        if (!list.some((s) => s.team === t && s.role === role))
          list = [...list, { pid: newPid(), name: botName(list), look: randomLook(), team: t, role, kind: 'bot' }];
    compact(list);
    seatsRef.current = list;
    setSeats(list);
    const s = new RallySim(mapRef.current, Math.floor(Math.random() * 1e9), teamCount(list));
    for (const seat of list) {
      seat.sent = undefined;
      seat.ready = seat.kind !== 'phone';
      if (seat.kind === 'phone') seat.seen = Date.now();
    }
    sim.current = s;
    setOver(null);
    go('play');
  };

  const finish = useCallback(
    (s: RallySim) => {
      const results = s.results();
      const awards = s.awards();
      const list = seatsRef.current;
      const teamNames = names(list);
      setOver({ results, awards, names: teamNames });
      for (const seat of list) {
        const me = results.find((r) => r.team === seat.team);
        if (!me || !seat.ch) continue;
        const msg: ResMsg = { me, results, names: teamNames, awards, tips: tipsFor(seat.team) };
        seat.ch.send('res', msg);
      }
      sound('win');
      void saveRallyRound({
        map: s.map,
        people: list.filter((x) => x.kind !== 'bot').length,
        bots: list.filter((x) => x.kind === 'bot').length,
        seconds: Math.round(Math.max(0, s.t)),
        results: results.map((r) => ({
          name: `${teamNames[r.team]?.[0] ?? ''} + ${teamNames[r.team]?.[1] ?? ''}`,
          score: r.score,
          color: TEAM_COLORS[r.team] ?? '#888888',
          bot: list.filter((x) => x.team === r.team).every((x) => x.kind === 'bot'),
          finished: r.finished,
          stats: {
            deck: r.deck,
            combo: r.combo,
            steals: r.steals,
            throws: r.throws,
            hits: r.hits,
            time: Math.round(r.time),
          },
        })),
      }).catch(() => {});
      go('over');
    },
    [go, names],
  );

  if (screen === 'map')
    return (
      <MapSelect
        onPick={(m) => {
          mapRef.current = m;
          setMap(m);
          go('lobby');
        }}
      />
    );
  if (screen === 'play' && sim.current) return <Play sim={sim.current} seats={seats} onEnd={finish} />;
  if (screen === 'over' && over)
    return (
      <Results
        over={over}
        onAgain={() => {
          for (const seat of seatsRef.current) seat.sent = undefined;
          go('lobby');
        }}
        onMap={() => {
          phaseRef.current = 'lobby';
          setScreen('map');
          lobby.current?.send('room', roomMsg());
        }}
      />
    );
  return (
    <Lobby
      code={code}
      origin={origin}
      map={map}
      seats={seats}
      netState={netState}
      onMap={() => setScreen('map')}
      onBots={addBotTeam}
      onKeys={addKeys}
      onKick={kick}
      onSwap={swapRoles}
      onShuffle={shuffle}
      onStart={start}
    />
  );
}

// ——— choosing the course ———

function MapSelect({ onPick }: { onPick: (m: MapId) => void }) {
  return (
    <main className="flex min-h-dvh flex-col bg-[#10202e] text-[#f4ecd8]">
      <header className="px-6 pt-8 md:px-12">
        <Link href="/learn" className="text-sm font-semibold underline">
          ← คลังเกม
        </Link>
        <p className="mt-3 font-semibold text-[#c9d4dc]">เกมทีมละ 2 คน · ราว 2 นาที · 2–16 คน</p>
        <h1 className="font-display text-6xl font-bold leading-[1.1] text-[#f6d14a] md:text-[96px]" style={OUTLINE}>
          ซิ่งกู้ภัย!
        </h1>
        <p className="mt-2 text-xl md:text-2xl">เลือกด่านก่อนเปิดห้อง ทุกทีมแข่งบนเส้นทางเดียวกัน</p>
      </header>
      <div className="grid flex-1 gap-6 p-6 md:grid-cols-2 md:p-12">
        {MAP_LIST.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={!m.ready}
            onClick={() => onPick(m.id)}
            className="group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border-4 border-[#1d1b18] bg-[#182c3d] text-left shadow-[0_8px_0_#1d1b18] transition-transform enabled:hover:-translate-y-1 disabled:cursor-not-allowed"
          >
            <div className={m.ready ? '' : 'opacity-40 grayscale'}>
              <RescueRally variant={m.id} className="block h-auto w-full" />
            </div>
            <div className="flex flex-1 flex-col gap-2 p-6">
              <span className="w-fit rounded-lg bg-[#0a1621] px-3 py-1 text-sm font-semibold">{m.vehicle}</span>
              <h2 className="font-display text-4xl font-bold">{m.name}</h2>
              <p className="text-lg text-[#c9d4dc]">{m.blurb}</p>
              {m.ready ? (
                <span className="mt-auto w-fit rounded-2xl border-[3px] border-[#1d1b18] bg-[#e89b2d] px-6 py-3 font-display text-xl font-bold text-[#1d1b18]">
                  เลือกด่านนี้ →
                </span>
              ) : (
                <span className="mt-auto w-fit rounded-2xl bg-[#0a1621] px-6 py-3 font-display text-xl font-bold">
                  เร็ว ๆ นี้
                </span>
              )}
            </div>
            {m.ready && (
              <span className="absolute top-4 right-4 rounded-full bg-[#3fa34d] px-4 py-1 font-semibold text-white">
                {MAPS[m.id].zones.length} ช่วง · {Math.round(MAPS[m.id].segs.reduce((a, s) => a + s[0], 0) / 100) / 10}{' '}
                กม.
              </span>
            )}
          </button>
        ))}
      </div>
    </main>
  );
}

// ——— lobby ———

function Lobby({
  code,
  origin,
  map,
  seats,
  netState,
  onMap,
  onBots,
  onKeys,
  onKick,
  onSwap,
  onShuffle,
  onStart,
}: {
  code: string | null;
  origin: string;
  map: MapId;
  seats: Seat[];
  netState: string;
  onMap: () => void;
  onBots: () => void;
  onKeys: () => void;
  onKick: (pid: string) => void;
  onSwap: (team: number) => void;
  onShuffle: () => void;
  onStart: () => void;
}) {
  const join = origin ? `${origin.replace(/^https?:\/\//, '')}/join` : '/join';
  const n = teamCount(seats);
  const m = MAPS[map];
  return (
    <main className="flex min-h-dvh flex-col bg-[#10202e] text-[#f4ecd8]">
      <header className="flex flex-wrap items-center justify-between gap-6 border-[#1d1b18] border-b-4 bg-[#182c3d] px-6 py-6 md:px-12">
        <div>
          <Link href="/learn" className="text-sm font-semibold underline">
            ← คลังเกม
          </Link>
          <h1
            className="mt-2 font-display text-6xl font-bold leading-[1.1] text-[#f6d14a] md:text-[88px]"
            style={OUTLINE}
          >
            ซิ่งกู้ภัย!
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-3 text-lg md:text-xl">
            <span>
              ด่าน <b>{m.name}</b> · {m.vehicle}
            </span>
            <button
              type="button"
              onClick={onMap}
              className="h-10 cursor-pointer rounded-xl border-[3px] border-[#1d1b18] bg-[#0a1621] px-3 text-base font-bold"
            >
              เปลี่ยนด่าน
            </button>
          </p>
        </div>
        <div className="flex items-center gap-5 rounded-3xl border-4 border-[#1d1b18] bg-[#f4ecd8] py-4 pr-6 pl-4 text-[#1d1b18] shadow-[0_6px_0_#1d1b18]">
          {code && origin && (
            <div className="flex flex-none flex-col items-center gap-1">
              <RoomQr
                text={qrJoinLink(origin, code)}
                label={`QR เข้าห้อง ${code.slice(0, 3)} ${code.slice(3)}`}
                className="size-40 rounded-xl border-[3px] border-[#1d1b18] md:size-44"
              />
              <span className="text-sm font-semibold">สแกนเข้าห้องเลย</span>
            </div>
          )}
          <div>
            <p className="text-base font-semibold">
              {code && origin ? 'หรือเปิดมือถือไปที่' : 'เปิดมือถือไปที่'} <b className="font-display text-xl">{join}</b>
            </p>
            <p className="mt-1 text-sm">แล้วใส่รหัสห้อง</p>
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

      <section aria-label="ทีม" className="grid flex-1 content-start gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4 md:px-12">
        {Array.from({ length: n }, (_, t) => {
          const mates = seats.filter((s) => s.team === t);
          return (
            <article
              key={TEAM_NAMES[t]}
              className="flex flex-col overflow-hidden rounded-2xl border-4 border-[#1d1b18] bg-[#182c3d] shadow-[0_5px_0_#1d1b18]"
            >
              <div className="flex items-center justify-between px-4 py-2" style={{ background: TEAM_COLORS[t] }}>
                <b className="font-display text-2xl text-white" style={{ textShadow: '0 2px 0 #1d1b18' }}>
                  {TEAM_NAMES[t]}
                </b>
                <button
                  type="button"
                  onClick={() => onSwap(t)}
                  aria-label={`สลับหน้าที่ใน${TEAM_NAMES[t]}`}
                  className="h-9 cursor-pointer rounded-xl border-[3px] border-[#1d1b18] bg-[#f4ecd8] px-2.5 text-sm font-bold text-[#1d1b18]"
                >
                  ⇄ สลับหน้าที่
                </button>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-2 p-3">
                {ROLES.map((role) => {
                  const s = mates.find((x) => x.role === role);
                  return (
                    <div
                      key={role}
                      className="flex flex-col items-center gap-1 rounded-xl bg-[#0a1621] p-2 text-center"
                    >
                      <span className="text-sm font-semibold text-[#c9d4dc]">{ROLE_NAMES[role]}</span>
                      {s ? (
                        <>
                          <Figure look={dressed(s.look, t)} pose="idle" height={90} label={`ตัวละครของ${s.name}`} />
                          <b className="font-display text-lg">{s.name}</b>
                          <span className="text-xs text-[#c9d4dc]">
                            {s.kind === 'phone'
                              ? Date.now() - (s.seen ?? 0) > 5000
                                ? 'สัญญาณหาย'
                                : 'มือถือ'
                              : s.kind === 'bot'
                                ? 'บอต'
                                : 'ลูกศร Z X C Q เว้นวรรค'}
                          </span>
                          <button
                            type="button"
                            aria-label={`เอา${s.name}ออก`}
                            onClick={() => onKick(s.pid)}
                            className="h-8 cursor-pointer rounded-lg border-2 border-[#1d1b18] bg-[#d8432b] px-2 text-xs font-bold text-white"
                          >
                            ✕ เอาออก
                          </button>
                        </>
                      ) : (
                        <span className="py-10 text-sm text-[#c9d4dc]">ว่าง · บอตจะลงแทน</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
        {!n && (
          <p className="col-span-full py-16 text-center text-xl text-[#c9d4dc]">
            ยังไม่มีใคร · สแกน QR เข้าห้อง แล้วระบบจะจับคู่ทีมละ 2 คนให้เอง
          </p>
        )}
      </section>

      <footer className="flex flex-wrap items-center gap-3 border-[#1d1b18] border-t-4 bg-[#182c3d] px-6 py-4 md:px-12">
        <span className="rounded-xl bg-[#0a1621] px-4 py-2">
          <b>คนขับ</b> บังคับเรือ ดริฟต์ เหิน · <b>คนโยนห่วง</b> โยนห่วงช่วยคุณยายบนหลังคา
        </span>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onShuffle}
          disabled={seats.filter((s) => s.kind !== 'bot').length < 2}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#f4ecd8] px-5 font-display text-lg font-bold text-[#1d1b18] disabled:opacity-50"
        >
          สุ่มคู่ใหม่
        </button>
        <button
          type="button"
          onClick={onBots}
          disabled={n >= MAX_TEAMS}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#f4ecd8] px-5 font-display text-lg font-bold text-[#1d1b18] disabled:opacity-50"
        >
          + ทีมบอต
        </button>
        <button
          type="button"
          onClick={onKeys}
          disabled={n >= MAX_TEAMS || seats.some((s) => s.kind === 'keys')}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#f4ecd8] px-5 font-display text-lg font-bold text-[#1d1b18] disabled:opacity-50"
        >
          + ขับด้วยคีย์บอร์ด
        </button>
        <button
          type="button"
          onClick={onStart}
          disabled={!seats.length}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#e89b2d] px-8 font-display text-xl font-bold text-[#1d1b18] shadow-[0_5px_0_#1d1b18] disabled:cursor-not-allowed disabled:opacity-50"
        >
          ออกเรือ! ({n}/{MAX_TEAMS} ทีม)
        </button>
      </footer>
    </main>
  );
}

// ——— the race on the big screen ———

type Director = 'auto' | 'all' | 'follow';
const DIRECTOR_NAMES: Record<Director, string> = { auto: 'อัตโนมัติ', all: 'ภาพรวม', follow: 'ตามทีละทีม' };

interface Feed {
  id: number;
  text: string;
  team: number;
}

interface Replay {
  /** Race time of the moment the replay is about, where the replay is now, and where it stops. */
  at: number;
  rt: number;
  end: number;
  team: number;
  text: string;
}

const KEYS: Record<string, 'l' | 'r' | 'b' | 'd' | 'n' | 'i' | 't' | 'p'> = {
  arrowleft: 'l',
  arrowright: 'r',
  arrowdown: 'b',
  z: 'd',
  x: 'n',
  c: 'i',
  ' ': 't',
  q: 'p',
};

function Play({ sim, seats, onEnd }: { sim: RallySim; seats: Seat[]; onEnd: (s: RallySim) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const flashEl = useRef<HTMLDivElement>(null);
  const [director, setDirector] = useState<Director>('auto');
  const directorRef = useRef<Director>('auto');
  const [hud, setHud] = useState({
    count: 3,
    left: LIMIT,
    order: [] as number[],
    s: [] as number[],
    deck: [] as number[],
    place: [] as number[],
    len: 1,
  });
  const [feed, setFeed] = useState<Feed[]>([]);
  const [replay, setReplay] = useState<{ text: string; team: number } | null>(null);
  const [waiting, setWaiting] = useState<Seat[] | null>(() => seats.filter((s) => !s.ready));
  const [focus, setFocus] = useState(0);
  const goNow = useRef(false);
  const teamNames = useRef<[string, string][]>([]);
  const lastView = useRef<View | null>(null);

  useEffect(() => {
    directorRef.current = director;
  }, [director]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const n = sim.teams;
    const tn: [string, string][] = [];
    for (let t = 0; t < n; t++)
      tn.push([
        seats.find((s) => s.team === t && s.role === 'driver')?.name ?? '',
        seats.find((s) => s.team === t && s.role === 'thrower')?.name ?? '',
      ]);
    teamNames.current = tn;
    const world = new World(cv, sim.track, n, false);
    const fit = () => world.resize(cv.clientWidth, cv.clientHeight);
    fit();
    window.addEventListener('resize', fit);

    const drivers = seats
      .filter((s) => s.kind === 'bot' && s.role === 'driver')
      .map((s, i) => new DriverBot(s.team, 0.45 + (i % 4) * 0.15));
    const throwers = seats
      .filter((s) => s.kind === 'bot' && s.role === 'thrower')
      .map((s, i) => new ThrowerBot(s.team, 0.45 + ((i + 2) % 4) * 0.15));
    const keysSeat = seats.find((s) => s.kind === 'keys');
    const held = new Set<string>();
    const keyIn: DriverInput = { ...NO_DRIVER };
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (e.type === 'keydown' && ['1', '2', '3'].includes(key)) {
        setDirector((['auto', 'all', 'follow'] as const)[Number(key) - 1]!);
        return;
      }
      const k = KEYS[key];
      if (!k || !keysSeat) return;
      e.preventDefault();
      if (e.type === 'keydown' && !e.repeat) {
        if (k === 'n') keyIn.n++;
        if (k === 'i') keyIn.i++;
        if (k === 't') keyIn.tr++;
        if (k === 'p') keyIn.pl++;
      }
      if (e.type === 'keydown') held.add(k);
      else held.delete(k);
      keyIn.st = (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0);
      keyIn.dr = held.has('d');
      keyIn.br = held.has('b');
      sim.setDriver(keysSeat.team, { ...keyIn });
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    const phones = seats.filter((s) => s.kind === 'phone');
    const stFor = (s: Seat): StMsg => ({
      phase: sim.over ? 'end' : 'play',
      map: sim.map,
      seed: sim.seed,
      team: s.team,
      role: s.role,
      teams: tn,
      rdy: !!s.ready,
    });

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudAt = 0;
    let netAt = 0;
    let lastCount = 4;
    let feedId = 0;
    let wait = true;
    let ended = false;
    const start = last;
    const history: View[] = [];
    let rp: Replay | null = null;
    let lastReplay = -99;
    let pendingReplay: { at: number; e: number; team: number; text: string } | null = null;
    // In and out of a replay: a white flash and the picture drained to black and white.
    const flash = (on: boolean) => {
      flashEl.current?.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
      cv.style.filter = on ? REPLAY_FILTER : '';
    };
    // The director: who the camera is on, until when.
    let shot: { cam: Cam; until: number } | null = null;
    let followI = 0;
    let followAt = 0;
    let overAt = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      acc += dt;
      last = now;
      if (wait) {
        if (!seats.some((s) => !s.ready) || goNow.current || now - start > READY_WAIT) {
          wait = false;
          setWaiting(null);
        }
        acc = 0;
      }
      while (acc >= STEP) {
        for (const b of drivers) sim.setDriver(b.team, { ...b.input(sim, STEP) });
        for (const b of throwers) {
          const t = b.input(sim, STEP);
          sim.setThrower(b.team, { ...t, th: [...t.th] });
        }
        sim.step();
        acc -= STEP;
      }
      const view = viewOf(sim);
      lastView.current = view;
      if (!history.length || view.t > history[history.length - 1]!.t) history.push(view);
      // Four seconds back, and nothing dropped while a replay is still reading it.
      if (!rp) while (history.length && history[0]!.t < sim.t - 4) history.shift();

      for (const ev of sim.events) {
        if (ev.k === 'item') continue;
        if (ev.heat >= 0.5 || ev.k === 'finish') {
          const id = ++feedId;
          setFeed((f) => [...f.slice(-3), { id, text: ev.text, team: ev.team }]);
          setTimeout(() => setFeed((f) => f.filter((x) => x.id !== id)), 4000);
        }
        if (ev.k === 'crash') sound('boom');
        else if (ev.k === 'save') sound('save');
        else if (ev.k === 'drop') sound('splash');
        else if (ev.k === 'steal') sound('honk');
        else if (ev.k === 'finish') sound('go');
        if (ev.heat >= 0.5 && directorRef.current === 'auto' && !rp)
          shot = { cam: { k: 'chase', team: ev.team, far: true }, until: sim.t + 4 };
        if (
          ev.heat >= 0.8 &&
          (ev.k === 'crash' || ev.k === 'steal' || ev.k === 'air') &&
          sim.t - lastReplay > 12 &&
          !pendingReplay &&
          !rp
        )
          // A jump is worth seeing up in the air, half a second after take-off.
          pendingReplay = { at: sim.t + 0.8, e: sim.t + (ev.k === 'air' ? 0.5 : 0), team: ev.team, text: ev.text };
      }
      sim.events.length = 0;

      // Slow-motion replay of the moment, while the race goes on for the phones.
      if (pendingReplay && sim.t >= pendingReplay.at) {
        const e = pendingReplay.e;
        rp = {
          at: e,
          rt: Math.max(history[0]?.t ?? e, e - REPLAY_BEFORE),
          end: e + REPLAY_AFTER,
          team: pendingReplay.team,
          text: pendingReplay.text,
        };
        lastReplay = sim.t;
        pendingReplay = null;
        setReplay({ text: rp.text, team: rp.team });
        world.cut();
        flash(true);
      }
      let cam: Cam;
      const sp = rp ? replaySpeed(rp.rt, rp.at) : 1;
      if (rp) rp.rt += dt * sp;
      const f = rp && rp.rt < rp.end ? viewAt(history, rp.rt) : undefined;
      if (rp && !f) {
        rp = null;
        setReplay(null);
        flash(false);
        world.cut();
      }
      world.slow = rp ? sp : 1;
      if (rp && f) {
        world.setView(f);
        const b = f.boats[rp.team];
        cam = { k: 'orbit', x: b?.x ?? 0, z: b?.z ?? 0, y: b?.y ?? 0, yaw: b?.yaw ?? 0 };
      } else {
        world.setView(view);
        const order = sim.order();
        const racing = order.filter((b) => b.place === 0).map((b) => b.team);
        const lead = order[0]?.team ?? 0;
        const d = directorRef.current;
        if (d === 'all') cam = { k: 'over', teams: racing.length ? racing : [lead] };
        else if (d === 'follow') {
          if (sim.t - followAt > 7) {
            followAt = sim.t;
            followI = (followI + 1) % sim.teams;
            world.cut();
            setFocus(followI);
          }
          cam = { k: 'chase', team: followI, far: true };
        } else {
          if (shot && sim.t > shot.until) shot = null;
          if (!shot && sim.t > 0 && sim.t - overAt > 14) {
            overAt = sim.t;
            shot = { cam: { k: 'over', teams: racing.length ? racing : [lead] }, until: sim.t + 4 };
          }
          cam =
            shot?.cam ??
            (sim.t < 0 ? { k: 'over', teams: [...Array(sim.teams).keys()] } : { k: 'chase', team: lead, far: true });
        }
      }
      world.render(cam, dt);

      // Team name tags over the boats.
      const shown = f ?? view;
      shown?.boats.forEach((b, i) => {
        const el = labels.current[i];
        if (!el) return;
        const p = world.project(b.x, b.y + 4, b.z);
        if (!p) {
          el.style.display = 'none';
          return;
        }
        el.style.display = 'block';
        el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
      });

      // To the phones: the race over the direct link 20 times a second, slower over Broadcast.
      // On a steady beat (not whenever a frame happens to be late enough), so phones see even steps.
      if (now - netAt >= 1000 / RTC_HZ - 4) {
        netAt = now - netAt > 200 ? now : netAt + 1000 / RTC_HZ;
        const packed = JSON.stringify(packView(view));
        const slow = phones.filter((s) => !s.link?.open).length;
        const slowEvery = 1000 / Math.max(1, Math.min(5, BROADCAST_BUDGET / Math.max(1, slow)));
        for (const s of phones) {
          const h = hudOf(sim, s.team);
          if (s.link?.open) s.link.send(`{"v":${packed},"h":${JSON.stringify(h)}}`);
          else if (now - (s.snapAt ?? 0) > slowEvery && s.ch?.send('snap', { v: JSON.parse(packed), h }))
            s.snapAt = now;
          const st = stFor(s);
          const json = JSON.stringify(st);
          if (json !== s.sent || now - (s.sentAt ?? 0) > 2500) {
            if (s.ch?.send('st', st)) {
              s.sent = json;
              s.sentAt = now;
            }
          }
        }
      }

      if (now - hudAt > 150) {
        hudAt = now;
        const count = Math.ceil(-sim.t);
        if (count !== lastCount && count >= 0 && !wait) {
          sound(count === 0 ? 'go' : 'tick');
          lastCount = count;
        }
        if (wait) setWaiting(seats.filter((s) => !s.ready));
        const order = sim.order();
        setHud({
          count: wait ? 3 : count,
          left: Math.max(0, Math.ceil(LIMIT - Math.max(0, sim.t))),
          order: order.map((b) => b.team),
          s: sim.boats.map((b) => b.s),
          deck: sim.boats.map((b) => b.deck.length),
          place: sim.boats.map((b) => b.place),
          len: sim.track.length - 30,
        });
      }
      if (sim.over && !ended) {
        ended = true;
        setTimeout(() => onEnd(sim), 2500);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      cv.style.filter = '';
      world.dispose();
    };
  }, [sim, seats, onEnd]);

  const tn = teamNames.current;
  return (
    <main className="fixed inset-0 overflow-hidden bg-[#10202e] font-body text-white">
      <canvas ref={canvas} className="absolute inset-0 block h-full w-full transition-[filter] duration-300" />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 transition-opacity ${replay ? 'opacity-0' : ''}`}
      >
        {Array.from({ length: sim.teams }, (_, i) => (
          <span
            key={TEAM_NAMES[i]}
            ref={(el) => {
              labels.current[i] = el;
            }}
            className="absolute top-0 left-0 whitespace-nowrap rounded-lg border-2 border-[#1d1b18] px-2 py-0.5 font-display text-lg font-bold"
            style={{ background: TEAM_COLORS[i], textShadow: '0 1px 0 #1d1b18' }}
          >
            {TEAM_NAMES[i]}
            {hud.deck[i] ? ` · ยาย ${hud.deck[i]}` : ''}
          </span>
        ))}
      </div>

      {/* Course strip: where every boat is along the one route. */}
      <div
        className={`absolute top-4 left-1/2 w-[min(860px,56vw)] -translate-x-1/2 rounded-2xl bg-[rgba(11,15,20,0.78)] px-5 py-3 transition-opacity ${replay ? 'opacity-0' : ''}`}
      >
        <div className="flex items-center justify-between text-sm text-[#c9d4dc]">
          <span>เริ่ม</span>
          <span className="font-display text-2xl text-white">
            {Math.floor(hud.left / 60)}:{String(hud.left % 60).padStart(2, '0')}
          </span>
          <span>ศูนย์อพยพ</span>
        </div>
        <div className="relative mt-2 h-4 rounded-full bg-[#2d6191]">
          {hud.s.map((s, i) => (
            <span
              key={TEAM_NAMES[i]}
              className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
              style={{ left: `${Math.min(100, (s / hud.len) * 100)}%`, background: TEAM_COLORS[i] }}
            />
          ))}
        </div>
      </div>

      {/* The course from above, top right. */}
      <div className={`absolute top-4 right-4 transition-opacity ${replay ? 'opacity-0' : ''}`}>
        <Minimap track={sim.track} view={lastView} size={200} />
      </div>

      {/* Standings */}
      <ol
        className={`absolute top-4 left-4 flex w-64 flex-col gap-1.5 transition-opacity ${replay ? 'opacity-0' : ''}`}
      >
        {hud.order.map((t, i) => (
          <li
            key={t}
            className="flex items-center gap-2 rounded-xl bg-[rgba(11,15,20,0.78)] px-3 py-1.5"
            style={{ borderLeft: `8px solid ${TEAM_COLORS[t]}` }}
          >
            <b className="w-6 font-display text-xl">{hud.place[t] || i + 1}</b>
            <span className="flex-1 truncate text-sm">
              <b>{TEAM_NAMES[t]}</b>
              <br />
              <span className="text-[#c9d4dc]">
                {tn[t]?.[0]} · {tn[t]?.[1]}
              </span>
            </span>
            <span className="rounded-lg bg-[#7a5aa6] px-2 py-0.5 text-sm font-bold">ยาย {hud.deck[t] ?? 0}</span>
            {hud.place[t] ? (
              <span role="img" aria-label="เข้าเส้นชัยแล้ว">
                🏁
              </span>
            ) : null}
          </li>
        ))}
      </ol>

      {/* Camera */}
      <div className="absolute right-4 bottom-4 flex flex-col items-end gap-2">
        <span className="rounded-lg bg-[rgba(11,15,20,0.78)] px-3 py-1 text-sm text-[#c9d4dc]">
          กล้อง · กด 1 2 3{director === 'follow' ? ` · กำลังตาม${TEAM_NAMES[focus]}` : ''}
        </span>
        <div className="flex gap-2">
          {(['auto', 'all', 'follow'] as Director[]).map((d, i) => (
            <button
              key={d}
              type="button"
              aria-pressed={director === d}
              onClick={() => setDirector(d)}
              className={`h-12 cursor-pointer rounded-xl border-[3px] border-[#1d1b18] px-4 font-display text-lg font-bold ${director === d ? 'bg-[#e89b2d] text-[#1d1b18]' : 'bg-[#182c3d] text-white'}`}
            >
              {i + 1} {DIRECTOR_NAMES[d]}
            </button>
          ))}
        </div>
      </div>

      {/* What just happened */}
      <ul className="absolute bottom-4 left-4 flex flex-col gap-2" aria-live="polite">
        {feed.map((f) => (
          <li
            key={f.id}
            className="rounded-xl border-[3px] border-[#1d1b18] px-4 py-2 font-display text-xl font-bold"
            style={{ background: TEAM_COLORS[f.team] }}
          >
            {f.text}
          </li>
        ))}
      </ul>

      {/* Replay: black bars, a dark edge and fine scan lines over the black-and-white picture. */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${replay ? '' : 'opacity-0'}`}
      >
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.6) 100%)' }}
        />
        <div
          className="absolute inset-0 opacity-25"
          style={{ background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.35) 0 1px, transparent 1px 4px)' }}
        />
      </div>
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 flex h-[11vh] items-center gap-3 bg-black px-10 transition-transform duration-300 ease-out ${replay ? '' : '-translate-y-full'}`}
      >
        <span className="size-4 animate-pulse rounded-full bg-[#ff3b30]" />
        <b className="font-display text-4xl tracking-[0.2em]">รีเพลย์</b>
        <span className="ml-auto font-display text-2xl text-[#c9d4dc]">สโลว์โมชัน</span>
      </div>
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 flex h-[11vh] items-center justify-center gap-4 bg-black transition-transform duration-300 ease-out ${replay ? '' : 'translate-y-full'}`}
      >
        {replay && (
          <>
            <span
              className="rounded-lg border-2 border-white px-3 py-1 font-display text-2xl font-bold"
              style={{ background: TEAM_COLORS[replay.team] }}
            >
              {TEAM_NAMES[replay.team]}
            </span>
            <b className="font-display text-4xl">{replay.text}</b>
          </>
        )}
      </div>
      <div ref={flashEl} aria-hidden className="pointer-events-none absolute inset-0 bg-white opacity-0" />

      {hud.count > 0 && !waiting?.length && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="font-display text-[220px] font-bold text-[#f6d14a]" style={OUTLINE}>
            {hud.count}
          </span>
        </div>
      )}

      {waiting && waiting.length > 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-[rgba(16,32,46,0.8)]">
          <div className="flex max-w-xl flex-col items-center gap-4 rounded-3xl border-4 border-[#1d1b18] bg-[#182c3d] p-8 text-center">
            <h2 className="font-display text-4xl font-bold">รอมือถือโหลดฉาก…</h2>
            <p className="text-lg text-[#c9d4dc]">ให้ทุกคนหมุนมือถือเป็นแนวนอน</p>
            <ul className="flex flex-wrap justify-center gap-2">
              {waiting.map((s) => (
                <li
                  key={s.pid}
                  className="rounded-lg px-3 py-1 font-semibold"
                  style={{ background: TEAM_COLORS[s.team] }}
                >
                  {s.name}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                goNow.current = true;
              }}
              className="h-12 cursor-pointer rounded-xl border-[3px] border-[#1d1b18] bg-[#e89b2d] px-6 font-display text-lg font-bold text-[#1d1b18]"
            >
              เริ่มเลยไม่ต้องรอ
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

// ——— results ———

function Results({ over, onAgain, onMap }: { over: Over; onAgain: () => void; onMap: () => void }) {
  const ranked = [...over.results].sort((a, b) => b.score - a.score);
  return (
    <main className="flex min-h-dvh flex-col gap-6 bg-[#10202e] p-6 text-[#f4ecd8] md:p-12">
      <h1 className="font-display text-6xl font-bold text-[#f6d14a] md:text-[88px]" style={OUTLINE}>
        ถึงศูนย์อพยพแล้ว!
      </h1>
      <ol className="grid gap-3 md:grid-cols-2">
        {ranked.map((r, i) => (
          <li
            key={r.team}
            className="flex items-center gap-4 rounded-2xl border-4 border-[#1d1b18] bg-[#182c3d] p-4 shadow-[0_5px_0_#1d1b18]"
            style={{ borderLeft: `14px solid ${TEAM_COLORS[r.team]}` }}
          >
            <b className="font-display text-5xl">{i + 1}</b>
            <div className="flex-1">
              <b className="font-display text-2xl">{TEAM_NAMES[r.team]}</b>
              <p className="text-[#c9d4dc]">
                {over.names[r.team]?.[0]} · {over.names[r.team]?.[1]}
              </p>
              <p className="mt-1 text-sm">
                ยาย {r.deck} คน · {r.finished ? `เข้าเส้นชัยที่ ${r.place}` : 'ไม่ทันเส้นชัย'} · คอมโบ {r.combo} · ขโมย{' '}
                {r.steals} · โยนโดน {r.hits}/{r.throws}
              </p>
            </div>
            <b className="font-display text-4xl text-[#f6d14a]">{r.score}</b>
          </li>
        ))}
      </ol>
      {over.awards.length > 0 && (
        <section className="flex flex-wrap gap-3">
          {over.awards.map((a) => (
            <div
              key={a.title}
              className="rounded-2xl border-4 border-[#1d1b18] p-4"
              style={{ background: TEAM_COLORS[a.team] }}
            >
              <b className="font-display text-2xl">{a.title}</b>
              <p>
                {TEAM_NAMES[a.team]} · {a.text}
              </p>
            </div>
          ))}
        </section>
      )}
      <div className="mt-auto flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onAgain}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#e89b2d] px-8 font-display text-xl font-bold text-[#1d1b18] shadow-[0_5px_0_#1d1b18]"
        >
          เล่นอีกรอบ
        </button>
        <button
          type="button"
          onClick={onMap}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#f4ecd8] px-6 font-display text-xl font-bold text-[#1d1b18]"
        >
          เปลี่ยนด่าน
        </button>
      </div>
    </main>
  );
}
