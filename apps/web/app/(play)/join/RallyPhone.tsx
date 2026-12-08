'use client';

import { type PointerEvent as RPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cleanSig, phonePeer } from '../_party/peer';
import { type Channel, Realtime } from '../_party/realtime';
import { Figure } from '../flood/_game/Figure';
import { cleanLook, cleanName, type Look, randomLook } from '../flood/_game/look';
import { ITEMS } from '../rally/_game/items';
import { MAPS } from '../rally/_game/maps';
import { PixelIcon } from '../rally/_game/PixelIcon';
import {
  cleanHud,
  cleanSt,
  driverWire,
  type Hud,
  hudItem,
  isRole,
  lobbyName,
  newPid,
  playerName,
  type ResMsg,
  ROLE_NAMES,
  type Role,
  type Room,
  type StMsg,
  throwerWire,
  unpackView,
  type View,
  type Welcome,
} from '../rally/_game/protocol';
import {
  BIG_CATCH,
  CATCH,
  type DriverInput,
  MAGNET,
  TEAM_COLORS,
  TEAM_NAMES,
  type ThrowerInput,
} from '../rally/_game/sim';
import { buildTrack } from '../rally/_game/track';
import { type Cam, lerpView, World } from '../rally/_game/world3d';
import { LookStep, store } from './Phone';

type Step = 'look' | 'wait' | 'play' | 'over';
const BG = '#10202e';

/** Full screen and turned sideways, where the browser allows it (Android Chrome; iPhones ignore it). */
async function landscape() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch {
    // Not allowed here; the turn-your-phone screen covers it.
  }
}

