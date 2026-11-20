import * as THREE from 'three';
import type { CityData, TerrainMeta } from '../_lib/model';
import { buildingTester } from './streets';

// Bangkok street life for the 3D city: power poles and their tangle of wires, parked and stuck
// traffic, stall umbrellas in front of shophouses, bus shelters, construction hoardings and the
// BTS viaduct. Pure builders, no React; everything is drawn as a handful of instanced meshes.
//
// City coords are metres (x east, y north); three coords are (x, height, -y).

type Pt = [number, number];

const ASPHALT_Y = 0.2;
/** The flood overlay is drawn as a flat sheet this high, so a wet car already looks 0.4 m deep. */
const WATER_Y = 0.6;
const LANE_M = 3.25;
const MAJOR = new Set(['trunk', 'primary', 'secondary', 'tertiary']);
const MINOR = new Set(['residential', 'unclassified', 'living_street', 'service']);
const POLED = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street']);
const SHOPPY = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified']);

export interface Instance {
  m: THREE.Matrix4;
  c: THREE.Color;
}

type VehicleKind = 'car' | 'taxi' | 'tuktuk' | 'moto' | 'bus';

export interface Vehicle {
  x: number;
  y: number;
  /** Heading in city coords (radians from east, counter-clockwise). */
  ang: number;
  kind: VehicleKind;
  color: THREE.Color;
  /** -1 or 1: which way it rolls if the water lifts it. */
  roll: number;
}

export interface Props {
  boxes: Instance[];
  poles: Instance[];
  canopies: Instance[];
  wires: Float32Array;
  vehicles: Vehicle[];
  /** Street lamp heads (glow at night) and where their light pools on the road. */
  lamps: THREE.Matrix4[];
  pools: Pt[];
}

const box = (x: number, y: number, h: number, ang: number, sx: number, sy: number, sz: number) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, h, -y),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang),
    new THREE.Vector3(sx, sy, sz),
  );

const col = (hex: string) => new THREE.Color(hex);
const CONCRETE = col('#B9B6AE');
const PARAPET = col('#D2CFC7');
const STEEL = col('#5B5750');
const POLE = col('#A9A69E');

/** Thai car park colours: white, silver, black and grey dominate, with the odd red or blue. */
const CAR = ['#F1F0EC', '#F1F0EC', '#C9CCCF', '#C9CCCF', '#2B2D30', '#7B8087', '#8E1F22', '#28486E', '#B9A88A'];
/** Bangkok taxis: pink, green-and-yellow, orange, blue. */
const TAXI = ['#E0569A', '#E0569A', '#7DBA3C', '#E9B12D', '#E27A2E', '#2F7FC1'];
const TUKTUK = ['#2E6FA8', '#2E8B57', '#C8352B', '#E9B12D'];
const BUS = ['#C8352B', '#2F6FA8', '#E8E4DA', '#E27A2E'];
const UMBRELLA = ['#C8352B', '#1F5FA8', '#2E8B57', '#E9B12D', '#D9662B', '#F2F0EA', '#C8352B'];
const HOARDING = ['#2F6FA8', '#3E8E5A', '#D8D6CF', '#E9E5DA'];

/** Each vehicle as a body box and a top box (cabin glass, tuk-tuk roof or rider). */
const SHAPE: Record<
  VehicleKind,
  {
    body: [number, number, number];
    lift: number;
    top: [number, number, number];
    topAt: number;
    topX: number;
    topColor: string;
  }
> = {
  car: { body: [4.4, 0.75, 1.8], lift: 0.28, top: [2.3, 0.55, 1.6], topAt: 1.03, topX: -0.25, topColor: '#26313B' },
  taxi: { body: [4.5, 0.75, 1.75], lift: 0.28, top: [2.4, 0.55, 1.58], topAt: 1.03, topX: -0.2, topColor: '#26313B' },
  tuktuk: { body: [2.6, 0.85, 1.35], lift: 0.25, top: [2.3, 0.1, 1.4], topAt: 1.85, topX: -0.1, topColor: '#1E2A26' },
  moto: { body: [1.9, 0.7, 0.55], lift: 0.25, top: [0.45, 0.75, 0.45], topAt: 0.95, topX: -0.15, topColor: '#2C2A28' },
  bus: { body: [11, 2.6, 2.5], lift: 0.35, top: [10.6, 0.25, 2.3], topAt: 2.95, topX: 0, topColor: '#E8E4DA' },
};

