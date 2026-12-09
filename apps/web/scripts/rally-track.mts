/**
 * Prints a course of ซิ่งกู้ภัย! as JSON for scripts/rally-map.py, which builds its scenery in Blender.
 * From the repository root:  pnpm tsx apps/web/scripts/rally-track.mts flood > scripts/rally/flood-track.json
 */
import { MAPS, type MapId } from '../app/(play)/rally/_game/maps.ts';
import { at, buildTrack, groundS, halfAt, ROOF_GAP, ROOF_Y, TREE_R } from '../app/(play)/rally/_game/track.ts';

const id = (process.argv[2] ?? 'flood') as MapId;
const t = buildTrack(id, 1);
const m = MAPS[id];
const r2 = (v: number) => Math.round(v * 100) / 100;
const spot = (s: number, lat: number) => {
  const p = at(t, s, lat);
  return [r2(p.x), r2(p.z), Math.round(p.h * 1e4) / 1e4];
};
console.log(
  JSON.stringify({
    id,
    step: 2,
    length: t.length,
    finish: t.finish,
    x: Array.from(t.X, r2),
    z: Array.from(t.Z, r2),
    h: Array.from(t.H, (v) => Math.round(v * 1e4) / 1e4),
    half: Array.from(t.HALF, r2),
    // Road height (all 0 on the water course).
    y: Array.from(t.Y, r2),
    land: t.land,
    zone: Array.from(t.ZONE),
    decor: m.zones.map((z) => z.decor),
    segs: m.segs,
    roofY: ROOF_Y,
    // Where each grandma house stands: centre [x, z, heading], side.
    roofs: m.roofs.map(([s, side]) => ({
      s,
      side,
      at: spot(s + 1.5, side * (halfAt(t, s) + ROOF_GAP + 1.2)),
      y: r2(groundS(t, s)),
    })),
    trees: m.trees.map(([s, lat]) => ({ s, at: spot(s, lat), r: TREE_R })),
    ramps: t.ramps.map((q) => ({ ...q, at: spot(q.s, 0) })),
    bridges: m.bridges.map((s) => ({ s, half: halfAt(t, s), at: spot(s, 0) })),
    // Shortcuts: the channel's centre line from 3 m inside the lane at s0, its heading and length.
    cuts: t.cuts.map((c) => ({ ...c, x0: r2(c.x0), z0: r2(c.z0), len: r2(c.len) })),
    posts: t.debris.filter((j) => j.kind === 4).map((j) => ({ x: r2(j.x), z: r2(j.z), r: j.r })),
    // Trunks standing in the shortcuts (the trees on the road are in `trees`).
    cutTrees: t.debris
      .filter((j) => j.kind === 3 && !m.trees.some(([s]) => s === j.s))
      .map((j) => ({ x: r2(j.x), z: r2(j.z), r: j.r })),
    pads: t.pads.map((p) => ({ s: p.s, lat: p.lat })),
    boxes: m.boxes,
  }),
);