function usePortrait() {
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(orientation: portrait)');
    const on = () => setPortrait(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return portrait;
}

/** The phone side of ซิ่งกู้ภัย!, once the room code has been checked. */
export function RallyPhone({ code, onLeave }: { code: string; onLeave: (why: string) => void }) {
  const [step, setStep] = useState<Step>('look');
  const [name, setName] = useState('');
  const [look, setLook] = useState<Look | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [st, setSt] = useState<StMsg | null>(null);
  const [res, setRes] = useState<ResMsg | null>(null);
  const [net, setNet] = useState('');
  const [inRoom, setInRoom] = useState(false);
  const [error, setError] = useState('');
  const pid = useRef('');
  const rt = useRef<Realtime | null>(null);
  const lobby = useRef<Channel | null>(null);
  const mine = useRef<Channel | null>(null);
  const welcomed = useRef(false);
  const stepRef = useRef<Step>('look');
  const me = useRef({ name: '', look: null as Look | null });
  const onLeaveRef = useRef(onLeave);
  onLeaveRef.current = onLeave;
  /** The play screen listens here for what comes on this phone's own channel. */
  const relay = useRef<((event: string, payload: unknown) => void) | null>(null);

  const goStep = useCallback((s: Step) => {
    stepRef.current = s;
    setStep(s);
  }, []);

  useEffect(() => {
    let id = '';
    try {
      id = window.sessionStorage.getItem('rally-pid') ?? '';
      if (!id) {
        id = newPid();
        window.sessionStorage.setItem('rally-pid', id);
      }
    } catch {
      id = newPid();
    }
    pid.current = id;
    setName(store.get('flood-name') ?? '');
    let saved: Look | null = null;
    try {
      saved = cleanLook(JSON.parse(store.get('flood-look') ?? 'null'));
    } catch {
      saved = null;
    }
    setLook(store.get('flood-look') ? saved : randomLook());
  }, []);

  useEffect(() => {
    me.current = { name, look };
  }, [name, look]);

  const hello = useCallback(
    () => lobby.current?.send('hello', { pid: pid.current, name: cleanName(me.current.name), look: me.current.look }),
    [],
  );
  useEffect(() => {
    if (step !== 'wait' || welcomed.current) return;
    hello();
    const t = setInterval(() => {
      if (welcomed.current) clearInterval(t);
      else hello();
    }, 1500);
    return () => clearInterval(t);
  }, [step, hello]);
  useEffect(() => {
    if (!inRoom) return;
    const t = setInterval(() => lobby.current?.send('ping', { pid: pid.current }), 3000);
    return () => clearInterval(t);
  }, [inRoom]);
  useEffect(() => {
    const bye = () => lobby.current?.send('bye', { pid: pid.current });
    window.addEventListener('pagehide', bye);
    return () => {
      window.removeEventListener('pagehide', bye);
      bye();
      rt.current?.close();
    };
  }, []);

  const connect = () => {
    if (rt.current) {
      welcomed.current = false;
      setInRoom(false);
      goStep('wait');
      return;
    }
    const r = Realtime.fromEnv();
    if (!r) {
      setError('เว็บนี้ยังไม่ได้ตั้งค่าการเชื่อมต่อ');
      return;
    }
    rt.current = r;
    r.onState = (s) => setNet(s === 'open' ? '' : s === 'closed' ? 'หลุดการเชื่อมต่อ กำลังต่อใหม่…' : 'กำลังเชื่อมต่อ…');
    lobby.current = r.channel(
      lobbyName(code),
      (event, payload) => {
        if (event === 'welcome') {
          const o = (payload ?? {}) as Partial<Welcome>;
          if (o.pid !== pid.current) return;
          if (o.ok) {
            welcomed.current = true;
            setInRoom(true);
            setError('');
          } else onLeaveRef.current(o.why ?? 'เข้าห้องไม่ได้');
        }
        if (event === 'room') {
          const o = (payload ?? {}) as Partial<Room>;
          if (o.phase !== 'lobby' && o.phase !== 'play' && o.phase !== 'over') return;
          const teams = (Array.isArray(o.teams) ? o.teams : []).slice(0, 8).map((t) => {
            const a = Array.isArray(t) ? t : [];
            return [String(a[0] ?? '').slice(0, 16), String(a[1] ?? '').slice(0, 16)] as [string, string];
          });
          const seat: Room['seat'] = {};
          if (o.seat && typeof o.seat === 'object')
            for (const [k, v] of Object.entries(o.seat))
              if (Array.isArray(v) && typeof v[0] === 'number' && isRole(v[1])) seat[k] = [v[0], v[1]];
          setRoom({ phase: o.phase, map: o.map === 'fire' ? 'fire' : 'flood', teams, seat });
          if (o.phase === 'lobby' && stepRef.current === 'play') goStep('wait');
        }
      },
      () => {
        if (stepRef.current === 'wait') hello();
      },
    );
    mine.current = r.channel(playerName(code, pid.current), (event, payload) => {
      if (event === 'st') {
        const o = cleanSt(payload);
        if (!o) return;
        setSt((prev) => (prev && JSON.stringify(prev) === JSON.stringify(o) ? prev : o));
        if (o.phase === 'play' && (stepRef.current === 'wait' || stepRef.current === 'over')) {
          setRes(null);
          goStep('play');
        }
        return;
      }
      if (event === 'res') {
        setRes(payload as ResMsg);
        goStep('over');
        return;
      }
      relay.current?.(event, payload);
    });
    goStep('wait');
  };

  const seat = room?.seat[pid.current] ?? (st ? ([st.team, st.role] as [number, Role]) : null);

  if (step === 'look' && look)
    return (
      <LookStep
        name={name}
        setName={setName}
        look={look}
        setLook={setLook}
        onReady={() => {
          store.set('flood-name', name);
          store.set('flood-look', JSON.stringify(look));
          welcomed.current = false;
          setInRoom(false);
          connect();
        }}
      />
    );
  if (step === 'play' && st)
    return <RallyPlay st={st} mine={mine} relay={relay} onRd={() => mine.current?.send('rd', {})} net={net} />;
  if (step === 'over' && res) return <Over res={res} onAgain={() => goStep('wait')} />;
  return (
    <Wait
      seat={seat}
      room={room}
      look={look}
      inRoom={inRoom}
      net={net}
      error={error}
      onSwap={() => lobby.current?.send('role', { pid: pid.current })}
      onLook={() => goStep('look')}
    />
  );
}

// ——— waiting in the room ———

function Wait({
  seat,
  room,
  look,
  inRoom,
  net,
  error,
  onSwap,
  onLook,
}: {
  seat: [number, Role] | null;
  room: Room | null;
  look: Look | null;
  inRoom: boolean;
  net: string;
  error: string;
  onSwap: () => void;
  onLook: () => void;
}) {
  const [team, role] = seat ?? [null, null];
  const mates = team !== null ? room?.teams[team] : undefined;
  const partner = role === 'driver' ? mates?.[1] : mates?.[0];
  const color = team !== null ? (TEAM_COLORS[team] ?? '#888') : '#2f7fd0';
  return (
    <main className="flex min-h-dvh flex-col gap-4 p-5 text-[#f4ecd8]" style={{ background: BG }}>
      <p className="font-semibold text-[#c9d4dc]">ซิ่งกู้ภัย! · ด่าน{MAPS[room?.map ?? 'flood'].name}</p>
      {!inRoom ? (
        <p className="text-xl">{error || net || 'กำลังเข้าห้อง…'}</p>
      ) : (
        <>
          <section
            className="flex items-center gap-4 rounded-2xl border-4 border-[#1d1b18] p-4"
            style={{ background: color }}
          >
            {look && <Figure look={{ ...look, shirt: color }} pose="idle" height={110} label="ตัวละครของคุณ" />}
            <div>
              <b className="font-display text-3xl text-white" style={{ textShadow: '0 2px 0 #1d1b18' }}>
                {team !== null ? TEAM_NAMES[team] : 'รอจัดทีม…'}
              </b>
              <p className="mt-1 text-lg font-semibold text-white">
                คุณเป็น <b>{role ? ROLE_NAMES[role] : '…'}</b>
              </p>
              <p className="text-white/90">คู่หู: {partner || 'บอตจะลงแทน'}</p>
            </div>
          </section>
          <button
            type="button"
            onClick={onSwap}
            disabled={!seat}
            className="h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#f4ecd8] font-display text-xl font-bold text-[#1d1b18] disabled:opacity-50"
          >
            ⇄ สลับหน้าที่กับคู่หู
          </button>
          <section className="rounded-2xl bg-[#182c3d] p-4">
            {role === 'thrower' ? (
              <ul className="flex flex-col gap-2">
                <li>🎯 ลากนิ้วถอยหลังแล้วปล่อย โยนห่วงให้คุณยายบนหลังคา</li>
                <li>🪢 คุณยายจับห่วงได้แล้ว รัวปุ่ม "สาวเชือก!" ดึงขึ้นเรือ</li>
                <li>👀 กดปุ่มมุมซ้ายเพื่อมองอีกฝั่งเรือ</li>
              </ul>
            ) : (
              <ul className="flex flex-col gap-2">
                <li>🕹️ นิ้วซ้ายลากซ้ายขวาเพื่อเลี้ยว เรือเร่งเอง</li>
                <li>💨 กดดริฟต์ค้างในโค้ง ปล่อยแล้วพุ่ง · กดตอน "1" ได้ออกตัวเพอร์เฟกต์</li>
                <li>🛟 ชะลอใกล้หลังคาที่มีคุณยาย ให้คู่หูโยนห่วงได้</li>
              </ul>
            )}
          </section>
          <button
            type="button"
            onClick={() => void landscape()}
            className="h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#e89b2d] font-display text-xl font-bold text-[#1d1b18] shadow-[0_4px_0_#1d1b18]"
          >
            เต็มจอแนวนอน รอออกเรือ
          </button>
          <p className="text-center text-[#c9d4dc]">รอเจ้าของห้องกด "ออกเรือ!" บนจอใหญ่</p>
          <button type="button" onClick={onLook} className="cursor-pointer text-sm underline">
            เปลี่ยนชื่อหรือหน้าตา
          </button>
        </>
      )}
    </main>
  );
}

// ——— the race on the phone ———

interface Snap {
  at: number;
  v: View;
}

function RallyPlay({
  st,
  mine,
  relay,
  onRd,
  net,
}: {
  st: StMsg;
  mine: React.RefObject<Channel | null>;
  relay: React.RefObject<((event: string, payload: unknown) => void) | null>;
  onRd: () => void;
  net: string;
}) {
  const portrait = usePortrait();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [hud, setHud] = useState<Hud | null>(null);
  const [direct, setDirect] = useState(false);
  const [side, setSide] = useState<-1 | 1>(1);
  const sideRef = useRef<-1 | 1>(1);
  const worldRef = useRef<World | null>(null);
  const lastView = useRef<View | null>(null);
  const sendRef = useRef<(msg: { d?: unknown; t?: unknown }, urgent: boolean) => void>(() => {});
  const track = useMemo(() => buildTrack(st.map, st.seed), [st.map, st.seed]);
  const { team, role } = st;
  const onRdRef = useRef(onRd);
  onRdRef.current = onRd;

  useEffect(() => {
    sideRef.current = side;
  }, [side]);

  // Tell the big screen we are here until it says it heard.
  useEffect(() => {
    if (!loaded || st.rdy) return;
    onRdRef.current();
    const t = setInterval(() => onRdRef.current(), 1000);
    return () => clearInterval(t);
  }, [loaded, st.rdy]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const snaps: Snap[] = [];
    let gap = 200;
    const take = (raw: unknown, h: unknown) => {
      const v = unpackView(raw);
      if (!v) return;
      const now = performance.now();
      const prev = snaps[snaps.length - 1];
      if (prev) {
        if (v.t <= prev.v.t) return;
        gap = gap * 0.8 + (now - prev.at) * 0.2;
      }
      snaps.push({ at: now, v });
      if (snaps.length > 12) snaps.shift();
      const hh = cleanHud(h);
      if (hh) setHud((old) => (old && JSON.stringify(old) === JSON.stringify(hh) ? old : hh));
    };

    // The direct link, with the slow Broadcast path underneath until it opens.
    let open = false;
    const makePeer = () =>
      phonePeer(
        (s) => mine.current?.send('sig', s),
        (text) => {
          try {
            const o = JSON.parse(text) as { v?: unknown; h?: unknown };
            take(o.v, o.h);
          } catch {
            // Not ours.
          }
        },
        (o) => {
          open = o;
          setDirect(o);
        },
      );
    let peer = makePeer();
    const retry = setTimeout(() => {
      if (!open) {
        peer?.close();
        peer = makePeer();
      }
    }, 9000);
    relay.current = (event, payload) => {
      if (event === 'snap') {
        const o = (payload ?? {}) as { v?: unknown; h?: unknown };
        if (!open) take(o.v, o.h);
      } else if (event === 'sig') {
        const s = cleanSig(payload);
        if (s) void peer?.answer(s);
      }
    };
    let lastSent = '';
    let sentAt = 0;
    let trailing: ReturnType<typeof setTimeout> | null = null;
    sendRef.current = (msg, urgent) => {
      const json = JSON.stringify(msg);
      const now = performance.now();
      if (open && peer) {
        if (json !== lastSent || now - sentAt > 200) {
          peer.send(json);
          lastSent = json;
          sentAt = now;
        }
        return;
      }
      // Broadcast: only changes, at most 8 a second, the last one always goes.
      if (json === lastSent) return;
      const go = () => {
        mine.current?.send('in', msg);
        lastSent = json;
        sentAt = performance.now();
      };
      if (urgent || now - sentAt > 125) go();
      else {
        if (trailing) clearTimeout(trailing);
        trailing = setTimeout(go, 125 - (now - sentAt));
      }
    };

    const world = new World(cv, track, Math.max(1, st.teams.length), true);
    worldRef.current = world;
    const fit = () => world.resize(window.innerWidth, window.innerHeight);
    fit();
    window.addEventListener('resize', fit);
    let raf = 0;
    let last = performance.now();
    let first = true;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!snaps.length) return;
      if (first) {
        first = false;
        setLoaded(true);
      }
      const delay = Math.max(70, Math.min(600, gap * 1.6));
      const at = now - delay;
      let v = snaps[snaps.length - 1]!.v;
      for (let i = snaps.length - 1; i > 0; i--) {
        const a = snaps[i - 1]!;
        const b = snaps[i]!;
        if (a.at <= at && at <= b.at) {
          v = lerpView(a.v, b.v, (at - a.at) / Math.max(1, b.at - a.at));
          break;
        }
        if (i === 1 && at < a.at) v = a.v;
      }
      lastView.current = v;
      world.setView(v);
      const cam: Cam = role === 'driver' ? { k: 'chase', team } : { k: 'side', team, side: sideRef.current };
      world.render(cam, dt);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(retry);
      if (trailing) clearTimeout(trailing);
      window.removeEventListener('resize', fit);
      relay.current = null;
      peer?.close();
      world.dispose();
      worldRef.current = null;
    };
  }, [track, team, role, st.teams.length, mine, relay]);

  const color = TEAM_COLORS[team] ?? '#888';
  const count = hud ? Math.ceil(-hud.t) : 3;
  return (
    <main className="fixed inset-0 touch-none select-none overflow-hidden text-white" style={{ background: BG }}>
      <canvas ref={canvas} className="absolute inset-0 block h-full w-full" />
      {loaded && hud && (
        <>
          <TopBar hud={hud} color={color} team={team} />
          {role === 'driver' ? (
            <DriverPad hud={hud} send={sendRef} lastView={lastView} team={team} />
          ) : (
            <ThrowerPad
              hud={hud}
              send={sendRef}
              world={worldRef}
              lastView={lastView}
              team={team}
              side={side}
              setSide={setSide}
              track={track}
            />
          )}
          {hud.toast && (
            <p className="pointer-events-none absolute top-[38%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[rgba(11,15,20,0.78)] px-4 py-1.5 font-display text-xl font-bold text-[#f6d14a]">
              {hud.toast}
            </p>
          )}
          {hud.wrong > 0 && (
            <p className="pointer-events-none absolute top-[22%] left-1/2 -translate-x-1/2 rounded-xl bg-[#d8432b] px-5 py-2 font-display text-2xl font-bold">
              ผิดทาง! กลับหลังหัน
            </p>
          )}
          {hud.rev > 0 && (
            <p className="pointer-events-none absolute top-[22%] left-1/2 -translate-x-1/2 rounded-xl bg-[#7a5aa6] px-5 py-2 font-display text-xl font-bold">
              ตกใจเสียงแตร! พวงมาลัยกลับด้าน
            </p>
          )}
          {hud.fog > 0 && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 backdrop-blur-[6px]"
              style={{
                background: 'radial-gradient(circle at 50% 50%, rgba(220,240,255,0.35), rgba(200,230,255,0.85))',
              }}
            />
          )}
          {count > 0 && (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-[120px] font-bold text-[#f6d14a] [text-shadow:0_6px_0_#1d1b18]">
              {count}
            </p>
          )}
          {hud.place > 0 && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[rgba(16,32,46,0.55)]">
              <b className="font-display text-6xl text-[#f6d14a] [text-shadow:0_5px_0_#1d1b18]">
                เข้าเส้นชัยที่ {hud.place}!
              </b>
              <p className="mt-2 text-xl">พาคุณยายมาได้ {hud.deck} คน · รอดูผลบนจอใหญ่</p>
            </div>
          )}
        </>
      )}
      {!loaded && <Loading st={st} net={net} />}
      {(net || (!direct && loaded)) && (
        <p className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 text-xs text-white/70">
          {net || 'สัญญาณช้า ภาพอาจกระตุก'}
        </p>
      )}
      {portrait && <Rotate />}
    </main>
  );
}

