'use client';

import Link from 'next/link';
import type { StampArt } from '../../_components/games/Stamp';
import { StampPlace } from '../../_components/games/StampPlace';
import type { StampInfo } from '../../_lib/games';
import { useStampBag } from '../../_lib/stamps';

const SHOWN = 5;

/** A look into the stamp bag: the newest stamps first, then the next ones to get. */
export function StampBook({ stamps }: { stamps: (Omit<StampInfo, 'photo'> & StampArt)[] }) {
  const { have, signedIn } = useStampBag();
  const newest = [...have.keys()].reverse();
  const got = newest.flatMap((id) => stamps.find((s) => s.id === id) ?? []);
  const peek = [...got, ...stamps.filter((s) => !have.has(s.id))].slice(0, SHOWN);
  return (
    <section aria-labelledby="stamps-h" className="bg-primary-strong text-white">
      <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-8 px-4 py-12 md:px-8 md:py-16 xl:flex-row xl:items-center xl:justify-between xl:px-12">
        <div className="flex max-w-[22em] flex-col items-start gap-4">
          <h2 id="stamps-h" className="font-bold text-[28px] leading-tight md:text-[42px]">
            กระเป๋าแสตมป์
          </h2>
          <p className="text-pretty text-[18px] text-primary-tint">
            {signedIn === false
              ? `เข้าสู่ระบบแล้วเล่นจบเกมไหน ได้แสตมป์ของเกมนั้น มีทั้งหมด ${stamps.length} ดวง`
              : got.length
                ? `เก็บได้แล้ว ${got.length} จาก ${stamps.length} ดวง`
                : `เล่นจบเกมไหน ได้แสตมป์ของเกมนั้น มีทั้งหมด ${stamps.length} ดวง`}
          </p>
          <Link
            href={signedIn === false ? '/login?next=%2Flearn' : '/stamps'}
            className="flex min-h-14 items-center rounded-xl bg-[#FFB547] px-6 font-semibold text-[#1A1206] text-[18px] no-underline hover:bg-[#FFC875] focus-visible:outline-current"
          >
            {signedIn === false ? 'เข้าสู่ระบบเพื่อเก็บแสตมป์' : 'เปิดกระเป๋า'}
          </Link>
        </div>
        <ul className="-mx-4 flex gap-3.5 overflow-x-auto px-4 py-2 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          {peek.map((s, i) => (
            <li key={s.id} className="flex-none">
              <StampPlace
                stamp={s}
                date={have.get(s.id)}
                sheet="bg-primary-strong"
                i={i}
                className="h-[238px] w-[168px]"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
