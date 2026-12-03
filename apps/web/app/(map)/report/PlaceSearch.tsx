// Client-only: imported by ReportClient (no 'use client' here, so it can take callback props).
import { useEffect, useId, useRef, useState } from 'react';
import { BANGKOK_BOUNDS } from '../../_lib/reports/labels';
import type { Point } from './ReportMap';

/**
 * Find a place by name, for when the browser can't give a position (most computers have no GPS).
 * Uses Photon (photon.komoot.io): free, open source, OpenStreetMap data, no key. Only what is typed
 * is sent, limited to Bangkok; the privacy page says so.
 */
const PHOTON = 'https://photon.komoot.io/api/';

interface Hit extends Point {
  id: string;
  name: string;
  where: string;
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_type?: string;
    osm_id?: number;
    name?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    locality?: string;
    city?: string;
  };
}

function toHit(f: PhotonFeature, i: number): Hit | null {
  const p = f.properties;
  const [lon, lat] = f.geometry.coordinates;
  const name = p.name ?? [p.housenumber, p.street].filter(Boolean).join(' ');
  if (!name) return null;
  const where = [p.street !== name ? p.street : null, p.locality, p.district]
    .filter((x, k, a) => x && a.indexOf(x) === k)
    .join(' · ');
  return { id: `${p.osm_type ?? ''}${p.osm_id ?? i}`, name, where, lon, lat };
}

export function PlaceSearch({ onPick, className = '' }: { onPick: (p: Point) => void; className?: string }) {
  const id = useId();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState<'idle' | 'busy' | 'none' | 'error'>('idle');
  const box = useRef<HTMLDivElement>(null);
  // The name of the place just chosen: showing it in the box must not search again.
  const picked = useRef<string | null>(null);

  useEffect(() => {
    const text = q.trim();
    if (text.length < 2 || q === picked.current) {
      setHits([]);
      setStatus('idle');
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setStatus('busy');
      try {
        const url = `${PHOTON}?${new URLSearchParams({ q: text, limit: '6', lang: 'default', bbox: BANGKOK_BOUNDS.join(',') })}`;
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { features: PhotonFeature[] };
        const list = data.features.map(toHit).filter((h): h is Hit => h !== null);
        setHits(list);
        setActive(list.length ? 0 : -1);
        setStatus(list.length ? 'idle' : 'none');
        setOpen(true);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setStatus('error');
      }
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  // Close the list when focus or a click goes elsewhere.
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);

  function choose(h: Hit) {
    picked.current = h.name;
    setQ(h.name);
    setOpen(false);
    onPick({ lon: h.lon, lat: h.lat });
  }

  const showList = open && q.trim().length >= 2 && (hits.length > 0 || status !== 'busy');
  return (
    // The caller places it (absolute over the map); on its own it is positioned for the result list.
    <div ref={box} className={className || 'relative'}>
      <div className="flex min-h-12 items-center gap-2 rounded-full border border-line bg-white pr-1.5 pl-4 shadow-[0_4px_14px_rgba(29,27,24,0.12)] focus-within:border-primary">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5 flex-none text-ink-2"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
        >
          <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4" />
        </svg>
        <input
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-activedescendant={showList && active >= 0 ? `${id}-${active}` : undefined}
          aria-autocomplete="list"
          aria-label="ค้นหาสถานที่ในกรุงเทพฯ"
          placeholder="ค้นหาสถานที่ เช่น อนุสาวรีย์ชัย"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(hits.length - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              const h = hits[active] ?? hits[0];
              if (h) choose(h);
            } else if (e.key === 'Escape') setOpen(false);
          }}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden"
        />
        {status === 'busy' && <span className="text-[13px] text-ink-2">กำลังค้นหา…</span>}
        {q && (
          <button
            type="button"
            aria-label="ล้างคำค้น"
            onClick={() => {
              setQ('');
              setHits([]);
            }}
            className="flex size-9 flex-none cursor-pointer items-center justify-center rounded-full text-[18px] text-ink-2 hover:bg-paper"
          >
            ×
          </button>
        )}
      </div>
      {showList && (
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label="ผลการค้นหา"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-80 overflow-y-auto rounded-2xl border border-line bg-surface py-1.5 shadow-[0_12px_28px_rgba(29,27,24,0.18)]"
        >
          {hits.map((h, i) => (
            <div
              key={h.id}
              tabIndex={-1}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => choose(h)}
              // Keys are handled by the search box (arrows + Enter), as the combobox pattern does.
              onKeyDown={(e) => e.key === 'Enter' && choose(h)}
              className={`flex cursor-pointer flex-col px-4 py-2.5 ${i === active ? 'bg-paper' : 'hover:bg-paper'}`}
            >
              <span className="font-semibold text-[15px] text-ink">{h.name}</span>
              {h.where && <span className="text-[13px] text-ink-2">{h.where}</span>}
            </div>
          ))}
          {status === 'none' && (
            <p className="px-4 py-3 text-[14px] text-ink-2">
              ไม่พบในกรุงเทพฯ ลองชื่อถนนหรือซอย หรือชื่อภาษาอังกฤษ (ห้างบางแห่งมีแต่ชื่ออังกฤษ)
            </p>
          )}
          {status === 'error' && <p className="px-4 py-3 text-[14px] text-alert">ค้นหาไม่ได้ตอนนี้ ลองใหม่อีกครั้ง</p>}
          <p aria-hidden="true" className="px-4 pt-1.5 pb-1 text-[11px] text-ink-2">
            ค้นหาโดย Photon · ข้อมูล © OpenStreetMap
          </p>
        </div>
      )}
    </div>
  );
}
