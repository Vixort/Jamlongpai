'use client';

import Image from 'next/image';
import Link from 'next/link';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { CodeBoxes } from '../../_components/CodeBoxes';
import { PartyIcon } from '../../_components/JoinRoom';
import { PhotoCredit } from '../../_components/PhotoCredit';
import { PARTY_GAMES } from '../_party/games';
import { Realtime } from '../_party/realtime';
import { cleanHere, type GameId, type Here, isCode, roomName, spaced } from '../_party/room';
import { Splash } from '../_party/Splash';
import { EvacPhone } from './EvacPhone';
import { Phone } from './Phone';
import { RallyPhone } from './RallyPhone';

type Step = 'code' | 'found' | 'play';
type Problem = '' | 'missing' | 'busy' | 'offline' | 'noNet';

/** The phone screen for each game, once the room is known. A new game adds its own here. */
const PHONES: Record<GameId, (p: { code: string; onLeave: (why: string) => void }) => ReactNode> = {
  flood: (p) => <Phone {...p} />,
  evac: (p) => <EvacPhone {...p} />,
  rally: (p) => <RallyPhone {...p} />,
};

const ASK_EVERY = 1500;
const GIVE_UP = 6000;

const PROBLEM: Record<Exclude<Problem, ''>, string> = {
  missing: 'ไม่พบห้องนี้ ลองดูรหัสบนจอใหญ่อีกครั้ง ห้องอาจปิดไปแล้ว',
  busy: 'ห้องนี้กำลังเล่นอยู่ รอให้จบรอบนี้แล้วกดเข้าห้องอีกครั้ง',
  offline: 'ต่ออินเทอร์เน็ตไม่ได้ ลองใหม่อีกครั้ง',
  noNet: 'เว็บนี้ยังไม่ได้ตั้งค่าการเชื่อมต่อ',
};

