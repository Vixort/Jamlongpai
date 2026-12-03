import { look } from '../../_home/content';
import { parseInline } from '../../_lib/article';
import { listHistory } from '../../_lib/content';
import { type Photo, photoById, photos } from '../../_lib/photos';
import { HistoryExplorer } from './HistoryExplorer';

/** Both /history and /history/<slug>: the same page, opened at a different event. */
export async function HistoryView() {
  const events = await listHistory();
  return (
    <HistoryExplorer
      events={events.map(({ photo, summary, ...e }) => {
        const { src, alt, focus, author, license, page, edited }: Photo = photoById(photo) ?? photos.skyline;
        return {
          ...e,
          ...look(e.hazard),
          text: parseInline(summary),
          pic: { src, alt, focus, page, credit: [author, license, edited, e.photoNote].filter(Boolean).join(' · ') },
        };
      })}
    />
  );
}
