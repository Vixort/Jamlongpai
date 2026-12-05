'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MlMap, Popup } from 'maplibre-gl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { PM25_BANDS, pmBand, RAIN_BANDS, rainBand } from '../../_lib/weather/levels';
import type { Station } from '../../_lib/weather/sources';

type Layer = 'rain' | 'pm' | 'radar';

// A pale base, so the coloured stations and the radar stand out.
const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const CENTER: [number, number] = [100.5231, 13.7466];

interface Props {
  rain: Station[];
  pm: Station[];
  radar: { tiles: string; time: number } | null;
  /** Open-Meteo's estimate, shown when no PM2.5 station answered. */
  pmFromModel: number | null;
}

const LAYERS: { id: Layer; label: string }[] = [
  { id: 'rain', label: 'ฝน 24 ชม.' },
  { id: 'pm', label: 'PM2.5' },
  { id: 'radar', label: 'เรดาร์ฝน' },
];

type Collection = Extract<Parameters<GeoJSONSource['setData']>[0], { type: 'FeatureCollection' }>;

function features(list: Station[], kind: 'rain' | 'pm'): Collection {
  return {
    type: 'FeatureCollection',
    features: list.map((s) => {
      const band = kind === 'pm' ? pmBand(s.value) : rainBand(s.value);
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
        properties: {
          name: s.name,
          district: s.district,
          value: s.value,
          label:
            kind === 'pm' ? Math.round(s.value).toString() : s.value >= 10 ? s.value.toFixed(0) : s.value.toFixed(1),
          color: band.color,
          ink: band.ink,
          at: s.at,
        },
      };
    }),
  };
}

const thaiLabels = (m: MlMap) => {
  for (const layer of m.getStyle().layers ?? []) {
    if (layer.type !== 'symbol' || !m.getLayoutProperty(layer.id, 'text-field')) continue;
    m.setLayoutProperty(layer.id, 'text-field', ['coalesce', ['get', 'name:th'], ['get', 'name']]);
  }
};

const fmtTime = (ms: number) =>
  `${new Date(ms).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' })} น.`;

