'use client';

import { type PointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import { type Channel, Realtime } from '../_party/realtime';
import {
  type InMsg,
  isTeam,
  lobbyName,
  MAX_TEAM,
  newPid,
  playerName,
  type ResMsg,
  type Room,
  type StMsg,
  type Welcome,
} from '../evac/_game/protocol';
import { SupplyIcon } from '../evac/_game/SupplyIcon';
import { AWARDS, type Team } from '../evac/_game/sim';
import { NAMES, TEAM_COLORS, TEAM_INK, TEAM_NAMES } from '../evac/_game/supplies';
import { HowToCards } from '../evac/HowTo';
import { Figure } from '../flood/_game/Figure';
import { cleanLook, cleanName, type Look, randomLook } from '../flood/_game/look';
import { LookStep, Shell, store } from './Phone';

type Step = 'look' | 'wait' | 'play' | 'over';
const TEAM_BG = ['#f6c79a', '#a9c8e6'] as const;
const dressed = (look: Look, team: Team | null): Look => (team === null ? look : { ...look, shirt: TEAM_COLORS[team] });

/** The phone side of ศูนย์อพยพป่วน!, once the room code has been checked. */
export function EvacPhone({ code, onLeave }: { code: string; onLeave: (why: string) => void }) {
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

  const goStep = useCallback((s: Step) => {
    stepRef.current = s;
    setStep(s);
  }, []);

  useEffect(() => {
    let id = '';
    try {
      id = window.sessionStorage.getItem('evac-pid') ?? '';
      if (!id) {
        id = newPid();
        window.sessionStorage.setItem('evac-pid', id);
      }
    } catch {
      id = newPid();
    }
    pid.current = id;
    // The same character as in the other games.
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

  // While in the room, a sign of life every few seconds, so the big screen knows who is still here.
  useEffect(() => {
    if (!inRoom) return;
    const ping = () => lobby.current?.send('ping', { pid: pid.current });
    const t = setInterval(ping, 3000);
    return () => clearInterval(t);
  }, [inRoom]);

  const heard = st?.rdy === true;
  useEffect(() => {
    if (step !== 'play' || heard) return;
    const rd = () => mine.current?.send('rd', {});
    rd();
    const t = setInterval(rd, 1000);
    return () => clearInterval(t);
  }, [step, heard]);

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
          const teams = Array.isArray(o.teams) ? o.teams : [[], []];
          const names = (v: unknown) =>
            Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 8) : [];
          const side: Record<string, Team> = {};
          if (o.side && typeof o.side === 'object')
            for (const [k, v] of Object.entries(o.side)) if (isTeam(v)) side[k] = v;
          setRoom({ phase: o.phase, n: Number(o.n) || 0, teams: [names(teams[0]), names(teams[1])], side });
          if (o.phase === 'play' && welcomed.current && stepRef.current === 'wait') goStep('play');
          if (o.phase === 'lobby' && stepRef.current === 'play') goStep('wait');
        }
      },
      () => {
        if (stepRef.current === 'wait') hello();
      },
    );
    mine.current = r.channel(playerName(code, pid.current), (event, payload) => {
      if (event === 'st') {
        const o = payload as StMsg;
        setSt(o);
        // A new round began while this phone was still on the last one's result.
        if (stepRef.current === 'wait' || (stepRef.current === 'over' && o.phase !== 'end')) {
          setRes(null);
          goStep('play');
        }
      }
      if (event === 'res') {
        setRes(payload as ResMsg);
        goStep('over');
      }
    });
    goStep('wait');
  };

  const team = room?.side[pid.current] ?? st?.team ?? null;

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
  if (step === 'play')
    return <Controller st={st} send={(i) => mine.current?.send('in', i)} net={net} name={cleanName(name)} />;
  if (step === 'over' && res && look)
    return (
      <ResultStep
        res={res}
        look={look}
        again={room?.phase === 'lobby'}
        onAgain={() => {
          setRes(null);
          setSt(null);
          welcomed.current = false;
          setInRoom(false);
          goStep('wait');
        }}
        onLook={() => goStep('look')}
      />
    );
  if (!look) return <Shell>{null}</Shell>;
  return (
    <WaitStep
      code={code}
      name={cleanName(name)}
      look={look}
      team={inRoom ? team : null}
      room={room}
      status={error || net || (inRoom ? 'รอโฮสต์กดเริ่มเกม' : 'กำลังเข้าห้อง…')}
      onSwap={(t) => lobby.current?.send('team', { pid: pid.current, team: t })}
      onLook={() => goStep('look')}
    />
  );
}