/** /join: type the room code, see which game the room plays, then hand over to that game's phone screen. */
export function JoinFlow({ initialCode, straightIn = false }: { initialCode: string; straightIn?: boolean }) {
  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState(initialCode);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<Problem>('');
  const [why, setWhy] = useState('');
  const [here, setHere] = useState<Here | null>(null);
  const stop = useRef<() => void>(() => {});
  // Only the first check, from the QR link, goes straight in; a code typed later shows the room first.
  const goIn = useRef(straightIn);

  const check = useCallback((c: string) => {
    stop.current();
    setProblem('');
    setWhy('');
    setChecking(true);
    const rt = Realtime.fromEnv();
    if (!rt) {
      setChecking(false);
      setProblem('noNet');
      return;
    }
    let ask: ReturnType<typeof setInterval> | undefined;
    const done = () => {
      clearInterval(ask);
      clearTimeout(late);
      rt.close();
      setChecking(false);
    };
    const late = setTimeout(() => {
      done();
      setProblem(rt.state === 'open' ? 'missing' : 'offline');
    }, GIVE_UP);
    stop.current = done;
    const ch = rt.channel(
      roomName(c),
      (event, payload) => {
        if (event !== 'here') return;
        const h = cleanHere(payload);
        if (!h) return;
        done();
        setHere(h);
        if (h.phase !== 'lobby') setProblem('busy');
        else setStep(goIn.current ? 'play' : 'found');
        goIn.current = false;
      },
      () => {
        ch.send('who', {});
        clearInterval(ask);
        ask = setInterval(() => ch.send('who', {}), ASK_EVERY);
      },
    );
  }, []);

  // A code in the link (the band on the home page, or the QR code on the big screen) is checked straight away.
  useEffect(() => {
    if (isCode(initialCode)) check(initialCode);
    return () => stop.current();
  }, [initialCode, check]);

  if (step === 'play' && here) {
    return (
      <>
        {PHONES[here.game]({
          code,
          onLeave: (w) => {
            setWhy(w);
            setStep('code');
          },
        })}
        <Splash game={here.game} />
      </>
    );
  }

  if (step === 'found' && here) {
    const game = PARTY_GAMES[here.game];
    return (
      <Shell>
        <Top
          back={
            <button
              type="button"
              onClick={() => setStep('code')}
              className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-1.5 font-semibold text-[#dcebf7] text-[15px]"
            >
              <Chevron />
              ใส่รหัสใหม่
            </button>
          }
          icon={
            <span className="flex size-11 flex-none items-center justify-center rounded-full bg-[#3ecf8e]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="#0a2a1c"
                aria-hidden="true"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-6"
              >
                <path d="m5 12 5 5 9-10" />
              </svg>
            </span>
          }
          title="เจอห้องแล้ว"
          line={
            <>
              ห้อง <span className="font-mono font-semibold">{spaced(code)}</span>
            </>
          }
        />
        <div className="flex flex-1 flex-col gap-4 px-5 py-6">
          <article className="overflow-hidden rounded-[18px] border-[3px] border-ink bg-surface shadow-[0_5px_0_#1d1b18]">
            <div className="relative h-[150px]">
              <Image
                src={game.cover.src}
                alt={game.cover.alt}
                fill
                sizes="(max-width: 480px) 100vw, 480px"
                className="object-cover"
                style={{ objectPosition: game.cover.focus }}
              />
              <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-accent py-1 pr-2.5 pl-2 font-semibold text-[13px] text-ink">
                <PartyIcon className="size-4" />
                เล่นเป็นกลุ่ม
              </span>
              <PhotoCredit
                photo={game.cover}
                className="absolute right-2 bottom-1.5 rounded bg-black/55 px-1.5 text-[11px] text-white"
              />
            </div>
            <div className="flex flex-col gap-2 px-[18px] pt-4 pb-[18px]">
              <span className="font-semibold text-[13px] text-ink-2">ห้องนี้เล่นเกม</span>
              <h2 className="font-bold font-display text-[26px]">{game.name}</h2>
              <p className="text-[15px] text-ink-body">{game.blurb}</p>
            </div>
          </article>
          <section aria-labelledby="who-h" className="flex flex-col gap-2.5">
            <h3 id="who-h" className="font-bold font-display text-lg">
              {here.n > 0 ? `ในห้องตอนนี้ ${here.n} คน` : 'ยังไม่มีใครในห้อง เป็นคนแรกเลย'}
            </h3>
            {here.names.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {here.names.map((n, i) => (
                  <li
                    // biome-ignore lint/suspicious/noArrayIndexKey: names can repeat
                    key={i}
                    className="rounded-full border-2 border-line bg-surface px-3 py-1.5 font-semibold text-[15px]"
                  >
                    {n}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => setStep('play')}
            className="flex h-16 cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-[3px] border-ink bg-[#3ecf8e] font-bold font-display text-[#0a2a1c] text-[23px] shadow-[0_5px_0_#1d1b18]"
          >
            ไปต่อ ตั้งชื่อและแต่งตัว
            <Arrow />
          </button>
        </div>
      </Shell>
    );
  }

  const ok = isCode(code);
  const message = why || (problem ? PROBLEM[problem] : '');
  return (
    <Shell>
      <Top
        back={
          <Link
            href="/"
            className="inline-flex min-h-11 w-fit items-center gap-1.5 font-semibold text-[#dcebf7] text-[15px] no-underline"
          >
            <Chevron />
            กลับหน้าหลัก
          </Link>
        }
        icon={
          <span aria-hidden="true" className="relative h-14 w-[74px] flex-none">
            <span className="absolute top-0 left-0 h-10 w-[60px] rounded-md border-[3px] border-surface bg-[#2f6fae]" />
            <span className="absolute right-0 bottom-0 h-11 w-[26px] rounded-[7px] border-[3px] border-ink bg-accent p-[3px]">
              <span className="block h-full rounded-[3px] bg-surface" />
            </span>
          </span>
        }
        title="เข้าห้องเกม"
        line="มือถือเครื่องนี้จะเป็นจอยของคุณ"
      />
      <form
        className="flex flex-1 flex-col gap-3.5 px-5 pt-7 pb-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok && !checking) check(code);
        }}
      >
        <label htmlFor="code" className="font-bold font-display text-[22px]">
          รหัสห้อง 6 หลัก
        </label>
        <CodeBoxes
          id="code"
          value={code}
          onChange={(v) => {
            setCode(v);
            setProblem('');
            setWhy('');
          }}
          tone="light"
          bad={problem === 'missing'}
          describedBy="code-help"
        />
        {message && (
          <p
            role="alert"
            className={`flex items-start gap-2 rounded-xl px-3.5 py-3 font-semibold text-[15px] ${problem === 'busy' ? 'bg-[#fdf1dc] text-[#6b4310]' : 'bg-alert-tint text-[#8f2c1a]'}`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="mt-0.5 size-5 flex-none"
            >
              <circle cx="12" cy="12" r="9" />
              {problem === 'busy' ? <path d="M12 7v5l3 2" /> : <path d="M12 7v6M12 16.5v.5" />}
            </svg>
            {message}
          </p>
        )}
        <div id="code-help" className="flex items-center gap-3.5 rounded-[14px] border-2 border-line bg-surface p-3.5">
          <span
            aria-hidden="true"
            className="flex h-[58px] w-[92px] flex-none items-center justify-center rounded-[7px] border-[3px] border-ink bg-[#2f6fae]"
          >
            <span className="rounded bg-surface px-1.5 font-mono font-semibold text-sm outline-[3px] outline-accent outline-solid">
              482 913
            </span>
          </span>
          <p className="text-[15px] text-ink-body">รหัสอยู่กลางจอใหญ่ของคนเปิดห้อง ทุกเกมใช้รหัสแบบเดียวกัน</p>
        </div>
        <span className="flex-1" />
        <button
          type="submit"
          disabled={!ok || checking}
          className="flex h-16 cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-[3px] border-ink bg-[#3ecf8e] font-bold font-display text-[#0a2a1c] text-[23px] shadow-[0_5px_0_#1d1b18] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
        >
          {checking ? 'กำลังหาห้อง…' : 'เข้าห้อง'}
          {!checking && <Arrow />}
        </button>
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-paper text-ink">{children}</main>;
}

function Top({ back, icon, title, line }: { back: ReactNode; icon: ReactNode; title: string; line: ReactNode }) {
  return (
    <div className="flex flex-col gap-[18px] bg-[#22303f] px-5 pt-3.5 pb-6 text-surface">
      {back}
      <div className="flex items-center gap-3.5">
        {icon}
        <div>
          <h1 className="font-bold font-display text-[30px] leading-tight">{title}</h1>
          <p className="mt-1 text-[#dcebf7] text-[15px]">{line}</p>
        </div>
      </div>
    </div>
  );
}

function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-5"
    >
      <path d="m15 6-6 6 6 6" />
    </svg>
  );
}

function Arrow() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-[22px]"
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}
