'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Pose } from '../(play)/flood/_game/draw';
import { Figure } from '../(play)/flood/_game/Figure';
import type { ItemKind } from '../(play)/flood/_game/items';
import type { Look } from '../(play)/flood/_game/look';

/** Three players from the game, fixed so the server and the browser draw the same thing. */
const CAST: { look: Look; pose: Pose; item: ItemKind | null }[] = [
  {
    look: {
      skin: '#e8b48a',
      hairStyle: 'spiky',
      hair: '#1d1b18',
      shirt: '#e89b2d',
      pants: '#3a4a6b',
      hat: 'none',
      hatColor: '#c8432b',
      vest: false,
    },
    pose: 'run',
    item: 'banana',
  },
  {
    look: {
      skin: '#c68a5a',
      hairStyle: 'bun',
      hair: '#2b2622',
      shirt: '#d6457f',
      pants: '#2f3a47',
      hat: 'none',
      hatColor: '#1f6fb2',
      vest: true,
    },
    pose: 'carryElder',
    item: null,
  },
  {
    look: {
      skin: '#f6d3b3',
      hairStyle: 'round',
      hair: '#6b3e1f',
      shirt: '#1f6fb2',
      pants: '#6b4a2f',
      hat: 'cap',
      hatColor: '#c8432b',
      vest: false,
    },
    pose: 'jump',
    item: 'durian',
  },
];

/** A band with the room-code box for the multiplayer game น้ำมา!, for the home page and /learn. */
export function JoinRoom() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const ok = /^\d{6}$/.test(code);
  return (
    <section aria-labelledby="join-room-h" className="bg-[#22303f] text-[#fbf8f2]">
      <div className="mx-auto grid w-full max-w-[1920px] items-end gap-8 px-4 pt-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:px-8 xl:px-12">
        <div className="flex flex-col gap-4 pb-10 md:pb-14">
          <span className="w-fit rounded-full bg-[#e89b2d] px-3 py-1 font-semibold text-[#1d1b18] text-sm">
            เกมหลายผู้เล่น · มือถือเป็นจอย
          </span>
          <h2 id="join-room-h" className="font-bold font-display text-[30px] md:text-[42px]">
            น้ำมา! เล่นกับเพื่อนในห้อง
          </h2>
          <p className="max-w-[34em] text-[#dcebf7]">
            วิ่งหนีคลื่น ป่วนเพื่อนด้วยของบนพื้น แล้วอุ้มคนแก่ไปโยนขึ้นรถกู้ภัย เปิดเกมบนจอใหญ่ แล้วทุกคนใส่รหัสห้องจากมือถือ
          </p>
          <form
            className="flex max-w-[30rem] flex-wrap gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (ok) router.push(`/join?code=${code}`);
            }}
          >
            <label htmlFor="join-room-code" className="sr-only">
              รหัสห้อง 6 หลัก
            </label>
            <input
              id="join-room-code"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="รหัสห้อง 6 หลัก"
              className="h-14 min-w-0 flex-1 rounded-xl border-[3px] border-[#fbf8f2] bg-[#fbf8f2] px-4 text-center font-mono text-[#1d1b18] text-2xl tracking-[0.2em] placeholder:font-sans placeholder:text-base placeholder:tracking-normal"
            />
            <button
              type="submit"
              disabled={!ok}
              className="h-14 cursor-pointer rounded-xl border-[3px] border-[#1d1b18] bg-[#3ecf8e] px-6 font-bold font-display text-[#0a2a1c] text-xl shadow-[0_4px_0_#0e1720] disabled:cursor-not-allowed disabled:opacity-60"
            >
              เข้าห้อง
            </button>
          </form>
          <p className="text-[#c9d6e2] text-[15px]">
            เป็นคนเปิดห้องเอง?{' '}
            <Link href="/flood" className="font-semibold text-[#f2c230] underline underline-offset-4">
              เปิดจอใหญ่ที่นี่
            </Link>{' '}
            (ใช้คอมหรือทีวี แล้วให้เพื่อนใส่รหัสที่ขึ้นบนจอ)
          </p>
        </div>
        <div
          className="relative flex h-[230px] items-end justify-center gap-2 overflow-hidden md:h-[300px]"
          aria-hidden="true"
        >
          <div className="absolute inset-x-0 bottom-0 h-12 border-[#fbf8f2] border-t-[3px] bg-[#2f6fae]" />
          {CAST.map((c) => (
            <div key={c.look.shirt} className="relative -mb-1">
              <Figure look={c.look} pose={c.pose} item={c.item} height={220} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
