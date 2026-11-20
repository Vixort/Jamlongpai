/**
 * Builds the prebuilt city model for each curated place from OpenStreetMap.
 *
 *   pnpm build:city                 # every place with a `model`
 *   pnpm build:city pathumwan-siam  # one place
 *
 * Output: apps/web/public/places/<slug>/{city.json, terrain.bin, meta.json}
 * Coordinates are metres around the place centre: x east, y north.
 *
 * Terrain is synthetic on purpose: within ~1 km of central Bangkok the ground
 * varies by less than the error of free DEMs (≈2 m), so we use flat ground,
 * roads 15 cm below plots, and a shallow basin at the place's low spot.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type FeaturedPlace, featuredPlaces } from '../apps/web/app/hazards';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const CELL = 10; // terrain cell size, metres
const OUT_DIR = join(import.meta.dirname, '..', 'apps', 'web', 'public', 'places');

type Pt = [number, number];
type LatLon = { lat: number; lon: number };
type Tags = Record<string, string>;
type OsmEl =
  | { type: 'way'; id: number; tags?: Tags; geometry?: LatLon[] }
  | { type: 'relation'; id: number; tags?: Tags; members?: { role: string; geometry?: LatLon[] }[] }
  | { type: 'node'; id: number; tags?: Tags; lat: number; lon: number };

function projector(c: LatLon) {
  const ky = 110_574;
  const kx = 111_320 * Math.cos((c.lat * Math.PI) / 180);
  return (p: LatLon): Pt => [round((p.lon - c.lon) * kx), round((p.lat - c.lat) * ky)];
}
const round = (v: number) => Math.round(v * 10) / 10;

/** Douglas–Peucker simplification. */
function simplify(pts: Pt[], tol: number): Pt[] {
  if (pts.length <= 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop() as [number, number];
    const [ax, ay] = pts[a] as Pt;
    const [bx, by] = pts[b] as Pt;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let best = -1;
    let bestD = tol;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i] as Pt;
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Simplify a closed ring (first point may repeat at the end); returns an open ring. */
function simplifyRing(ring: Pt[], tol: number): Pt[] {
  const r = ring.slice();
  if (r.length > 1 && r[0]?.[0] === r.at(-1)?.[0] && r[0]?.[1] === r.at(-1)?.[1]) r.pop();
  if (r.length <= 4) return r;
  const [ox, oy] = r[0] as Pt;
  let far = 1;
  for (let i = 1; i < r.length; i++)
    if (
      Math.hypot((r[i] as Pt)[0] - ox, (r[i] as Pt)[1] - oy) >
      Math.hypot((r[far] as Pt)[0] - ox, (r[far] as Pt)[1] - oy)
    )
      far = i;
  const a = simplify(r.slice(0, far + 1), tol);
  const b = simplify([...r.slice(far), r[0] as Pt], tol);
  return [...a, ...b.slice(1, -1)];
}

const DEFAULT_HEIGHT: Record<string, number> = {
  house: 7,
  detached: 7,
  residential: 9,
  apartments: 24,
  commercial: 14,
  retail: 8,
  office: 30,
  hotel: 36,
  hospital: 20,
  school: 12,
  university: 15,
  industrial: 9,
  warehouse: 9,
  temple: 12,
  roof: 4,
  garage: 3,
  shed: 3,
};

/** Rough use of a building, for colouring the 3D city. */
type Use = 'home' | 'shop' | 'office' | 'civic' | 'temple' | 'industry' | 'other';
const USE: Record<string, Use> = {
  house: 'home',
  detached: 'home',
  residential: 'home',
  apartments: 'home',
  terrace: 'home',
  dormitory: 'home',
  commercial: 'shop',
  retail: 'shop',
  supermarket: 'shop',
  kiosk: 'shop',
  office: 'office',
  hotel: 'office',
  hospital: 'civic',
  school: 'civic',
  university: 'civic',
  college: 'civic',
  government: 'civic',
  public: 'civic',
  civic: 'civic',
  train_station: 'civic',
  temple: 'temple',
  religious: 'temple',
  church: 'temple',
  mosque: 'temple',
  industrial: 'industry',
  warehouse: 'industry',
  factory: 'industry',
};

function buildingUse(t: Tags): Use {
  if (t.amenity === 'place_of_worship') return 'temple';
  if (t.amenity === 'hospital' || t.amenity === 'school' || t.amenity === 'university') return 'civic';
  if (t.shop) return 'shop';
  if (t.office) return 'office';
  return USE[t.building ?? ''] ?? 'other';
}

function buildingHeight(t: Tags): number {
  const h = Number.parseFloat(t.height ?? '');
  if (Number.isFinite(h) && h > 1) return round(h);
  const lv = Number.parseFloat(t['building:levels'] ?? '');
  if (Number.isFinite(lv) && lv > 0) return round(lv * 3.2);
  return DEFAULT_HEIGHT[t.building ?? ''] ?? 8;
}

const ROAD_WIDTH: Record<string, number> = {
  motorway: 22,
  trunk: 20,
  primary: 16,
  secondary: 12,
  tertiary: 10,
  residential: 6,
  unclassified: 6,
  service: 4,
  living_street: 4,
};

/** Carriageway width: from `lanes` when tagged, else by class (one-way halves of dual roads are narrower). */
function roadWidth(t: Record<string, string>): number {
  const oneway = t.oneway === 'yes' || t.highway === 'motorway';
  const lanes = Number.parseInt(t.lanes ?? '', 10);
  if (lanes > 0 && lanes < 12) return Math.round((lanes * 3.25 + (oneway ? 1.5 : 2)) * 2) / 2;
  const w = ROAD_WIDTH[t.highway ?? ''] ?? 6;
  return oneway && w >= 12 ? Math.round(w * 0.55) : w;
}

/** Deck level for bridges and flyovers (0 = on the ground, -1 = tunnel). */
function roadLevel(t: Record<string, string>): number {
  if (t.tunnel && t.tunnel !== 'no') return -1;
  const layer = Number.parseInt(t.layer ?? '', 10);
  if (t.bridge && t.bridge !== 'no') return Math.max(1, Number.isFinite(layer) ? layer : 1);
  return 0;
}

async function overpass(bbox: string): Promise<OsmEl[]> {
  const q = `[out:json][timeout:90];
(
  way["building"](${bbox});
  relation["building"](${bbox});
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|living_street)$"](${bbox});
  way["waterway"~"^(canal|river|drain)$"](${bbox});
  way["natural"="water"](${bbox});
  way["leisure"~"^(park|garden|pitch|playground)$"](${bbox});
  way["landuse"~"^(grass|recreation_ground|village_green|cemetery)$"](${bbox});
  way["natural"~"^(wood|scrub)$"](${bbox});
  nwr["amenity"~"^(hospital|school)$"](${bbox});
  nwr["railway"="station"](${bbox});
);
out geom;`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(OVERPASS, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
        'user-agent': 'jamlongpai-city-builder/0.1',
      },
      body: `data=${encodeURIComponent(q)}`,
    });
    if (res.ok) return ((await res.json()) as { elements: OsmEl[] }).elements;
    console.warn(`  overpass ${res.status}, retry ${attempt}/3`);
    await new Promise((r) => setTimeout(r, 5000 * attempt));
  }
  throw new Error('Overpass failed');
}

