'use client';

import Link from 'next/link';
import { SignInForStamps } from '../../_components/games/SignInForStamps';
import type { StampArt } from '../../_components/games/Stamp';
import { StampPlace } from '../../_components/games/StampPlace';
import { SHEETS, type StampInfo } from '../../_lib/games';
import { useStampBag } from '../../_lib/stamps';

/** The width one stamp needs. Sheets grow from this, so on a wide screen every stamp lines up in seven columns. */
const CELL = 180;
const room = (cells: number) => ({ flex: `${cells} 1 ${cells * CELL}px` });

/** Every stamp there is, on one coloured sheet per disaster. */
export function StampBag({ stamps }: { stamps: (Omit<StampInfo, 'photo'> & StampArt)[] }) {
  const { have, signedIn } = useStampBag();
  const count = stamps.filter((s) => have.has(s.id)).length;
  const next = stamps.find((s) => !have.has(s.id));
  return (
    <div className="flex flex-wrap">
      <div style={room(2)} className="flex min-w-0 flex-col items-start justify-between gap-5 px-[18px] pt-6 pb-7">
        <h1 className="font-bold text-[34px] leading-[1.3] xl:text-[40px]">กระเป๋าแสตมป์</h1>
        <p className="font-bold font-display leading-[1.1]">
          <span className="text-[96px] xl:text-[112px]">{count}</span>
          <span className="text-[28px] xl:text-[32px]"> จาก {stamps.length} ดวง</span>
        </p>
        {signedIn === false ? (
          <SignInForStamps className="text-[19px]" />
        ) : next ? (
          <Link
            href={next.href}
            className="flex min-h-14 items-center rounded-xl bg-primary px-6 font-semibold text-[18px] text-white no-underline hover:bg-primary-strong"
          >
            {count ? 'เล่นเก็บดวงต่อไป' : 'เล่นเก็บดวงแรก'}
          </Link>
        ) : (
          <p className="text-[19px]">ครบทุกดวงแล้ว</p>
        )}
      </div>
      {SHEETS.map((sheet) => {
        const mine = stamps.filter((s) => s.topic === sheet.topic);
        const got = mine.filter((s) => have.has(s.id)).length;
        return (
          <section
            key={sheet.topic}
            aria-labelledby={`sheet-${sheet.topic}`}
            style={room(mine.length)}
            className={`min-w-0 pt-5 pb-7 ${sheet.cls}`}
          >
            <div className="flex items-center justify-between px-3.5 pb-3 font-bold font-display">
              <h2
                id={`sheet-${sheet.topic}`}
                className="whitespace-nowrap text-[22px] leading-[1.5] min-[1400px]:text-[25px]"
              >
                {sheet.name}
              </h2>
              {got === mine.length ? (
                <svg
                  viewBox="0 0 24 24"
                  role="img"
                  aria-label="ครบชุด"
                  className="size-6 flex-none"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 12.500l5.500 5.500L20 6.500" />
                </svg>
              ) : (
                <p className="text-[18px]">
                  {got}/{mine.length}
                </p>
              )}
            </div>
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(168px,1fr))] justify-items-center gap-y-4">
              {mine.map((s, i) => (
                <li key={s.id}>
                  <StampPlace
                    stamp={s}
                    date={have.get(s.id)}
                    sheet={sheet.cls}
                    i={i}
                    className="h-[238px] w-[168px] min-[1800px]:h-[308px] min-[1800px]:w-[224px]"
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
