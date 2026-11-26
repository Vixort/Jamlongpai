/**
 * Real ground heights for places on hills or the coast, from the Copernicus GLO-30 DEM (about 30 m,
 * free, AWS open data). The files are cloud-optimised GeoTIFFs cut into 1024 × 1024 tiles, so we
 * read the header and then only the tiles that cover the place, with HTTP range requests. Tiles are
 * cached under data/raw/dem (git-ignored).
 *
 * Copernicus DEM © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under
 * COPERNICUS by the European Union and ESA; all rights reserved.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

const UA = 'jamlongpai-city-builder/0.1';
const CACHE = join(import.meta.dirname, '..', 'data', 'raw', 'dem');

type LatLon = { lat: number; lon: number };

function tileName(lat: number, lon: number) {
  const la = Math.floor(lat);
  const lo = Math.floor(lon);
  const ns = `${la >= 0 ? 'N' : 'S'}${String(Math.abs(la)).padStart(2, '0')}_00`;
  const ew = `${lo >= 0 ? 'E' : 'W'}${String(Math.abs(lo)).padStart(3, '0')}_00`;
  return `Copernicus_DSM_COG_10_${ns}_${ew}_DEM`;
}

async function range(url: string, from: number, to: number): Promise<Buffer> {
  const res = await fetch(url, { headers: { range: `bytes=${from}-${to}`, 'user-agent': UA } });
  if (res.status !== 206 && res.status !== 200) throw new Error(`DEM ${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function cached(key: string, get: () => Promise<Buffer>): Promise<Buffer> {
  const file = join(CACHE, key);
  try {
    return await readFile(file);
  } catch {
    const b = await get();
    await mkdir(CACHE, { recursive: true });
    await writeFile(file, b);
    return b;
  }
}

interface Cog {
  url: string;
  width: number;
  tile: number;
  offsets: number[];
  counts: number[];
  /** Top-left corner and pixel size, degrees. */
  lon0: number;
  lat0: number;
  step: number;
  predictor: number;
}

/** Parses the first image (full resolution) of a little-endian classic TIFF. */
function parseHeader(url: string, b: Buffer): Cog {
  if (b.toString('latin1', 0, 2) !== 'II' || b.readUInt16LE(2) !== 42) throw new Error('not a little-endian TIFF');
  const off = b.readUInt32LE(4);
  const n = b.readUInt16LE(off);
  const size: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 11: 4, 12: 8, 16: 8 };
  const tags = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const e = off + 2 + 12 * i;
    const tag = b.readUInt16LE(e);
    const type = b.readUInt16LE(e + 2);
    const count = b.readUInt32LE(e + 4);
    const bytes = (size[type] ?? 1) * count;
    const at = bytes <= 4 ? e + 8 : b.readUInt32LE(e + 8);
    if (at + bytes > b.length) throw new Error(`TIFF tag ${tag} beyond the header read`);
    const vals: number[] = [];
    for (let k = 0; k < count; k++) {
      const p = at + k * (size[type] ?? 1);
      vals.push(
        type === 3
          ? b.readUInt16LE(p)
          : type === 4
            ? b.readUInt32LE(p)
            : type === 12
              ? b.readDoubleLE(p)
              : type === 16
                ? Number(b.readBigUInt64LE(p))
                : b[p] ?? 0,
      );
    }
    tags.set(tag, vals);
  }
  const get = (t: number) => {
    const v = tags.get(t);
    if (!v) throw new Error(`TIFF tag ${t} missing`);
    return v;
  };
  if (get(259)[0] !== 8) throw new Error('expected deflate compression');
  if (get(339)[0] !== 3 || get(258)[0] !== 32) throw new Error('expected float32 samples');
  const scale = get(33550);
  const tie = get(33922);
  return {
    url,
    width: get(256)[0] as number,
    tile: get(322)[0] as number,
    offsets: get(324),
    counts: get(325),
    lon0: tie[3] as number,
    lat0: tie[4] as number,
    step: scale[0] as number,
    predictor: tags.get(317)?.[0] ?? 1,
  };
}

/** Inflates one tile and undoes the floating-point predictor (TIFF Technical Note 3). */
function decodeTile(raw: Buffer, tile: number, predictor: number): Float32Array {
  const bytes = inflateSync(raw);
  const out = new Float32Array(tile * tile);
  if (predictor !== 3) {
    for (let i = 0; i < out.length; i++) out[i] = bytes.readFloatLE(i * 4);
    return out;
  }
  const row = tile * 4;
  const be = Buffer.alloc(4);
  for (let y = 0; y < tile; y++) {
    const r = y * row;
    for (let i = 1; i < row; i++) bytes[r + i] = ((bytes[r + i] as number) + (bytes[r + i - 1] as number)) & 0xff;
    for (let x = 0; x < tile; x++) {
      for (let k = 0; k < 4; k++) be[k] = bytes[r + k * tile + x] as number;
      out[y * tile + x] = be.readFloatBE(0);
    }
  }
  return out;
}

/**
 * Ground height on a square grid around `center` (row 0 at the south, like terrain.bin), metres
 * above sea level, sampled bilinearly from the DEM. Returns the heights and the bytes downloaded.
 */