function Loading({ st, net }: { st: StMsg; net: string }) {
  const mates = st.teams[st.team];
  const tip = ROLE_NAMES[st.role];
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center"
      style={{ background: BG }}
    >
      <b className="font-display text-4xl text-[#f6d14a]">กำลังโหลดฉาก…</b>
      <div className="h-3 w-64 overflow-hidden rounded-full bg-[#182c3d]">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-[#e89b2d]" />
      </div>
      <p className="text-lg">
        {TEAM_NAMES[st.team]} · คุณเป็น<b>{tip}</b> · คู่หู {st.role === 'driver' ? mates?.[1] : mates?.[0]}
      </p>
      <p className="text-[#c9d4dc]">{net || 'รอเพื่อนคนอื่นอีกนิด แล้วนับถอยหลังพร้อมกัน'}</p>
    </div>
  );
}

function Rotate() {
  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-6 p-8 text-center"
      style={{ background: BG }}
    >
      <svg
        width="120"
        height="120"
        viewBox="0 0 120 120"
        aria-hidden
        className="animate-[spin_2.4s_ease-in-out_infinite]"
      >
        <rect x="38" y="14" width="44" height="92" rx="8" fill="#182c3d" stroke="#f4ecd8" strokeWidth="5" />
        <circle cx="60" cy="94" r="4" fill="#f4ecd8" />
      </svg>
      <b className="font-display text-3xl">หมุนมือถือเป็นแนวนอน</b>
      <p className="text-[#c9d4dc]">เกมนี้เล่นแนวนอนเท่านั้น ปิดล็อกหมุนจอก่อนนะ</p>
      <button
        type="button"
        onClick={() => void landscape()}
        className="h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#e89b2d] px-6 font-display text-xl font-bold text-[#1d1b18]"
      >
        เต็มจอแนวนอน
      </button>
    </div>
  );
}

