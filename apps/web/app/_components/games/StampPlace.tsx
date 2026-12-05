import Image from 'next/image';
import Link from 'next/link';
import { stampDate } from '../../_lib/stamps';
import { Stamp, type StampArt } from './Stamp';

const TILT = ['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2', 'rotate-0'];

/**
 * A stamp's place in the bag, leading to the game that gives it. Until it is earned (`date`), the place shows
 * the picture printed in the sheet's own colour, like the blank pages of a stamp album.
 * `sheet`: the sheet's colour classes. `i`: its position, for the tilt.
 */
export function StampPlace({
  stamp,
  date,
  sheet,
  i,
  className,
}: {
  stamp: StampArt & { href: string };
  date?: string;
  sheet: string;
  i: number;
  className: string;
}) {
  return (
    <Link
      href={stamp.href}
      className={`block flex-none text-inherit no-underline transition-transform duration-200 focus-visible:outline-current motion-safe:hover:-translate-y-1.5 ${className} ${date ? TILT[i % TILT.length] : ''}`}
    >
      {date ? (
        <Stamp stamp={stamp} note={`ได้เมื่อ ${stampDate(date)}`} className="size-full" />
      ) : (
        <span className="block size-full p-[9px]">
          <span className="flex h-full flex-col border-2 border-current border-dashed p-[5px]">
            <span className={`relative isolate min-h-0 flex-1 ${sheet}`}>
              <Image
                src={stamp.photo.src}
                alt=""
                fill
                sizes="224px"
                className="object-cover opacity-60 mix-blend-luminosity"
                style={{ objectPosition: stamp.photo.focus }}
              />
            </span>
            <span className="truncate pt-1 font-bold font-display text-[17px] leading-snug">{stamp.name}</span>
            <span className="text-[13px] leading-normal">เล่นเพื่อเก็บ</span>
          </span>
        </span>
      )}
    </Link>
  );
}