export function WeatherMapPanel({ rain, pm, radar, pmFromModel }: Props) {
  const [layer, setLayer] = useState<Layer>(rain.length ? 'rain' : 'radar');
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const popup = useRef<Popup | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the map is built once; the data is fixed for this page view
  useEffect(() => {
    let cancelled = false;
    let m: MlMap | null = null;
    import('maplibre-gl').then((ml) => {
      if (cancelled || !box.current) return;
      m = new ml.Map({
        container: box.current,
        style: STYLE,
        center: CENTER,
        zoom: 10,
        minZoom: 8,
        maxZoom: 15,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: true,
      });
      m.touchZoomRotate.disableRotation();
      m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
      m.on('error', (e) => {
        if (!m?.isStyleLoaded() && /style/i.test(String(e.error?.message))) setFailed(true);
      });
      popup.current = new ml.Popup({ closeButton: false, offset: 18, maxWidth: '260px' });
      m.on('load', () => {
        if (!m) return;
        thaiLabels(m);
        if (radar) {
          m.addSource('radar', {
            type: 'raster',
            tiles: [radar.tiles],
            tileSize: 256,
            maxzoom: 7,
            attribution: '<a href="https://www.rainviewer.com/" target="_blank" rel="noopener">RainViewer</a>',
          });
          m.addLayer({
            id: 'radar',
            type: 'raster',
            source: 'radar',
            paint: { 'raster-opacity': 0.75 },
            layout: { visibility: 'none' },
          });
        }
        for (const kind of ['rain', 'pm'] as const) {
          m.addSource(kind, { type: 'geojson', data: features(kind === 'rain' ? rain : pm, kind) });
          m.addLayer({
            id: `${kind}-dot`,
            type: 'circle',
            source: kind,
            layout: { visibility: 'none', 'circle-sort-key': ['get', 'value'] },
            paint: {
              'circle-color': ['get', 'color'],
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 9, 13, 16],
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2.5,
            },
          });
          m.addLayer({
            id: `${kind}-label`,
            type: 'symbol',
            source: kind,
            minzoom: 10.5,
            layout: {
              visibility: 'none',
              'text-field': ['get', 'label'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 12,
              'text-allow-overlap': false,
              'symbol-sort-key': ['-', 0, ['get', 'value']],
            },
            paint: { 'text-color': ['get', 'ink'] },
          });
          m.on('click', `${kind}-dot`, (e) => {
            const f = e.features?.[0];
            if (!f || !m || f.geometry.type !== 'Point') return;
            const p = f.properties as { name: string; district: string; label: string; at: string };
            const el = document.createElement('div');
            el.className = 'font-sans text-[14px] leading-snug text-ink';
            const title = document.createElement('strong');
            title.textContent = p.name;
            const line = document.createElement('div');
            line.textContent = `${p.district ? `เขต${p.district} · ` : ''}${kind === 'rain' ? `ฝน 24 ชม. ${p.label} มม.` : `PM2.5 ${p.label} มคก./ลบ.ม.`}`;
            const at = document.createElement('div');
            at.className = 'text-ink-2 text-[12px]';
            at.textContent = `ข้อมูลเวลา ${String(p.at).slice(-5)} น.`;
            el.append(title, line, at);
            popup.current
              ?.setLngLat(f.geometry.coordinates as [number, number])
              .setDOMContent(el)
              .addTo(m);
          });
          m.on('mouseenter', `${kind}-dot`, () => {
            if (m) m.getCanvas().style.cursor = 'pointer';
          });
          m.on('mouseleave', `${kind}-dot`, () => {
            if (m) m.getCanvas().style.cursor = '';
          });
        }
        setReady(true);
      });
      map.current = m;
    });
    return () => {
      cancelled = true;
      m?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    popup.current?.remove();
    const show = (id: string, on: boolean) => {
      if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    };
    show('radar', layer === 'radar');
    show('rain-dot', layer === 'rain');
    show('rain-label', layer === 'rain');
    show('pm-dot', layer === 'pm');
    show('pm-label', layer === 'pm');
    // The free radar stops at zoom 7: pull back so it isn't a blur.
    if (layer === 'radar' && m.getZoom() > 9) m.easeTo({ zoom: 8.5 });
    else if (layer !== 'radar' && m.getZoom() < 9.5) m.easeTo({ zoom: 10 });
    (m.getSource(layer) as GeoJSONSource | undefined)?.setData?.(
      features(layer === 'pm' ? pm : rain, layer === 'pm' ? 'pm' : 'rain'),
    );
  }, [layer, ready, rain, pm]);

  const list = layer === 'pm' ? pm : layer === 'rain' ? rain : [];
  const top = [...list].sort((a, b) => b.value - a.value).slice(0, 6);
  const empty =
    layer === 'pm' && !pm.length
      ? `ยังดึงค่าฝุ่นรายสถานีจาก Air4Thai ไม่ได้${pmFromModel != null ? ` ค่าประมาณทั้งเมืองตอนนี้ ${Math.round(pmFromModel)} มคก./ลบ.ม. (Open-Meteo)` : ''}`
      : layer === 'rain' && !rain.length
        ? 'ยังดึงข้อมูลฝนรายสถานีจาก ThaiWater ไม่ได้'
        : layer === 'radar' && !radar
          ? 'ยังดึงภาพเรดาร์ไม่ได้'
          : null;
  const source =
    layer === 'pm'
      ? 'ข้อมูล: Air4Thai (กรมควบคุมมลพิษ)'
      : layer === 'rain'
        ? 'ข้อมูล: ThaiWater (สสน.) สถานีของ กทม. และหน่วยงานอื่น'
        : `เรดาร์: RainViewer${radar ? ` · ${fmtTime(radar.time)}` : ''}`;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-bold text-[30px] md:text-[36px]">แผนที่กรุงเทพฯ ตอนนี้</h2>
          <p className="mt-1 text-ink-2">สลับชั้นข้อมูลได้ กดที่จุดเพื่อดูค่าของสถานีนั้น</p>
        </div>
        <fieldset aria-label="ชั้นข้อมูลบนแผนที่" className="m-0 min-w-0 border-0 flex flex-wrap gap-2">
          {LAYERS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={layer === l.id}
              onClick={() => setLayer(l.id)}
              className={`min-h-11 rounded-full border px-4 font-semibold ${
                layer === l.id
                  ? 'border-primary bg-primary text-white'
                  : 'border-line bg-surface text-ink hover:bg-surface-muted'
              }`}
            >
              {l.label}
            </button>
          ))}
        </fieldset>
      </div>

      <div className="flex flex-wrap gap-6">
        <div className="relative h-[460px] min-w-0 flex-[999_1_640px] overflow-hidden rounded-2xl bg-[#EBE7DF] md:h-[620px]">
          <div ref={box} className="absolute inset-0" />
          {failed && (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-ink-body">
              โหลดแผนที่ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง
            </div>
          )}
          <div className="absolute bottom-4 left-4 flex max-w-[calc(100%-2rem)] flex-col gap-1.5 rounded-xl bg-surface/95 px-4 py-3 text-[14px]">
            <strong className="font-display">
              {layer === 'pm'
                ? 'PM2.5 (มคก./ลบ.ม.)'
                : layer === 'rain'
                  ? 'ฝนสะสม 24 ชม. (มม.)'
                  : 'ความแรงของฝนจากเรดาร์'}
            </strong>
            {layer === 'radar' ? (
              <span className="text-[13px] text-ink-2">ฟ้าอ่อน = ฝนเบา · เหลืองถึงแดง = ฝนหนัก</span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {(layer === 'pm' ? PM25_BANDS : RAIN_BANDS).map((b) => (
                  <span key={b.name} className="flex flex-col items-start gap-0.5 text-[12px]">
                    <span className="h-2.5 w-9 rounded-sm" style={{ background: b.color }} />
                    {'to' in b ? b.to : b.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          <Link
            href="/report"
            className="absolute right-4 bottom-4 hidden min-h-11 items-center gap-2 rounded-xl bg-alert px-5 font-semibold text-white no-underline hover:brightness-95 md:flex"
          >
            เห็นน้ำขังจริง? แจ้งจุดเสี่ยง
          </Link>
        </div>

        <aside className="flex flex-[1_1_320px] flex-col rounded-2xl bg-surface p-6">
          <h3 className="mb-2 font-bold text-[20px]">
            {layer === 'pm' ? 'ฝุ่นสูงสุด 6 สถานี' : layer === 'rain' ? 'ฝนสะสมสูงสุด 6 สถานี' : 'เรดาร์ฝน'}
          </h3>
          {empty && <p className="text-ink-body">{empty}</p>}
          {layer === 'radar' && radar && (
            <p className="text-ink-body">
              ภาพเรดาร์ล่าสุดเมื่อ {fmtTime(radar.time)} แสดงกลุ่มฝนที่กำลังตก ใช้ดูว่าฝนกำลังเคลื่อนเข้าเขตไหน
              เรดาร์ฟรีละเอียดถึงระดับจังหวัดเท่านั้น
            </p>
          )}
          <ol>
            {top.map((s) => {
              const band = layer === 'pm' ? pmBand(s.value) : rainBand(s.value);
              return (
                <li key={s.id} className="flex items-center gap-3 border-line border-b py-3">
                  <span className="size-3.5 flex-none rounded-full" style={{ background: band.color }} />
                  <span className="min-w-0 flex-1">
                    {s.district ? `เขต${s.district}` : s.name}
                    {s.district && <span className="block truncate text-[13px] text-ink-2">{s.name}</span>}
                  </span>
                  <span className="font-display font-semibold">
                    {layer === 'pm' ? `${Math.round(s.value)} มคก.` : `${s.value.toFixed(s.value >= 10 ? 0 : 1)} มม.`}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-[13px] text-ink-2">{source}</p>
          <Link
            href="/report"
            className="mt-4 flex min-h-11 items-center justify-center rounded-xl bg-alert px-5 font-semibold text-white no-underline md:hidden"
          >
            เห็นน้ำขังจริง? แจ้งจุดเสี่ยง
          </Link>
        </aside>
      </div>
    </>
  );
}