function centroid(pts: Pt[]): Pt {
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p[0];
    y += p[1];
  }
  return [round(x / pts.length), round(y / pts.length)];
}

/** Rasterise a polyline of width w into a cell mask. */
function stampLine(mask: Uint8Array, n: number, half: number, line: Pt[], w: number) {
  const r = Math.max(1, Math.round(w / 2 / CELL));
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1] as Pt;
    const [bx, by] = line[i] as Pt;
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / (CELL / 2));
    for (let s = 0; s <= steps; s++) {
      const t = steps ? s / steps : 0;
      const cx = Math.floor((ax + (bx - ax) * t + half) / CELL);
      const cy = Math.floor((ay + (by - ay) * t + half) / CELL);
      for (let dy = -r + 1; dy < r; dy++)
        for (let dx = -r + 1; dx < r; dx++) {
          const x = cx + dx;
          const y = cy + dy;
          if (x >= 0 && y >= 0 && x < n && y < n) mask[y * n + x] = 1;
        }
    }
  }
}

async function buildPlace(place: FeaturedPlace) {
  const m = place.model;
  if (!m) return;
  const c = m.center;
  const half = m.sizeM / 2;
  const dLat = half / 110_574;
  const dLon = half / (111_320 * Math.cos((c.lat * Math.PI) / 180));
  const bbox = [c.lat - dLat, c.lon - dLon, c.lat + dLat, c.lon + dLon].map((v) => v.toFixed(6)).join(',');
  const proj = projector(c);
  const inside = ([x, y]: Pt) => Math.abs(x) <= half && Math.abs(y) <= half;

  console.log(`${place.slug}: fetching ${bbox}`);
  const els = await overpass(bbox);

  const buildings: { p: Pt[]; h: number; u: Use }[] = [];
  const green: { p: Pt[] }[] = [];
  const roads: { c: Pt[]; w: number; k: string; n?: string; o?: 1; e?: number }[] = [];
  const water: { p?: Pt[]; c?: Pt[]; w?: number }[] = [];
  const pois: { kind: 'hospital' | 'school' | 'station'; x: number; y: number; name?: string }[] = [];

  for (const el of els) {
    const t = el.tags ?? {};
    const rings: Pt[][] = [];
    if (el.type === 'way' && el.geometry) rings.push(el.geometry.map(proj));
    if (el.type === 'relation')
      for (const mem of el.members ?? []) if (mem.role === 'outer' && mem.geometry) rings.push(mem.geometry.map(proj));
    const name = t['name:th'] ?? t.name;

    if (t.amenity === 'hospital' || t.amenity === 'school' || t.railway === 'station') {
      const kind = t.railway === 'station' ? 'station' : (t.amenity as 'hospital' | 'school');
      const at: Pt | null = el.type === 'node' ? proj(el) : rings[0] ? centroid(rings[0]) : null;
      if (at && inside(at)) pois.push({ kind, x: at[0], y: at[1], name });
    }
    if (t.building) {
      for (const ring of rings) {
        const p = simplifyRing(ring, 0.6);
        if (p.length < 3 || !p.some(inside)) continue;
        buildings.push({ p, h: buildingHeight(t), u: buildingUse(t) });
      }
    } else if (t.highway && rings[0]) {
      const line = simplify(rings[0], 1);
      const e = roadLevel(t);
      if (line.some(inside) && e >= 0)
        roads.push({
          c: line,
          w: roadWidth(t),
          k: t.highway,
          ...(name ? { n: name } : {}),
          ...(t.oneway === 'yes' || t.highway === 'motorway' ? { o: 1 as const } : {}),
          ...(e > 0 ? { e } : {}),
        });
    } else if ((t.leisure || t.landuse || t.natural === 'wood' || t.natural === 'scrub') && rings[0]) {
      const p = simplifyRing(rings[0], 1);
      if (p.length >= 3 && p.some(inside)) green.push({ p });
    } else if (t.natural === 'water' && rings[0]) {
      const p = simplifyRing(rings[0], 1);
      if (p.length >= 3 && p.some(inside)) water.push({ p });
    } else if (t.waterway && rings[0]) {
      const line = simplify(rings[0], 1);
      if (line.some(inside)) water.push({ c: line, w: t.waterway === 'river' ? 30 : t.waterway === 'canal' ? 12 : 4 });
    }
  }

  // Main named roads, longest first: used for the "how deep on each road" bars.
  const byName = new Map<string, { len: number; pts: Pt[] }>();
  for (const r of roads) {
    if (!r.n || r.e || !['trunk', 'primary', 'secondary', 'tertiary'].includes(r.k)) continue;
    const e = byName.get(r.n) ?? { len: 0, pts: [] };
    for (let i = 1; i < r.c.length; i++) {
      const a = r.c[i - 1] as Pt;
      const b = r.c[i] as Pt;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      e.len += len;
      const steps = Math.ceil(len / 20);
      for (let s = 0; s < steps; s++) {
        const p: Pt = [round(a[0] + ((b[0] - a[0]) * s) / steps), round(a[1] + ((b[1] - a[1]) * s) / steps)];
        if (inside(p)) e.pts.push(p);
      }
    }
    byName.set(r.n, e);
  }
  const zones = [...byName.entries()]
    .filter(([, e]) => e.pts.length > 3)
    .sort((a, b) => b[1].len - a[1].len)
    .slice(0, 4)
    .map(([name, e]) => ({ name, pts: e.pts }));

  // Synthetic terrain.
  const n = Math.round(m.sizeM / CELL);
  const low = proj(m.lowSpot);
  const roadMask = new Uint8Array(n * n);
  for (const r of roads) if (!r.e) stampLine(roadMask, n, half, r.c, r.w);
  const elev = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const px = x * CELL + CELL / 2 - half;
      const py = y * CELL + CELL / 2 - half;
      const d2 = (px - low[0]) ** 2 + (py - low[1]) ** 2;
      const basin = 0.8 * Math.exp(-d2 / (2 * 260 ** 2)); // shallow bowl, ~0.8 m deep
      const tilt = 0.25 * (Math.hypot(px - low[0], py - low[1]) / m.sizeM); // gentle rise away from it
      elev[y * n + x] = Math.round((1.5 - basin + tilt - (roadMask[y * n + x] ? 0.15 : 0)) * 1000) / 1000;
    }

  // A short barrier across the way out of the basin, 150 m from the low spot towards the centre.
  const dir = Math.atan2(-low[1], -low[0]);
  const bx = low[0] + Math.cos(dir) * 150;
  const by = low[1] + Math.sin(dir) * 150;
  const barrier: Pt[] = [
    [round(bx - Math.sin(dir) * 160), round(by + Math.cos(dir) * 160)],
    [round(bx + Math.sin(dir) * 160), round(by - Math.cos(dir) * 160)],
  ];

  const dir_ = join(OUT_DIR, place.slug);
  await mkdir(dir_, { recursive: true });
  const city = {
    slug: place.slug,
    attribution: '© OpenStreetMap contributors (ODbL)',
    center: c,
    sizeM: m.sizeM,
    lowSpot: { name: m.lowSpot.name, x: low[0], y: low[1] },
    barrier,
    buildings,
    green,
    roads,
    water,
    pois,
    zones,
  };
  await writeFile(join(dir_, 'city.json'), JSON.stringify(city));
  await writeFile(join(dir_, 'terrain.bin'), Buffer.from(elev.buffer));
  await writeFile(
    join(dir_, 'meta.json'),
    `${JSON.stringify({ width: n, height: n, cellSize: CELL, origin: [-half, -half], terrain: 'synthetic-basin', builtAt: new Date().toISOString().slice(0, 10) }, null, 2)}\n`,
  );
  console.log(
    `  ${buildings.length} buildings, ${roads.length} roads, ${water.length} water, ${pois.length} pois, zones: ${zones.map((z) => z.name).join(' / ')}`,
  );
}

const only = process.argv[2];
for (const p of featuredPlaces) {
  if (!p.model || (only && p.slug !== only)) continue;
  await buildPlace(p);
}
