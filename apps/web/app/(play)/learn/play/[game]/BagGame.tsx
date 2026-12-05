'use client';

import { useEffect, useRef, useState } from 'react';
import type { StampArt } from '../../../../_components/games/Stamp';
import { earnStamp } from '../../../../_lib/stamps';
import { ITEMS } from './bag-items';
import { EndButtons, GameName, GameShell, GotStamp, NewStamp } from './GameShell';

const ROOM = 6;

const Drawing = ({ d, className }: { d: string; className: string }) => (
  <svg
    viewBox="0 0 48 48"
    aria-hidden="true"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={2.6}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
  </svg>
);

/** Half an hour before the water comes in: what goes in a bag that holds six things? */
export function BagGame({ stamp }: { stamp: StampArt }) {
  const [bag, setBag] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `done` is what it waits for
  useEffect(() => {
    if (started.current) heading.current?.focus();
  }, [done]);

  const packed = bag.flatMap((name) => ITEMS.find((x) => x.name === name) ?? []);
  const room = ROOM - bag.length;
  const toggle = (name: string) => {
    if (bag.includes(name)) setBag(bag.filter((b) => b !== name));
    else if (room > 0) setBag([...bag, name]);
  };

  return (
    <GameShell className="bg-primary text-white" top={<GameName>กระเป๋าหนีน้ำ</GameName>}>
      <div className="flex flex-1 flex-col bg-paper text-ink lg:flex-row">
        <div className="flex flex-col gap-4 p-4 md:p-8 lg:flex-[3] lg:gap-6">
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-balance font-bold text-[25px] leading-[1.28] outline-none md:text-[38px]"
          >
            {done
              ? `หยิบของจำเป็นได้ ${packed.filter((x) => x.need).length} จาก ${ROOM} ชิ้น`
              : 'น้ำจะเข้าบ้านในครึ่ง\u2060ชั่วโมง หยิบอะไรไปบ้าง'}
          </h1>
          <ul className="grid flex-1 auto-rows-[minmax(112px,1fr)] grid-cols-3 gap-2 md:grid-cols-4 md:gap-3">
            {ITEMS.map((x) => {
              const on = bag.includes(x.name);
              return (
                <li key={x.name}>
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-disabled={done || (!on && room === 0)}
                    onClick={() => !done && toggle(x.name)}
                    className={`flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-[14px] border-3 p-2 font-display font-semibold text-[15px] leading-[1.3] transition-colors md:text-[19px] ${
                      on ? 'border-ink' : 'border-line'
                    } ${done && x.need ? 'bg-primary text-white' : on && !done ? 'bg-[#FFB547]' : 'bg-surface'} ${
                      done || (!on && room === 0) ? 'cursor-default' : 'cursor-pointer hover:border-ink'
                    }`}
                  >
                    <Drawing d={x.d} className="size-11 md:size-[clamp(48px,5vw,80px)]" />
                    {x.name}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <section
          aria-label="กระเป๋าของคุณ"
          className={`flex flex-col justify-between gap-5 bg-primary-strong p-4 text-white md:p-8 lg:min-w-[360px] lg:flex-1 ${done ? '' : 'sticky bottom-0 lg:static'}`}
        >
          {done ? (
            <>
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-5">
                  <NewStamp stamp={stamp} className="h-[154px] w-[112px]" />
                  <GotStamp stamp={stamp} className="text-[18px]" />
                </div>
                <ul>
                  {packed.map((x) => (
                    <li key={x.name} className="border-[#2F6D66] border-t py-2.5 text-[16px] leading-[1.55]">
                      <strong className={x.need ? 'text-[#FFB547]' : 'text-[#F3B6A6]'}>
                        {x.name} {!x.need && '(ไม่จำเป็น)'}
                      </strong>{' '}
                      {x.why}
                    </li>
                  ))}
                </ul>
              </div>
              <EndButtons
                again="จัดใหม่"
                onAgain={() => {
                  setBag([]);
                  setDone(false);
                }}
              />
            </>
          ) : (
            <>
              <div className="flex flex-1 flex-col items-center justify-center">
                <div
                  aria-hidden="true"
                  className="hidden h-9 w-[130px] rounded-t-[26px] border-10 border-accent border-b-0 lg:block"
                />
                <ul className="grid w-full max-w-[400px] grid-cols-6 gap-1.5 rounded-2xl bg-accent p-2 lg:grid-cols-3 lg:gap-2.5 lg:rounded-t-[26px] lg:p-4">
                  {Array.from({ length: ROOM }, (_, i) => packed[i]).map((x, i) => (
                    <li
                      // biome-ignore lint/suspicious/noArrayIndexKey: the six places never move
                      key={i}
                      className={`grid aspect-square place-items-center rounded-lg text-ink lg:rounded-xl ${x ? 'bg-surface' : 'bg-[#C67F17]'}`}
                    >
                      {x && <Drawing key={x.name} d={x.d} className="jlp-in w-[64%]" />}
                      <span className="sr-only">{x?.name ?? 'ช่องว่าง'}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                disabled={room > 0}
                onClick={() => {
                  started.current = true;
                  earnStamp(stamp.id);
                  setDone(true);
                }}
                className="min-h-14 rounded-xl bg-[#FFB547] font-semibold text-[#1A1206] text-[19px] enabled:cursor-pointer enabled:hover:bg-[#FFC875] disabled:bg-[#1B5750] disabled:text-white"
              >
                {room > 0 ? `ใส่ได้อีก ${room} ชิ้น` : 'ปิดกระเป๋า'}
              </button>
            </>
          )}
        </section>
      </div>
    </GameShell>
  );
}