function TopBar({ hud, color, team }: { hud: Hud; color: string; team: number }) {
  const left = Math.max(0, Math.ceil(210 - Math.max(0, hud.t)));
  return (
    <div className="pointer-events-none absolute top-2 right-2 left-2 flex items-start justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="rounded-xl px-3 py-1 font-display text-2xl font-bold" style={{ background: color }}>
          {hud.rank}/{hud.n}
        </span>
        <span className="rounded-xl bg-[rgba(11,15,20,0.78)] px-3 py-1 text-sm">
          {TEAM_NAMES[team]} ·{' '}
          <b>
            ยาย {hud.deck}/{hud.cap}
          </b>
        </span>
      </div>
      <div className="w-40 rounded-xl bg-[rgba(11,15,20,0.78)] px-3 py-1.5">
        <div className="h-2 rounded-full bg-[#2d6191]">
          <div
            className="h-full rounded-full"
            style={{ width: `${Math.min(100, (hud.s / Math.max(1, hud.len)) * 100)}%`, background: color }}
          />
        </div>
        <p className="mt-0.5 text-center text-xs text-[#c9d4dc]">อีก {Math.max(0, hud.len - hud.s)} ม. ถึงศูนย์อพยพ</p>
      </div>
      <span className="rounded-xl bg-[rgba(11,15,20,0.78)] px-3 py-1 font-['Pixelify_Sans',monospace] text-xl">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </span>
    </div>
  );
}

