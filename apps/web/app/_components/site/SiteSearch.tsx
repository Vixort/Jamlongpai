'use client';

import { useRouter } from 'next/navigation';
import { useId, useMemo, useRef, useState } from 'react';
import { look } from '../../_home/content';
import { ARCADE, arcadeHref, GAMES, gameHref } from '../../_lib/games';
import { lessons } from '../../(site)/learn/lessons';
import { featuredPlaces, hazards, placeHref, statusLabel } from '../../hazards';
import { NavIcon } from './nav';

interface Hit {
  label: string;
  sub: string;
  href: string;
}

/**
 * Everything the site can find, built from the data the pages already use. Small enough to search in
 * the browser; news joins the index once it lives in the database (S4).
 */
const INDEX: Hit[] = [
  ...featuredPlaces.map((p) => ({
    label: p.name,
    sub: `พื้นที่ · ${p.hazard} · ${statusLabel[p.status]}`,
    href: p.status === 'ready' ? placeHref(p) : '/#places',
  })),
  ...hazards.map((h) => ({ label: h.name, sub: `ภัย · ${statusLabel[h.status]}`, href: `/#hz-${h.id}` })),
  ...ARCADE.map((g) => ({ label: g.title, sub: `เกม · ${g.sub}`, href: arcadeHref(g.id) })),
  ...GAMES.map((g) => ({ label: g.title, sub: `เกม · ${g.sub}`, href: gameHref(g.id) })),
  ...lessons.map((l) => ({ label: l.title, sub: `บทเรียน · ${l.mins}`, href: l.href ?? '/learn' })),
  { label: 'กระเป๋าแสตมป์', sub: 'แสตมป์ที่เก็บได้จากเกมและฉากซ้อม', href: '/stamps' },
  { label: 'แจ้งจุดเสี่ยง', sub: 'ปักหมุดจุดเสี่ยงบนแผนที่ (สมาชิก)', href: '/report' },
  { label: 'ข่าวสาร', sub: 'ข่าวและประกาศ', href: '/news' },
];

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

/** The history events are only fetched once someone uses the search box. */
const historyHits = async (): Promise<Hit[]> =>
  (await import('@jamlongpai/db/events')).EVENTS.map((e) => ({
    label: e.title,
    sub: `ประวัติภัย · ${look(e.hazard).kind} · ${e.place} · ${e.year}`,
    href: `/history/${e.slug}`,
  }));

/** The search box in the header: type, pick with the arrow keys or the mouse, Enter opens. */
export function SiteSearch({ className = '' }: { className?: string }) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [history, setHistory] = useState<Hit[]>([]);

  const hits = useMemo(() => {
    const n = norm(q);
    if (!n) return [];
    return [...INDEX, ...history].filter((h) => norm(h.label + h.sub).includes(n)).slice(0, 7);
  }, [q, history]);

  const go = (h: Hit | undefined) => {
    if (!h) return;
    setOpen(false);
    setQ('');
    input.current?.blur();
    router.push(h.href);
  };
  const showList = open && q.trim() !== '';

  return (
    <div className={`relative ${className}`}>
      <label htmlFor={`${id}-q`} className="sr-only">
        ค้นหาในเว็บไซต์
      </label>
      <div className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-3.5 focus-within:border-primary">
        <NavIcon className="size-[18px] text-ink-2">
          <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4" />
        </NavIcon>
        <input
          ref={input}
          id={`${id}-q`}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showList && hits[active] ? `${id}-o${active}` : undefined}
          placeholder="ค้นหาพื้นที่ ภัย บทเรียน"
          autoComplete="off"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            // Without it the search still finds everything else.
            if (!history.length) historyHits().then(setHistory, () => {});
          }}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, hits.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              go(hits[active]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden"
        />
      </div>
      {showList && (
        <ul
          id={`${id}-list`}
          // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: ARIA combobox pattern, focus stays in the input
          role="listbox"
          aria-label="ผลการค้นหา"
          className="jlp-in absolute top-[calc(100%+6px)] right-0 left-0 z-40 overflow-hidden rounded-2xl border border-line bg-surface py-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.16)]"
        >
          {hits.length === 0 ? (
            <li className="px-4 py-3 text-[15px] text-ink-2">ไม่พบ “{q.trim()}” ลองคำอื่น เช่น น้ำท่วม หรือ สยาม</li>
          ) : (
            hits.map((h, i) => (
              // biome-ignore lint/a11y/useFocusableInteractive lint/a11y/useKeyWithClickEvents: combobox option; the input keeps focus and handles the keys
              <li
                key={h.label + h.href}
                id={`${id}-o${i}`}
                // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: an option of the combobox listbox
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(h)}
                onMouseEnter={() => setActive(i)}
                className={`cursor-pointer px-4 py-2.5 ${i === active ? 'bg-paper' : ''}`}
              >
                <span className="block font-semibold text-[15px] text-ink">{h.label}</span>
                <span className="block text-[13px] text-ink-2">{h.sub}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
