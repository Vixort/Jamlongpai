# จำลองภัย (JamLongPai)

An educational web app: pick an area, run disaster simulations on a 3D city model, and browse the history and risk of each place.

## Layout

```
apps/web              Next.js site
packages/ui           design tokens (mirror of the design canvas style guide)
packages/sim-core     grid, hazard module interface, bathtub flood
supabase/migrations   Postgres + PostGIS schema
docs/                 scope and data licences
```

## Develop

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```