function ItemButton({ id, onUse, extra }: { id: number; onUse: () => void; extra?: string }) {
  const it = hudItem(id);
  return (
    <button
      type="button"
      aria-label={it ? `ใช้ไอเทม ${ITEMS[it].name}` : 'ยังไม่มีไอเทม'}
      onPointerDown={(e) => {
        e.preventDefault();
        if (it) onUse();
      }}
      className={`flex size-[72px] cursor-pointer flex-col items-center justify-center rounded-2xl border-[3px] bg-[#0a1621] ${it ? 'border-[#f6d14a]' : 'border-white/20'}`}
    >
      {it ? <PixelIcon kind={ITEMS[it].icon} size={46} /> : <PixelIcon kind="box" size={34} />}
      {extra && <span className="text-[10px] leading-none">{extra}</span>}
    </button>
  );
}

// ——— driver ———

function DriverPad({
  hud,
  send,
  lastView,
  team,
}: {
  hud: Hud;
  send: React.RefObject<(msg: { d?: unknown }, urgent: boolean) => void>;
  lastView: React.RefObject<View | null>;
  team: number;
}) {
  const inp = useRef<DriverInput>({ st: 0, dr: false, br: false, n: 0, i: 0, tr: 0 });
  const steer = useRef<{ id: number; x: number } | null>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const [air, setAir] = useState(false);
  const [drift, setDrift] = useState(false);
  const push = useCallback((urgent = false) => send.current({ d: driverWire(inp.current) }, urgent), [send]);

  // Heartbeat, so the big screen always has the latest even if one message got lost.
  useEffect(() => {
    const t = setInterval(() => {
      push();
      setAir((lastView.current?.boats[team]?.y ?? 0) > 0.3);
    }, 100);
    return () => clearInterval(t);
  }, [push, lastView, team]);

  const onSteer = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.type === 'pointerdown') {
      e.currentTarget.setPointerCapture(e.pointerId);
      steer.current = { id: e.pointerId, x: e.clientX };
    }
    const s = steer.current;
    if (!s || s.id !== e.pointerId) return;
    if (e.type === 'pointerup' || e.type === 'pointercancel') {
      steer.current = null;
      inp.current.st = 0;
    } else {
      inp.current.st = Math.max(-1, Math.min(1, (e.clientX - s.x) / 70));
    }
    if (knob.current) knob.current.style.transform = `translateX(${inp.current.st * 70}px)`;
    push();
  };
  const charges = Math.floor(hud.ch);
  const lvColor = ['#c9d4dc', '#8fd3f4', '#e89b2d', '#b77bff'][hud.lv] ?? '#c9d4dc';

  return (
    <>
      <div
        role="slider"
        aria-label="พวงมาลัย ลากซ้ายขวา"
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={0}
        tabIndex={0}
        className="absolute bottom-0 left-0 h-[70%] w-[45%]"
        onPointerDown={onSteer}
        onPointerMove={onSteer}
        onPointerUp={onSteer}
        onPointerCancel={onSteer}
      >
        <div className="absolute bottom-8 left-8 flex h-16 w-[220px] items-center justify-center rounded-full border-[3px] border-white/50 bg-[rgba(11,15,20,0.45)]">
          <span className="absolute left-3 text-2xl opacity-70">◀</span>
          <span className="absolute right-3 text-2xl opacity-70">▶</span>
          <span
            ref={knob}
            className="size-14 rounded-full border-[3px] border-[#1d1b18] bg-[#f4ecd8] shadow-[0_3px_0_#1d1b18]"
          />
        </div>
      </div>
      <div className="absolute right-3 bottom-3 flex items-end gap-3">
        <div className="flex flex-col items-center gap-2">
          <ItemButton
            id={hud.d}
            onUse={() => {
              inp.current.i++;
              push(true);
            }}
          />
          <button
            type="button"
            aria-label={`ไนโตร เหลือ ${charges} ช่อง`}
            onPointerDown={(e) => {
              e.preventDefault();
              inp.current.n++;
              push(true);
            }}
            className="flex h-14 w-[72px] cursor-pointer flex-col items-center justify-center rounded-2xl border-[3px] border-[#1d1b18] bg-[#2f7fd0] font-display font-bold"
          >
            ไนโตร
            <span className="flex gap-0.5">
              {/* The gauge: each slot fills as the boat drifts, a full one is a nitro to fire. */}
              {[0, 1, 2].map((k) => (
                <span key={k} className="h-2 w-4 overflow-hidden rounded-sm bg-white/20">
                  <span
                    className="block h-full bg-[#f6d14a]"
                    style={{ width: `${Math.max(0, Math.min(1, hud.ch - k)) * 100}%` }}
                  />
                </span>
              ))}
            </span>
          </button>
        </div>
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            aria-label="เบรก"
            onPointerDown={(e) => {
              e.preventDefault();
              inp.current.br = true;
              push(true);
            }}
            onPointerUp={() => {
              inp.current.br = false;
              push(true);
            }}
            onPointerCancel={() => {
              inp.current.br = false;
              push(true);
            }}
            className="h-12 w-24 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#5b636b] font-display text-lg font-bold"
          >
            ชะลอ
          </button>
          <button
            type="button"
            aria-label={air ? 'ทำท่าตอนลอย' : 'ดริฟต์ กดค้าง'}
            onPointerDown={(e) => {
              e.preventDefault();
              if (air) inp.current.tr++;
              inp.current.dr = true;
              setDrift(true);
              push(true);
            }}
            onPointerUp={() => {
              inp.current.dr = false;
              setDrift(false);
              push(true);
            }}
            onPointerCancel={() => {
              inp.current.dr = false;
              setDrift(false);
              push(true);
            }}
            className="size-28 cursor-pointer rounded-full border-4 border-[#1d1b18] font-display text-2xl font-bold text-[#1d1b18] shadow-[0_5px_0_#1d1b18]"
            style={{ background: air ? '#f6d14a' : drift ? lvColor : '#e89b2d' }}
          >
            {air ? 'ท่า!' : 'ดริฟต์'}
          </button>
        </div>
      </div>
      <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg bg-[rgba(11,15,20,0.6)] px-3 py-1 text-sm">
        {hud.spd} กม./ชม.
      </span>
    </>
  );
}