/** Water depth (m) at a city point, from the simulation grid. */
export function depthAt(meta: TerrainMeta, depth: Float32Array, x: number, y: number) {
  const c = Math.floor((x - meta.origin[0]) / meta.cellSize);
  const r = Math.floor((y - meta.origin[1]) / meta.cellSize);
  if (c < 0 || r < 0 || c >= meta.width || r >= meta.height) return 0;
  return depth[r * meta.width + c] ?? 0;
}

/**
 * Body and top matrices for one vehicle at a given water depth. Below ~40 cm the car just stands in
 * the water; deeper, it sinks so the water line climbs up the doors, and from 30 cm it starts to
 * list as the current lifts it, the way cars float off in real Bangkok floods.
 */
export function vehicleMatrices(v: Vehicle, d: number, body: THREE.Matrix4, top: THREE.Matrix4) {
  const s = SHAPE[v.kind];
  const base = d >= 0.03 ? Math.min(ASPHALT_Y, WATER_Y - d) : ASPHALT_Y;
  const tilt = d > 0.3 ? Math.min(1, (d - 0.3) / 0.9) * 0.12 * v.roll : 0;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, v.ang, tilt * 0.5, 'YXZ'));
  const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const o = new THREE.Vector3(v.x, base, -v.y);
  const bodyC = o.clone().addScaledVector(up, s.lift + s.body[1] / 2);
  body.compose(bodyC, q, new THREE.Vector3(...s.body));
  const topC = o
    .clone()
    .addScaledVector(up, s.topAt + s.top[1] / 2)
    .addScaledVector(fwd, s.topX);
  top.compose(topC, q, new THREE.Vector3(...s.top));
  return SHAPE[v.kind].topColor;
}

/** Seeded random, so the same place always gets the same street furniture. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Walks a polyline, calling `fn` every `step()` metres with position, unit direction and left normal. */
function walk(
  c: Pt[],
  step: () => number,
  fn: (x: number, y: number, dx: number, dy: number, segLeft: number, segAt: number) => void,
  start = 0,
) {
  let next = start;
  let run = 0;
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1] as Pt;
    const b = c[i] as Pt;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.01) continue;
    const dx = (b[0] - a[0]) / len;
    const dy = (b[1] - a[1]) / len;
    while (next <= run + len) {
      const t = next - run;
      fn(a[0] + dx * t, a[1] + dy * t, dx, dy, len - t, t);
      next += step();
    }
    run += len;
  }
}

/** Cap a list by keeping an even spread of it rather than only the first roads. */
function thin<T>(list: T[], max: number) {
  if (list.length <= max) return list;
  const out: T[] = [];
  const k = list.length / max;
  for (let i = 0; i < max; i++) out.push(list[Math.floor(i * k)] as T);
  return out;
}