export async function demGrid(center: LatLon, sizeM: number, cell: number) {
  const n = Math.round(sizeM / cell);
  const half = sizeM / 2;
  const ky = 110_574;
  const kx = 111_320 * Math.cos((center.lat * Math.PI) / 180);
  const name = tileName(center.lat, center.lon);
  const url = `https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`;
  let fetched = 0;
  const head = await cached(`${name}.head`, async () => {
    const b = await range(url, 0, 65535);
    fetched += b.length;
    return b;
  });
  const cog = parseHeader(url, head);
  const perRow = Math.ceil(cog.width / cog.tile);
  const tiles = new Map<number, Float32Array>();
  const tileOf = async (ti: number) => {
    let t = tiles.get(ti);
    if (!t) {
      const from = cog.offsets[ti] as number;
      const len = cog.counts[ti] as number;
      const raw = await cached(`${name}.${ti}`, async () => {
        const b = await range(url, from, from + len - 1);
        fetched += b.length;
        return b;
      });
      t = decodeTile(raw, cog.tile, cog.predictor);
      tiles.set(ti, t);
    }
    return t;
  };
  const px = async (col: number, row: number) => {
    const c = Math.max(0, Math.min(cog.width - 1, col));
    const r = Math.max(0, Math.min(cog.width - 1, row));
    const ti = Math.floor(r / cog.tile) * perRow + Math.floor(c / cog.tile);
    const t = await tileOf(ti);
    return t[(r % cog.tile) * cog.tile + (c % cog.tile)] as number;
  };
  const out = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = -half + (i + 0.5) * cell;
      const y = -half + (j + 0.5) * cell;
      const lon = center.lon + x / kx;
      const lat = center.lat + y / ky;
      // Pixel centres sit half a pixel in from the tie point.
      const fc = (lon - cog.lon0) / cog.step - 0.5;
      const fr = (cog.lat0 - lat) / cog.step - 0.5;
      const c0 = Math.floor(fc);
      const r0 = Math.floor(fr);
      const u = fc - c0;
      const v = fr - r0;
      const a = await px(c0, r0);
      const b = await px(c0 + 1, r0);
      const c = await px(c0, r0 + 1);
      const d = await px(c0 + 1, r0 + 1);
      out[j * n + i] = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    }
  return { elev: out, n, fetched, tiles: [...tiles.keys()] };
}

/**
 * Copernicus is a surface model: over a town it includes roofs and trees, which would wall the coast
 * off from a tsunami. On the low coastal plain we take the lowest point within `r` cells (most
 * buildings are narrower than that) and drop a further `bias` metres, the usual urban offset of
 * this DEM, blending back to the raw heights between `below` and `below + 10` m. Approximate.
 */
export function bareEarth(elev: Float32Array, n: number, r = 3, bias = 3, below = 20) {
  const src = elev.slice();
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const h = src[k] as number;
      if (h <= 0.5 || h > below + 10) continue;
      let m = h;
      for (let dj = -r; dj <= r; dj++)
        for (let di = -r; di <= r; di++) {
          const jj = j + dj;
          const ii = i + di;
          if (jj < 0 || ii < 0 || jj >= n || ii >= n) continue;
          const v = src[jj * n + ii] as number;
          if (v > 0.5 && v < m) m = v;
        }
      const ground = Math.max(1.5, m - bias);
      const w = Math.min(1, Math.max(0, (h - below) / 10));
      elev[k] = ground * (1 - w) + h * w;
    }
}

/**
 * Sea floor for coastal places. The DEM is 0 over the sea; we give it a simple sloping shelf (deeper
 * the farther from land) instead of downloading bathymetry. Good enough for a teaching tsunami.
 */
export function addShelf(elev: Float32Array, n: number, cell: number, slope = 0.012, maxDepth = 40) {
  const sea = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) sea[i] = (elev[i] as number) <= 0.5 ? 1 : 0;
  // Distance to land by a two-pass chamfer transform.
  const dist = new Float32Array(n * n).fill(1e9);
  for (let i = 0; i < n * n; i++) if (!sea[i]) dist[i] = 0;
  const D = Math.SQRT2;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      if (i > 0) dist[k] = Math.min(dist[k] as number, (dist[k - 1] as number) + 1);
      if (j > 0) dist[k] = Math.min(dist[k] as number, (dist[k - n] as number) + 1);
      if (i > 0 && j > 0) dist[k] = Math.min(dist[k] as number, (dist[k - n - 1] as number) + D);
      if (i < n - 1 && j > 0) dist[k] = Math.min(dist[k] as number, (dist[k - n + 1] as number) + D);
    }
  for (let j = n - 1; j >= 0; j--)
    for (let i = n - 1; i >= 0; i--) {
      const k = j * n + i;
      if (i < n - 1) dist[k] = Math.min(dist[k] as number, (dist[k + 1] as number) + 1);
      if (j < n - 1) dist[k] = Math.min(dist[k] as number, (dist[k + n] as number) + 1);
      if (i < n - 1 && j < n - 1) dist[k] = Math.min(dist[k] as number, (dist[k + n + 1] as number) + D);
      if (i > 0 && j < n - 1) dist[k] = Math.min(dist[k] as number, (dist[k + n - 1] as number) + D);
    }
  for (let i = 0; i < n * n; i++)
    if (sea[i]) elev[i] = -Math.min(maxDepth, 1 + (dist[i] as number) * cell * slope);
  return sea;
}