// ——— thrower ———

function ThrowerPad({
  hud,
  send,
  world,
  lastView,
  team,
  side,
  setSide,
  track,
}: {
  hud: Hud;
  send: React.RefObject<(msg: { t?: unknown }, urgent: boolean) => void>;
  world: React.RefObject<World | null>;
  lastView: React.RefObject<View | null>;
  team: number;
  side: -1 | 1;
  setSide: (s: -1 | 1) => void;
  track: ReturnType<typeof buildTrack>;
}) {
  const inp = useRef<ThrowerInput>({ i: 0, th: [0, 1, 0, 0], re: false });
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const marker = useRef<HTMLDivElement>(null);
  const reelOff = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [aiming, setAiming] = useState<{ ok: boolean; dist: number } | null>(null);
  const [ahead, setAhead] = useState<{ d: number; side: number }[]>([]);
  const push = useCallback((urgent = false) => send.current({ t: throwerWire(inp.current) }, urgent), [send]);
  // The view turns by itself to the side of the next grandma, unless the player just turned it.
  const sideNow = useRef(side);
  sideNow.current = side;
  const turnedAt = useRef(0);
  const roping = useRef(false);
  roping.current = hud.rope > 0;

  useEffect(() => {
    const t = setInterval(() => {
      push();
      // Grandmas still waiting in the next 120 m, for the strip at the top.
      const v = lastView.current;
      const b = v?.boats[team];
      if (!v || !b) return;
      const gone = new Set(v.gone);
      const dx = Math.sin(b.yaw);
      const dz = Math.cos(b.yaw);
      const list: { d: number; side: number }[] = [];
      for (const [i, g] of track.grandmas.entries()) {
        if (gone.has(i)) continue;
        const f = (g.x - b.x) * dx + (g.z - b.z) * dz;
        if (f < -5 || f > 120) continue;
        const r = -(g.x - b.x) * Math.cos(b.yaw) + (g.z - b.z) * Math.sin(b.yaw);
        list.push({ d: Math.round(f), side: r >= 0 ? 1 : -1 });
      }
      list.sort((a, b) => a.d - b.d);
      setAhead(list.slice(0, 6));
      const next = list.find((a) => a.d > -2 && a.d < 60);
      if (next && next.side !== sideNow.current && !roping.current && Date.now() - turnedAt.current > 4000)
        setSide(next.side as -1 | 1);
    }, 150);
    return () => clearInterval(t);
  }, [push, lastView, team, track, setSide]);

  /** Slingshot: pull back from where the finger went down; the ring goes the other way, further. */
  const target = (e: { clientX: number; clientY: number }) => {
    const d = drag.current;
    const w = world.current;
    if (!d || !w) return null;
    const ax = window.innerWidth / 2;
    const ay = window.innerHeight * 0.78;
    const sx = ax + (d.x - e.clientX) * 2.6;
    const sy = ay + (d.y - e.clientY) * 2.6;
    const p = w.pick((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1, 2.6);
    return { sx, sy, p };
  };
  const toBoat = (p: { x: number; z: number }) => {
    const b = lastView.current?.boats[team];
    if (!b) return null;
    const ox = p.x - b.x;
    const oz = p.z - b.z;
    const f = ox * Math.sin(b.yaw) + oz * Math.cos(b.yaw);
    const r = -ox * Math.cos(b.yaw) + oz * Math.sin(b.yaw);
    return { f, side: (r >= 0 ? 1 : -1) as -1 | 1, l: Math.abs(r) - 1.2 };
  };
  /** The waiting grandma nearest a point on the water, within `r` metres. */
  const grandmaNear = (p: { x: number; z: number }, r: number) => {
    const v = lastView.current;
    const gone = new Set(v?.gone ?? []);
    let best: { x: number; z: number } | null = null;
    let bd = r;
    const consider = (x: number, z: number) => {
      const dist = Math.hypot(x - p.x, z - p.z);
      if (dist < bd) {
        bd = dist;
        best = { x, z };
      }
    };
    for (const [i, g] of track.grandmas.entries()) if (!gone.has(i)) consider(g.x, g.z);
    for (const l of v?.loose ?? []) if (l[1] === 3) consider(l[2], l[4]);
    return best as { x: number; z: number } | null;
  };
  const throwAt = (p: { x: number; z: number }) => {
    const tb = toBoat(p);
    if (!tb) return;
    inp.current.th = [inp.current.th[0] + 1, tb.side, tb.f, Math.max(3, Math.min(18, tb.l))];
    push(true);
  };
  const onAim = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.type === 'pointerdown') {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const t = target(e);
    if (e.type === 'pointerup') {
      drag.current = null;
      setAiming(null);
      if (marker.current) marker.current.style.display = 'none';
      const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y) > 20;
      if (!moved) {
        // A tap on (or near) a grandma throws straight to her.
        const w = world.current;
        const p = w?.pick((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1, 2.6);
        const g = p ? grandmaNear(p, 9) : null;
        if (g) throwAt(g);
        return;
      }
      const tb = t?.p ? toBoat(t.p) : null;
      if (tb && tb.l > 1) {
        inp.current.th = [inp.current.th[0] + 1, tb.side, tb.f, Math.max(3, Math.min(18, tb.l))];
        push(true);
      }
      return;
    }
    if (e.type === 'pointercancel') {
      drag.current = null;
      setAiming(null);
      if (marker.current) marker.current.style.display = 'none';
      return;
    }
    if (!t || !marker.current) return;
    marker.current.style.display = 'block';
    marker.current.style.transform = `translate(${t.sx}px, ${t.sy}px) translate(-50%, -50%)`;
    // Is a grandma close enough to where it would land for the ring to go to her?
    const radius = (hud.big > 0 ? BIG_CATCH : CATCH) * (hud.mega > 0 ? 1.6 : 1) * MAGNET;
    const tb = t.p ? toBoat(t.p) : null;
    setAiming({ ok: !!t.p && !!grandmaNear(t.p, radius), dist: Math.round(tb ? Math.hypot(tb.f, tb.l) : 0) });
  };

  const reel = () => {
    inp.current.re = true;
    push(true);
    if (reelOff.current) clearTimeout(reelOff.current);
    reelOff.current = setTimeout(() => {
      inp.current.re = false;
      push(true);
    }, 280);
  };
  const other = ahead.find((a) => a.side !== side);
  const radiusPx = hud.big > 0 ? 90 : 60;

  return (
    <>
      <div
        className="absolute inset-0"
        onPointerDown={onAim}
        onPointerMove={onAim}
        onPointerUp={onAim}
        onPointerCancel={onAim}
        aria-label="แตะที่คุณยาย หรือลากนิ้วถอยหลังแล้วปล่อย เพื่อโยนห่วง"
        role="application"
      />
      <div
        ref={marker}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 hidden rounded-[50%] border-4"
        style={{
          width: radiusPx * 2,
          height: radiusPx * 0.8,
          borderColor: aiming?.ok ? '#3fa34d' : '#ffffff',
          background: aiming?.ok ? 'rgba(63,163,77,0.3)' : 'rgba(255,255,255,0.15)',
        }}
      />
      {aiming && (
        <p
          className="pointer-events-none absolute top-[30%] left-1/2 -translate-x-1/2 rounded-lg px-3 py-1 font-semibold"
          style={{ background: aiming.ok ? '#3fa34d' : 'rgba(11,15,20,0.78)' }}
        >
          {aiming.ok ? 'ตรงเป้า' : 'ยังไม่โดนใคร'} · {aiming.dist} ม.
        </p>
      )}
      {!aiming && hud.rope === 0 && (
        <p className="pointer-events-none absolute bottom-[42%] left-1/2 -translate-x-1/2 rounded-full bg-[rgba(11,15,20,0.7)] px-4 py-1.5 text-sm">
          แตะที่คุณยายเพื่อโยนห่วง หรือลากถอยหลังแล้วปล่อย
        </p>
      )}
      <div className="absolute top-14 left-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            turnedAt.current = Date.now();
            setSide(side === 1 ? -1 : 1);
          }}
          className={`flex h-11 cursor-pointer items-center gap-1 rounded-xl px-3 font-semibold ${other ? 'bg-[#e89b2d] text-[#1d1b18]' : 'bg-[rgba(11,15,20,0.78)]'}`}
        >
          ⟲ มองกราบ{side === 1 ? 'ซ้าย' : 'ขวา'}
        </button>
        <span className="rounded-xl bg-[rgba(11,15,20,0.78)] px-3 py-1.5 text-sm">
          ยายข้างหน้า:{' '}
          {ahead.length
            ? ahead
                .slice(0, 3)
                .map((a) => `${a.side === 1 ? 'ขวา' : 'ซ้าย'} ${a.d} ม.`)
                .join(' · ')
            : 'ยังไม่เห็น'}
        </span>
      </div>
      <div className="absolute right-3 bottom-3 flex items-end gap-3">
        <ItemButton
          id={hud.ti}
          extra={hud.big > 0 ? `ห่วงยักษ์ ×${hud.big}` : undefined}
          onUse={() => {
            inp.current.i++;
            push(true);
          }}
        />
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            reel();
          }}
          disabled={hud.rope === 0}
          className="h-20 w-32 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#e89b2d] font-display text-2xl font-bold text-[#1d1b18] shadow-[0_4px_0_#9a6232] disabled:opacity-40"
        >
          สาวเชือก!
          {hud.rope > 0 && <span className="block text-sm">อีก {hud.rope} ม.</span>}
        </button>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1 rounded-xl bg-[rgba(11,15,20,0.78)] px-3 py-2">
        <span className="mr-1 text-sm text-[#c9d4dc]">
          ท้ายเรือ {hud.deck}/{hud.cap}
        </span>
        {Array.from({ length: hud.cap }, (_, k) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: seats on the deck, fixed in place
            key={k}
            className="h-[18px] w-[14px] rounded-[3px] border-2"
            style={{
              background: k < hud.deck ? '#7a5aa6' : 'transparent',
              borderColor: k < hud.deck ? '#f4ecd8' : 'rgba(255,255,255,0.4)',
            }}
          />
        ))}
      </div>
    </>
  );
}

