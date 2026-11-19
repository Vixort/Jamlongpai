-- JamLongPai initial schema (Phase 0 draft). Geometry is WGS84 (EPSG:4326).
create extension if not exists postgis;

create type hazard_type as enum ('flood', 'fire', 'wildfire', 'quake', 'pm25', 'landslide', 'tsunami', 'accident');

-- Administrative areas used by search and the "what's risky here" query.
create table areas (
  id          bigint generated always as identity primary key,
  code        text unique,                       -- BMA district/subdistrict code
  level       text not null check (level in ('province', 'district', 'subdistrict')),
  name_th     text not null,
  name_en     text,
  parent_id   bigint references areas(id),
  is_pilot    boolean not null default false,    -- open in the MVP sandbox
  geom        geometry(MultiPolygon, 4326) not null
);
create index areas_geom_idx on areas using gist (geom);
create index areas_name_th_idx on areas (name_th);

-- Historical disasters. Every row must cite a source.
create table hazard_events (
  id              bigint generated always as identity primary key,
  type            hazard_type not null,
  title_th        text not null,
  summary_th      text,
  started_on      date,
  ended_on        date,
  year_label      text,                           -- for recurring/fuzzy dates, e.g. 'ทุกปี'
  severity        smallint check (severity between 1 and 5),
  deaths          integer,
  affected        integer,
  source_name     text not null,
  source_url      text,
  geom            geometry(Geometry, 4326) not null,
  created_at      timestamptz not null default now()
);
create index hazard_events_geom_idx on hazard_events using gist (geom);
create index hazard_events_type_date_idx on hazard_events (type, started_on);

create table accidents (
  id           bigint generated always as identity primary key,
  kind         text not null,                     -- road, building, industrial ...
  occurred_at  timestamptz not null,
  severity     smallint check (severity between 1 and 5),
  source_name  text not null,
  geom         geometry(Point, 4326) not null
);
create index accidents_geom_idx on accidents using gist (geom);

-- Pre-built risk layers served as vector tiles (PMTiles in object storage).
create table risk_layers (
  id           text primary key,                  -- e.g. 'flood-recurrent'
  hazard       hazard_type not null,
  name_th      text not null,
  tile_url     text not null,
  legend       jsonb not null default '[]',
  method_note  text not null                      -- how the layer was derived, shown to users
);

-- Per-area risk scores for the point query (H3 res 8 cells).
create table risk_scores (
  h3_index     text not null,
  hazard       hazard_type not null,
  level        smallint not null check (level between 0 and 5),
  note_th      text,
  primary key (h3_index, hazard)
);

-- Sandbox presets shown in the simulator ("ฝนต่อเนื่อง 3 ชั่วโมง").
create table scenario_presets (
  id           text primary key,
  hazard       hazard_type not null,
  area_id      bigint references areas(id),
  label_th     text not null,
  params       jsonb not null,
  sort_order   smallint not null default 0
);

-- Public read-only; writes go through the service role (data pipeline).
alter table areas enable row level security;
alter table hazard_events enable row level security;
alter table accidents enable row level security;
alter table risk_layers enable row level security;
alter table risk_scores enable row level security;
alter table scenario_presets enable row level security;

create policy "public read" on areas for select using (true);
create policy "public read" on hazard_events for select using (true);
create policy "public read" on accidents for select using (true);
create policy "public read" on risk_layers for select using (true);
create policy "public read" on risk_scores for select using (true);
create policy "public read" on scenario_presets for select using (true);