export function buildProps(city: CityData, small: boolean): Props {
  const rnd = rng(41);
  const onBuilding = buildingTester(city);
  const half = city.sizeM / 2;
  const inside = (x: number, y: number) => Math.abs(x) < half && Math.abs(y) < half;
  const boxes: Instance[] = [];
  const poles: Instance[] = [];
  const canopies: Instance[] = [];
  const wires: number[] = [];
  let vehicles: Vehicle[] = [];
  const lamps: THREE.Matrix4[] = [];
  const pools: Pt[] = [];
  const ground = city.roads.filter((r) => !r.e);

  // ---- Power poles every ~35 m on one side of the street, wires strung between them ----
  const sag = (a: THREE.Vector3, b: THREE.Vector3, drop: number) => {
    const N = 6;
    let prev = a;
    for (let k = 1; k <= N; k++) {
      const t = k / N;
      const p = a.clone().lerp(b, t);
      p.y -= drop * 4 * t * (1 - t);
      wires.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
      prev = p;
    }
  };
  ground.forEach((r, ri) => {
    if (!POLED.has(r.k)) return;
    const side = (ri % 2 ? 1 : -1) * (r.w / 2 + 0.6);
    let last: { x: number; y: number; nx: number; ny: number } | null = null;
    let count = 0;
    walk(
      r.c,
      () => 32 + rnd() * 8,
      (x, y, dx, dy) => {
        const px = x - dy * side;
        const py = y + dx * side;
        if (!inside(px, py) || onBuilding(px, py)) {
          last = null;
          return;
        }
        const ang = Math.atan2(dy, dx);
        poles.push({ m: box(px, py, 4.5, 0, 0.28, 9, 0.28), c: POLE });
        boxes.push({ m: box(px, py, 8.4, ang + Math.PI / 2, 1.9, 0.12, 0.12), c: STEEL });
        if (count % 4 === 2) boxes.push({ m: box(px, py, 6.6, ang, 0.7, 1.1, 0.7), c: col('#8C8F8E') });
        if (count % 2 === 0) {
          // Street lamp on every other pole, its arm reaching out over the road.
          const s = Math.sign(side);
          const ox = dy * s;
          const oy = -dx * s;
          boxes.push({ m: box(px + ox * 0.8, py + oy * 0.8, 8.0, ang + Math.PI / 2, 1.6, 0.08, 0.08), c: STEEL });
          lamps.push(box(px + ox * 1.6, py + oy * 1.6, 7.9, ang + Math.PI / 2, 0.55, 0.14, 0.26));
          pools.push([px + ox * 2.4, py + oy * 2.4]);
        }
        count++;
        const nx = -dy;
        const ny = dx;
        const prev = last as { x: number; y: number; nx: number; ny: number } | null;
        if (prev && Math.hypot(prev.x - px, prev.y - py) < 50) {
          const span = Math.hypot(prev.x - px, prev.y - py);
          // Power on the crossarm, then the sagging bundle of telecom cables Bangkok is known for.
          for (const [h, lat, drop] of [
            [8.4, 0.85, 0.35],
            [8.4, -0.85, 0.35],
            [7.7, 0, 0.5],
            [6.9, 0.15, 0.9],
            [6.6, -0.1, 1.2],
            [6.3, 0.05, 1.6],
          ] as const) {
            const a = new THREE.Vector3(prev.x + prev.nx * lat, h, -(prev.y + prev.ny * lat));
            const b = new THREE.Vector3(px + nx * lat, h, -(py + ny * lat));
            sag(a, b, drop + span * 0.008);
          }
        }
        last = { x: px, y: py, nx, ny };
      },
      8,
    );
  });

  // ---- Vehicles: parked along sois, stuck in traffic on main roads ----
  const pick = (list: string[]) => col(list[Math.floor(rnd() * list.length)] as string);
  const addVehicle = (x: number, y: number, ang: number, kind: VehicleKind) => {
    if (!inside(x, y) || onBuilding(x, y)) return;
    const color =
      kind === 'taxi' ? pick(TAXI) : kind === 'tuktuk' ? pick(TUKTUK) : kind === 'bus' ? pick(BUS) : pick(CAR);
    vehicles.push({ x, y, ang, kind, color, roll: rnd() < 0.5 ? -1 : 1 });
  };
  for (const r of ground) {
    if (MINOR.has(r.k)) {
      const sides = r.w < 6 ? [rnd() < 0.5 ? -1 : 1] : [-1, 1];
      for (const sd of sides)
        walk(
          r.c,
          () => 5.5 + rnd() * 9,
          (x, y, dx, dy, left, at) => {
            if (left < 8 || at < 8 || rnd() > 0.38) return;
            const off = sd * (r.w / 2 - 1.1);
            const t = rnd();
            const kind: VehicleKind = t < 0.62 ? 'car' : t < 0.72 ? 'taxi' : t < 0.8 ? 'tuktuk' : 'moto';
            addVehicle(x - dy * off, y + dx * off, Math.atan2(dy, dx) + (rnd() < 0.5 ? 0 : Math.PI), kind);
          },
          4,
        );
    } else if (MAJOR.has(r.k)) {
      const lanes = Math.max(1, Math.round(r.w / LANE_M));
      for (let l = 0; l < lanes; l++) {
        // Lane centre across the carriageway; Thailand drives on the left.
        const off = -r.w / 2 + (l + 0.5) * (r.w / lanes);
        const back = !r.o && off < 0;
        let jam = rnd() < 0.6;
        walk(
          r.c,
          () => 6.5 + rnd() * 3,
          (x, y, dx, dy, left, at) => {
            if (rnd() < 0.08) jam = !jam;
            if (!jam || left < 12 || at < 12) return;
            const t = rnd();
            const kind: VehicleKind =
              r.k !== 'tertiary' && t < 0.05
                ? 'bus'
                : t < 0.6
                  ? 'car'
                  : t < 0.8
                    ? 'taxi'
                    : t < 0.86
                      ? 'tuktuk'
                      : 'moto';
            addVehicle(x - dy * off, y + dx * off, Math.atan2(dy, dx) + (back ? Math.PI : 0), kind);
            // Motorbikes filtering between the lanes.
            if (l > 0 && rnd() < 0.12) {
              const o2 = off - r.w / lanes / 2;
              addVehicle(x - dy * o2 + dx * 2, y + dx * o2 + dy * 2, Math.atan2(dy, dx) + (back ? Math.PI : 0), 'moto');
            }
          },
          rnd() * 8,
        );
      }
    }
  }
  vehicles = thin(vehicles, small ? 700 : 2200);

  // ---- Stall umbrellas on the pavement where shophouses front the street ----
  const stalls: Instance[][] = [];
  for (const r of ground) {
    if (!SHOPPY.has(r.k)) continue;
    for (const sd of [-1, 1]) {
      let run = 0;
      walk(
        r.c,
        () => 3.2,
        (x, y, dx, dy, left, at) => {
          if (left < 6 || at < 6) return;
          const off = sd * (r.w / 2 + 1.6);
          const px = x - dy * off;
          const py = y + dx * off;
          const backX = x - dy * sd * (r.w / 2 + 5);
          const backY = y + dx * sd * (r.w / 2 + 5);
          if (run <= 0 && rnd() < 0.07) run = 1 + Math.floor(rnd() * 3);
          if (run <= 0 || !inside(px, py) || onBuilding(px, py) || !onBuilding(backX, backY)) return;
          run--;
          const c = pick(UMBRELLA);
          const parts: Instance[] = [
            { m: new THREE.Matrix4().makeTranslation(px, 2.45, -py).scale(new THREE.Vector3(1.35, 0.5, 1.35)), c },
            { m: box(px, py, 1.2, 0, 0.06, 2.4, 0.06), c: STEEL },
            {
              m: box(px, py, 0.45, Math.atan2(dy, dx), 1.4, 0.9, 0.75),
              c: rnd() < 0.5 ? col('#8A6D4E') : col('#A7ABAD'),
            },
          ];
          stalls.push(parts);
        },
        2,
      );
    }
  }
  for (const [canopy, pole, table] of thin(stalls, small ? 250 : 700)) {
    if (canopy) canopies.push(canopy);
    if (pole) poles.push(pole);
    if (table) boxes.push(table);
  }

  // ---- Bus shelters at the OSM stops, turned to face the nearest road ----
  for (const [sx, sy] of city.stops ?? []) {
    let best = { d: 30, ang: 0, nx: 0, ny: 0, w: 0, px: sx, py: sy };
    for (const r of ground) {
      for (let i = 1; i < r.c.length; i++) {
        const a = r.c[i - 1] as Pt;
        const b = r.c[i] as Pt;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const dx = (b[0] - a[0]) / len;
        const dy = (b[1] - a[1]) / len;
        const t = Math.max(0, Math.min(len, (sx - a[0]) * dx + (sy - a[1]) * dy));
        const qx = a[0] + dx * t;
        const qy = a[1] + dy * t;
        const d = Math.hypot(sx - qx, sy - qy);
        if (d < best.d) {
          const side = (sx - qx) * -dy + (sy - qy) * dx >= 0 ? 1 : -1;
          best = { d, ang: Math.atan2(dy, dx), nx: -dy * side, ny: dx * side, w: r.w, px: qx, py: qy };
        }
      }
    }
    const off = best.w / 2 + 1.6;
    const x = best.px + best.nx * off;
    const y = best.py + best.ny * off;
    const a = best.ang;
    const back = (k: number) => [x + best.nx * k, y + best.ny * k] as const;
    const [bx, by] = back(0.8);
    boxes.push({ m: box(x, y, 2.7, a, 4.6, 0.12, 1.9), c: col('#2F6FA8') });
    boxes.push({ m: box(bx, by, 1.45, a, 4.4, 2.1, 0.08), c: col('#BFD3DE') });
    boxes.push({ m: box(bx, by, 0.45, a, 3, 0.08, 0.45), c: col('#9EA2A5') });
    for (const s of [-2.1, 2.1]) {
      const px = bx + Math.cos(a) * s;
      const py = by + Math.sin(a) * s;
      boxes.push({ m: box(px, py, 1.35, a, 0.1, 2.7, 0.1), c: STEEL });
    }
    const [gx, gy] = back(-0.6);
    const sx2 = gx + Math.cos(a) * 3;
    const sy2 = gy + Math.sin(a) * 3;
    poles.push({ m: box(sx2, sy2, 1.6, 0, 0.08, 3.2, 0.08), c: STEEL });
    boxes.push({ m: box(sx2, sy2, 3.1, a, 0.06, 0.55, 0.55), c: col('#1F5FA8') });
  }

  // ---- Corrugated hoarding round construction sites ----
  (city.sites ?? []).forEach((s, si) => {
    const c = col(HOARDING[si % HOARDING.length] as string);
    for (let i = 0; i < s.p.length; i++) {
      const a = s.p[i] as Pt;
      const b = s.p[(i + 1) % s.p.length] as Pt;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1) continue;
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      if (!inside(mx, my)) continue;
      boxes.push({ m: box(mx, my, 1.25, Math.atan2(b[1] - a[1], b[0] - a[0]), len, 2.5, 0.12), c });
    }
  });

  // ---- BTS viaduct: deck, parapets and rails on T-shaped piers ----
  const piers: { x: number; y: number; ang: number; e: number; w: number }[] = [];
  for (const line of city.rail ?? []) {
    const e = line.e;
    for (let i = 1; i < line.c.length; i++) {
      const a = line.c[i - 1] as Pt;
      const b = line.c[i] as Pt;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.2) continue;
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const nx = -(b[1] - a[1]) / len;
      const ny = (b[0] - a[0]) / len;
      if (e <= 0) {
        boxes.push({ m: box(mx, my, 0.25, ang, len, 0.1, 3), c: col('#7A7268') });
        continue;
      }
      boxes.push({ m: box(mx, my, e - 0.7, ang, len + 0.4, 1.4, 5.2), c: CONCRETE });
      for (const s of [-2.45, 2.45])
        boxes.push({ m: box(mx + nx * s, my + ny * s, e + 0.45, ang, len + 0.4, 0.9, 0.25), c: PARAPET });
      for (const s of [-0.72, 0.72])
        boxes.push({ m: box(mx + nx * s, my + ny * s, e + 0.08, ang, len + 0.2, 0.16, 0.14), c: STEEL });
    }
    if (e <= 0) continue;
    walk(
      line.c,
      () => 30,
      (x, y, dx, dy) => {
        // Twin tracks are separate OSM ways: share one pier between them, centred under both.
        const near = piers.find((p) => Math.hypot(p.x - x, p.y - y) < 9);
        if (near) {
          const gap = Math.hypot(near.x - x, near.y - y);
          near.x = (near.x + x) / 2;
          near.y = (near.y + y) / 2;
          near.w = Math.max(near.w, gap + 5.5);
          near.e = Math.min(near.e, e);
          return;
        }
        piers.push({ x, y, ang: Math.atan2(dy, dx), e, w: 5.5 });
      },
      10,
    );
  }
  for (const p of piers) {
    if (!inside(p.x, p.y)) continue;
    boxes.push({ m: box(p.x, p.y, (p.e - 2.6) / 2, p.ang, 2, p.e - 2.6, 2), c: CONCRETE });
    boxes.push({ m: box(p.x, p.y, p.e - 2.0, p.ang + Math.PI / 2, p.w, 1.2, 2.2), c: CONCRETE });
  }

  return { boxes, poles, canopies, wires: new Float32Array(wires), vehicles, lamps, pools };
}
