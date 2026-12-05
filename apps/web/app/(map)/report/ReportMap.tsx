// Client-only: imported by ReportClient (no 'use client' here, so it can take callback props).
import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, GeolocateControl, Marker, Map as MlMap, PaddingOptions } from 'maplibre-gl';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { CATEGORY_PATHS } from '../../_components/reports/bits';
import { CATEGORIES, CATEGORY_IDS, type Category } from '../../_lib/reports/labels';
import type { MapReport } from '../../_lib/reports/queries';

/**
 * The Bangkok base map for risk reports: OpenFreeMap's free vector tiles (OpenStreetMap data, no key)
 * drawn by MapLibre, in OpenFreeMap's colourful "Bright" style. Reports are postage stamps; the ones still
 * waiting for review are pale. Tap empty map to drop a pin (drag it to adjust), tap a stamp to open it.
 */
// "Bright": colourful, with names and icons of shops, malls, schools and temples when zoomed in.
const STYLE = 'https://tiles.openfreemap.org/styles/bright';
export const CENTER: [number, number] = [100.5231, 13.7466];
const MAX_BOUNDS: [[number, number], [number, number]] = [
  [99.9, 13.2],
  [101.25, 14.25],
];

export type Point = { lon: number; lat: number };

export interface FlyTarget extends Point {
  zoom?: number;
  /** Changes on every request, so flying to the same place twice still moves the map. */
  key: number;
}

/** What the page can ask of the map directly. */
export interface MapApi {
  /** The middle of the part of the map the panel doesn't cover. */
  center(): Point | null;
  /** Ask the browser for the person's position and fly there. */
  locate(): void;
}