function WaitStep({
  code,
  name,
  look,
  team,
  room,
  status,
  onSwap,
  onLook,
}: {
  code: string;
  name: string;
  look: Look;
  team: Team | null;
  room: Room | null;
  status: string;
  onSwap: (t: Team) => void;
  onLook: () => void;
}) {
  const other = team === null ? null : ((1 - team) as Team);
  const full =
    other !== null &&
    (room?.teams[other].length ?? 0) >= MAX_TEAM &&
    !room?.teams[other].some((n) => n.startsWith('บอต'));
  return (
    <main
      className="flex min-h-dvh flex-col gap-4 px-5 pt-5 pb-6 text-ink"
      style={{ background: team === null ? '#efe6d4' : TEAM_BG[team] }}
    >
      <div className="flex items-center justify-between text-sm font-semibold">
        <span>
          ห้อง {code.slice(0, 3)} {code.slice(3)}
        </span>
        <span>ศูนย์อพยพป่วน!</span>
      </div>
      <div className="flex flex-col items-center rounded-3xl border-4 border-ink bg-surface px-4 pt-4 pb-3 shadow-[0_6px_0_#1d1b18]">
        <span className="text-sm text-ink-2">ตอนนี้คุณอยู่</span>
        <b
          className="rounded-xl border-[3px] border-ink px-4 font-display text-3xl font-bold"
          style={team === null ? undefined : { background: TEAM_COLORS[team], color: TEAM_INK[team] }}
        >
          {team === null ? 'กำลังเข้าห้อง…' : TEAM_NAMES[team]}
        </b>
        <Figure look={dressed(look, team)} pose="idle" height={180} label="ตัวละครของฉัน" />
        <span className="font-display text-xl font-bold">{name}</span>
      </div>
      {other !== null && (
        <button
          type="button"
          disabled={full || room?.phase !== 'lobby'}
          onClick={() => onSwap(other)}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-ink font-display text-xl font-bold shadow-[0_5px_0_#1d1b18] disabled:cursor-not-allowed disabled:opacity-50"
          style={{ background: TEAM_COLORS[other], color: TEAM_INK[other] }}
        >
          ย้ายไป{TEAM_NAMES[other]}
        </button>
      )}
      {full && <span className="text-center text-sm font-semibold">อีกทีมเต็มแล้ว ย้ายไม่ได้</span>}
      <div className="grid grid-cols-2 gap-3">
        {([0, 1] as Team[]).map((t) => (
          <div key={t} className="flex flex-col gap-1 rounded-2xl border-[3px] border-ink bg-surface p-3">
            <b className="font-display" style={{ color: t === 0 ? '#b45309' : TEAM_COLORS[1] }}>
              {TEAM_NAMES[t]} {room?.teams[t].length ?? 0}/{MAX_TEAM}
            </b>
            {(room?.teams[t] ?? []).map((n, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: names can repeat
              <span key={i} className="truncate text-sm">
                {n}
              </span>
            ))}
          </div>
        ))}
      </div>
      <HowToCards />
      <div className="flex-1" />
      <p className="text-center font-semibold" role="status">
        {status}
      </p>
      <button
        type="button"
        onClick={onLook}
        className="h-12 cursor-pointer rounded-2xl border-[3px] border-ink bg-surface font-display text-lg font-bold"
      >
        เปลี่ยนชุดตัวละคร
      </button>
    </main>
  );
}

// ——— the controller ———

function Controller({
  st,
  send,
  net,
  name,
}: {
  st: StMsg | null;
  send: (i: InMsg) => void;
  net: string;
  name: string;
}) {
  const cur = useRef<InMsg>({ x: 0, y: 0, a: false, b: false, c: false, s: 0 });
  const sentJson = useRef('');
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [down, setDown] = useState({ a: false, b: false, c: false });

  const flush = useCallback(() => {
    const { s: _s, ...rest } = cur.current;
    const json = JSON.stringify(rest);
    if (json === sentJson.current) return;
    sentJson.current = json;
    cur.current = { ...cur.current, s: cur.current.s + 1 };
    send(cur.current);
  }, [send]);

  // The stick goes out at most about 16 times a second; buttons go at once.
  useEffect(() => {
    const t = setInterval(flush, 60);
    return () => clearInterval(t);
  }, [flush]);

  const button = useCallback(
    (k: 'a' | 'b' | 'c', on: boolean) => {
      if (cur.current[k] === on) return;
      cur.current = { ...cur.current, [k]: on };
      setDown((d) => ({ ...d, [k]: on }));
      flush();
      if (on && navigator.vibrate) navigator.vibrate(12);
    },
    [flush],
  );
  const stick = useCallback((x: number, y: number) => {
    const q = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 10) * 10;
    cur.current = { ...cur.current, x: q(x), y: q(y) };
    setKnob({ x, y });
  }, []);

  useEffect(() => {
    const held = new Set<string>();
    const on = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const map: Record<string, 'a' | 'b' | 'c'> = { z: 'a', x: 'b', c: 'c' };
      if (map[k]) {
        e.preventDefault();
        button(map[k], e.type === 'keydown');
        return;
      }
      if (!k.startsWith('arrow')) return;
      e.preventDefault();
      if (e.type === 'keydown') held.add(k);
      else held.delete(k);
      const x = (held.has('arrowright') ? 1 : 0) - (held.has('arrowleft') ? 1 : 0);
      const y = (held.has('arrowdown') ? 1 : 0) - (held.has('arrowup') ? 1 : 0);
      const m = Math.hypot(x, y) || 1;
      stick(x / m, y / m);
    };
    const off = () => {
      stick(0, 0);
      for (const k of ['a', 'b', 'c'] as const) button(k, false);
    };
    window.addEventListener('keydown', on);
    window.addEventListener('keyup', on);
    document.addEventListener('visibilitychange', off);
    return () => {
      window.removeEventListener('keydown', on);
      window.removeEventListener('keyup', on);
      document.removeEventListener('visibilitychange', off);
    };
  }, [button, stick]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const R = r.width * 0.36;
    let x = (e.clientX - (r.left + r.width / 2)) / R;
    let y = (e.clientY - (r.top + r.height / 2)) / R;
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    stick(x, y);
  };
  const hold = (k: 'a' | 'b' | 'c') => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      button(k, true);
    },
    onPointerUp: () => button(k, false),
    onPointerCancel: () => button(k, false),
    onLostPointerCapture: () => button(k, false),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  });
  const press = (on: boolean) => (on ? 'translate-y-1 shadow-none brightness-90' : 'shadow-[0_5px_0_#1d1b18]');

  const team = st?.team ?? 0;
  const mm = st
    ? st.phase === 'count'
      ? `เริ่มใน ${st.left}`
      : `${Math.floor(st.left / 60)}:${String(st.left % 60).padStart(2, '0')}`
    : 'รอเริ่ม';
  const want = st?.wants[0] ?? [];
  return (
    <main
      className="fixed inset-0 grid touch-none select-none grid-rows-[auto_1fr_auto] gap-3 overflow-hidden p-4 text-ink landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] landscape:grid-rows-1"
      style={{ background: TEAM_BG[team] }}
    >
      {/* Name, score and the stick. */}
      <div className="flex flex-col gap-3 landscape:justify-between">
        <div className="flex items-center justify-between gap-2">
          <span
            className="truncate rounded-xl border-[3px] border-ink px-3 font-display text-lg font-bold"
            style={{ background: TEAM_COLORS[team], color: TEAM_INK[team] }}
          >
            {name}
          </span>
          <span className="text-[15px] font-semibold">
            {TEAM_NAMES[team]} <b className="font-display text-xl">{st?.score[team] ?? 0}</b> :{' '}
            {st?.score[1 - team] ?? 0}
          </span>
        </div>
        <div
          role="img"
          aria-label="จอยเดิน ลากไปทางที่จะเดิน"
          className="relative mx-auto hidden aspect-square w-full max-w-[240px] rounded-full border-4 border-ink bg-[#fbf8f2]/70 landscape:block"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            move(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
          }}
          onPointerUp={() => stick(0, 0)}
          onPointerCancel={() => stick(0, 0)}
        >
          <span className="absolute inset-x-0 top-3 text-center text-xs font-semibold text-ink-2">ลากเพื่อเดิน</span>
          <span
            className="absolute left-1/2 top-1/2 size-[38%] rounded-full border-4 border-ink bg-ink"
            style={{ transform: `translate(calc(-50% + ${knob.x * 95}%), calc(-50% + ${knob.y * 95}%))` }}
          />
        </div>
      </div>

      {/* What is in hand, and what the queue wants. */}
      <div className="flex min-h-0 flex-col gap-2.5">
        <div className="flex justify-between text-[15px] font-semibold">
          <span className="font-display text-xl">{mm}</span>
          <span className="truncate pl-2 text-right text-[#8a2a12]">{net || st?.event || ''}</span>
        </div>
        <div
          className={`flex items-center gap-3 rounded-3xl border-4 border-ink bg-surface p-3 ${st?.down ? 'opacity-60' : ''}`}
        >
          <div className="grid size-16 flex-none place-items-center rounded-2xl border-[3px] border-ink bg-[#efe6d4]">
            {st?.hold ? (
              <SupplyIcon kind={st.hold} size={48} tint={TEAM_COLORS[team]} />
            ) : (
              <span className="text-ink-2">ว่าง</span>
            )}
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="text-xs font-semibold text-ink-2">ในมือ</span>
            <b className="truncate font-display text-xl leading-tight">
              {st?.down ? 'ล้มอยู่!' : st?.hold ? NAMES[st.hold] : 'มือว่าง'}
            </b>
            <span className="truncate text-[13px] text-[#8a4a1f]">
              {st?.a ? `หยิบ/วาง: ${st.a}` : 'เดินไปใกล้ชั้นหรือโต๊ะ'}
            </span>
            {st?.go && (
              <span
                className="truncate text-[13px] font-bold"
                style={{ color: team === 0 ? '#b45309' : TEAM_COLORS[1] }}
              >
                ➜ {st.go}
              </span>
            )}
          </div>
        </div>
        {st?.hold === 'bag' && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border-[3px] border-ink bg-surface px-3 py-2">
            <span className="text-sm font-semibold">ในถุง</span>
            {st.bag.length ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: a bag can hold two of the same thing
              st.bag.map((k, i) => <SupplyIcon key={`${k}${i}`} kind={k} size={30} />)
            ) : (
              <span className="text-sm text-ink-2">ว่าง</span>
            )}
          </div>
        )}
        <div className="flex flex-col gap-1 rounded-2xl border-[3px] border-ink bg-surface px-3 py-2">
          <span className="text-sm font-semibold">คนที่รอนานสุดอยากได้</span>
          <div className="flex flex-wrap gap-1.5">
            {want.length ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: a bag can hold two of the same thing
              want.map((k, i) => <SupplyIcon key={`${k}${i}`} kind={k} size={36} label={NAMES[k]} />)
            ) : (
              <span className="text-sm text-ink-2">ยังไม่มีคนรอ</span>
            )}
          </div>
        </div>
      </div>

      {/* The stick in portrait, and the three buttons. */}
      <div className="flex items-end justify-between gap-3 landscape:relative landscape:flex-col landscape:items-end landscape:justify-center">
        <div
          role="img"
          aria-label="จอยเดิน ลากไปทางที่จะเดิน"
          className="relative aspect-square w-[46%] max-w-[200px] rounded-full border-4 border-ink bg-[#fbf8f2]/70 landscape:hidden"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            move(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
          }}
          onPointerUp={() => stick(0, 0)}
          onPointerCancel={() => stick(0, 0)}
        >
          <span
            className="absolute left-1/2 top-1/2 size-[38%] rounded-full border-4 border-ink bg-ink"
            style={{ transform: `translate(calc(-50% + ${knob.x * 95}%), calc(-50% + ${knob.y * 95}%))` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-label="หยิบหรือวาง"
            className={`col-span-2 grid h-24 cursor-pointer place-items-center rounded-3xl border-4 border-ink bg-[#3ecf8e] font-display text-2xl font-bold leading-tight ${press(down.a)}`}
            {...hold('a')}
          >
            หยิบ/วาง
          </button>
          <button
            type="button"
            aria-label="เอาของออกจากถุง หรือกดค้างเพื่อโยน"
            className={`grid size-28 cursor-pointer place-items-center rounded-full border-4 border-ink bg-[#f2c230] font-display text-xl font-bold leading-tight ${press(down.b)}`}
            {...hold('b')}
          >
            <span>
              {st?.b.startsWith('เอา') ? 'เอาออก' : 'โยน'}
              <br />
              <span className="text-xs">
                {st?.charge != null
                  ? `แรง ${Math.round(st.charge * 100)}%`
                  : st?.b.startsWith('เอา')
                    ? 'ชิ้นล่าสุด'
                    : 'ถือของ กดค้าง'}
              </span>
            </span>
          </button>
          <button
            type="button"
            aria-label="พุ่ง"
            className={`grid size-28 cursor-pointer place-items-center rounded-full border-4 border-ink bg-[#e5482e] font-display text-xl font-bold leading-tight text-[#fbf8f2] ${press(down.c)} ${st && st.dash < 1 ? 'opacity-60' : ''}`}
            {...hold('c')}
          >
            <span>
              พุ่ง
              <br />
              <span className="text-xs">ชนให้ของหลุด</span>
            </span>
          </button>
        </div>
      </div>
    </main>
  );
}

