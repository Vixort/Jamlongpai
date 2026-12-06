'use client';

import { type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import type { Pose } from '../flood/_game/draw';
import { Figure } from '../flood/_game/Figure';
import { ITEMS } from '../flood/_game/items';
import {
  cleanLook,
  cleanName,
  HAIR_STYLES,
  HAIRS,
  HAT_COLORS,
  HATS,
  type Look,
  PANTS,
  randomLook,
  SHIRTS,
  SKINS,
} from '../flood/_game/look';
import { type Channel, lobbyName, playerName, Realtime } from '../flood/_game/net';
import { newPid, type ResMsg, type Room, type StMsg, type Welcome } from '../flood/_game/protocol';
import { type Input, NO_INPUT } from '../flood/_game/sim';

type Step = 'code' | 'look' | 'wait' | 'play' | 'over';

const store = {
  get(k: string) {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      // Private window: it just won't be remembered.
    }
  },
};

export function Phone({ initialCode }: { initialCode: string }) {
  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState('');
  const [look, setLook] = useState<Look | null>(null);
  const [error, setError] = useState('');
  const [room, setRoom] = useState<Room | null>(null);
  const [st, setSt] = useState<StMsg | null>(null);
  const [res, setRes] = useState<ResMsg | null>(null);
  const [net, setNet] = useState('');
  const [inRoom, setInRoom] = useState(false);
  const pid = useRef('');
  const rt = useRef<Realtime | null>(null);
  const lobby = useRef<Channel | null>(null);
  const mine = useRef<Channel | null>(null);
  const welcomed = useRef(false);
  const stepRef = useRef<Step>('code');
  const me = useRef({ name: '', look: null as Look | null });

  const goStep = useCallback((s: Step) => {
    stepRef.current = s;
    setStep(s);
  }, []);

  useEffect(() => {
    let id = '';
    try {
      id = window.sessionStorage.getItem('flood-pid') ?? '';
      if (!id) {
        id = newPid();
        window.sessionStorage.setItem('flood-pid', id);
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

  // Say hello until the big screen answers.
  useEffect(() => {
    if (step !== 'wait' || welcomed.current) return;
    const hi = () =>
      lobby.current?.send('hello', { pid: pid.current, name: cleanName(me.current.name), look: me.current.look });
    hi();
    const t = setInterval(() => {
      if (welcomed.current) clearInterval(t);
      else hi();
    }, 1500);
    return () => clearInterval(t);
  }, [step]);

  useEffect(
    () => () => {
      lobby.current?.send('bye', { pid: pid.current });
      rt.current?.close();
    },
    [],
  );

  useEffect(() => {
    const bye = () => lobby.current?.send('bye', { pid: pid.current });
    window.addEventListener('pagehide', bye);
    return () => window.removeEventListener('pagehide', bye);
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
        const o = (payload ?? {}) as Partial<Welcome & Room>;
        if (event === 'welcome' && o.pid === pid.current) {
          if (o.ok) {
            welcomed.current = true;
            setInRoom(true);
            setError('');
          } else {
            setError(o.why ?? 'เข้าห้องไม่ได้');
            goStep('code');
          }
        }
        if (event === 'room' && (o.phase === 'lobby' || o.phase === 'play' || o.phase === 'over')) {
          setRoom({ phase: o.phase, n: Number(o.n) || 0 });
          if (o.phase === 'play' && welcomed.current && stepRef.current === 'wait') goStep('play');
          if (o.phase === 'lobby' && stepRef.current === 'play') goStep('wait');
        }
      },
      () => {
        if (stepRef.current === 'wait')
          lobby.current?.send('hello', { pid: pid.current, name: cleanName(me.current.name), look: me.current.look });
      },
    );
    mine.current = r.channel(playerName(code, pid.current), (event, payload) => {
      if (event === 'st') {
        setSt(payload as StMsg);
        if (stepRef.current === 'wait') goStep('play');
      }
      if (event === 'res') {
        setRes(payload as ResMsg);
        goStep('over');
      }
    });
    goStep('wait');
  };

  if (step === 'code')
    return (
      <CodeStep
        code={code}
        setCode={setCode}
        error={error}
        onNext={() => {
          setError('');
          goStep('look');
        }}
      />
    );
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
    return (
      <Controller st={st} send={(i) => mine.current?.send('in', i)} net={net} name={cleanName(name)} look={look} />
    );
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
  return (
    <Shell>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        {look && <Figure look={look} pose="idle" height={220} />}
        <h1 className="font-display text-3xl font-bold">{inRoom ? 'เข้าห้องแล้ว!' : 'กำลังเข้าห้อง…'}</h1>
        <p className="text-lg">
          ห้อง <b className="font-mono">{code}</b>
          {room ? ` · ผู้เล่น ${room.n} คน` : ''}
        </p>
        <p className="text-ink-2">{net || 'ดูจอใหญ่ รอโฮสต์กดเริ่มเกม หมุนมือถือเป็นแนวนอนไว้ได้เลย'}</p>
        {error && <p className="font-semibold text-alert">{error}</p>}
        <button type="button" onClick={() => goStep('look')} className="cursor-pointer underline">
          เปลี่ยนชุดตัวละคร
        </button>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return <main className="flex min-h-dvh flex-col bg-paper text-ink">{children}</main>;
}

function CodeStep({
  code,
  setCode,
  error,
  onNext,
}: {
  code: string;
  setCode: (v: string) => void;
  error: string;
  onNext: () => void;
}) {
  const ok = /^\d{6}$/.test(code);
  return (
    <Shell>
      <div className="relative h-72 flex-none overflow-hidden bg-[#435367]">
        <div className="absolute inset-x-0 bottom-0 h-14 border-t-4 border-ink bg-[#2f6fae]" />
        <h1 className="absolute left-6 top-6 font-display text-5xl font-bold text-[#fbf8f2]">น้ำมา!</h1>
        <p className="absolute left-6 top-24 max-w-60 text-[#dcebf7]">วิ่งหนีคลื่น ป่วนเพื่อน ช่วยคนแก่ขึ้นรถกู้ภัย</p>
      </div>
      <form
        className="flex flex-1 flex-col gap-4 px-6 py-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onNext();
        }}
      >
        <label htmlFor="code" className="font-display text-2xl font-bold">
          รหัสห้อง 6 หลัก
        </label>
        <p className="-mt-3 text-ink-2">ดูจากจอใหญ่</p>
        <input
          id="code"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="h-20 rounded-2xl border-[3px] border-ink bg-surface text-center font-mono text-5xl tracking-[0.25em]"
          placeholder="000000"
        />
        {error && <p className="font-semibold text-alert">{error}</p>}
        <span className="flex-1" />
        <button
          type="submit"
          disabled={!ok}
          className="h-16 cursor-pointer rounded-2xl border-[3px] border-ink bg-[#3ecf8e] font-display text-2xl font-bold text-[#0a2a1c] shadow-[0_5px_0_#1d1b18] disabled:cursor-not-allowed disabled:opacity-50"
        >
          ต่อไป
        </button>
      </form>
    </Shell>
  );
}

type Tab = 'skin' | 'hair' | 'shirt' | 'hat';

function LookStep({
  name,
  setName,
  look,
  setLook,
  onReady,
}: {
  name: string;
  setName: (v: string) => void;
  look: Look;
  setLook: (l: Look) => void;
  onReady: () => void;
}) {
  const [tab, setTab] = useState<Tab>('shirt');
  const [pose, setPose] = useState<Pose>('run');
  const set = (k: Partial<Look>) => setLook({ ...look, ...k });
  const chip = (on: boolean) =>
    `h-11 cursor-pointer rounded-xl border-2 border-ink px-3 text-[15px] font-semibold ${on ? 'bg-ink text-[#fbf8f2]' : 'bg-surface'}`;
  const swatches = (list: string[], value: string, pick: (c: string) => void, label: string) => (
    <fieldset className="m-0 flex min-w-0 flex-wrap gap-2.5 border-0 p-0">
      <legend className="sr-only">{label}</legend>
      {list.map((c, i) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          aria-label={`${label} แบบที่ ${i + 1}`}
          onClick={() => pick(c)}
          className={`size-12 cursor-pointer rounded-full border-[3px] ${value === c ? 'border-ink ring-4 ring-[#e89b2d]' : 'border-ink/40'}`}
          style={{ background: c }}
        />
      ))}
    </fieldset>
  );
  return (
    <Shell>
      <div className="relative flex h-72 flex-none items-end justify-center overflow-hidden bg-[#5d7a93]">
        <div className="absolute inset-x-0 bottom-0 h-8 border-t-[3px] border-[#fbf8f2] bg-[#2f6fae]/85" />
        <div className="relative">
          <Figure look={look} pose={pose} item="banana" height={250} label="ตัวละครของฉัน" />
        </div>
        <div className="absolute left-3 top-3 flex gap-1.5">
          {(
            [
              ['idle', 'ยืน'],
              ['run', 'วิ่ง'],
              ['hold', 'ถือของ'],
              ['carryElder', 'อุ้ม'],
            ] as [Pose, string][]
          ).map(([p, l]) => (
            <button key={p} type="button" onClick={() => setPose(p)} className={chip(pose === p)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-4 px-5 py-5">
        <label className="flex flex-col gap-1">
          <span className="font-display text-lg font-bold">ชื่อในเกม</span>
          <input
            value={name}
            maxLength={10}
            onChange={(e) => setName(e.target.value)}
            placeholder="ไม่เกิน 10 ตัว"
            className="h-14 rounded-xl border-[3px] border-ink bg-surface px-4 text-xl"
          />
        </label>
        <div className="flex gap-1.5" role="tablist">
          {(
            [
              ['skin', 'ผิว'],
              ['hair', 'ผม'],
              ['shirt', 'เสื้อ'],
              ['hat', 'หมวก'],
            ] as [Tab, string][]
          ).map(([t, l]) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`flex-1 ${chip(tab === t)}`}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="flex min-h-36 flex-col gap-3">
          {tab === 'skin' && swatches(SKINS, look.skin, (c) => set({ skin: c }), 'สีผิว')}
          {tab === 'hair' && (
            <>
              <div className="flex gap-1.5">
                {HAIR_STYLES.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => set({ hairStyle: h.id })}
                    className={chip(look.hairStyle === h.id)}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
              {swatches(HAIRS, look.hair, (c) => set({ hair: c }), 'สีผม')}
            </>
          )}
          {tab === 'shirt' && (
            <>
              {swatches(SHIRTS, look.shirt, (c) => set({ shirt: c }), 'สีเสื้อ')}
              {swatches(PANTS, look.pants, (c) => set({ pants: c }), 'สีกางเกง')}
              <label className="flex items-center gap-2 text-[16px]">
                <input
                  type="checkbox"
                  checked={look.vest}
                  onChange={(e) => set({ vest: e.target.checked })}
                  className="size-6"
                />
                ใส่เสื้อชูชีพ
              </label>
            </>
          )}
          {tab === 'hat' && (
            <>
              <div className="flex gap-1.5">
                {HATS.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => set({ hat: h.id })}
                    className={chip(look.hat === h.id)}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
              {look.hat === 'cap' && swatches(HAT_COLORS, look.hatColor, (c) => set({ hatColor: c }), 'สีหมวก')}
            </>
          )}
        </div>
        <span className="flex-1" />
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setLook(randomLook())}
            className="h-16 cursor-pointer rounded-2xl border-[3px] border-ink bg-surface px-5 font-display text-lg font-bold"
          >
            สุ่ม
          </button>
          <button
            type="button"
            onClick={onReady}
            className="h-16 flex-1 cursor-pointer rounded-2xl border-[3px] border-ink bg-[#3ecf8e] font-display text-2xl font-bold text-[#0a2a1c] shadow-[0_5px_0_#1d1b18]"
          >
            พร้อมเล่น
          </button>
        </div>
      </div>
    </Shell>
  );
}

function Controller({
  st,
  send,
  net,
  name,
  look,
}: {
  st: StMsg | null;
  send: (i: Input & { s: number }) => void;
  net: string;
  name: string;
  look: Look | null;
}) {
  const input = useRef<Input>({ ...NO_INPUT });
  const seq = useRef(0);
  const [down, setDown] = useState<Input>({ ...NO_INPUT });

  const press = useCallback(
    (k: keyof Input, on: boolean) => {
      if (input.current[k] === on) return;
      input.current = { ...input.current, [k]: on };
      setDown(input.current);
      send({ ...input.current, s: ++seq.current });
      if (on && navigator.vibrate) navigator.vibrate(12);
    },
    [send],
  );

  // A keyboard works too, for trying it on a computer.
  useEffect(() => {
    const keys: Record<string, keyof Input> = {
      ArrowLeft: 'l',
      ArrowRight: 'r',
      ArrowUp: 'j',
      ' ': 'j',
      z: 'u',
      x: 'd',
    };
    const on = (e: KeyboardEvent) => {
      const k = keys[e.key];
      if (!k) return;
      e.preventDefault();
      press(k, e.type === 'keydown');
    };
    window.addEventListener('keydown', on);
    window.addEventListener('keyup', on);
    return () => {
      window.removeEventListener('keydown', on);
      window.removeEventListener('keyup', on);
    };
  }, [press]);

  // Lifting a finger outside the button, or the page going to the background, lets go of everything.
  useEffect(() => {
    const off = () => {
      for (const k of Object.keys(input.current) as (keyof Input)[]) press(k, false);
    };
    document.addEventListener('visibilitychange', off);
    return () => document.removeEventListener('visibilitychange', off);
  }, [press]);

  const hold = (k: keyof Input) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      press(k, true);
    },
    onPointerUp: () => press(k, false),
    onPointerCancel: () => press(k, false),
    onLostPointerCapture: () => press(k, false),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  });

  const pose: Pose = !st
    ? 'idle'
    : st.aim !== null
      ? 'aim'
      : st.carry
        ? 'carryElder'
        : st.state === 'float'
          ? 'float'
          : st.state === 'ragdoll'
            ? 'ragdoll'
            : st.state === 'slip' || st.state === 'slide'
              ? 'slip'
              : st.held
                ? 'hold'
                : 'idle';
  const useLabel = st?.carry
    ? st.canThrow
      ? st.aim !== null
        ? 'ปล่อยเพื่อโยน'
        : 'ค้างไว้เล็ง'
      : 'รอรถกู้ภัย'
    : st?.held
      ? ITEMS[st.held].name
      : 'มือว่าง';
  const pad = (on: boolean) => (on ? 'translate-y-1 shadow-none brightness-90' : 'shadow-[0_5px_0_#fbf8f2]');

  return (
    <main className="fixed inset-0 grid touch-none select-none grid-cols-[1fr] grid-rows-[auto_1fr_auto] gap-3 overflow-hidden bg-ink p-4 text-[#fbf8f2] landscape:grid-cols-[minmax(0,250px)_1fr_minmax(0,290px)] landscape:grid-rows-1 landscape:gap-5 landscape:px-6">
      <div className="flex flex-col justify-between gap-3 landscape:row-span-1">
        <div className="flex items-center gap-2.5">
          <span
            className="rounded-xl border-[3px] border-[#fbf8f2] px-3 font-display text-lg font-bold"
            style={{ background: look?.shirt }}
          >
            {name}
          </span>
          <span className="text-[15px] text-[#c9c0b2]">
            {st ? `อันดับ ${st.rank}/${st.of} · ` : ''}
            <b className="font-display text-xl text-[#fbf8f2]">{st?.score ?? 0}</b>
          </span>
        </div>
        <div className="hidden gap-3 landscape:flex">
          <Pad label="ไปซ้าย" className={`h-40 w-28 bg-[#34404f] text-5xl ${pad(down.l)}`} {...hold('l')}>
            ◀
          </Pad>
          <Pad label="ไปขวา" className={`h-40 w-28 bg-[#34404f] text-5xl ${pad(down.r)}`} {...hold('r')}>
            ▶
          </Pad>
        </div>
      </div>

      <div className="flex min-h-0 flex-col gap-2">
        <div className="flex justify-between text-[15px] text-[#c9c0b2]">
          <span>{st ? (st.phase === 'count' ? `เริ่มใน ${st.left}` : `เหลือ ${st.left} วิ`) : 'รอเริ่ม'}</span>
          <span className="font-semibold text-[#f2c230]">
            {net || (st?.canThrow ? 'รถกู้ภัยจอดรอ!' : st?.boost ? 'วิ่งไว!' : st?.shield ? 'สวมกะละมังอยู่' : '')}
          </span>
        </div>
        <div
          className={`relative flex min-h-0 flex-1 flex-col items-center justify-end overflow-hidden rounded-3xl border-4 bg-surface px-3 pb-3 text-ink ${st?.canThrow ? 'border-[#e89b2d]' : 'border-[#5a534a]'}`}
        >
          <span className="absolute left-3 top-2 text-[13px] font-semibold text-ink-2">ในมือ</span>
          {look && <Figure look={look} pose={pose} item={st?.held ?? null} height={130} />}
          <b className="font-display text-xl leading-tight">
            {st?.carry ? 'อุ้มคนแก่อยู่' : st?.held ? ITEMS[st.held].name : 'มือว่าง'}
          </b>
          <span className="text-center text-[13px] text-[#8a4a1f]">
            {st?.carry ? 'หยิบของไม่ได้ ไปโยนขึ้นรถกู้ภัย' : st?.held ? ITEMS[st.held].use : 'วิ่งทับของบนพื้นเพื่อหยิบ'}
          </span>
          {st?.aim !== null && st?.aim !== undefined && (
            <div className="absolute right-2 top-2 h-24 w-3.5 overflow-hidden rounded-lg border-2 border-ink bg-[#34404f]">
              <div className="absolute inset-x-0 bottom-0 bg-[#3ecf8e]" style={{ height: `${st.aim * 100}%` }} />
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 landscape:relative landscape:block">
        <div className="col-span-2 flex gap-3 landscape:hidden">
          <Pad label="ไปซ้าย" className={`h-24 flex-1 bg-[#34404f] text-4xl ${pad(down.l)}`} {...hold('l')}>
            ◀
          </Pad>
          <Pad label="ไปขวา" className={`h-24 flex-1 bg-[#34404f] text-4xl ${pad(down.r)}`} {...hold('r')}>
            ▶
          </Pad>
        </div>
        <Pad
          label="ใช้ของ"
          className={`size-36 rounded-full bg-[#e89b2d] text-ink landscape:absolute landscape:right-0 landscape:top-0 ${pad(down.u)} ${st?.canThrow ? 'ring-4 ring-[#f2c230]' : ''}`}
          {...hold('u')}
        >
          <span className="font-display text-xl font-bold leading-tight">
            ใช้ของ
            <br />
            <span className="text-sm">{useLabel}</span>
          </span>
        </Pad>
        <Pad
          label="กระโดด"
          className={`size-36 rounded-full bg-[#3ecf8e] font-display text-2xl font-bold text-ink landscape:absolute landscape:bottom-0 landscape:right-0 ${pad(down.j)}`}
          {...hold('j')}
        >
          กระโดด
        </Pad>
        <Pad
          label="วางของ"
          disabled={!st?.held}
          className={`size-24 rounded-full bg-[#f2c230] font-display text-lg font-bold text-ink disabled:border-dashed disabled:bg-[#2b2622] disabled:text-[#8a847a] landscape:absolute landscape:bottom-5 landscape:left-0 ${pad(down.d)}`}
          {...hold('d')}
        >
          วางของ
        </Pad>
      </div>
    </main>
  );
}

function Pad({
  label,
  className,
  children,
  disabled,
  ...events
}: {
  label: string;
  className: string;
  children: ReactNode;
  disabled?: boolean;
  onPointerDown: (e: PointerEvent<HTMLButtonElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onLostPointerCapture: () => void;
  onContextMenu: (e: { preventDefault: () => void }) => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      className={`grid cursor-pointer place-items-center rounded-3xl border-4 border-[#fbf8f2] transition-transform ${className}`}
      {...events}
    >
      {children}
    </button>
  );
}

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
  const { me } = res;
  const rows: [string, string, boolean][] = [];
  if (me.stats.elders) rows.push([`ส่งคนแก่ขึ้นรถกู้ภัย ${me.stats.elders} คน`, `+${me.stats.elders * 200}`, false]);
  if (me.stats.bulls) rows.push([`ลงกลางที่นอน ${me.stats.bulls} ครั้ง`, `+${me.stats.bulls * 50}`, false]);
  if (me.stats.pranks) rows.push([`แกล้งโดน ${me.stats.pranks} ครั้ง`, `+${me.stats.pranks * 20}`, false]);
  if (me.survived) rows.push(['รอดถึงหมดเวลา', '+100', false]);
  if (me.stats.caught) rows.push([`คลื่นทัน ${me.stats.caught} ครั้ง`, `−${me.stats.caught * 50}`, true]);
  const fav = Object.entries(me.stats.used).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0];
  return (
    <Shell>
      <div className="relative flex h-72 flex-none items-end justify-center overflow-hidden bg-[#5d7a93]">
        <div className="absolute bottom-0 left-1/2 grid h-24 w-40 -translate-x-1/2 justify-center border-[3px] border-b-0 border-ink bg-[#d9c3a0] pt-1 font-display text-4xl font-bold">
          {me.rank}
        </div>
        <div className="relative mb-20">
          <Figure look={look} pose={me.rank === 1 ? 'jump' : 'idle'} height={190} />
        </div>
        <div className="absolute inset-x-0 bottom-0 h-7 border-t-[3px] border-[#fbf8f2] bg-[#2f6fae]/85" />
        <span
          className="absolute left-4 top-4 rounded-xl border-[3px] border-ink px-3 font-display text-lg font-bold text-white"
          style={{ background: look.shirt }}
        >
          {me.name}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 px-6 pt-5">
        <div className="flex items-baseline justify-between">
          <h1 className="font-display text-3xl font-bold">อันดับ {me.rank}</h1>
          <span className="font-display text-3xl font-bold text-primary">{me.score}</span>
        </div>
        <div className="flex flex-col text-[17px]">
          {rows.map(([t, v, bad]) => (
            <div key={t} className={`flex justify-between border-b border-line py-2 ${bad ? 'text-alert' : ''}`}>
              <span>{t}</span>
              <b>{v}</b>
            </div>
          ))}
          <p className="py-2 text-[15px] text-ink-2">
            โดนแกล้ง {me.stats.hits} ครั้ง · ลื่น {me.stats.slips} ครั้ง
            {fav ? ` · ของโปรด: ${ITEMS[fav[0] as keyof typeof ITEMS].name}` : ''}
          </p>
        </div>
        <section className="rounded-2xl border-2 border-ink bg-primary-tint px-4 py-3.5 leading-relaxed">
          <b className="block font-display text-lg text-primary-strong">รู้ไว้จากรอบนี้</b>
          {res.tip}
        </section>
      </div>
      <div className="flex flex-col gap-2.5 px-6 pb-6 pt-4">
        <span className="text-center text-[15px] text-ink-2">
          {again ? 'โฮสต์เปิดรอบใหม่แล้ว' : 'ดูกระดานคะแนนบนจอใหญ่ · รอโฮสต์เริ่มรอบใหม่'}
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
          className="h-14 cursor-pointer rounded-2xl border-[3px] border-ink bg-surface font-display text-lg font-bold"
        >
          เปลี่ยนชุดตัวละคร
        </button>
      </div>
    </Shell>
  );
}
