import type { Photo } from '../_lib/photos';

/** "ภาพ: author · licence", linked to the photo's Commons page, as the open licences ask. */
export function PhotoCredit({ photo, className = '' }: { photo: Photo; className?: string }) {
  return (
    <a
      href={photo.page}
      target="_blank"
      rel="noopener noreferrer"
      className={`no-underline hover:underline ${className}`}
    >
      ภาพ: {photo.author} · {photo.license}
      {photo.edited && ` · ${photo.edited}`}
    </a>
  );
}
