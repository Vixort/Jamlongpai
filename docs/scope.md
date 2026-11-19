# MVP scope (Phase 0)

## Pilot area

Central Bangkok: **ดินแดง, ราชเทวี, พญาไท, ปทุมวัน** (Din Daeng, Ratchathewi, Phaya Thai, Pathum Wan).

|                      |                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| Bounding box (WGS84) | lon 100.52 – 100.57, lat 13.73 – 13.78 (≈ 5.4 × 5.5 km)                                               |
| Sandbox grid         | 5 m cells → ≈ 1,080 × 1,110 cells (~1.2 M), fits WebGPU comfortably                                   |
| Why here             | recurring rain-flood spots (Din Daeng), Victory Monument as a landmark, mix of low-rise and high-rise |

## In the MVP

- **No free-form location picking.** Users choose from curated places whose 3D model and terrain grid we built in advance (`featuredPlaces` in `apps/web/app/hazards.ts`). Ready at launch: ดินแดง – ราชเทวี, ปทุมวัน – สยาม. Shown as coming soon: ดอยสุเทพ (wildfire), หาดป่าตอง (tsunami).
- Flood sandbox (bathtub, then local-inertial shallow water) in the browser
- 3D city view, history map, risk point query, short lessons
- Thai first, English second

## Not in the MVP (after the project presentation)

- Realistic server-side simulation (HEC-RAS 2D / LISFLOOD-FP / ELMFIRE / OpenQuake on GPU workers), calibrated against the 2011 flood
- LiDAR DEM from GISTDA / BMA
- Picking any location (search / click on map) with on-demand model building
- User accounts beyond optional saved scenarios

## Definition of done for Phase 0

- Monorepo builds; `pnpm lint typecheck test build` passes locally and in CI
- Preview deploy URL shows the homepage (needs the team's Vercel account)
- Supabase project created and `0001_init.sql` applied (needs the team's Supabase account)
- Every dataset in `data-licenses.md` has a confirmed license
