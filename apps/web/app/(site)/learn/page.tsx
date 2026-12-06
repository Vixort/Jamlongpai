import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { JoinRoom } from '../../_components/JoinRoom';
import { PhotoCredit } from '../../_components/PhotoCredit';
import { GAMES, SCENES, STAMPS } from '../../_lib/games';
import { photos } from '../../_lib/photos';
import { drills } from '../../simulate/_lib/drills';
import { GameLibrary } from './GameLibrary';
import { lessons } from './lessons';
import { StampBook } from './StampBook';
import { WarmUp } from './WarmUp';

export const metadata: Metadata = {
  title: 'คลังเกมเรียนรู้ · จำลองภัย',
  description: 'เล่นเกมเก็บคะแนน เกมสั้น และฉากซ้อม 3 มิติ ฝึกรับมือน้ำท่วม แผ่นดินไหว ไฟไหม้ ฝุ่น และสึนามิ เล่นฟรี ไม่ต้องเข้าสู่ระบบ',
};

const scenes = SCENES.flatMap((s) => {
  const d = drills.find((x) => x.id === s.id);
  return d ? [{ ...s, title: d.title, photo: photos[s.photo] }] : [];
});

export default function LearnPage() {
  return (
    <>
      <WarmUp photo={photos.floodNonthaburi} />
      <JoinRoom />
      <GameLibrary covers={Object.fromEntries(GAMES.map((g) => [g.id, photos[g.photo]]))} drills={scenes} />
      <StampBook stamps={STAMPS.map((s) => ({ ...s, photo: photos[s.photo] }))} />
      <section aria-labelledby="read" className="bg-surface">
        <div className="mx-auto flex w-full max-w-[1920px] flex-col gap-6 px-4 py-12 md:px-8 md:py-16 xl:px-12">
          <h2 id="read" className="font-bold text-[26px] md:text-[36px]">
            อ่านก่อนเล่น
          </h2>
          <ul className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
            {lessons.map((l) => (
              <li key={l.title} className="flex items-center gap-4 md:gap-5">
                <div className="w-[120px] flex-none md:w-[210px]">
                  <div className="relative aspect-[3/2] overflow-hidden rounded-[10px]">
                    <Image
                      src={l.photo.src}
                      alt={l.photo.alt}
                      fill
                      sizes="210px"
                      className="object-cover"
                      style={{ objectPosition: l.photo.focus }}
                    />
                  </div>
                  <PhotoCredit photo={l.photo} className="mt-1 block truncate text-[11px] text-ink-2" />
                </div>
                <div className="flex flex-col items-start gap-1">
                  <h3 className="font-semibold text-[17px] leading-[1.4] md:text-[22px]">{l.title}</h3>
                  {l.href ? (
                    <Link href={l.href} className="flex min-h-11 items-center font-semibold text-primary underline">
                      อ่าน {l.mins}
                    </Link>
                  ) : (
                    <p className="flex flex-wrap items-center gap-x-4 text-ink-2">
                      บทเรียนเร็วๆ นี้
                      {l.sim && (
                        <Link
                          href={l.sim.href}
                          className="flex min-h-11 items-center font-semibold text-primary underline"
                        >
                          {l.sim.label}
                        </Link>
                      )}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
