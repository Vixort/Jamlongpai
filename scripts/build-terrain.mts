/**
 * Rebuilds only the ground (terrain.bin) and the flood barrier of places that are already built,
 * from their city.json. No downloads; use this after changing scripts/terrain.mts.
 *
 *   pnpm build:terrain                 # every built place
 *   pnpm build:terrain pathumwan-siam  # one place
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildBarrier, buildTerrain } from './terrain.mts';

const OUT_DIR = join(import.meta.dirname, '..', 'apps', 'web', 'public', 'places');
const CELL = 10;
const only = process.argv[2];
for (const slug of await readdir(OUT_DIR)) {
  if (only && slug !== only) continue;
  const dir = join(OUT_DIR, slug);
  const city = JSON.parse(await readFile(join(dir, 'city.json'), 'utf8'));
  const meta = JSON.parse(await readFile(join(dir, 'meta.json'), 'utf8'));
  const elev = buildTerrain({ sizeM: city.sizeM, cell: CELL, roads: city.roads, lowSpot: city.lowSpot, seed: slug });
  city.barrier = buildBarrier(city.lowSpot);
  meta.terrain = 'synthetic-streets';
  await writeFile(join(dir, 'terrain.bin'), Buffer.from(elev.buffer));
  await writeFile(join(dir, 'city.json'), JSON.stringify(city));
  await writeFile(join(dir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const z of elev) {
    lo = Math.min(lo, z);
    hi = Math.max(hi, z);
  }
  console.log(`${slug}: ground ${lo.toFixed(2)}–${hi.toFixed(2)} m`);
}
