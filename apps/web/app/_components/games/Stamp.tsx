import Image from 'next/image';
import type { Photo } from '../../_lib/photos';

export interface StampArt {
  id: string;
  name: string;
  photo: Photo;
}

/** A postage stamp with perforated edges. Its width and height must be multiples of 14 px (see `.jlp-perf`). */
export function Stamp({ stamp, note, className = '' }: { stamp: StampArt; note?: string; className?: string }) {
  return (
    <div className={`jlp-perf flex-none p-[9px] text-ink ${className}`}>
      <div className="flex h-full flex-col bg-surface-muted p-[5px]">
        <div className="relative min-h-0 flex-1">
          <Image
            src={stamp.photo.src}
            alt=""
            fill
            sizes="340px"
            className="object-cover"
            style={{ objectPosition: stamp.photo.focus }}
          />
        </div>
        <p className="truncate pt-1 font-bold font-display text-[17px] leading-snug">{stamp.name}</p>
        {note && <p className="text-[13px] leading-normal">{note}</p>}
      </div>
    </div>
  );
}
