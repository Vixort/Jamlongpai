import { CATEGORIES, type Category, STATUSES, type Status } from '../../_lib/reports/labels';

/* Small pieces shared by server pages and client forms (no hooks here). */

/** Now, as a `datetime-local` value in Bangkok time. */
export function nowBangkok() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function toBangkokInput(d: Date) {
  return new Date(d.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function StatusBadge({ status }: { status: Status }) {
  const s = STATUSES[status];
  return (
    <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 font-semibold text-[13px] ${s.tone}`}>
      {s.label}
    </span>
  );
}

/** One 24 x 24 line drawing for each kind of report; the map draws its stamps from these too. */
export const CATEGORY_PATHS: Record<Category, string> = {
  flood_repeat:
    'M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M12 3l4 6a4 4 0 1 1-8 0Z',
  drain_blocked: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM8 4v16M12 4v16M16 4v16',
  road_damage: 'M6 21 9 3M18 21 15 3M12 6v2M12 11v2M10 17h5l-2 3',
  low_wire: 'M5 3v18M19 3v18M5 6c4 7 10 7 14 0M11 12l-1 3h3l-1 3',
  dark_spot: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10Z',
  other: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 12h.01M12 12h.01M16 12h.01',
};

/** A line icon for each kind of report, in its colour (or another, e.g. white on a stamp). */
export function CategoryIcon({ category, size = 22, color }: { category: Category; size?: number; color?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? CATEGORIES[category].color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="flex-none"
    >
      <path d={CATEGORY_PATHS[category]} />
    </svg>
  );
}
