'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { SupplyIcon } from './_game/SupplyIcon';
import { SHELF, TEAM_COLORS } from './_game/supplies';

/**
 * How to play ศูนย์อพยพป่วน!, the same four steps on the big screen's lobby and on the phone while it
 * waits: what the queue wants, the shelf, the tap and the plug, and the bag to the counter.
 */

const ART = '/games/evac/';

function Pic({ src, alt, className = 'h-20' }: { src: string; alt: string; className?: string }) {
  // biome-ignore lint/performance/noImgElement: small fixed pictures from public/, no resizing needed
  return <img src={`${ART}${src}.webp`} alt={alt} className={`${className} w-auto object-contain`} />;
}
const Arrow = () => (
  <span aria-hidden className="font-display text-2xl font-bold">
    →
  </span>
);

interface Step {
  title: string;
  text: string;
  art: ReactNode;
}
export const STEPS: Step[] = [
  {
    title: 'ดูว่าคนในคิวอยากได้อะไร',
    text: 'ผู้อพยพที่เคาน์เตอร์ทีมเรามีกรอบคำพูดบอกของที่ต้องการ แถบสีคือเวลาที่ยังรอไหว',
    art: (
      <span className="flex items-center gap-1 rounded-xl border-[3px] border-ink bg-[#fbf8f2] px-2 py-1">
        <SupplyIcon kind="medicine" size={40} />
        <SupplyIcon kind="water" size={40} />
      </span>
    ),
  },
  {
    title: 'หยิบของจากชั้นกลาง',
    text: 'ชั้นมีของ 5 อย่าง เดินไปยืนใต้ช่องแล้วกดหยิบ/วาง ชั้นนี้ใช้ร่วมกับอีกทีม',
    art: (
      <span className="flex items-center gap-0.5 rounded-xl border-[3px] border-ink bg-[#8fa3b8] px-1.5 py-1">
        {SHELF.map((k) => (
          <SupplyIcon key={k} kind={k} size={30} />
        ))}
      </span>
    ),
  },
  {
    title: 'ขวดเปล่าไปกรอก แบตหมดไปชาร์จ',
    text: 'วางขวดที่จุดกรอกน้ำ วางแบตที่จุดชาร์จ รอวงสีเขียวเต็มแล้วหยิบกลับมา',
    art: (
      <span className="flex items-center gap-1.5">
        <SupplyIcon kind="bottle" size={34} />
        <Arrow />
        <Pic src="water-0" alt="จุดกรอกน้ำ" className="h-20" />
        <Pic src="plug-0" alt="จุดชาร์จ" className="h-[72px]" />
      </span>
    ),
  },
  {
    title: 'ใส่ถุง แล้วยกไปส่ง',
    text: 'ใส่ของลงถุงบนโต๊ะแพ็กให้ครบ ยกถุงไปที่แถบ "ส่งถุงที่นี่" หน้าเคาน์เตอร์ แล้วกดหยิบ/วาง',
    art: (
      <span className="flex items-center gap-1.5">
        <Pic src="pack-0" alt="โต๊ะแพ็กถุง" className="h-16" />
        <Arrow />
        <SupplyIcon kind="bag" size={44} tint={TEAM_COLORS[0]} />
      </span>
    ),
  },
];

export const BUTTONS: [string, string, string][] = [
  ['หยิบ/วาง', '#3ecf8e', 'หยิบของ วางของ ยกถุง ส่งถุง'],
  ['เอาออก/โยน', '#f2c230', 'แตะที่โต๊ะ = เอาชิ้นล่าสุดออกจากถุง · ถือของแล้วกดค้าง = โยน'],
  ['พุ่ง', '#e5482e', 'ชนคนอีกทีมให้ของหลุดมือ'],
];

/** Moves to the next step every few seconds, unless the reader asks for less motion. */
function useCycle(n: number, ms: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((v) => (v + 1) % n), ms);
    return () => clearInterval(t);
  }, [n, ms]);
  return [i, setI] as const;
}

/** The big screen's lobby: all four steps in a row, the current one lifted, and what the buttons do. */
export function HowToStrip() {
  const [on] = useCycle(STEPS.length, 3500);
  return (
    <section aria-label="วิธีเล่น" className="border-ink border-t-4 bg-[#fbf8f2] px-6 py-4 md:px-12">
      <div className="grid gap-3 md:grid-cols-4">
        {STEPS.map((s, i) => (
          <div
            key={s.title}
            className={`flex flex-col gap-2 rounded-2xl border-[3px] border-ink p-3 transition-transform duration-300 ${
              i === on ? '-translate-y-1 bg-[#f2c230] shadow-[0_6px_0_#1d1b18]' : 'bg-surface'
            }`}
          >
            <div className="flex items-center gap-2">
              <b className="grid size-8 flex-none place-items-center rounded-full border-[3px] border-ink bg-ink font-display text-lg text-[#fbf8f2]">
                {i + 1}
              </b>
              <b className="font-display text-lg leading-tight">{s.title}</b>
            </div>
            <div className="flex h-20 items-center justify-center">{s.art}</div>
            <p className="text-sm leading-snug">{s.text}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        {BUTTONS.map(([name, bg, what]) => (
          <span key={name} className="flex items-center gap-2">
            <b className="rounded-lg border-[3px] border-ink px-2 font-display" style={{ background: bg }}>
              {name}
            </b>
            {what}
          </span>
        ))}
        <span className="flex items-center gap-2">
          <b className="rounded-lg border-[3px] border-ink bg-ink px-2 font-display text-[#fbf8f2]">ลูกศรสีทีม</b>
          บนจอชี้ว่าของในมือต้องไปไหน
        </span>
      </div>
    </section>
  );
}

/** The phone while it waits: one step at a time, with dots to move between them. */
export function HowToCards() {
  const [on, setOn] = useCycle(STEPS.length, 4500);
  const s = STEPS[on] as Step;
  return (
    <section
      aria-label="วิธีเล่น"
      className="flex flex-col gap-2 rounded-2xl border-[3px] border-ink bg-ink p-4 text-[#fbf8f2]"
    >
      <div className="flex items-center justify-between">
        <b className="font-display text-lg text-[#f2c230]">
          วิธีเล่น {on + 1}/{STEPS.length}
        </b>
        <span className="flex gap-1.5">
          {STEPS.map((x, i) => (
            <button
              key={x.title}
              type="button"
              aria-label={`ขั้นที่ ${i + 1}`}
              onClick={() => setOn(i)}
              className={`size-3.5 cursor-pointer rounded-full border-2 border-[#fbf8f2] ${i === on ? 'bg-[#f2c230]' : ''}`}
            />
          ))}
        </span>
      </div>
      <div className="flex h-24 items-center justify-center rounded-xl bg-[#efe6d4] text-ink">{s.art}</div>
      <b className="font-display text-xl leading-tight">{s.title}</b>
      <p className="min-h-[3em] text-[15px] leading-snug">{s.text}</p>
      <div className="mt-1 flex flex-col gap-1.5 border-[#fbf8f2]/30 border-t pt-2 text-sm">
        {BUTTONS.map(([name, bg, what]) => (
          <span key={name} className="flex items-start gap-2">
            <b
              className="flex-none rounded-md border-2 border-ink px-1.5 font-display text-ink"
              style={{ background: bg }}
            >
              {name}
            </b>
            <span className="leading-snug">{what}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
