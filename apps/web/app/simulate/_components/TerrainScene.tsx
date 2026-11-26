'use client';

import { Html, Line, OrbitControls } from '@react-three/drei';
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { LoadedPlace } from '../_lib/model';
import { centroid, fillPolygon, type Ground, groundOf, heightAt, stampLine } from '../_lib/terrain';
import type { TsunamiGrid } from '../_lib/tsunami';
import { BURN_MIN, fuelOf, type WildfireRun } from '../_lib/wildfire';
import { buildBuildings, buildingMaterials } from './buildings';

// Places on real ground (hills, coast): a height-field terrain from the Copernicus DEM, buildings
// set on the slope, roads draped over it, forest as instanced trees, and either a wildfire drawn
// into the ground and trees by shader, or tsunami water as a moving surface.
//
// Local metres: x east, y north; three.js (x, height, −y).

type Pt = [number, number];

export interface ScenePin {
  x: number;
  y: number;
  text: string;
  tone?: 'you' | 'safe' | 'warn' | 'info';
}

export interface SceneLine {
  pts: Pt[];
  color: string;
  width?: number;
  dashed?: boolean;
}

export interface TerrainSceneProps {
  place: LoadedPlace;
  /** Wildfire: arrival times and the current fire minute (read every frame). */
  fire?: { run: WildfireRun; live: RefObject<{ t: number }>; windTo: Pt };
  /** Tsunami: the coarse grid and the water depth on it now, metres. */
  sea?: { tg: TsunamiGrid; depth: Float32Array; version: number };
  onPick?: (x: number, y: number) => void;
  cursor?: string;
  lines?: SceneLine[];
  pins?: ScenePin[];
  /** Where the camera looks first; the place's low spot by default. */
  focus?: Pt;
  /** Show the place's low spot (temple, beach) as a label. */
  lowPin?: boolean;
  reducedMotion?: boolean;
}

const toV = (x: number, y: number, h: number) => new THREE.Vector3(x, h, -y);

const SKY = { top: '#7FA8C2', horizon: '#D6E2E2' };

// -------------------------------------------------------------------------------------------------
// Ground colour

function landCover(place: LoadedPlace, g: Ground) {
  const n = g.n;
  const built = new Uint8Array(n * n);
  for (const b of place.city.buildings) fillPolygon(g, b.p, (c) => (built[c] = 1));
  for (const b of place.city.buildings) {
    const [x, y] = centroid(b.p);
    const i = Math.floor((x - g.x0) / g.cell);
    const j = Math.floor((y - g.y0) / g.cell);
    if (i >= 0 && j >= 0 && i < n && j < n) built[j * n + i] = 1;
  }
  const green = new Uint8Array(n * n);
  for (const p of place.city.green ?? []) fillPolygon(g, p.p, (c) => (green[c] = 1));
  return { built, green };
}

const hash = (i: number) => {
  const s = Math.sin(i * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

function groundColours(place: LoadedPlace, g: Ground, coast: boolean) {
  const { built } = landCover(place, g);
  const n = g.n;
  const col = new Float32Array(n * n * 3);
  const c = new THREE.Color();
  const forestLow = new THREE.Color('#5E7F3A');
  const forestHigh = new THREE.Color('#2F5A34');
  const sand = new THREE.Color('#D9C9A0');
  const town = new THREE.Color('#B9B2A4');
  const seabed = new THREE.Color('#6E8F8A');
  // Near-built cells: a softer edge between town and forest.
  const near = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let dj = -2; dj <= 2; dj++)
        for (let di = -2; di <= 2; di++) {
          const ii = Math.min(n - 1, Math.max(0, i + di));
          const jj = Math.min(n - 1, Math.max(0, j + dj));
          s += built[jj * n + ii] as number;
        }
      near[j * n + i] = s / 25;
    }
  for (let k = 0; k < n * n; k++) {
    const z = g.elev[k] as number;
    const r = hash(k);
    if (z < 0) {
      c.copy(seabed).multiplyScalar(0.85 + Math.min(0.15, -z / 100));
    } else {
      // Forest: drier, yellower deciduous low down; darker evergreen high up.
      const u = Math.min(1, Math.max(0, (z - 500) / 600));
      c.copy(forestLow).lerp(forestHigh, coast ? 0.35 : u);
      c.offsetHSL((r - 0.5) * 0.03, 0, (r - 0.5) * 0.06);
      const t = Math.min(1, (near[k] as number) * 1.6);
      if (t > 0) c.lerp(town, t);
      if (coast && z < 3.2 && t < 0.4) c.lerp(sand, 0.8);
    }
    col[k * 3] = c.r;
    col[k * 3 + 1] = c.g;
    col[k * 3 + 2] = c.b;
  }
  return { col, built };
}

