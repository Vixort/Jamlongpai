import Image from 'next/image';
import { Reveal } from '../_components/motion/Reveal';
import { PhotoCredit } from '../_components/PhotoCredit';
import { type Photo, photos } from '../_lib/photos';
import { hazardLook } from './content';

/** Tiles of the mosaic: the first is the large one. Spans are for the 4-column layout. */
const tiles: { photo: Photo; span: string; sizes: string }[] = [
  { photo: photos.floodStreet, span: 'col-span-2 row-span-2', sizes: '(min-width: 1024px) 50vw, 100vw' },
  { photo: photos.quakeRescue, span: 'col-span-2', sizes: '(min-width: 1024px) 50vw, 100vw' },
  { photo: photos.haze, span: '', sizes: '(min-width: 1024px) 25vw, 50vw' },
  { photo: photos.wildfire, span: '', sizes: '(min-width: 1024px) 25vw, 50vw' },
  { photo: photos.floodSandbag, span: '', sizes: '(min-width: 1024px) 25vw, 50vw' },
  { photo: photos.quakeEvacuate, span: '', sizes: '(min-width: 1024px) 25vw, 50vw' },
  { photo: photos.floodShelter, span: '', sizes: '(min-width: 1024px) 25vw, 50vw' },
  { photo: photos.smokeHills, span: '', sizes: '(min-width: 1024px) 25vw, 50vw' },
];

/**
 * "ภาพจากเหตุการณ์จริง": a wall of photos from events in Thailand, few words on each. Every tile
 * carries its photo credit.
 */
export function PhotoMosaic() {
  return (
    <section aria-labelledby="photos-h" className="bg-surface">
      <div className="mx-auto flex max-w-[1920px] flex-col gap-6 px-4 pt-6 pb-14 md:px-8 xl:px-12">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <h2 id="photos-h" className="text-balance font-bold text-[28px] md:text-[34px]">
            ภาพจากเหตุการณ์จริงในไทย
          </h2>
          <p className="text-[15px] text-ink-2">ภัยที่เราจำลอง เคยเกิดขึ้นจริงแล้วทั้งนั้น</p>
        </div>
        <Reveal
          as="ul"
          className="grid auto-rows-[180px] grid-cols-2 gap-2.5 sm:auto-rows-[220px] md:gap-3 lg:auto-rows-[260px] lg:grid-cols-4 2xl:auto-rows-[320px]"
        >
          {tiles.map(({ photo, span, sizes }, i) => {
            const look = hazardLook[photo.hazard];
            return (
              <li key={photo.src} className={`group relative overflow-hidden rounded-2xl bg-[#1D1B18] ${span}`}>
                <figure className="h-full">
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    sizes={sizes}
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                  <figcaption className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3.5 pt-12 pb-3 text-white md:px-5 md:pb-4">
                    <span className="flex items-center gap-2 font-semibold text-[12px] text-white/85 md:text-[13px]">
                      {look && (
                        <span aria-hidden="true" className="size-2 rounded-full" style={{ background: look.dot }} />
                      )}
                      {look?.kind ?? ''}
                      {photo.year && <span className="font-mono font-normal">{photo.year}</span>}
                    </span>
                    <span
                      className={`text-balance font-bold leading-snug ${i === 0 ? 'text-[20px] md:text-[30px]' : 'text-[15px] md:text-[18px]'}`}
                    >
                      {photo.caption}
                    </span>
                    <PhotoCredit photo={photo} className="text-[11px] text-white/65" />
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}

/** A full-width photo with a short line and a button over it. */
export function PhotoBand({
  photo,
  line,
  sub,
  cta,
}: {
  photo: Photo;
  line: string;
  sub: string;
  cta: { href: string; label: string };
}) {
  return (
    <section aria-label={line} className="relative isolate overflow-hidden bg-[#0E1F1D] text-white">
      <Image src={photo.src} alt={photo.alt} fill sizes="100vw" className="-z-20 object-cover" />
      <div
        aria-hidden="true"
        className="-z-10 absolute inset-0 bg-[linear-gradient(90deg,rgba(14,31,29,0.9)_0%,rgba(14,31,29,0.6)_50%,rgba(14,31,29,0.15)_100%)]"
      />
      <div className="mx-auto flex min-h-[380px] max-w-[1920px] flex-col justify-center gap-5 px-4 py-14 md:min-h-[460px] md:px-8 xl:min-h-[540px] xl:px-12">
        <p className="max-w-[16em] text-balance font-bold font-display text-[32px] leading-[1.2] md:text-[46px] xl:text-[56px]">
          {line}
        </p>
        <p className="max-w-[34em] text-[17px] text-white/85">{sub}</p>
        <a
          href={cta.href}
          className="flex min-h-12 w-fit items-center rounded-full bg-accent px-6 font-semibold text-[#1A1206] no-underline hover:bg-[#F0B45A]"
        >
          {cta.label}
        </a>
        <PhotoCredit
          photo={photo}
          className="absolute right-4 bottom-3 text-[12px] text-white/70 md:right-8 xl:right-12"
        />
      </div>
    </section>
  );
}
