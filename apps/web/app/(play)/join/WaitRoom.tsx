'use client';

import { type ReactNode, useRef, useState } from 'react';
import type { Pose } from '../flood/_game/draw';
import { Figure } from '../flood/_game/Figure';
import { ItemIcon } from '../flood/_game/ItemIcon';
import { ITEMS, type ItemKind } from '../flood/_game/items';
import type { Look } from '../flood/_game/look';

/**
 * The phone between making a character and the host pressing start: how to score, swiped card by
 * card, and what each street item does. Follows PhoneWaitHowTo / PhoneWaitItems in the design.
 */
export function WaitRoom({
  code,
  name,
  color,
  look,
  n,
  status,
  error,
  onLook,
}: {
  code: string;
  name: string;
  color: string | null;
  look: Look;
  n: number | null;
  /** What to say next to the pulsing dot: joining, waiting for the host, or a network problem. */
  status: string;
  error: string;
  onLook: () => void;
}) {
  const [tab, setTab] = useState<'how' | 'items'>('how');
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  return (
    <main className="flex min-h-dvh flex-col bg-[#f2ece1] text-ink">
      <header className="sticky top-0 z-10 flex flex-col gap-3 bg-ink px-5 pt-[18px] pb-3.5 text-[#fbf8f2]">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="truncate rounded-[10px] border-[3px] border-[#fbf8f2] px-3 font-display text-lg font-bold"
              style={{ background: color ?? look.shirt, color: color ? '#1d1b18' : '#fbf8f2' }}
            >
              {name}
            </span>
            <span className="shrink-0 text-sm text-[#c9c0b2]">
              ห้อง <b className="font-display tracking-wider text-[#fbf8f2]">{spaced}</b>
              {n ? ` · ${n} คน` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onLook}
            className="h-9 shrink-0 cursor-pointer rounded-[10px] border-2 border-[#fbf8f2] px-3 text-sm"
          >
            แต่งตัว
          </button>
        </div>
        <div className="flex items-center gap-2 text-[15px]" role="status">
          <span className="size-2.5 shrink-0 rounded-full bg-[#3ecf8e] motion-safe:animate-pulse" />
          {status}
        </div>
        {error && <p className="font-semibold text-[#f6c9bf]">{error}</p>}
        <div role="tablist" className="grid grid-cols-2 gap-1.5 rounded-[14px] bg-[#34404f] p-1">
          {(
            [
              ['how', 'วิธีได้คะแนน'],
              ['items', 'ของป่วน 13 อย่าง'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`h-11 cursor-pointer rounded-[10px] font-display text-[17px] ${
                tab === id ? 'bg-[#fbf8f2] font-bold text-ink' : 'font-semibold text-[#fbf8f2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      {tab === 'how' ? <HowTo look={look} color={color ?? '#33c8ff'} /> : <ItemList />}
    </main>
  );
}

// ——— how to score ———

type Chip = [string, 'good' | 'bad' | 'plain'];
interface Card {
  title: string;
  body: ReactNode;
  chips: Chip[];
  pose: Pose;
  item?: ItemKind;
  extra?: 'truck' | 'arc' | 'victim';
}

const CARDS: Card[] = [
  {
    title: 'วิ่งหนีคลื่นไปทางขวา',
    body: 'กระโดดข้ามของที่ขวาง คลื่นเร็วขึ้นทุก 30 วินาที อย่าหลุดขอบจอซ้าย',
    chips: [
      ['+100 รอดถึงหมดเวลา', 'good'],
      ['−50 คลื่นทัน', 'bad'],
    ],
    pose: 'run',
  },
  {
    title: 'แบกคุณยายขี่หลัง',
    body: (
      <>
        วิ่งทับคุณยายที่โบกมือรอ แล้วพาไปรอรถกู้ภัย ตอนแบกอยู่หยิบของไม่ได้ อยากวางลงกด <b>วางของ</b>
      </>
    ),
    chips: [
      ['วิ่งทับ = แบก', 'plain'],
      ['วางของ = วางยายลง', 'plain'],
    ],
    pose: 'carryElder',
  },
  {
    title: 'โยนขึ้นรถกู้ภัย',
    body: (
      <>
        รถมาจอดบนถนนด้านหลัง กด <b>ใช้ของ</b> ค้างไว้ ดูเส้นสีของคุณ แล้วปล่อยให้ตกลงที่นอนท้ายรถ
      </>
    ),
    chips: [
      ['+200 ขึ้นรถ', 'good'],
      ['+50 กลางที่นอน', 'good'],
      ['−50 โยนพลาด', 'bad'],
    ],
    pose: 'aim',
    extra: 'truck',
  },
  {
    title: 'ชูตกลางอากาศ',
    body: (
      <>
        ระหว่างค้างเล็ง กด <b>กระโดด</b> พร้อม ◀ หรือ ▶ จะพุ่งตัวไปข้างหน้าหรือถอยหลัง โยนกลางอากาศไปได้ไกลกว่า ช็อตเท่ ๆ ลุ้นขึ้นไฮไลต์ตอนจบ
      </>
    ),
    chips: [
      ['ค้างเล็ง + กระโดด + ทิศ', 'plain'],
      ['ลุ้นไฮไลต์', 'good'],
    ],
    pose: 'aim',
    extra: 'arc',
  },
  {
    title: 'ป่วนเพื่อน',
    body: (
      <>
        วิ่งทับของบนพื้นเพื่อหยิบ ถือได้ทีละชิ้น กด <b>ใช้ของ</b> ใส่เพื่อน ดูว่าแต่ละอย่างทำอะไรได้ที่แท็บของป่วน
      </>
    ),
    chips: [['+20 แกล้งโดน', 'good']],
    pose: 'hold',
    item: 'durian',
    extra: 'victim',
  },
];

const CHIP_BG = { good: '#3ecf8e', bad: '#f6c9bf', plain: '#fbf8f2' } as const;

const VICTIM: Look = {
  skin: '#f6d3b3',
  hairStyle: 'long',
  hair: '#6b3e1f',
  shirt: '#6d4c9a',
  pants: '#3a4a6b',
  hat: 'none',
  hatColor: '#c8432b',
  vest: false,
};

function HowTo({ look, color }: { look: Look; color: string }) {
  const [at, setAt] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const goTo = (i: number) => {
    const el = rail.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
  };
  return (
    <section className="flex flex-1 flex-col gap-3.5 pt-[18px] pb-4" aria-label="เล่นยังไงให้ได้คะแนน">
      <div className="flex items-baseline justify-between px-5">
        <h1 className="font-display text-2xl font-bold">เล่นยังไงให้ได้คะแนน</h1>
        <span className="text-sm text-[#5a534a]">เลื่อนดู →</span>
      </div>
      <div
        ref={rail}
        onScroll={(e) => {
          const el = e.currentTarget;
          const card = (el.children[0] as HTMLElement | undefined)?.offsetWidth ?? 300;
          setAt(Math.min(CARDS.length - 1, Math.round(el.scrollLeft / (card + 12))));
        }}
        className="flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1.5 [scrollbar-width:none]"
      >
        {CARDS.map((c, i) => (
          <article
            key={c.title}
            className="flex w-[min(300px,82vw)] shrink-0 snap-start flex-col overflow-hidden rounded-[18px] border-[3px] border-ink bg-[#fbf8f2]"
          >
            <div className="relative flex h-[170px] items-end justify-center gap-2 border-b-[3px] border-ink bg-[#5d7a93]">
              {c.extra === 'truck' && <Truck />}
              {c.extra === 'arc' && <Arc color={color} />}
              <div className="absolute inset-x-0 bottom-0 h-[22px] bg-[#2f6fae]" />
              <div className="relative mb-2">
                <Figure look={look} pose={c.pose} item={c.item ?? null} height={c.extra ? 130 : 140} />
              </div>
              {c.extra === 'victim' && (
                <div className="relative mb-2">
                  <Figure look={VICTIM} pose="ragdoll" height={120} face={-1} />
                </div>
              )}
              <span className="absolute top-2.5 left-3 font-display text-sm font-bold text-[#fbf8f2]">
                {i + 1} / {CARDS.length}
              </span>
            </div>
            <div className="flex flex-col gap-2.5 px-4 pt-3.5 pb-4">
              <h2 className="font-display text-[21px] font-bold">{c.title}</h2>
              <p className="text-[15px] leading-relaxed">{c.body}</p>
              <div className="flex flex-wrap gap-1.5">
                {c.chips.map(([t, k]) => (
                  <span
                    key={t}
                    className="rounded-full border-2 border-ink px-2.5 py-0.5 text-sm font-semibold"
                    style={{ background: CHIP_BG[k] }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
      <div className="flex justify-center gap-2">
        {CARDS.map((c, i) => (
          <button
            key={c.title}
            type="button"
            aria-label={`การ์ดที่ ${i + 1}`}
            aria-current={at === i}
            onClick={() => goTo(i)}
            className={`h-2.5 cursor-pointer rounded-full border-2 border-ink transition-all ${
              at === i ? 'w-6 bg-ink' : 'w-2.5 bg-transparent'
            }`}
          />
        ))}
      </div>
      <footer className="mx-5 mt-auto grid grid-cols-2 gap-x-3 gap-y-2 rounded-[14px] bg-ink px-4 py-3 text-sm text-[#c9c0b2]">
        <Key k="◀ ▶">เดิน</Key>
        <Key k="กระโดด">ข้ามของ</Key>
        <Key k="ใช้ของ">ค้าง = เล็ง</Key>
        <Key k="วางของ">วางของหรือวางยาย</Key>
      </footer>
    </section>
  );
}

function Key({ k, children }: { k: string; children: ReactNode }) {
  return (
    <span>
      <b className="mr-1.5 font-display text-[#fbf8f2]">{k}</b>
      {children}
    </span>
  );
}

/** The rescue truck parked on the raised road, top right of the card. */
function Truck() {
  return (
    <svg
      viewBox="0 0 120 60"
      className="absolute top-3 right-3 w-[120px]"
      aria-hidden="true"
      stroke="#1d1b18"
      strokeWidth={2.5}
      strokeLinejoin="round"
    >
      <rect x="0" y="44" width="120" height="8" fill="#6b747d" />
      <rect x="4" y="14" width="74" height="28" rx="3" fill="#fbf8f2" />
      <rect x="6" y="30" width="70" height="6" fill="#e89b2d" />
      <rect x="10" y="8" width="60" height="8" rx="2" fill="#3ecf8e" />
      <path d="M78 18 h20 l12 12 v12 h-32 Z" fill="#c8432b" />
      <circle cx="24" cy="44" r="7" fill="#2b2622" />
      <circle cx="94" cy="44" r="7" fill="#2b2622" />
    </svg>
  );
}

/** A dotted throw line in the player's colour, rising from the character to the top right. */
function Arc({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 300 170" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <path d="M150 70 Q210 -10 280 40" fill="none" stroke="#1d1b18" strokeWidth={9} strokeLinecap="round" />
      <path
        d="M150 70 Q210 -10 280 40"
        fill="none"
        stroke={color}
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray="2 12"
      />
      <circle cx="280" cy="40" r="10" fill={color} stroke="#1d1b18" strokeWidth={3} />
    </svg>
  );
}

// ——— items ———

const GROUPS: { title: string; bg: string; kinds: ItemKind[] }[] = [
  { title: 'โยนใส่คนข้างหน้า', bg: '#f6c9bf', kinds: ['trash', 'durian', 'fish', 'slipper'] },
  { title: 'ดักคนข้างหลัง', bg: '#f2dca0', kinds: ['peel', 'plara', 'soap', 'chair', 'horn'] },
  { title: 'ช่วยตัวเอง', bg: '#c9e8d8', kinds: ['banana', 'basin', 'umbrella'] },
  { title: 'วุ่นวาย', bg: '#dcd3ef', kinds: ['chicken'] },
];

/** A few items need more words on the waiting screen than on the controller. */
const MORE: Partial<Record<ItemKind, string>> = {
  banana: 'กินแล้ววิ่งไว 2 วิ เหลือเปลือกไว้ดักคน',
  peel: 'ได้หลังกินกล้วย วางไว้ ใครเหยียบลื่น',
};

function ItemList() {
  return (
    <section className="flex flex-col gap-4 px-5 pt-[18px] pb-6" aria-label="ของป่วน">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold">ของป่วนบนถนน</h1>
        <p className="text-sm text-[#5a534a]">วิ่งทับเพื่อหยิบ ถือได้ทีละชิ้น · ตอนแบกคุณยายหยิบไม่ได้</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.title} className="flex flex-col gap-2">
          <h2 className="font-display text-base font-bold text-[#5a534a]">{g.title}</h2>
          <ul className="flex flex-col gap-2">
            {g.kinds.map((k) => (
              <li
                key={k}
                className="flex items-center gap-3 rounded-[14px] border-2 border-ink bg-[#fbf8f2] py-2 pr-3 pl-2"
              >
                <span
                  className="grid size-[52px] shrink-0 place-items-center rounded-[10px]"
                  style={{ background: g.bg }}
                >
                  <ItemIcon kind={k} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <b className="font-display text-[17px]">{ITEMS[k].name}</b>
                  <span className="text-sm leading-snug text-[#3a352f]">{MORE[k] ?? ITEMS[k].use}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