// -------------------------------------------------------------------------------------------------
// Fire in the shader: every vertex (or tree) carries its arrival minute; uT is the fire clock.

interface FireU {
  uT: { value: number };
}

function patchFire(m: THREE.Material, u: FireU, tree = false) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = u.uT;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aArr;
uniform float uT;
varying float vSince;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vSince = uT < 0.0 ? -1.0 : uT - aArr;
${tree ? 'if (vSince > 6.0) transformed *= vec3(0.55, 0.8, 0.55);' : ''}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uT;
varying float vSince;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (vSince >= 0.0) {
  float charred = smoothstep(0.0, 10.0, vSince);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.06, 0.055), charred * 0.92);
}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (vSince >= 0.0 && vSince < ${BURN_MIN.toFixed(1)}) {
  float k = 1.0 - vSince / ${BURN_MIN.toFixed(1)};
  float flick = 0.75 + 0.25 * sin(uT * 40.0 + gl_FragCoord.x * 0.37 + gl_FragCoord.y * 0.21);
  totalEmissiveRadiance += vec3(1.0, 0.36, 0.06) * k * k * 2.6 * flick;
}`,
      );
  };
  m.customProgramCacheKey = () => (tree ? 'fire-tree' : 'fire-ground');
  return m;
}

// -------------------------------------------------------------------------------------------------

function Terrain({
  place,
  fire,
  onPick,
}: {
  place: LoadedPlace;
  fire?: TerrainSceneProps['fire'];
  onPick?: (e: ThreeEvent<MouseEvent>) => void;
}) {
  const g = useMemo(() => groundOf(place), [place]);
  const coast = place.meta.terrain.includes('shelf');
  const geo = useMemo(() => {
    const { n, cell, x0, y0, elev } = g;
    const pos = new Float32Array(n * n * 3);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        pos[k * 3] = x0 + (i + 0.5) * cell;
        pos[k * 3 + 1] = elev[k] as number;
        pos[k * 3 + 2] = -(y0 + (j + 0.5) * cell);
      }
    const idx: number[] = [];
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        // Counter-clockwise seen from above (three.js z = −north).
        idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
      }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(groundColours(place, g, coast).col, 3));
    geom.setIndex(idx);
    geom.computeVertexNormals();
    return geom;
  }, [g, place, coast]);
  const u = useMemo<FireU>(() => ({ uT: { value: -1 } }), []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    if (fire) {
      m.emissive = new THREE.Color('#000000');
      patchFire(m, u);
    }
    return m;
  }, [fire, u]);
  useEffect(() => {
    const a = fire ? fire.run.arr : new Float32Array(g.n * g.n).fill(1e9);
    geo.setAttribute(
      'aArr',
      new THREE.BufferAttribute(
        Float32Array.from(a, (v) => (Number.isFinite(v) ? v : 1e9)),
        1,
      ),
    );
  }, [geo, fire, g]);
  useFrame(() => {
    if (fire) u.uT.value = fire.live.current.t;
  });
  useEffect(() => () => geo.dispose(), [geo]);
  // biome-ignore lint/a11y/noStaticElementInteractions: a three.js mesh, not a DOM element
  return <mesh geometry={geo} material={mat} receiveShadow onClick={onPick} />;
}

/** Instanced trees on the forest cells; they burn with the ground under them. */
function Forest({ place, fire }: { place: LoadedPlace; fire?: TerrainSceneProps['fire'] }) {
  const g = useMemo(() => groundOf(place), [place]);
  const coast = place.meta.terrain.includes('shelf');
  const items = useMemo(() => {
    const fuel = fuelOf(place);
    const { built } = landCover(place, g);
    const road = new Uint8Array(g.n * g.n);
    for (const r of place.city.roads) stampLine(g, r.c, r.w + 4, (c) => (road[c] = 1));
    const list: { x: number; y: number; z: number; s: number; c: number; cell: number }[] = [];
    // About one tree per two cells: enough to read as forest from above without too many triangles.
    for (let c = 0; c < g.n * g.n; c++) {
      const z = g.elev[c] as number;
      if (z < (coast ? 4 : 0) || built[c] || road[c] || (fuel[c] as number) < 0.3) continue;
      if (hash(c * 3) < (coast && z < 12 ? 0.8 : 0.5)) continue;
      const x = g.x0 + ((c % g.n) + hash(c * 7)) * g.cell;
      const y = g.y0 + (Math.floor(c / g.n) + hash(c * 13)) * g.cell;
      list.push({ x, y, z: heightAt(g, x, y), s: 1.1 + hash(c * 5) * 0.8, c: hash(c * 11), cell: c });
    }
    return list;
  }, [place, g, coast]);
  const ref = useRef<THREE.InstancedMesh>(null);
  const geom = useMemo(() => {
    // A rounded canopy on a short trunk, merged into one geometry.
    const crown = new THREE.IcosahedronGeometry(4.2, 0);
    crown.scale(1, 0.85, 1);
    crown.translate(0, 7.5, 0);
    const trunk = new THREE.CylinderGeometry(0.5, 0.7, 4, 5);
    trunk.translate(0, 2, 0);
    const merged = mergeGeometries([crown.toNonIndexed(), trunk.toNonIndexed()]);
    crown.dispose();
    trunk.dispose();
    return merged;
  }, []);
  const u = useMemo<FireU>(() => ({ uT: { value: -1 } }), []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    if (fire) patchFire(m, u, true);
    return m;
  }, [fire, u]);
  useEffect(() => {
    const im = ref.current;
    if (!im) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const col = new THREE.Color();
    const greens = coast ? ['#3E7A3A', '#2F6331', '#4C8A3E'] : ['#6F8A3A', '#58753A', '#3E6A36', '#80893F', '#4A6B33'];
    const arr = new Float32Array(items.length);
    items.forEach((t, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.c * 6.28);
      m.compose(new THREE.Vector3(t.x, t.z - 0.3, -t.y), q, new THREE.Vector3(t.s, t.s * (0.9 + t.c * 0.4), t.s));
      im.setMatrixAt(i, m);
      im.setColorAt(i, col.set(greens[Math.floor(t.c * greens.length)] as string));
      const a = fire ? (fire.run.arr[t.cell] as number) : 1e9;
      arr[i] = Number.isFinite(a) ? a : 1e9;
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.geometry.setAttribute('aArr', new THREE.InstancedBufferAttribute(arr, 1));
    im.computeBoundingSphere();
  }, [items, fire, coast]);
  useFrame(() => {
    if (fire) u.uT.value = fire.live.current.t;
  });
  return <instancedMesh ref={ref} args={[geom, mat, items.length]} key={items.length} />;
}

function mergeGeometries(list: THREE.BufferGeometry[]) {
  let count = 0;
  for (const g of list) count += g.getAttribute('position').count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let at = 0;
  for (const g of list) {
    g.computeVertexNormals();
    const p = g.getAttribute('position').array as Float32Array;
    const nn = g.getAttribute('normal').array as Float32Array;
    pos.set(p, at * 3);
    nor.set(nn, at * 3);
    at += p.length / 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

/** The procedural buildings, each lifted to the lowest ground under its footprint. */
function Buildings({ place }: { place: LoadedPlace }) {
  const g = useMemo(() => groundOf(place), [place]);
  const built = useMemo(() => {
    const b = buildBuildings(place.city);
    const base = place.city.buildings.map((bd) => {
      let m = Number.POSITIVE_INFINITY;
      for (const [x, y] of bd.p) m = Math.min(m, heightAt(g, x, y));
      return Number.isFinite(m) ? m - 0.4 : 0;
    });
    const pos = b.geometry.getAttribute('position') as THREE.BufferAttribute;
    const bld = b.geometry.getAttribute('aBld') as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) pos.setY(v, pos.getY(v) + (base[bld.getX(v)] ?? 0));
    pos.needsUpdate = true;
    b.geometry.computeBoundingSphere();
    return b;
  }, [place, g]);
  const materials = useMemo(() => buildingMaterials(0.35), []);
  useEffect(() => () => built.geometry.dispose(), [built]);
  return <mesh geometry={built.geometry} material={materials} castShadow receiveShadow />;
}

const ROAD_COL: Record<string, string> = {
  primary: '#5B5E60',
  secondary: '#66696A',
  tertiary: '#6F7172',
  residential: '#7A7B79',
  service: '#878781',
  track: '#9C8A6A',
  path: '#A89474',
  footway: '#A89474',
};

/** Roads as ribbons laid on the ground, a little above it so they do not flicker. */
function Roads({ place }: { place: LoadedPlace }) {
  const g = useMemo(() => groundOf(place), [place]);
  const geo = useMemo(() => {
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const c = new THREE.Color();
    for (const r of place.city.roads) {
      if (r.e) continue;
      c.set(ROAD_COL[r.k] ?? '#7A7B79');
      const w = Math.max(3, r.w) / 2;
      // Resample every ~6 m so the ribbon follows the slope.
      const pts: Pt[] = [];
      for (let s = 0; s + 1 < r.c.length; s++) {
        const [ax, ay] = r.c[s] as Pt;
        const [bx, by] = r.c[s + 1] as Pt;
        const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
        for (let k = 0; k < steps; k++) pts.push([ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps]);
      }
      pts.push(r.c[r.c.length - 1] as Pt);
      const start = pos.length / 3;
      pts.forEach(([x, y], k) => {
        const [px, py] = pts[Math.max(0, k - 1)] as Pt;
        const [nx, ny] = pts[Math.min(pts.length - 1, k + 1)] as Pt;
        const dx = nx - px;
        const dy = ny - py;
        const len = Math.hypot(dx, dy) || 1;
        const ox = (-dy / len) * w;
        const oy = (dx / len) * w;
        for (const sgn of [1, -1]) {
          const X = x + ox * sgn;
          const Y = y + oy * sgn;
          pos.push(X, Math.max(heightAt(g, X, Y), heightAt(g, x, y)) + 0.6, -Y);
          col.push(c.r, c.g, c.b);
        }
        if (k > 0) {
          const a = start + (k - 1) * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      });
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geom.setIndex(idx);
    geom.computeVertexNormals();
    return geom;
  }, [place, g]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial
        vertexColors
        roughness={0.9}
        side={THREE.DoubleSide}
        polygonOffset
        polygonOffsetFactor={-2}
      />
    </mesh>
  );
}

/**
 * Tsunami water: a surface on the terrain grid whose height comes from the coarse model's water
 * level, hidden wherever the ground is above it. Sea is blue; water over land is muddy.
 */
function SeaWater({ place, sea }: { place: LoadedPlace; sea: NonNullable<TerrainSceneProps['sea']> }) {
  const g = useMemo(() => groundOf(place), [place]);
  const geo = useMemo(() => {
    const { n, cell, x0, y0 } = g;
    const pos = new Float32Array(n * n * 3);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        pos[k * 3] = x0 + (i + 0.5) * cell;
        pos[k * 3 + 2] = -(y0 + (j + 0.5) * cell);
      }
    const idx: number[] = [];
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
      }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
    geom.setIndex(idx);
    return geom;
  }, [g]);
  const invalidate = useThree((s) => s.invalidate);
  // biome-ignore lint/correctness/useExhaustiveDependencies: version marks a new depth frame in the same array
  useEffect(() => {
    const { tg, depth } = sea;
    const { n, cell, x0, y0, elev } = g;
    const tn = tg.n;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const col = geo.getAttribute('color') as THREE.BufferAttribute;
    const deep = new THREE.Color('#1F5D78');
    const shallow = new THREE.Color('#3E8C99');
    const mud = new THREE.Color('#7A6A4C');
    const c = new THREE.Color();
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const x = x0 + (i + 0.5) * cell;
        const y = y0 + (j + 0.5) * cell;
        // Bilinear water level from the wet coarse cells around this point.
        const fx = (x - tg.x0) / tg.cell - 0.5;
        const fy = (y - tg.y0) / tg.cell - 0.5;
        const ci = Math.floor(fx);
        const cj = Math.floor(fy);
        let sw = 0;
        let se = 0;
        let land = 0;
        for (let b = 0; b < 2; b++)
          for (let a = 0; a < 2; a++) {
            const ii = Math.min(tn - 1, Math.max(0, ci + a));
            const jj = Math.min(tn - 1, Math.max(0, cj + b));
            const cc = jj * tn + ii;
            const h = depth[cc] as number;
            if (h < 0.03) continue;
            const wgt = (a ? fx - ci : 1 - (fx - ci)) * (b ? fy - cj : 1 - (fy - cj)) + 1e-4;
            sw += wgt;
            se += wgt * ((tg.bed[cc] as number) + h);
            if (!tg.sea[cc]) land += wgt;
          }
        const z = elev[k] as number;
        const level = sw > 0 ? se / sw : Number.NEGATIVE_INFINITY;
        const d = level - z;
        pos.setY(k, d > 0.02 ? level : z - 1.5);
        if (land / Math.max(sw, 1e-6) > 0.5 && z > 0) c.copy(shallow).lerp(mud, Math.min(1, 0.5 + d * 0.15));
        else c.copy(shallow).lerp(deep, Math.min(1, Math.max(0, d / 15)));
        col.setXYZ(k, c.r, c.g, c.b);
      }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    invalidate();
  }, [geo, g, sea.tg, sea.depth, sea.version, invalidate]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial vertexColors transparent opacity={0.88} roughness={0.25} metalness={0.05} />
    </mesh>
  );
}

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Smoke rising from the burning cells and drifting downwind. */
function Smoke({ place, fire }: { place: LoadedPlace; fire: NonNullable<TerrainSceneProps['fire']> }) {
  const COUNT = 260;
  const g = useMemo(() => groundOf(place), [place]);
  const order = useMemo(() => {
    const cells: number[] = [];
    for (let c = 0; c < fire.run.arr.length; c++) if (Number.isFinite(fire.run.arr[c] as number)) cells.push(c);
    cells.sort((a, b) => (fire.run.arr[a] as number) - (fire.run.arr[b] as number));
    return cells;
  }, [fire.run]);
  const geo = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    return geom;
  }, []);
  const tex = useMemo(() => softDot(), []);
  useFrame(({ clock }) => {
    const t = fire.live.current.t;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const col = geo.getAttribute('color') as THREE.BufferAttribute;
    // Cells alight now: arrival between t − BURN_MIN and t.
    const arr = fire.run.arr;
    let lo = 0;
    let hi = order.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if ((arr[order[m] as number] as number) < t - BURN_MIN) lo = m + 1;
      else hi = m;
    }
    let end = lo;
    while (end < order.length && (arr[order[end] as number] as number) <= t) end++;
    const span = end - lo;
    for (let k = 0; k < COUNT; k++) {
      if (t < 0 || span <= 0) {
        pos.setXYZ(k, 0, -9999, 0);
        continue;
      }
      const cell = order[lo + Math.floor(hash(k * 31 + 1) * span)] as number;
      const i = cell % g.n;
      const j = (cell - i) / g.n;
      const x = g.x0 + (i + hash(k)) * g.cell;
      const y = g.y0 + (j + hash(k + 9)) * g.cell;
      const age = (clock.elapsedTime * 0.12 + hash(k * 3)) % 1;
      const rise = 10 + age * 160;
      const drift = age * 140;
      pos.setXYZ(k, x + fire.windTo[0] * drift, heightAt(g, x, y) + rise, -(y + fire.windTo[1] * drift));
      const v = 0.75 - age * 0.25;
      col.setXYZ(k, v, v * 0.97, v * 0.93);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  });
  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial map={tex} size={70} sizeAttenuation vertexColors transparent opacity={0.42} depthWrite={false} />
    </points>
  );
}

const PIN_BG: Record<NonNullable<ScenePin['tone']>, string> = {
  you: '#4B8CC4',
  safe: '#2E8B57',
  warn: '#C2410C',
  info: 'rgba(14,22,21,0.85)',
};

function Pins({ place, pins }: { place: LoadedPlace; pins: ScenePin[] }) {
  const g = useMemo(() => groundOf(place), [place]);
  return (
    <>
      {pins.map((p) => {
        const bg = PIN_BG[p.tone ?? 'info'];
        return (
          <Html
            key={`${p.text}-${p.x}-${p.y}`}
            position={[p.x, heightAt(g, p.x, p.y) + 4, -p.y]}
            center
            pointerEvents="none"
            zIndexRange={[6, 0]}
          >
            <div className="pointer-events-none flex -translate-y-1/2 flex-col items-center">
              <span
                className="whitespace-nowrap rounded-full px-3 py-1 font-bold text-[13px] text-white"
                style={{ background: bg }}
              >
                {p.text}
              </span>
              <span className="h-7 w-0.5" style={{ background: bg }} />
              <span className="size-2.5 rounded-full" style={{ background: bg }} />
            </div>
          </Html>
        );
      })}
    </>
  );
}

function Lines({ place, lines }: { place: LoadedPlace; lines: SceneLine[] }) {
  const g = useMemo(() => groundOf(place), [place]);
  return (
    <>
      {lines.map((l, i) => {
        if (l.pts.length < 2) return null;
        // Resample so the line follows the ground.
        const pts: THREE.Vector3[] = [];
        for (let s = 0; s + 1 < l.pts.length; s++) {
          const [ax, ay] = l.pts[s] as Pt;
          const [bx, by] = l.pts[s + 1] as Pt;
          const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 10));
          for (let k = 0; k < steps; k++) {
            const x = ax + ((bx - ax) * k) / steps;
            const y = ay + ((by - ay) * k) / steps;
            pts.push(toV(x, y, heightAt(g, x, y) + 3));
          }
        }
        const [lx, ly] = l.pts[l.pts.length - 1] as Pt;
        pts.push(toV(lx, ly, heightAt(g, lx, ly) + 3));
        return (
          <Line
            // biome-ignore lint/suspicious/noArrayIndexKey: lines have no identity of their own
            key={i}
            points={pts}
            color={l.color}
            lineWidth={l.width ?? 4}
            dashed={l.dashed}
            dashSize={12}
            gapSize={8}
            depthTest={false}
            renderOrder={5}
          />
        );
      })}
    </>
  );
}

function CameraRig({ target, size }: { target: THREE.Vector3; size: number }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const k = (aspect < 1 ? 1.6 : aspect < 1.4 ? 1.2 : 1) * (size / 3000);
    camera.position.set(target.x + 900 * k, target.y + 1100 * k, target.z + 1300 * k);
    controls?.target.copy(target);
    controls?.update();
    invalidate();
  }, [camera, controls, aspect, target, size, invalidate]);
  return null;
}

export default function TerrainScene(props: TerrainSceneProps) {
  const {
    place,
    fire,
    sea,
    onPick,
    cursor,
    lines = [],
    pins = [],
    focus,
    lowPin = true,
    reducedMotion = false,
  } = props;
  const g = useMemo(() => groundOf(place), [place]);
  const pick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (!onPick || e.delta > 6) return;
      e.stopPropagation();
      onPick(e.point.x, -e.point.z);
    },
    [onPick],
  );
  const canvasEl = useRef<HTMLCanvasElement>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = canvasEl.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setInView(!!e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [screenDpr] = useState(() => (typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1)));
  const { city } = place;
  const fx = focus?.[0] ?? city.lowSpot.x;
  const fy = focus?.[1] ?? city.lowSpot.y;
  const target = useMemo(() => toV(fx, fy, Math.max(0, heightAt(g, fx, fy))), [g, fx, fy]);
  const allPins = useMemo(
    () =>
      lowPin
        ? [{ x: city.lowSpot.x, y: city.lowSpot.y, text: city.lowSpot.name, tone: 'info' as const }, ...pins]
        : pins,
    [lowPin, city, pins],
  );
  const animating = (!!fire || !!sea) && !reducedMotion;
  const size = city.sizeM;

  return (
    <Canvas
      ref={canvasEl}
      frameloop={!inView ? 'never' : animating ? 'always' : 'demand'}
      dpr={screenDpr}
      camera={{ position: [1200, 1400, 1600], fov: 40, near: 5, far: 20000 }}
      gl={{ antialias: true }}
      aria-hidden="true"
      style={cursor ? { cursor } : undefined}
    >
      <color attach="background" args={[SKY.horizon]} />
      <fog attach="fog" args={[SKY.horizon, size * 1.4, size * 3.2]} />
      <hemisphereLight args={['#EAF2F0', '#3A4A3A', 1.05]} />
      <directionalLight position={[-1600, 2200, 900]} intensity={2.1} color="#FFF1DC" />
      <Terrain place={place} fire={fire} onPick={onPick ? pick : undefined} />
      <Forest place={place} fire={fire} />
      <Roads place={place} />
      <Buildings place={place} />
      {sea && <SeaWater place={place} sea={sea} />}
      {fire && !reducedMotion && <Smoke place={place} fire={fire} />}
      <Lines place={place} lines={lines} />
      <Pins place={place} pins={allPins} />
      <OrbitControls
        makeDefault
        enableDamping
        minDistance={150}
        maxDistance={size * 1.8}
        minPolarAngle={0.2}
        maxPolarAngle={1.3}
        screenSpacePanning={false}
      />
      <CameraRig target={target} size={size} />
    </Canvas>
  );
}
