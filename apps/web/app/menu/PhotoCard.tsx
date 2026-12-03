import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { PhotoCredit } from '../_components/PhotoCredit';
import type { Photo } from '../_lib/photos';

/**
 * A card that is one big picture with the words on it. The title's link stretches over the whole
 * card, so the photo credit can still be its own link on top.
 */
export function PhotoCard({
  href,
  title,
  photo,
  img,
  sizes,
  kicker,
  cta,
  big,
  className = '',
  children,
}: {
  href: string;
  title: string;
  photo?: Photo;
  /** One of our own simulator pictures instead of a credited photo. */
  img?: { src: string; alt: string };
  sizes: string;
  kicker?: ReactNode;
  cta?: string;
  big?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const src = photo?.src ?? img?.src;
  return (
    <article
      className={`group relative isolate flex h-full flex-col justify-end overflow-hidden rounded-[20px] bg-[#171512] text-white has-[h3_a:focus-visible]:ring-4 has-[h3_a:focus-visible]:ring-accent ${className}`}
    >
      {src && (
        <Image
          src={src}
          alt={photo?.alt ?? img?.alt ?? ''}
          fill
          sizes={sizes}
          style={{ objectPosition: photo?.focus }}
          className="-z-20 object-cover transition-transform duration-700 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      )}
      {/* The shade sits behind the words themselves, so they stay readable however many lines there are. */}
      <div
        className={`flex flex-col items-start gap-1.5 bg-linear-to-t from-black/85 via-70% via-black/60 to-transparent px-5 pt-12 [text-shadow:0_1px_6px_rgba(0,0,0,0.55)] ${big ? 'pb-6 md:px-7 md:pb-7' : 'pb-5'}`}
      >
        {kicker}
        <h3
          className={`text-balance font-bold leading-snug ${big ? 'text-[24px] md:text-[32px]' : 'text-[20px] md:text-[22px]'}`}
        >
          <Link
            href={href}
            className="text-white no-underline outline-none after:absolute after:inset-0 after:content-['']"
          >
            {title}
          </Link>
        </h3>
        {children}
        {cta && (
          <span
            aria-hidden="true"
            className="mt-2 rounded-full bg-white px-4.5 py-1.5 font-semibold text-[15px] text-ink [text-shadow:none] group-hover:bg-paper"
          >
            {cta} ›
          </span>
        )}
      </div>
      {photo && (
        <PhotoCredit
          photo={photo}
          className="absolute top-2.5 right-2.5 z-10 max-w-[calc(100%-1.25rem)] truncate rounded-md bg-black/60 px-2 py-0.5 text-[11px] text-white"
        />
      )}
    </article>
  );
}
