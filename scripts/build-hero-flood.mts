/**
 * Precomputes the homepage flood: the model run for 3 hours at each rain level in HERO_LEVELS,
 * stored as one byte (cm) per cell. Re-run after changing the flood model or rebuilding the city.
 *
 *   pnpm build:hero-flood
 *
 * Output: apps/web/public/places/<HERO_PLACE>/{hero-flood.bin, hero-flood.json}
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HERO_HOURS, HERO_LEVELS, HERO_PLACE, heroScenario } from '../apps/web/app/_home/heroFlood';
import { FloodSandbox } from '../packages/sim-core/src/index';

const dir = join(import.meta.dirname, '..', 'apps', 'web', 'public', 'places', HERO_PLACE);
const city = JSON.parse(await readFile(join(dir, 'city.json'), 'utf8'));
const meta = JSON.parse(await readFile(join(dir, 'meta.json'), 'utf8'));
const buf = await readFile(join(dir, 'terrain.bin'));
const elevation = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
const n = meta.width * meta.height;

const sb = new FloodSandbox();
sb.init(
  { width: meta.width, height: meta.height, cellSize: meta.cellSize, elevation },
  { city, origin: meta.origin, scenario: heroScenario(0) },
);
const out = new Uint8Array(n * HERO_LEVELS.length);
const lowCm: number[] = [];
for (const [i, rain] of HERO_LEVELS.entries()) {
  const t0 = performance.now();
  sb.setScenario(heroScenario(rain));
  sb.setTime(HERO_HOURS);
  const d = sb.getState();
  for (let c = 0; c < n; c++) out[i * n + c] = Math.min(255, Math.round((d[c] as number) * 100));
  lowCm.push(Math.round(sb.lowSpotCm()));
  console.log(`${rain} mm/h → ${lowCm.at(-1)} cm at the low spot (${Math.round(performance.now() - t0)} ms)`);
}
await writeFile(join(dir, 'hero-flood.bin'), out);
await writeFile(join(dir, 'hero-flood.json'), `${JSON.stringify({ levels: HERO_LEVELS, lowCm })}\n`);
console.log(`wrote ${out.byteLength} bytes`);