// ——— after the round ———

function ResultStep({
  res,
  look,
  again,
  onAgain,
  onLook,
}: {
  res: ResMsg;
  look: Look;
  again: boolean;
  onAgain: () => void;
  onLook: () => void;
}) {
  const { me, win, score } = res;
  const team = me.team;
  const title = win === -1 ? 'เสมอกัน!' : win === team ? 'ทีมเราชนะ!' : 'ทีมเราแพ้ไปนิด';
  const award = res.award ? AWARDS[res.award] : null;
  const stats: [number, string][] = [
    [me.stats.bags, 'ถุงที่ยกไปส่งเอง'],
    [me.stats.steals, 'ฉกของอีกทีม'],
    [me.stats.passes, 'โยนให้เพื่อนรับได้'],
    [me.stats.falls, 'ล้ม'],
  ];
  return (
    <main
      className="flex min-h-dvh flex-col gap-3.5 px-[18px] pt-5 pb-6 text-ink"
      style={{ background: TEAM_BG[team] }}
    >
      <div className="flex flex-col items-center text-center">
        <span className="text-[15px] font-semibold">
          {TEAM_NAMES[0]} {score[0]} : {score[1]} {TEAM_NAMES[1]}
        </span>
        <b
          className="font-display text-5xl leading-[1.15] text-[#fbf8f2]"
          style={{ WebkitTextStroke: '3px #1d1b18', paintOrder: 'stroke fill', textShadow: '0 5px 0 #1d1b18' }}
        >
          {title}
        </b>
      </div>
      <div className="flex items-center gap-3 rounded-[20px] border-4 border-ink bg-surface px-3.5 py-3 shadow-[0_6px_0_#1d1b18]">
        <Figure look={dressed(look, team)} pose={win === team ? 'jump' : 'idle'} height={140} />
        <div className="flex min-w-0 flex-col gap-1">
          {award && (
            <span className="self-start rounded-[10px] border-[3px] border-ink bg-[#f2c230] px-2.5 font-display text-[15px] font-bold">
              รางวัล {award[0]}
            </span>
          )}
          <b className="font-display text-2xl leading-tight">{me.name}</b>
          <span className="text-[15px] text-ink-2">{award ? award[1] : `ได้คะแนนให้ทีม ${me.points}`}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {stats.map(([n, label]) => (
          <div key={label} className="flex flex-col rounded-[14px] border-[3px] border-ink bg-surface px-3 py-2.5">
            <b className="font-display text-3xl leading-tight">{n}</b>
            <span className="text-sm text-ink-2">{label}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2.5 rounded-[18px] bg-ink p-3.5 text-[#fbf8f2]">
        <b className="font-display text-lg text-[#f2c230]">ก่อนน้ำมาจริง</b>
        {res.tips.map((t) => (
          <div key={t.kind} className="flex items-center gap-2.5">
            <span className="grid size-11 flex-none place-items-center rounded-[10px] bg-[#fbf8f2]">
              <SupplyIcon kind={t.kind} size={32} />
            </span>
            <span className="text-sm leading-snug">{t.text}</span>
          </div>
        ))}
      </div>
      <div className="flex-1" />
      <span className="text-center text-[15px] font-semibold">
        {again ? 'โฮสต์เปิดรอบใหม่แล้ว' : 'รอเจ้าของห้องกดเล่นอีกรอบ'}
      </span>
      {again && (
        <button
          type="button"
          onClick={onAgain}
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-ink bg-[#3ecf8e] font-display text-xl font-bold text-[#0a2a1c]"
        >
          เข้ารอบใหม่
        </button>
      )}
      <button
        type="button"
        onClick={onLook}
        className="h-12 cursor-pointer rounded-2xl border-[3px] border-ink bg-surface font-display text-lg font-bold"
      >
        เปลี่ยนชุดตัวละคร
      </button>
    </main>
  );
}