// ——— after the round ———

function Over({ res, onAgain }: { res: ResMsg; onAgain: () => void }) {
  const ranked = [...res.results].sort((a, b) => b.score - a.score);
  const myRank = ranked.findIndex((r) => r.team === res.me.team) + 1;
  return (
    <main className="flex min-h-dvh flex-col gap-4 p-5 text-[#f4ecd8]" style={{ background: BG }}>
      <b className="font-display text-5xl text-[#f6d14a]">ที่ {myRank} คะแนน!</b>
      <p className="text-lg">
        {TEAM_NAMES[res.me.team]} · {res.me.score} แต้ม · ยาย {res.me.deck} คน ·{' '}
        {res.me.finished ? `เข้าเส้นชัยที่ ${res.me.place}` : 'ไม่ทันเส้นชัย'}
      </p>
      {res.awards
        .filter((a) => a.team === res.me.team)
        .map((a) => (
          <p key={a.title} className="rounded-xl bg-[#e89b2d] px-4 py-2 font-display text-xl font-bold text-[#1d1b18]">
            🏅 {a.title} · {a.text}
          </p>
        ))}
      <section className="rounded-2xl bg-[#182c3d] p-4">
        <b className="font-display text-xl">ช่วยคนในน้ำท่วมจริง</b>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5">
          {res.tips.slice(0, 3).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <button
        type="button"
        onClick={onAgain}
        className="mt-auto h-14 cursor-pointer rounded-2xl border-[3px] border-[#1d1b18] bg-[#e89b2d] font-display text-xl font-bold text-[#1d1b18]"
      >
        รอรอบต่อไป
      </button>
    </main>
  );
}
