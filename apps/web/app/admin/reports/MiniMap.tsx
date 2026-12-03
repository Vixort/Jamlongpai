'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as MlMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';

const STYLE = 'https://tiles.openfreemap.org/styles/bright';

/**
 * A small fixed map for the review page: the report's pin, and other open reports around it
 * (filled = verified, hollow = still being checked). Not draggable, so the page scrolls normally.
 */
export function MiniMap({
  lon,
  lat,
  nearby,
}: {
  lon: number;
  lat: number;
  nearby: { lon: number; lat: number; verified: boolean }[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const key = `${lon},${lat},${nearby.length}`;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for lon, lat and nearby (a new array each render)
  useEffect(() => {
    let m: MlMap | null = null;
    let cancelled = false;
    import('maplibre-gl')
      .then((ml) => {
        if (cancelled || !box.current) return;
        m = new ml.Map({
          container: box.current,
          style: STYLE,
          center: [lon, lat],
          zoom: 16.3,
          interactive: false,
          // Credit is in the caption under the map (the built-in box covers half of a small map).
          attributionControl: false,
        });
        m.on('load', () => {
          if (!m) return;
          m.addSource('near', {
            type: 'geojson',
            data: {
              type: 'FeatureCollection',
              features: nearby.map((n) => ({
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [n.lon, n.lat] },
                properties: { v: n.verified ? 1 : 0 },
              })),
            },
          });
          m.addLayer({
            id: 'near',
            type: 'circle',
            source: 'near',
            paint: {
              'circle-radius': 7,
              'circle-color': ['case', ['==', ['get', 'v'], 1], '#1F6FB2', '#ffffff'],
              'circle-stroke-color': ['case', ['==', ['get', 'v'], 1], '#ffffff', '#1F6FB2'],
              'circle-stroke-width': 2.5,
            },
          });
          new ml.Marker({ color: '#0F5C55' }).setLngLat([lon, lat]).addTo(m);
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      m?.remove();
    };
  }, [key]);

  return (
    <div className="relative h-[220px] overflow-hidden rounded-[14px] bg-[#EBE7DF]">
      <div
        ref={box}
        className="h-full w-full"
        role="img"
        aria-label={`แผนที่เล็ก หมุดของรายงานนี้ และรายงานอื่นใกล้ๆ ${nearby.length} จุด`}
      />
      {failed && <p className="absolute inset-0 flex items-center justify-center text-ink-2">โหลดแผนที่ไม่ได้</p>}
    </div>
  );
}
