'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { EvacRush } from '../../_components/games/EvacRush';
import { GrandmaToss } from '../../_components/games/GrandmaToss';
import { RescueRally } from '../../_components/games/RescueRally';
import { PartyIcon } from '../../_components/JoinRoom';
import { ARCADE, arcadeHref, GAMES, gameHref, TOPIC_NAME, type Topic } from '../../_lib/games';
import type { Photo } from '../../_lib/photos';
import { PARTY_GAMES } from '../../(play)/_party/games';
import { GameCard } from './GameCard';

const PARTY: { id: keyof typeof PARTY_GAMES; art: ReactNode; tag: string; chips: string[] }[] = [
  {
    id: 'rally',
    art: <RescueRally className="block h-auto w-full" />,
    tag: 'ใหม่ · 3D · ทีมละ 2 คน',
    chips: ['ได้ถึง 8 ทีม 16 คน', 'รอบละราว 2 นาที', 'มือถือถือแนวนอน เห็นภาพ 3D ของตัวเอง'],
  },
  {
    id: 'evac',
    art: <EvacRush className="block h-auto w-full" />,
    tag: 'เล่นเป็นทีม',
    chips: ['สองทีม ทีมละไม่เกิน 4 คน', 'รอบละ 2:30 นาที', 'จอใหญ่ + มือถือเป็นจอย'],
  },
  {
    id: 'flood',
    art: <GrandmaToss className="block h-auto w-full" />,
    tag: 'เล่นเป็นกลุ่ม',
    chips: ['ได้ถึง 8 คน มีบอตเติมให้', 'รอบละ 90 วินาที', 'จอใหญ่ + มือถือเป็นจอย'],
  },
];

