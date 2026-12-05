import Image from 'next/image';
import Link from 'next/link';
import { StampCount, StampMark } from '../_components/games/StampMark';
import { ARCADE, type ArcadeGame, arcadeHref, STAMPS } from '../_lib/games';
import { GameCard } from '../(site)/learn/GameCard';

const more =
  'flex min-h-11 items-center font-semibold text-[16px] text-white underline-offset-4 hover:underline focus-visible:outline-accent';

/** Games to play: a different one gets the big place every day, the other action games stand beside it. */
export function GamePicks({ day }: { day: number }) {
  const pick = ARCADE[day % ARCADE.length] as ArcadeGame;
  return (
    <section id="games" aria-labelledby="games-h" className="mt-12 scroll-mt-28 bg-primary-strong text-white md:mt-14">
      <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-5 px-4 py-12 md:px-8 md:py-16 xl:px-12">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-1">
          <h2 id="games-h" className="text-balance font-bold text-[28px] md:text-[40px]">
            วันนี้ลองเล่น “{pick.title}”
          </h2>
          <div className="flex flex-wrap gap-x-6">
            <Link href="/stamps" className={more}>
              กระเป๋าแสตมป์
              <StampCount />
            </Link>
            <Link href="/learn" className={more}>
              ดูครบ {STAMPS.length} เกม ›
            </Link>
          </div>
        </div>
        <div className="grid gap-3 md:gap-4 lg:grid-cols-2">
          <article
            className={`group relative flex flex-col overflow-hidden rounded-2xl has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-accent has-[a:focus-visible]:outline-offset-2 ${pick.cover}`}
          >
            <div className="relative min-h-[230px] flex-1 overflow-hidden md:min-h-[320px]">
              <Image
                src={`/games/${pick.id}.webp`}
                alt=""
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <StampMark id={pick.id} />
            </div>
            <div className="flex flex-col items-start gap-4 p-5 md:flex-row md:items-center md:justify-between md:gap-8 md:p-6">
              <p className="max-w-[30em] text-pretty text-[17px] leading-[1.55] md:text-[19px]">{pick.how}</p>
              <Link
                href={arcadeHref(pick.id)}
                aria-label={`เล่นเลย ${pick.title}`}
                className="flex min-h-14 flex-none items-center rounded-xl bg-white px-7 font-bold text-[19px] text-ink no-underline outline-none after:absolute after:inset-0 group-hover:bg-paper"
              >
                เล่นเลย
              </Link>
            </div>
          </article>
          <ul className="grid auto-rows-[212px] grid-cols-2 gap-3 md:gap-4 lg:auto-rows-[clamp(220px,17vw,330px)]">
            {ARCADE.filter((g) => g !== pick).map((g) => (
              <GameCard
                key={g.id}
                id={g.id}
                href={arcadeHref(g.id)}
                title={g.title}
                sub={g.sub}
                photo={{ src: `/games/${g.id}.webp`, alt: '' }}
                cover={g.cover}
              />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
