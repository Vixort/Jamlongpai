'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { hostHref } from '../(play)/_party/games';
import { isCode } from '../(play)/_party/room';
import { CodeBoxes } from './CodeBoxes';

/** The "group play" mark: a big screen and a phone. Shared by this band and the game cards. */
export function PartyIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="4" width="13" height="9" rx="1.5" />
      <path d="M6 17h5" />
      <rect x="17" y="9" width="5" height="11" rx="1.2" />
    </svg>
  );
}

const PHONES = [
  { color: '#e89b2d', turn: '-rotate-[8deg]', lift: '' },
  { color: '#d6457f', turn: '', lift: 'max-md:hidden md:mb-10' },
  { color: '#3ecf8e', turn: 'rotate-[9deg]', lift: '' },
];

/** A big screen showing a room code, with phones around it: the idea of every party game. */
function Scene() {
  return (
    <div aria-hidden="true" className="relative h-[250px] md:h-[540px]">
      <div className="absolute top-9 left-1/2 flex -translate-x-1/2 flex-col items-center md:top-16">
        <div className="h-[146px] w-[250px] rounded-[10px] border-[3px] border-surface bg-[#0e1720] p-2 md:h-[290px] md:w-[500px] md:rounded-[14px] md:border-4 md:p-3.5">
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded bg-[#2f6fae] md:gap-3.5 md:rounded-md">
            <span className="font-semibold text-[#dcebf7] text-xs md:text-[15px]">รหัสห้อง</span>
            <span className="flex items-center gap-1 md:gap-1.5">
              {'482913'.split('').map((d, i) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: a fixed picture
                  key={i}
                  className={`flex h-9 w-7 items-center justify-center rounded bg-surface font-mono font-semibold text-ink text-xl md:h-[58px] md:w-[46px] md:rounded-lg md:text-[34px] ${i === 3 ? 'ml-1.5 md:ml-2.5' : ''}`}
                >
                  {d}
                </span>
              ))}
            </span>
            <span className="hidden items-center gap-1.5 md:flex">
              {PHONES.map((p) => (
                <span
                  key={p.color}
                  className="size-3.5 rounded-full border-2 border-[#0e1720]"
                  style={{ background: p.color }}
                />
              ))}
              <span className="ml-1.5 text-[#dcebf7] text-sm">เข้ามาแล้ว 3 คน</span>
            </span>
          </div>
        </div>
        <div className="h-3.5 w-4 bg-surface md:h-6 md:w-[26px]" />
        <div className="h-1.5 w-[90px] rounded-full bg-surface md:h-2 md:w-40" />
      </div>
      <div className="absolute inset-x-6 top-[132px] flex items-end justify-between md:inset-x-auto md:top-[400px] md:left-1/2 md:w-[470px] md:-translate-x-1/2">
        {PHONES.map((p) => (
          <div
            key={p.color}
            className={`h-20 w-11 rounded-[11px] border-[3px] border-ink p-1 md:h-[136px] md:w-[76px] md:rounded-2xl md:border-4 md:p-1.5 ${p.turn} ${p.lift}`}
            style={{ background: p.color }}
          >
            <div className="flex h-full items-end justify-between rounded-md bg-surface p-1.5 md:rounded-[9px] md:px-1.5 md:py-2">
              <span className="hidden size-[18px] rounded-full bg-[#22303f] md:block" />
              <span
                className="hidden size-[22px] rounded-full border-2 border-ink md:block"
                style={{ background: p.color }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-3.5 border-surface border-t-[3px] bg-[#1b2633] md:left-1/2 md:h-5 md:w-[640px] md:-translate-x-1/2" />
    </div>
  );
}

/** The room-code box for every multiplayer game, on the home page and /learn. No game is named: the code says which. */
export function JoinRoom() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const ok = isCode(code);
  return (
    <section aria-labelledby="join-room-h" className="overflow-hidden bg-[#22303f] text-surface">
      <div className="mx-auto grid w-full max-w-[1920px] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-12 md:px-8 xl:px-12">
        <div className="flex flex-col gap-4 px-5 pt-7 pb-8 max-md:order-2 md:justify-center md:gap-5 md:px-0 md:py-14">
          <span className="flex w-fit items-center gap-2 rounded-full bg-accent py-1.5 pr-3.5 pl-2.5 font-semibold text-ink text-sm md:text-[15px]">
            <PartyIcon />
            เล่นเป็นกลุ่ม · มือถือเป็นจอย
          </span>
          <h2 id="join-room-h" className="font-bold font-display text-[32px] leading-tight md:text-[48px]">
            มีรหัสห้องแล้ว? ใส่ตรงนี้
          </h2>
          <p className="max-w-[34em] text-[#dcebf7] md:text-lg">
            รหัส 6 หลักขึ้นอยู่บนจอใหญ่ของคนเปิดห้อง ใส่แล้วมือถือของคุณจะกลายเป็นจอยของเกมในห้องนั้นทันที ไม่ต้องลงแอป
          </p>
          <form
            className="mt-1 flex flex-col gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (ok) router.push(`/join?code=${code}`);
            }}
          >
            <label htmlFor="join-room-code" className="font-semibold text-[#c9d6e2] text-sm md:text-[15px]">
              รหัสห้อง 6 หลัก
            </label>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <CodeBoxes id="join-room-code" value={code} onChange={setCode} tone="dark" />
              <button
                type="submit"
                disabled={!ok}
                className="flex h-[60px] cursor-pointer items-center justify-center gap-2.5 rounded-[14px] border-[3px] border-ink bg-[#3ecf8e] px-7 font-bold font-display text-[#0a2a1c] text-[21px] shadow-[0_5px_0_#0e1720] disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none sm:h-[72px] sm:text-[22px]"
              >
                เข้าห้อง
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
              </button>
            </div>
          </form>
          <p className="text-[#c9d6e2] text-sm md:text-[15px]">
            เป็นคนเปิดห้องเอง?{' '}
            <Link
              href={hostHref}
              className="font-semibold text-[#f2c230] underline underline-offset-4 hover:text-[#ffe08a]"
            >
              เลือกเกมแล้วเปิดบนจอใหญ่
            </Link>{' '}
            <span className="max-md:hidden">คอมหรือทีวีก็ได้</span>
          </p>
        </div>
        <div className="max-md:order-1">
          <Scene />
        </div>
      </div>
    </section>
  );
}