/** A multiplayer game, wide, above the rest: one big screen, everyone's phone a controller. */
function PartyCard({ game }: { game: (typeof PARTY)[number] }) {
  const g = PARTY_GAMES[game.id];
  return (
    <article className="grid overflow-hidden rounded-2xl bg-hz-flood text-white lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      {game.art}
      <div className="flex flex-col gap-3 p-5 md:p-8 lg:justify-center xl:p-10">
        <span className="flex w-fit items-center gap-2 rounded-full bg-accent py-1 pr-3 pl-2 font-semibold text-ink text-sm">
          <PartyIcon />
          {game.tag}
        </span>
        <h3 className="font-bold font-display text-[40px] leading-none md:text-[56px]">{g.name}</h3>
        <p className="text-lg leading-relaxed md:text-xl">{g.blurb}</p>
        <ul className="flex flex-wrap gap-2 text-[15px]">
          {game.chips.map((t) => (
            <li key={t} className="rounded-full border-2 border-white/70 px-3 py-1">
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link
            href={g.host}
            className="flex h-14 items-center rounded-2xl border-[3px] border-ink bg-[#3ecf8e] px-6 font-bold font-display text-[#0a2a1c] text-xl no-underline shadow-[0_5px_0_#1d1b18]"
          >
            เปิดห้องบนจอใหญ่
          </Link>
          <span className="text-[15px] text-white/85">คนเปิดห้องต้องเข้าสู่ระบบ · คนเล่นใส่รหัสห้องด้านบน</span>
        </div>
      </div>
    </article>
  );
}

export interface DrillCard {
  id: string;
  href: string;
  title: string;
  sub: string;
  topic: Topic;
  photo: Photo;
}

const FILTERS: [Topic | null, string][] = [[null, 'ทุกภัย'], ...(Object.entries(TOPIC_NAME) as [Topic, string][])];

/** Every game, filtered by disaster. Games that mix disasters always stay. */
export function GameLibrary({ covers, drills }: { covers: Record<string, Photo>; drills: DrillCard[] }) {
  const [topic, setTopic] = useState<Topic | null>(null);
  const games = GAMES.filter((g) => !topic || g.topic === topic || g.topic === 'mix');
  const arcade = ARCADE.filter((g) => !topic || g.topic === topic);
  const scenes = drills.filter((d) => !topic || d.topic === topic);
  return (
    <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-9 px-4 pt-8 pb-12 md:gap-12 md:px-8 md:pt-12 md:pb-16 xl:px-12">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">เลือกภัย</legend>
        {FILTERS.map(([id, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={topic === id}
            onClick={() => setTopic(id)}
            className={`min-h-12 cursor-pointer rounded-xl border-2 px-4 font-semibold md:px-5 ${
              topic === id ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </fieldset>

      {(!topic || topic === 'flood') && (
        <section id="party-games" aria-labelledby="party" className="flex scroll-mt-24 flex-col gap-4">
          <div>
            <h2 id="party" className="font-bold text-[26px] md:text-[36px]">
              เล่นด้วยกันบนจอใหญ่
            </h2>
            <p className="text-ink-body">คนหนึ่งเปิดห้องบนคอมหรือทีวี ที่เหลือใช้มือถือเป็นจอย ไม่ต้องลงแอป</p>
          </div>
          {PARTY.map((p) => (
            <PartyCard key={p.id} game={p} />
          ))}
        </section>
      )}

      {arcade.length > 0 && (
        <section aria-labelledby="arcade" className="flex flex-col gap-4">
          <div>
            <h2 id="arcade" className="font-bold text-[26px] md:text-[36px]">
              เกมใหญ่ เก็บคะแนน
            </h2>
            <p className="text-ink-body">เกมละ 3 ด่าน เล่นด้วยนิ้วเดียวบนมือถือได้</p>
          </div>
          <ul className="grid auto-rows-[212px] grid-cols-2 gap-3 md:gap-4 lg:auto-rows-[clamp(220px,17vw,330px)] lg:grid-cols-4">
            {arcade.map((g, i) => (
              <GameCard
                key={g.id}
                id={g.id}
                href={arcadeHref(g.id)}
                title={g.title}
                sub={g.sub}
                photo={{ src: `/games/${g.id}.webp`, alt: '' }}
                cover={g.cover}
                big={i === 0}
                className={i === 0 ? 'col-span-2 lg:row-span-2' : ''}
              />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="quick" className="flex flex-col gap-4">
        <h2 id="quick" className="font-bold text-[26px] md:text-[36px]">
          เกมสั้น เล่นจบใน 3 นาที
        </h2>
        <ul
          key={topic}
          className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pt-1.5 pb-1 [scrollbar-width:none] md:mx-0 md:gap-4 md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {games.map((g) => (
            <GameCard
              key={g.id}
              id={g.id}
              href={gameHref(g.id)}
              title={g.title}
              sub={g.sub}
              photo={covers[g.id] as Photo}
              cover={g.cover}
              sign={g.sign}
              className={`aspect-[3/4] w-[212px] flex-none snap-start xl:w-[calc((100%-4rem)/5)]`}
            />
          ))}
        </ul>
      </section>

      {scenes.length > 0 && (
        <section aria-labelledby="scenes" className="flex flex-col gap-4">
          <div>
            <h2 id="scenes" className="font-bold text-[26px] md:text-[36px]">
              ซ้อมในเมืองจำลอง 3 มิติ
            </h2>
            <p className="text-ink-body">คุณอยู่ในเหตุการณ์ เลือกเองทีละขั้นว่าจะทำอะไร</p>
          </div>
          <ul className="grid auto-rows-[232px] grid-cols-2 gap-3 md:gap-4 lg:auto-rows-[clamp(236px,17vw,320px)] lg:grid-cols-4">
            {scenes.map((d, i) => (
              <GameCard
                key={d.id}
                id={d.id}
                href={d.href}
                title={d.title}
                sub={d.sub}
                photo={d.photo}
                cover="bg-ink text-white"
                big={i === 0}
                className={i === 0 ? 'col-span-2' : ''}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
