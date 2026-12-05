import Image from 'next/image';
import Link from 'next/link';
import { StampMark } from '../../_components/games/StampMark';
import { PhotoCredit } from '../../_components/PhotoCredit';
import type { Game } from '../../_lib/games';
import type { Photo } from '../../_lib/photos';

const Letters = ({ text }: { text: string }) => (
  <span aria-hidden="true" className="flex gap-[5px]">
    {[...text].map((c) => (
      <span
        key={c}
        className="grid size-7 place-items-center rounded-md bg-white font-bold font-display text-[#1D1B18] text-[16px] leading-none"
      >
        {c}
      </span>
    ))}
  </span>
);

/** The sign on a cover that says how the game is played. */
function Sign({ kind }: { kind: Game['sign'] }) {
  if (kind === 'letters') return <Letters text="กขคง" />;
  if (kind === 'order') return <Letters text="123" />;
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return kind === 'truth' ? (
    <svg width="61" height="28" viewBox="0 0 61 28" aria-hidden="true">
      <rect width="28" height="28" rx="6" fill="#fff" />
      <rect x="33" width="28" height="28" rx="6" fill="#fff" />
      <path d="M7.500 14.500l4.500 4.500 8.500-10M42 9l10 10M52 9L42 19" stroke="#1D1B18" strokeWidth="3" {...line} />
    </svg>
  ) : (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="6" fill="#fff" />
      <path
        d="M7 11h14v11H7zM10.500 11V8.500a3.500 3.500 0 0 1 7 0V11M7 16h14"
        stroke="#1D1B18"
        strokeWidth="2.200"
        {...line}
      />
    </svg>
  );
}

/** A game's own drawing, which needs no credit. */
export type Art = Pick<Photo, 'src' | 'alt' | 'focus'>;

/** A game's cover: its photo over a solid colour block. The title's link covers the whole card. */
export function GameCard({
  id,
  href,
  title,
  sub,
  photo,
  cover,
  sign,
  big,
  className = '',
}: {
  /** The stamp it gives has the same id. */
  id: string;
  href: string;
  title: string;
  sub: string;
  photo: Photo | Art;
  cover: string;
  sign?: Game['sign'];
  big?: boolean;
  className?: string;
}) {
  return (
    <li
      className={`group relative flex flex-col overflow-hidden rounded-2xl transition-transform duration-200 has-[h3_a:focus-visible]:outline-3 has-[h3_a:focus-visible]:outline-primary has-[h3_a:focus-visible]:outline-offset-2 motion-safe:hover:-translate-y-1 ${cover} ${className}`}
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          sizes={big ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 25vw, 50vw'}
          className="object-cover transition-transform duration-700 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          style={{ objectPosition: photo.focus }}
        />
        <StampMark id={id} />
      </div>
      <div className={`flex flex-col ${sign ? 'gap-1 p-4' : 'px-4 pt-2.5 pb-3'}`}>
        {sign && <Sign kind={sign} />}
        <h3
          className={`font-bold leading-[1.35] ${sign ? 'text-[23px] 2xl:text-[28px]' : big ? 'text-[20px] lg:text-[26px]' : 'text-[17px] lg:text-[20px]'}`}
        >
          <Link href={href} className="text-inherit no-underline outline-none after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        <p className="text-[14px] leading-[1.5]">{sub}</p>
      </div>
      {'page' in photo && (
        <PhotoCredit
          photo={photo}
          className="absolute top-2 right-2 z-10 max-w-[calc(100%-1rem)] truncate rounded bg-black/60 px-1.5 text-[11px] text-white"
        />
      )}
    </li>
  );
}