/** The pin of a new report: a letter is on its way from here. Its tip is 3 px above the bottom of the 60 x 76 image. */
export const PIN_SRC = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="76" viewBox="0 0 60 76"><path d="M30 73S4 47 4 29a26 26 0 1 1 52 0c0 18-26 44-26 44Z" fill="#0F5C55" stroke="#fff" stroke-width="4"/><rect x="16" y="19" width="28" height="20" rx="2.5" fill="#FFB547"/><path d="M17 21l13 9 13-9" fill="none" stroke="#1A1206" stroke-width="2.2" stroke-linejoin="round"/></svg>',
)}`;

/** A stamp for the map, drawn at twice its 40 x 48 size. Pale for reports waiting for review. */
function drawStamp(category: Category, look: 'plain' | 'pale' | 'on'): ImageData | null {
  const kind = CATEGORIES[category];
  const c = document.createElement('canvas');
  c.width = 80;
  c.height = 96;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(2, 2);
  g.fillStyle = look === 'on' ? '#FFB547' : '#FFFDF8';
  g.fillRect(1, 1, 38, 46);
  // A thin edge, so the paper shows on pale streets; then the holes.
  g.strokeStyle = 'rgba(29,27,24,0.45)';
  g.strokeRect(1, 1, 38, 46);
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  for (let x = 0; x <= 40; x += 8)
    for (const y of [0, 48]) {
      g.moveTo(x + 2.6, y);
      g.arc(x, y, 2.6, 0, Math.PI * 2);
    }
  for (let y = 8; y < 48; y += 8)
    for (const x of [0, 40]) {
      g.moveTo(x + 2.6, y);
      g.arc(x, y, 2.6, 0, Math.PI * 2);
    }
  g.fill();
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = look === 'pale' ? kind.tint : kind.color;
  g.fillRect(6, 6, 28, 36);
  g.translate(10, 14);
  g.scale(20 / 24, 20 / 24);
  g.lineWidth = 2.3;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = look === 'pale' ? kind.ink : '#fff';
  g.stroke(new Path2D(CATEGORY_PATHS[category]));
  return g.getImageData(0, 0, 80, 96);
}

function toGeoJSON(reports: MapReport[]): Parameters<GeoJSONSource['setData']>[0] {
  return {
    type: 'FeatureCollection',
    features: reports.map((r) => ({
      type: 'Feature',
      id: r.id,
      geometry: { type: 'Point', coordinates: [r.lon, r.lat] },
      properties: {
        id: r.id,
        category: r.category,
        stamp: `${r.category}-${r.status === 'pending' ? 'pale' : 'plain'}`,
        // Stuck on by hand: each a little crooked, always the same way.
        turn: (r.id.charCodeAt(0) % 5) * 3 - 6,
      },
    })),
  };
}

export function ReportMap({
  reports,
  filter,
  selectedId,
  draft,
  fly,
  padding,
  apiRef,
  onPick,
  onSelect,
  onLocate,
}: {
  reports: MapReport[];
  /** Show one kind only; null shows all. */
  filter: Category | null;
  selectedId: string | null;
  draft: Point | null;
  fly: FlyTarget | null;
  /** Pixels covered by the panel, so the middle of the map is the middle of what you see. */
  padding: Partial<PaddingOptions>;
  apiRef: RefObject<MapApi | null>;
  onPick: (lon: number, lat: number) => void;
  onSelect: (id: string) => void;
  onLocate?: (err: string | null) => void;
}) {
  const box = useRef<HTMLElement>(null);
  const map = useRef<MlMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const geo = useRef<GeolocateControl | null>(null);
  const lib = useRef<typeof import('maplibre-gl') | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // The latest callbacks, so the map's own listeners (added once) never call stale ones.
  const cb = useRef({ onPick, onSelect, onLocate });
  cb.current = { onPick, onSelect, onLocate };

  useEffect(() => {
    let cancelled = false;
    let m: MlMap | null = null;
    import('maplibre-gl')
      .then((ml) => {
        if (cancelled || !box.current) return;
        lib.current = ml;
        m = new ml.Map({
          container: box.current,
          style: STYLE,
          center: CENTER,
          zoom: 12,
          minZoom: 9,
          maxBounds: MAX_BOUNDS,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
        });
        m.touchZoomRotate.disableRotation();
        m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
        const g = new ml.GeolocateControl({
          positionOptions: { enableHighAccuracy: true },
          fitBoundsOptions: { maxZoom: 17 },
        });
        g.on('geolocate', () => cb.current.onLocate?.(null));
        g.on('error', (e: GeolocationPositionError) => cb.current.onLocate?.(locateError(e.code)));
        g.on('outofmaxbounds', () => cb.current.onLocate?.('ตำแหน่งของคุณอยู่นอกกรุงเทพฯ พิมพ์ค้นหาสถานที่แทนได้'));
        m.addControl(g, 'top-right');
        geo.current = g;
        m.on('error', (e) => {
          // A missing tile now and then is normal; only a style that never loads is a failure.
          if (!m?.isStyleLoaded() && /style/i.test(String(e.error?.message))) setFailed(true);
        });
        m.on('load', () => {
          if (!m) return;
          thaiLabels(m);
          for (const c of CATEGORY_IDS)
            for (const look of ['plain', 'pale', 'on'] as const) {
              const img = drawStamp(c, look);
              if (img) m.addImage(`${c}-${look}`, img, { pixelRatio: 2 });
            }
          m.addSource('reports', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({
            id: 'reports-hit',
            type: 'circle',
            source: 'reports',
            paint: { 'circle-radius': 22, 'circle-opacity': 0 },
          });
          m.addLayer({
            id: 'reports',
            type: 'symbol',
            source: 'reports',
            layout: {
              'icon-image': ['get', 'stamp'],
              'icon-rotate': ['get', 'turn'],
              'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.5, 14, 1],
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            },
          });
          m.addLayer({
            id: 'reports-selected',
            type: 'symbol',
            source: 'reports',
            filter: ['==', ['get', 'id'], ''],
            layout: {
              'icon-image': ['concat', ['get', 'category'], '-on'],
              'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.9, 14, 1.35],
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            },
          });
          m.on('click', (e) => {
            const hit = m?.queryRenderedFeatures(e.point, { layers: ['reports-hit'] })[0];
            const id = hit?.properties?.id;
            if (typeof id === 'string') cb.current.onSelect(id);
            else cb.current.onPick(e.lngLat.lng, e.lngLat.lat);
          });
          m.on('mouseenter', 'reports-hit', () => {
            if (m) m.getCanvas().style.cursor = 'pointer';
          });
          m.on('mouseleave', 'reports-hit', () => {
            if (m) m.getCanvas().style.cursor = '';
          });
          setReady(true);
        });
        map.current = m;
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      m?.remove();
      map.current = null;
      marker.current = null;
      geo.current = null;
    };
  }, []);

  useEffect(() => {
    apiRef.current = {
      center() {
        const c = map.current?.getCenter();
        return c ? { lon: c.lng, lat: c.lat } : null;
      },
      locate() {
        if (!window.isSecureContext || !('geolocation' in navigator)) {
          cb.current.onLocate?.(locateError(0));
          return;
        }
        cb.current.onLocate?.(null);
        if (!geo.current?.trigger()) cb.current.onLocate?.('แผนที่ยังโหลดไม่เสร็จ ลองอีกครั้ง');
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef]);

  useEffect(() => {
    if (!ready) return;
    (map.current?.getSource('reports') as GeoJSONSource | undefined)?.setData(toGeoJSON(reports));
  }, [ready, reports]);

  useEffect(() => {
    if (!ready || !map.current) return;
    const f = filter ? ['==', ['get', 'category'], filter] : null;
    for (const id of ['reports', 'reports-hit']) map.current.setFilter(id, f as never);
  }, [ready, filter]);

  useEffect(() => {
    if (!ready) return;
    map.current?.setFilter('reports-selected', ['==', ['get', 'id'], selectedId ?? '']);
  }, [ready, selectedId]);

  const padKey = JSON.stringify(padding);
  useEffect(() => {
    if (!ready) return;
    map.current?.easeTo({ padding: JSON.parse(padKey), duration: 300 });
  }, [ready, padKey]);

  useEffect(() => {
    const m = map.current;
    const ml = lib.current;
    if (!ready || !m || !ml) return;
    if (!draft) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (!marker.current) {
      const pin = new Image(60, 76);
      pin.src = PIN_SRC;
      pin.alt = 'จุดที่จะแจ้ง';
      pin.draggable = false; // the map drags it, not the browser
      marker.current = new ml.Marker({ element: pin, anchor: 'bottom', offset: [0, 3], draggable: true })
        .setLngLat([draft.lon, draft.lat])
        .addTo(m);
      marker.current.on('dragend', () => {
        const p = marker.current?.getLngLat();
        if (p) cb.current.onPick(p.lng, p.lat);
      });
    } else marker.current.setLngLat([draft.lon, draft.lat]);
  }, [ready, draft]);

  useEffect(() => {
    if (!ready || !fly) return;
    map.current?.flyTo({ center: [fly.lon, fly.lat], zoom: fly.zoom ?? Math.max(map.current.getZoom(), 16) });
  }, [ready, fly]);

  return (
    <div className="absolute inset-0">
      <section ref={box} className="h-full w-full" aria-label="แผนที่กรุงเทพฯ แตะเพื่อปักหมุดจุดที่พบ หรือแตะแสตมป์เพื่อเปิดอ่าน" />
      {!ready && !failed && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#EBE7DF] text-ink-2">กำลังโหลดแผนที่…</div>
      )}
      {failed && (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center bg-[#EBE7DF] p-6 text-center text-ink-body"
        >
          โหลดแผนที่ไม่ได้ ตรวจการเชื่อมต่ออินเทอร์เน็ตแล้วลองโหลดหน้านี้ใหม่
        </div>
      )}
    </div>
  );
}

/** Why the browser gave no position, and what to do instead (0: no location in this page at all). */
function locateError(code: number): string {
  const search = 'พิมพ์ชื่อสถานที่ในช่องค้นหาแทน หรือเลื่อนแผนที่ไปเอง';
  if (code === 1) return `เบราว์เซอร์ไม่อนุญาตให้เว็บนี้ใช้ตำแหน่ง เปิดสิทธิ์ “ตำแหน่ง” ในการตั้งค่าเว็บไซต์ของเบราว์เซอร์ หรือ${search}`;
  if (code === 2) return `เครื่องนี้หาตำแหน่งไม่ได้ (คอมพิวเตอร์ส่วนใหญ่ไม่มี GPS) ${search}`;
  if (code === 3) return `หาตำแหน่งนานเกินไป ลองอีกครั้งตรงที่มีสัญญาณ หรือ${search}`;
  return `หน้านี้ใช้ตำแหน่งไม่ได้ (ต้องเปิดผ่าน https) ${search}`;
}

/** Prefer Thai names where OpenStreetMap has them. */
function thaiLabels(m: MlMap) {
  for (const layer of m.getStyle().layers ?? []) {
    if (layer.type !== 'symbol' || !m.getLayoutProperty(layer.id, 'text-field')) continue;
    m.setLayoutProperty(layer.id, 'text-field', ['coalesce', ['get', 'name:th'], ['get', 'name']]);
  }
}
