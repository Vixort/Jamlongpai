import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The model kit of ซิ่งกู้ภัย!: toy-like low-poly pieces built from primitives in code, each painted
 * with vertex colours and merged into one geometry, so a whole house or boat is one draw call and
 * repeated ones are instanced. Rules from the low-poly skills: silhouette first (a stilt house, a
 * shophouse and a temple must read apart as dark shapes), 2–4 colours per object with a darker trim,
 * detail only where the chase camera looks (the side that faces the lane, the top of the boat),
 * and nothing glossy. Every house faces the lane along its local +x.
 */

type V3 = [number, number, number];
interface Opt {
  p?: V3;
  r?: V3;
  s?: V3;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** One painted, placed piece: flat (non-indexed), position + normal + colour only. */
export function part(geo: THREE.BufferGeometry, color: string, o: Opt = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const [px, py, pz] = o.p ?? [0, 0, 0];
  const [rx, ry, rz] = o.r ?? [0, 0, 0];
  const [sx, sy, sz] = o.s ?? [1, 1, 1];
  _m.compose(_p.set(px, py, pz), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
  g.applyMatrix4(_m);
  _c.set(color);
  const n = g.attributes.position!.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = _c.r;
    a[i * 3 + 1] = _c.g;
    a[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

export function merge(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  for (const p of parts) p.dispose();
  return g;
}

export const kitMat = (extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...extra });

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, n = 6) => new THREE.CylinderGeometry(rt, rb, h, n);
const ball = (r: number, d = 0) => new THREE.IcosahedronGeometry(r, d);
const cone = (r: number, h: number, n = 6) => new THREE.ConeGeometry(r, h, n);
const SKIN_TONE = '#f1c9a5';

/** A wedge 1×1×1: flat at the back edge (z = 0), rising to y = 1 at z = 1. */
export function wedge() {
  const g = new THREE.BufferGeometry();
  const p = [
    -0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 1, -0.5, 0, 0, 0.5, 1, 1, -0.5, 1, 1, -0.5, 0, 1, -0.5, 1, 1, 0.5, 1, 1, -0.5, 0, 1,
    0.5, 1, 1, 0.5, 0, 1, -0.5, 0, 0, -0.5, 1, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0, 1, 0.5, 1, 1,
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** A pitched roof 1 wide (x), 1 deep (z), 1 high, ridge along z. */
export function prism() {
  const g = new THREE.BufferGeometry();
  const a = [-0.5, 0, -0.5];
  const b = [0.5, 0, -0.5];
  const c = [0, 1, -0.5];
  const d = [-0.5, 0, 0.5];
  const e = [0.5, 0, 0.5];
  const f = [0, 1, 0.5];
  const tri = (...v: number[][]) => v.flat();
  const p = [...tri(a, c, b), ...tri(d, e, f), ...tri(a, d, f), ...tri(a, f, c), ...tri(b, c, f), ...tri(b, f, e)];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** A gable roof w × h × d with eave boards, a ridge and Thai-style upturned horns at both gables. */
function gableRoof(
  parts: THREE.BufferGeometry[],
  y: number,
  w: number,
  h: number,
  d: number,
  roof: string,
  trim: string,
) {
  parts.push(part(prism(), roof, { p: [0, y, 0], s: [w, h, d] }));
  parts.push(part(box(0.22, 0.2, d + 0.2), trim, { p: [0, y + h, 0] }));
  const slope = Math.atan2(h, w / 2);
  const len = Math.hypot(w / 2, h) + 0.2;
  for (const z of [-d / 2 - 0.04, d / 2 + 0.04])
    for (const sx of [-1, 1]) {
      parts.push(part(box(len, 0.2, 0.12), trim, { p: [(sx * w) / 4, y + h / 2, z], r: [0, 0, -sx * slope] }));
      // The horn at each lower corner of the gable.
      parts.push(part(cone(0.1, 0.6, 4), trim, { p: [(sx * w) / 2, y + 0.2, z], r: [0, 0, -sx * 0.9] }));
    }
  for (const z of [-d / 2 - 0.04, d / 2 + 0.04])
    parts.push(part(cone(0.11, 0.8, 4), trim, { p: [0, y + h + 0.3, z], r: [z > 0 ? 0.35 : -0.35, 0, 0] }));
  for (const sx of [-1, 1]) parts.push(part(box(0.14, 0.16, d), trim, { p: [(sx * w) / 2, y + 0.02, 0] }));
}

/* ── Houses ─────────────────────────────────────────────────────────────────────────────────── */

export interface HousePal {
  wall: string;
  roof: string;
  trim: string;
}

/** เรือนใต้ถุนสูง: a wooden house on piles, floor above the flood, steep gable roof, water jar. */
export function stiltHouse(pal: HousePal) {
  const P: THREE.BufferGeometry[] = [];
  for (const x of [-2.2, 2.2])
    for (const z of [-2.4, 0, 2.4]) P.push(part(cyl(0.14, 0.17, 2.8), '#5a3d26', { p: [x, 0.3, z] }));
  P.push(part(box(5.6, 0.25, 6.6), '#6b4a2e', { p: [0.2, 1.7, 0] }));
  P.push(part(box(4.6, 2.2, 5.6), pal.wall, { p: [0, 2.9, 0] }));
  // Plank lines on the front.
  for (const y of [2.3, 2.9, 3.5]) P.push(part(box(0.04, 0.05, 5.6), pal.trim, { p: [2.31, y, 0] }));
  for (const z of [-1.5, 1.5]) {
    P.push(part(box(0.08, 0.95, 1.0), '#2a1d14', { p: [2.33, 3.0, z] }));
    for (const dz of [-0.78, 0.78])
      P.push(part(box(0.06, 0.95, 0.5), pal.trim, { p: [2.4, 3.0, z + dz], r: [0, dz > 0 ? -0.5 : 0.5, 0] }));
  }
  P.push(part(box(0.08, 1.7, 0.95), '#3a2a1e', { p: [2.33, 2.7, 0] }));
  for (const z of [-2.82, 2.82]) P.push(part(box(1.0, 0.9, 0.08), '#2a1d14', { p: [0, 3.0, z] }));
  // Veranda rail and water jar on the floor in front.
  P.push(part(box(0.08, 0.5, 6.4), pal.trim, { p: [2.95, 2.1, 0] }));
  P.push(part(cyl(0.36, 0.28, 0.7, 8), '#8a4b26', { p: [2.6, 2.2, 2.6] }));
  P.push(part(cyl(0.3, 0.36, 0.06, 8), '#5a3d26', { p: [2.6, 2.58, 2.6] }));
  P.push(part(ball(0.32, 0), '#4f9a3f', { p: [2.6, 2.1, -2.7], s: [1, 0.8, 1] }));
  gableRoof(P, 4.0, 6.0, 2.5, 7.0, pal.roof, pal.trim);
  return merge(P);
}

/** ตึกแถว: a two-storey shophouse, shutter half under water, sign, balcony, water tank. */
export function shophouse(pal: HousePal) {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(box(5, 6.4, 5.6), pal.wall, { p: [0, 2.2, 0] }));
  P.push(part(box(0.06, 2.8, 4.4), '#8a9096', { p: [2.53, 0.4, 0] }));
  for (const y of [0.4, 0.9, 1.4]) P.push(part(box(0.05, 0.08, 4.4), '#6f757b', { p: [2.57, y, 0] }));
  P.push(part(box(0.18, 0.75, 5.0), pal.roof, { p: [2.62, 2.3, 0] }));
  P.push(part(box(0.06, 0.4, 3.6), '#f4ecd8', { p: [2.72, 2.3, 0] }));
  P.push(part(box(1.0, 0.16, 4.8), '#d9d4c8', { p: [3.0, 3.1, 0] }));
  P.push(part(box(0.08, 0.6, 4.8), '#4a5058', { p: [3.46, 3.5, 0] }));
  for (const z of [-2.3, -0.8, 0.8, 2.3]) P.push(part(box(0.08, 0.6, 0.08), '#4a5058', { p: [3.46, 3.5, z] }));
  for (const z of [-1.25, 1.25]) {
    P.push(part(box(0.1, 1.3, 1.4), pal.trim, { p: [2.52, 4.3, z] }));
    P.push(part(box(0.1, 1.1, 1.2), '#3b5566', { p: [2.55, 4.3, z] }));
  }
  P.push(part(box(0.45, 0.4, 0.65), '#e6e6e6', { p: [2.75, 5.0, 2.1] }));
  P.push(part(box(5.2, 0.45, 5.8), pal.trim, { p: [0, 5.55, 0] }));
  P.push(part(cyl(0.6, 0.6, 1.1, 8), '#3c7fc1', { p: [-1.1, 6.3, -1.2] }));
  P.push(part(cyl(0.03, 0.03, 1.8, 4), '#9aa0a6', { p: [-1.6, 6.6, 1.6] }));
  for (const y of [6.9, 7.2]) P.push(part(box(0.04, 0.04, 0.9), '#9aa0a6', { p: [-1.6, y, 1.6] }));
  return merge(P);
}

/** The roof a grandma waits on: flat concrete with a parapet, a mud line, an orange flag for help. */
export const FLAT_ROOF_Y = 2.8;
export function flatHouse(pal: HousePal) {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(box(6, 3.8, 7), pal.wall, { p: [0, 0.9, 0] }));
  P.push(part(box(6.06, 0.4, 7.06), '#8b7a5a', { p: [0, 0.3, 0] }));
  P.push(part(box(6.3, 0.2, 7.3), pal.trim, { p: [0, 2.72, 0] }));
  for (const z of [-3.58, 3.58]) P.push(part(box(6.3, 0.45, 0.14), pal.roof, { p: [0, 3.0, z] }));
  for (const x of [-3.08, 3.08]) P.push(part(box(0.14, 0.45, 7.3), pal.roof, { p: [x, 3.0, 0] }));
  for (const z of [-1.9, 1.9]) {
    P.push(part(box(0.1, 1.1, 1.3), '#f4ecd8', { p: [3.01, 1.5, z] }));
    P.push(part(box(0.1, 0.9, 1.1), '#2f3e4a', { p: [3.04, 1.5, z] }));
  }
  P.push(part(box(0.1, 1.7, 1.0), '#6b4a2e', { p: [3.02, 0.45, 0] }));
  P.push(part(box(0.9, 0.12, 1.6), pal.roof, { p: [3.4, 1.55, 0], r: [0, 0, -0.25] }));
  P.push(part(cyl(0.05, 0.05, 2.4, 4), '#d0d0d0', { p: [2.7, 4.1, -3.1] }));
  P.push(part(box(0.04, 0.7, 1.0), '#ff5a1f', { p: [2.7, 4.9, -2.55] }));
  P.push(part(cyl(0.55, 0.55, 1.0, 8), '#2f6fb0', { p: [-2.2, 3.3, 2.4] }));
  P.push(part(box(0.8, 0.1, 1.6), '#f4f4f4', { p: [-2.4, 3.1, -1.6] }));
  return merge(P);
}

/** วิหาร: white hall on a platform, two-tier roof with gold trim and chofa horns, front columns. */
export function templeHall(pal: HousePal) {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(box(7.8, 1.6, 11), '#e8e2d4', { p: [0, -0.2, 0] }));
  P.push(part(box(6, 3, 9), '#f6f1e4', { p: [0, 2.1, 0] }));
  for (const z of [-3, 0, 3]) {
    P.push(part(box(0.1, 1.7, 0.8), pal.trim, { p: [3.02, 2.2, z] }));
    P.push(part(box(0.12, 1.4, 0.55), '#7a1f18', { p: [3.04, 2.2, z] }));
  }
  for (const z of [-4.2, -1.4, 1.4, 4.2]) P.push(part(cyl(0.22, 0.24, 3.4, 6), '#ffffff', { p: [3.55, 2.3, z] }));
  P.push(part(prism(), pal.roof, { p: [0, 3.6, 0], s: [8.2, 2.2, 11.2] }));
  for (const sx of [-1, 1]) P.push(part(box(0.2, 0.2, 11.2), pal.trim, { p: [sx * 4.1, 3.65, 0] }));
  gableRoof(P, 4.8, 5.4, 2.8, 8.6, pal.wall, pal.trim);
  for (const sx of [-1, 1])
    for (const z of [-5.6, 5.6])
      P.push(part(cone(0.12, 0.9, 4), pal.trim, { p: [sx * 4.1, 3.9, z], r: [0, 0, -sx * 0.6] }));
  return merge(P);
}

/** แผงลอย: a market stall on stilts at the lane edge, goods on the counter, striped awning. */
export function stall(pal: HousePal) {
  const P: THREE.BufferGeometry[] = [];
  for (const x of [-1.3, 1.3])
    for (const z of [-2, 2]) P.push(part(cyl(0.08, 0.08, 3.2, 5), '#6b4a2e', { p: [x, 0.6, z] }));
  P.push(part(box(3, 0.2, 4.6), '#8a6a44', { p: [0, 0.6, 0] }));
  P.push(part(box(0.9, 0.6, 4.2), '#a8743f', { p: [0.9, 1.0, 0] }));
  const goods = ['#e8a03a', '#d8432b', '#6aa84f', '#f6d14a', '#8a5a2b'];
  for (let i = 0; i < 5; i++) {
    P.push(part(cyl(0.3, 0.24, 0.3, 7), '#c79a5a', { p: [0.9, 1.45, -1.7 + i * 0.85] }));
    P.push(part(ball(0.26, 0), goods[i]!, { p: [0.9, 1.6, -1.7 + i * 0.85], s: [1, 0.6, 1] }));
  }
  for (let i = 0; i < 6; i++)
    P.push(
      part(box(3.6, 0.08, 0.8), i % 2 ? '#f4ecd8' : pal.roof, { p: [0.3, 2.35, -2.0 + i * 0.8], r: [0, 0, -0.22] }),
    );
  P.push(part(box(0.08, 0.35, 4.8), pal.roof, { p: [2.08, 1.95, 0] }));
  return merge(P);
}

/* ── Trees and plants ───────────────────────────────────────────────────────────────────────── */

/** มะพร้าว: a curved trunk and drooping fronds. */
export function palm() {
  const P: THREE.BufferGeometry[] = [];
  let x = 0;
  let y = -0.6;
  for (let i = 0; i < 5; i++) {
    const tilt = 0.08 + i * 0.05;
    P.push(part(cyl(0.16, 0.2, 1.6, 5), i % 2 ? '#8a6a48' : '#7a5a3a', { p: [x, y + 0.8, 0], r: [0, 0, -tilt] }));
    x += Math.sin(tilt) * 1.6;
    y += Math.cos(tilt) * 1.55;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    // A flat blade pointing out along +x and drooping, then turned around the crown.
    const blade = cone(0.6, 3.2, 4)
      .translate(0, 1.6, 0)
      .rotateZ(-Math.PI / 2)
      .scale(1, 0.22, 1)
      .rotateZ(-0.45 - (i % 2) * 0.15);
    P.push(part(blade, i % 2 ? '#4c8a3a' : '#5fa34a', { p: [x, y + 0.1, 0], r: [0, -a, 0] }));
  }
  for (let i = 0; i < 3; i++)
    P.push(part(ball(0.2, 0), '#6b4a22', { p: [x + Math.cos(i * 2.1) * 0.3, y - 0.2, Math.sin(i * 2.1) * 0.3] }));
  return merge(P);
}

/** กล้วย: a short green trunk with big paddle leaves. */
export function banana() {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(cyl(0.22, 0.3, 2.2, 6), '#7da04a', { p: [0, 0.4, 0] }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    // A paddle leaf along +x, rising, then turned around the trunk.
    const leaf = box(2.2, 0.06, 0.6)
      .translate(1.1, 0, 0)
      .rotateZ(0.5 + (i % 2) * 0.25);
    P.push(part(leaf, i % 2 ? '#6fb04a' : '#5c9a3c', { p: [0, 1.4, 0], r: [0, -a, 0] }));
  }
  return merge(P);
}

/** A round shade tree (mango, bodhi): three leaf clumps on a stout trunk. */
export function roundTree() {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(cyl(0.25, 0.38, 3.2, 6), '#6e4a2c', { p: [0, 0.6, 0] }));
  P.push(part(ball(1.7, 0), '#4f8545', { p: [0, 3.6, 0] }));
  P.push(part(ball(1.2, 0), '#5d9a4f', { p: [0.9, 4.3, 0.5] }));
  P.push(part(ball(1.1, 0), '#3f7a3a', { p: [-0.8, 4.1, -0.6] }));
  return merge(P);
}

/** Rice sticking out of a flooded paddy. */
export function riceTuft() {
  const P: THREE.BufferGeometry[] = [];
  for (const [x, z] of [
    [0, 0],
    [0.35, 0.2],
    [-0.25, 0.3],
  ] as const)
    P.push(part(cone(0.18, 0.9, 4), '#9cc04f', { p: [x, 0.3, z] }));
  return merge(P);
}

/** ผักตบชวา: a floating clump of water hyacinth with purple flowers. */
export function hyacinth() {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(ball(0.9, 0), '#4f9a3f', { p: [0, 0.05, 0], s: [1, 0.3, 0.8] }));
  P.push(part(ball(0.5, 0), '#63b04d', { p: [0.4, 0.2, 0.2], s: [1, 0.5, 1] }));
  P.push(part(ball(0.14, 0), '#9b7fd4', { p: [-0.2, 0.4, 0.1] }));
  P.push(part(ball(0.12, 0), '#b79ae8', { p: [0.1, 0.42, -0.25] }));
  return merge(P);
}

/** A car under the flood: only the cabin and roof rack show. White so instance colours tint it. */
export function sunkenCar() {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(box(1.9, 0.5, 3.6), '#ffffff', { p: [0, -0.05, 0] }));
  P.push(part(box(1.7, 0.55, 2.0), '#ffffff', { p: [0, 0.45, -0.2] }));
  P.push(part(box(1.74, 0.36, 2.04), '#2a333b', { p: [0, 0.42, -0.2] }));
  for (const x of [-0.6, 0.6]) P.push(part(box(0.06, 0.08, 1.6), '#3a3f45', { p: [x, 0.78, -0.2] }));
  return merge(P);
}

/** A beach umbrella over the market water. White canopy for instance tinting, thin pole. */
export function umbrella() {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(cyl(0.04, 0.04, 3, 4), '#7a7a7a', { p: [0, 1.2, 0] }));
  P.push(part(cone(1.6, 0.7, 8), '#ffffff', { p: [0, 2.9, 0] }));
  return merge(P);
}

export function cloud() {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(ball(4, 0), '#ffffff', { p: [0, 0, 0], s: [1.4, 0.7, 1] }));
  P.push(part(ball(3, 0), '#f4f8fb', { p: [4, 0.8, 1], s: [1.2, 0.8, 1] }));
  P.push(part(ball(2.6, 0), '#eef3f7', { p: [-4.2, -0.3, -0.6], s: [1.2, 0.7, 1] }));
  return merge(P);
}

/* ── Course pieces ──────────────────────────────────────────────────────────────────────────── */

/** A lane buoy: two-tone float with a white band and a cap. */
export function buoy(color: string) {
  return merge([
    part(cyl(0.34, 0.3, 0.4, 8), color, { p: [0, 0, 0] }),
    part(cyl(0.35, 0.35, 0.14, 8), '#f4ecd8', { p: [0, 0.26, 0] }),
    part(cone(0.3, 0.4, 8), color, { p: [0, 0.53, 0] }),
  ]);
}

/** Floating logs, crates and a drifting car roof: the junk you weave through. */
export function junk(kind: number) {
  if (kind === 0)
    return merge([
      part(cyl(0.4, 0.4, 3, 7), '#7a5230', { r: [0, 0, Math.PI / 2] }),
      part(cyl(0.41, 0.41, 0.06, 7), '#c79a5a', { p: [1.5, 0, 0], r: [0, 0, Math.PI / 2] }),
      part(cyl(0.12, 0.15, 0.9, 5), '#6e4a2c', { p: [0.4, 0.45, 0.1], r: [0.3, 0, -0.5] }),
      part(ball(0.4, 0), '#4f8545', { p: [0.7, 0.9, 0.2] }),
    ]);
  if (kind === 1)
    return merge([
      part(box(1.4, 1, 1.4), '#b98a4a'),
      part(box(1.46, 0.14, 1.46), '#7a5a30', { p: [0, 0.3, 0] }),
      part(box(1.46, 0.14, 1.46), '#7a5a30', { p: [0, -0.2, 0] }),
      part(cyl(0.35, 0.35, 0.9, 8), '#2f6fb0', { p: [0.95, -0.1, 0.4], r: [Math.PI / 2, 0.4, 0] }),
    ]);
  return merge([
    part(box(1.8, 0.45, 2.6), '#c8432b', { p: [0, 0, 0] }),
    part(box(1.6, 0.4, 1.5), '#c8432b', { p: [0, 0.4, -0.1] }),
    part(box(1.64, 0.28, 1.54), '#2a333b', { p: [0, 0.38, -0.1] }),
    part(box(1.0, 0.06, 1.1), '#3a3f45', { p: [0, 0.64, -0.1] }),
  ]);
}

/** Pieces of the life ring: red and white quarters (gold for the big ring). */
export function lifeRing(big: boolean) {
  const P: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++)
    P.push(
      part(new THREE.TorusGeometry(0.75, 0.2, 5, 4, Math.PI / 2), k % 2 ? '#f4f4f4' : big ? '#f6d14a' : '#e8402b', {
        r: [0, 0, (k * Math.PI) / 2],
      }),
    );
  return merge(P);
}

export function anchor() {
  return merge([
    part(box(0.18, 1.6, 0.18), '#3a3f45', { p: [0, 0.2, 0] }),
    part(box(0.9, 0.14, 0.14), '#3a3f45', { p: [0, 0.75, 0] }),
    part(new THREE.TorusGeometry(0.2, 0.06, 4, 8), '#3a3f45', { p: [0, 1.15, 0] }),
    part(new THREE.TorusGeometry(0.65, 0.1, 4, 8, Math.PI), '#4a5058', { p: [0, -0.1, 0], r: [0, 0, Math.PI] }),
    part(cone(0.16, 0.35, 4), '#4a5058', { p: [0.65, 0.05, 0] }),
    part(cone(0.16, 0.35, 4), '#4a5058', { p: [-0.65, 0.05, 0] }),
  ]);
}

/** A floating ramp w wide, 5 long, 1.2 high: yellow deck, black-yellow rails, barrels underneath. */
export function ramp(w: number) {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(wedge(), '#f6d14a', { s: [w, 1.2, 5] }));
  const len = Math.hypot(5, 1.2) / 5;
  const ang = Math.atan2(1.2, 5);
  for (const sx of [-1, 1])
    for (let i = 0; i < 5; i++)
      P.push(
        part(box(0.22, 0.25, len), i % 2 ? '#1d1b18' : '#f6d14a', {
          p: [(sx * w) / 2, 0.12 + (i + 0.5) * 0.24, (i + 0.5) * 1],
          r: [-ang, 0, 0],
        }),
      );
  for (let i = 0; i < Math.floor(w / 1.4); i++)
    P.push(part(box(0.7, 0.04, 0.5), '#1d1b18', { p: [-w / 2 + 0.7 + i * 1.4, 1.22, 4.75] }));
  for (const sx of [-1, 1])
    P.push(part(cyl(0.45, 0.45, 4.4, 8), '#2f6fb0', { p: [sx * (w / 2 - 0.5), 0.05, 2.5], r: [Math.PI / 2, 0, 0] }));
  return merge(P);
}

/** คันนา: a low earth dike across the whole lane, grass on top; boats hop over it. Rises along +z. */
export function dike(w: number) {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(wedge(), '#8a6a43', { s: [w, 1.1, 2.6] }));
  P.push(part(box(w, 0.35, 1.6), '#7aa84a', { p: [0, 1.0, 3.4] }));
  P.push(part(box(w, 0.9, 1.6), '#8a6a43', { p: [0, 0.45, 3.4] }));
  P.push(part(wedge(), '#7a5c39', { p: [0, 0, 6.8], r: [0, Math.PI, 0], s: [w, 1.1, 2.6] }));
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.1)
    P.push(part(cone(0.2, 1.0, 4), '#9cc04f', { p: [x, 1.6, 3.0 + Math.abs((x * 7) % 0.9)] }));
  // A row of little red and white flags along the top, so the dike reads from far away.
  for (let x = -w / 2 + 1; x < w / 2; x += 3) {
    P.push(part(cyl(0.04, 0.04, 1.6, 4), '#6b4a2b', { p: [x, 1.9, 3.8] }));
    P.push(part(box(0.04, 0.45, 0.7), Math.round(x / 3) % 2 ? '#ffffff' : '#e8402b', { p: [x, 2.45, 4.15] }));
  }
  return merge(P);
}

/** ฝายน้ำล้น: a concrete spillway as the big final jump, with warning stripes and foam on the drop. */
export function weir(w: number) {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(wedge(), '#b9bcb6', { s: [w, 2.2, 8] }));
  for (let i = 0; i < 4; i++)
    P.push(
      part(box(w, 0.06, 0.5), '#9ea19b', { p: [0, 0.3 + i * 0.52, 1.4 + i * 1.9], r: [-Math.atan2(2.2, 8), 0, 0] }),
    );
  for (let x = -w / 2; x < w / 2; x += 1.2)
    P.push(part(box(0.6, 0.18, 0.5), Math.round(x / 1.2) % 2 ? '#1d1b18' : '#f6d14a', { p: [x + 0.3, 2.25, 7.8] }));
  // The water pours off the far edge.
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.4)
    P.push(part(ball(0.7, 0), '#f4fbff', { p: [x, 0.5 + ((x * 13) % 0.5), 8.6], s: [1.2, 1.4, 0.8] }));
  P.push(part(box(w, 2.0, 0.3), '#dff1f7', { p: [0, 1.0, 8.15] }));
  for (const sx of [-1, 1]) {
    P.push(part(box(1.6, 3.6, 9), '#a4a7a1', { p: [(sx * (w + 1.6)) / 2, 1.3, 4.2] }));
    P.push(part(box(0.5, 1.4, 0.5), '#e8402b', { p: [(sx * (w + 1.6)) / 2, 3.8, 7.8] }));
  }
  return merge(P);
}

/** A yellow-and-black corner board on two posts. `dir` 1 points the chevrons to the driver's right. */
export function arrowBoard(dir: 1 | -1) {
  const P: THREE.BufferGeometry[] = [];
  for (const x of [-1.6, 1.6]) P.push(part(box(0.18, 2.4, 0.18), '#6b6b66', { p: [x, 1.1, 0] }));
  P.push(part(box(4.4, 1.5, 0.16), '#1d1b18', { p: [0, 2.9, 0] }));
  // Local +x is the driver's left once placed, so a right-pointing chevron opens towards +x.
  for (const cx of [-1.3, 0, 1.3])
    for (const sy of [1, -1])
      P.push(
        part(box(0.95, 0.24, 0.06), '#f6d14a', {
          p: [cx - dir * 0.1, 2.9 + sy * 0.28, -0.1],
          r: [0, 0, sy * dir * 0.75],
        }),
      );
  return merge(P);
}

/** Washing hung on a line across the alley between two bamboo poles, `w` apart. */
export function laundry(w: number, seed: () => number) {
  const P: THREE.BufferGeometry[] = [];
  const cols = ['#e8402b', '#f6d14a', '#2f7fd0', '#ffffff', '#3fa34d', '#e07fb0', '#f39a1e'];
  for (const sx of [-1, 1]) P.push(part(cyl(0.08, 0.1, 6.6, 5), '#b89a5a', { p: [(sx * w) / 2, 3.1, 0] }));
  P.push(part(box(w, 0.05, 0.05), '#f4ecd8', { p: [0, 6.0, 0] }));
  for (let x = -w / 2 + 1; x < w / 2 - 0.8; x += 0.9 + seed() * 0.8) {
    const h = 0.7 + seed() * 0.8;
    P.push(part(box(0.6 + seed() * 0.4, h, 0.05), cols[Math.floor(seed() * cols.length)]!, { p: [x, 6.0 - h / 2, 0] }));
  }
  return merge(P);
}

/** A string of red and yellow lanterns sagging across the market lane, `w` wide. */
export function lanterns(w: number) {
  const P: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) P.push(part(cyl(0.1, 0.12, 7.2, 5), '#7a2a1f', { p: [(sx * w) / 2, 3.4, 0] }));
  const n = Math.max(4, Math.round(w / 1.6));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = -w / 2 + u * w;
    const y = 6.8 - Math.sin(u * Math.PI) * 1.2;
    if (i < n) {
      const x2 = -w / 2 + ((i + 1) / n) * w;
      const y2 = 6.8 - Math.sin(((i + 1) / n) * Math.PI) * 1.2;
      P.push(
        part(box(Math.hypot(x2 - x, y2 - y), 0.04, 0.04), '#3a2a20', {
          p: [(x + x2) / 2, (y + y2) / 2, 0],
          r: [0, 0, Math.atan2(y2 - y, x2 - x)],
        }),
      );
    }
    if (i === 0 || i === n) continue;
    P.push(part(cyl(0.32, 0.32, 0.55, 8), i % 2 ? '#e8402b' : '#f6c23a', { p: [x, y - 0.45, 0] }));
    P.push(part(cyl(0.2, 0.2, 0.08, 8), '#8a5a1f', { p: [x, y - 0.12, 0] }));
    P.push(part(box(0.06, 0.3, 0.06), '#f6c23a', { p: [x, y - 0.85, 0] }));
  }
  return merge(P);
}

/** ธงราว: a line of little triangle flags across the temple yard. */
export function bunting(w: number) {
  const P: THREE.BufferGeometry[] = [];
  const cols = ['#e8402b', '#f6d14a', '#2f7fd0', '#ffffff', '#3fa34d'];
  for (const sx of [-1, 1]) P.push(part(cyl(0.09, 0.11, 7.8, 5), '#f2efe6', { p: [(sx * w) / 2, 3.7, 0] }));
  const n = Math.round(w / 1.1);
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const y = 7.4 - Math.sin(u * Math.PI) * 1.0;
    P.push(part(cone(0.35, 0.8, 3), cols[i % cols.length]!, { p: [-w / 2 + u * w, y - 0.4, 0], r: [Math.PI, 0, 0] }));
  }
  P.push(part(box(w, 0.04, 0.04), '#f4ecd8', { p: [0, 7.0, 0] }));
  return merge(P);
}

/** เรือแม่ค้า: a long wooden boat piled with fruit, the seller under a งอบ hat. Faces +z. */
export function sampan() {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(box(1.3, 0.45, 5), '#6b4a2b', { p: [0, 0.15, 0] }));
  P.push(part(wedge(), '#6b4a2b', { p: [0, -0.08, 2.5], s: [1.3, 0.5, 1.2] }));
  P.push(part(wedge(), '#6b4a2b', { p: [0, -0.08, -2.5], r: [0, Math.PI, 0], s: [1.3, 0.5, 1.2] }));
  P.push(part(box(1.0, 0.1, 4.6), '#8a6a43', { p: [0, 0.4, 0] }));
  const fruit = ['#f39a1e', '#f6d14a', '#3fa34d', '#d9442f', '#7a3fa0'];
  for (let i = 0; i < 6; i++)
    P.push(part(ball(0.28, 0), fruit[i % fruit.length]!, { p: [(i % 2) * 0.4 - 0.2, 0.6, 1.6 - i * 0.45] }));
  P.push(part(box(0.5, 0.6, 0.4), '#3a6fb0', { p: [0, 0.75, -1.4] }));
  P.push(part(ball(0.2, 1), SKIN_TONE, { p: [0, 1.25, -1.4] }));
  P.push(part(cone(0.55, 0.35, 8), '#d8b56a', { p: [0, 1.45, -1.4] }));
  return merge(P);
}

/** หุ่นไล่กา: a scarecrow in a straw hat and a red shirt. */
export function scarecrow() {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(box(0.12, 2.6, 0.12), '#6b4a2b', { p: [0, 1.3, 0] }));
  P.push(part(box(1.8, 0.1, 0.1), '#6b4a2b', { p: [0, 2.0, 0] }));
  P.push(part(box(0.7, 0.8, 0.35), '#d9442f', { p: [0, 1.9, 0] }));
  P.push(part(ball(0.25, 1), '#e8d6a8', { p: [0, 2.55, 0] }));
  P.push(part(cone(0.6, 0.35, 8), '#d8b56a', { p: [0, 2.8, 0] }));
  return merge(P);
}

/** กังหันวิดน้ำ: a tall water-pump windmill tower; the blades are a separate mesh so they can spin. */
export function windmillTower() {
  const P: THREE.BufferGeometry[] = [];
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    P.push(part(box(0.18, 11, 0.18), '#8b939b', { p: [x * 0.6, 5.5, z * 0.6], r: [-z * 0.08, 0, x * 0.08] }));
  for (const y of [3, 6.5]) P.push(part(box(1.6, 0.12, 1.6), '#6b737b', { p: [0, y, 0] }));
  P.push(part(box(0.7, 0.7, 1.4), '#c94a3a', { p: [0, 11.2, 0] }));
  P.push(part(box(0.06, 1.4, 1.6), '#c94a3a', { p: [0, 11.4, -1.6] }));
  P.push(part(box(3, 0.5, 3), '#9aa0a6', { p: [0, 0.2, 0] }));
  return merge(P);
}
export function windmillBlades() {
  const P: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    P.push(
      part(box(0.5, 2.6, 0.06), i % 2 ? '#f2efe6' : '#e8402b', {
        p: [Math.sin(a) * 1.5, Math.cos(a) * 1.5, 0],
        r: [0, 0.3, -a],
      }),
    );
  }
  P.push(part(cyl(0.25, 0.25, 0.4, 8), '#5b636b', { r: [Math.PI / 2, 0, 0] }));
  return merge(P);
}

/** A concrete power pole with a crossbar, insulators and sometimes a transformer. */
export function pole(transformer: boolean) {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(cyl(0.12, 0.17, 8.5, 5), '#b8b8b0', { p: [0, 3.2, 0] }));
  P.push(part(box(0.12, 0.14, 2.0), '#8a8a84', { p: [0, 6.9, 0] }));
  for (const z of [-0.85, 0, 0.85]) P.push(part(cyl(0.06, 0.06, 0.22, 5), '#f4f4f4', { p: [0, 7.08, z] }));
  if (transformer) P.push(part(cyl(0.38, 0.38, 1.0, 7), '#7d858c', { p: [0.4, 5.4, 0] }));
  return merge(P);
}

/** พระเจดีย์: stepped white base, gold bell and spire. A landmark seen from far away. */
export function chedi() {
  const pts = [
    [2.4, 0],
    [2.5, 0.6],
    [2.3, 1.7],
    [1.8, 2.8],
    [1.0, 3.5],
    [0.55, 3.8],
    [0, 3.9],
  ].map(([x, y]) => new THREE.Vector2(x!, y!));
  return merge([
    part(box(7, 1.2, 7), '#f2efe6', { p: [0, 0.2, 0] }),
    part(box(5.6, 1, 5.6), '#f2efe6', { p: [0, 1.3, 0] }),
    part(box(4.4, 0.8, 4.4), '#e8e2d4', { p: [0, 2.2, 0] }),
    part(new THREE.LatheGeometry(pts, 10), '#e3b341', { p: [0, 2.6, 0] }),
    part(cyl(0.6, 0.7, 0.5, 10), '#d29b2e', { p: [0, 6.7, 0] }),
    part(cone(0.5, 5.5, 10), '#e3b341', { p: [0, 9.7, 0] }),
    part(ball(0.18, 0), '#fff3b0', { p: [0, 12.5, 0] }),
  ]);
}

/* ── People ─────────────────────────────────────────────────────────────────────────────────── */

const SKIN = SKIN_TONE;

/** A rescuer standing on the deck at (x, z), facing +z. `pose` decides the arms. */
function rescuer(P: THREE.BufferGeometry[], x: number, y: number, z: number, team: string, pose: 'wheel' | 'rope') {
  for (const lx of [-0.12, 0.12]) P.push(part(box(0.18, 0.55, 0.2), '#2d3a55', { p: [x + lx, y + 0.27, z] }));
  P.push(part(box(0.5, 0.6, 0.32), team, { p: [x, y + 0.85, z] }));
  P.push(part(box(0.56, 0.42, 0.38), '#ff7a1a', { p: [x, y + 0.88, z] }));
  P.push(part(box(0.57, 0.06, 0.39), '#f4f4f4', { p: [x, y + 0.92, z] }));
  P.push(part(ball(0.22, 1), SKIN, { p: [x, y + 1.38, z] }));
  P.push(
    part(new THREE.SphereGeometry(0.25, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), pose === 'wheel' ? '#f4f4f4' : team, {
      p: [x, y + 1.42, z],
    }),
  );
  if (pose === 'wheel') {
    for (const sx of [-1, 1])
      P.push(part(box(0.13, 0.5, 0.13), team, { p: [x + sx * 0.3, y + 0.92, z + 0.2], r: [-1.1, 0, 0] }));
  } else {
    P.push(part(box(0.13, 0.5, 0.13), team, { p: [x - 0.32, y + 0.75, z] }));
    P.push(part(box(0.13, 0.5, 0.13), team, { p: [x + 0.45, y + 1.25, z + 0.05], r: [0, 0, -0.64] }));
    P.push(
      part(new THREE.TorusGeometry(0.24, 0.06, 4, 10), '#d9c08a', {
        p: [x + 0.62, y + 1.52, z + 0.1],
        r: [0, Math.PI / 2, 0],
      }),
    );
  }
}

/** A rescue boat (RIB) in a team colour: white hull, team-colour tubes, console, outboard, flag. */
export function boatModel(team: string) {
  const P: THREE.BufferGeometry[] = [];
  const hull = new THREE.BoxGeometry(1.9, 0.7, 4.4, 2, 1, 6);
  const pos = hull.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const y = pos.getY(i);
    const t = Math.max(0, (z - 0.4) / 1.8);
    let x = pos.getX(i) * (1 - 0.8 * t ** 1.4);
    let ny = y;
    if (y > 0) ny = y + 0.25 * t;
    else {
      x *= 0.65;
      ny = y + 0.35 * t;
    }
    pos.setXYZ(i, x, ny, z);
  }
  hull.computeVertexNormals();
  P.push(part(hull, '#f4f1e8', { p: [0, 0.25, 0] }));
  for (const sx of [-1, 1])
    P.push(
      part(new THREE.CapsuleGeometry(0.3, 3.0, 2, 8), team, { p: [sx * 0.98, 0.55, -0.4], r: [Math.PI / 2, 0, 0] }),
    );
  P.push(
    part(new THREE.TorusGeometry(0.98, 0.3, 6, 10, Math.PI), team, {
      p: [0, 0.55, 1.15],
      r: [Math.PI / 2, 0, 0],
      s: [1, 1.25, 1],
    }),
  );
  for (const sx of [-1, 1]) P.push(part(box(0.05, 0.08, 3.0), '#1d1b18', { p: [sx * 1.29, 0.62, -0.4] }));
  P.push(part(box(1.5, 0.1, 3.6), '#4a4f55', { p: [0, 0.58, -0.3] }));
  // Console with windscreen, wheel and a life ring on its side.
  P.push(part(box(0.8, 0.75, 0.6), '#e9e6df', { p: [0, 0.98, 0.55] }));
  P.push(part(box(0.84, 0.08, 0.64), '#3a3f45', { p: [0, 1.37, 0.55] }));
  P.push(part(box(0.86, 0.45, 0.05), '#9fd3ea', { p: [0, 1.6, 0.84], r: [-0.35, 0, 0] }));
  P.push(part(new THREE.TorusGeometry(0.16, 0.04, 4, 8), '#1d1b18', { p: [0, 1.38, 0.24], r: [-0.9, 0, 0] }));
  P.push(
    part(new THREE.TorusGeometry(0.22, 0.08, 4, 10), '#ff6b2c', { p: [0.44, 0.98, 0.55], r: [0, Math.PI / 2, 0] }),
  );
  // T-top for the siren lights.
  for (const sx of [-1, 1]) P.push(part(cyl(0.04, 0.04, 1.0, 4), '#c8c8c8', { p: [sx * 0.38, 1.85, 0.55] }));
  P.push(part(box(0.95, 0.1, 0.3), '#3a3f45', { p: [0, 2.35, 0.55] }));
  // Outboard motor.
  P.push(part(box(0.55, 0.65, 0.62), '#2b2f33', { p: [0, 1.05, -2.35] }));
  P.push(part(box(0.57, 0.14, 0.64), team, { p: [0, 1.25, -2.35] }));
  P.push(part(box(0.16, 0.8, 0.18), '#2b2f33', { p: [0, 0.4, -2.5] }));
  // Team flag at the stern.
  P.push(part(cyl(0.03, 0.03, 1.8, 4), '#d8d8d8', { p: [-0.78, 1.45, -2.0] }));
  P.push(part(box(0.03, 0.45, 0.75), team, { p: [-0.78, 2.1, -2.4] }));
  rescuer(P, 0, 0.62, -0.12, team, 'wheel');
  rescuer(P, 0.35, 0.62, -1.95, team, 'rope');
  return merge(P);
}

/** A grandma, feet at the origin, facing +z, arms up waving an orange cloth. Two outfits. */
export function grandma(outfit: 0 | 1) {
  const sarong = outfit ? '#2f7a6a' : '#7a5aa6';
  const blouse = outfit ? '#f4ecd8' : '#f6dbe8';
  return merge([
    part(cyl(0.26, 0.34, 0.62, 7), sarong, { p: [0, 0.31, 0] }),
    part(cyl(0.27, 0.27, 0.08, 7), outfit ? '#f6d14a' : '#e8a03a', { p: [0, 0.48, 0] }),
    part(cyl(0.21, 0.27, 0.46, 7), blouse, { p: [0, 0.82, 0] }),
    part(ball(0.2, 1), SKIN, { p: [0, 1.25, 0] }),
    part(ball(0.21, 1), '#ececec', { p: [0, 1.33, -0.02], s: [1, 0.62, 1] }),
    part(ball(0.11, 0), '#e2e2e2', { p: [0, 1.38, -0.18] }),
    part(box(0.3, 0.06, 0.04), '#2a2a2a', { p: [0, 1.26, 0.19] }),
    part(box(0.09, 0.44, 0.09), blouse, { p: [-0.3, 1.14, 0], r: [0, 0, 0.45] }),
    part(box(0.09, 0.44, 0.09), blouse, { p: [0.3, 1.14, 0], r: [0, 0, -0.45] }),
    part(ball(0.06, 0), SKIN, { p: [-0.4, 1.36, 0] }),
    part(ball(0.06, 0), SKIN, { p: [0.4, 1.36, 0] }),
    part(box(0.03, 0.28, 0.32), '#ff5a1f', { p: [0.44, 1.52, 0.1] }),
  ]);
}

/* ── Sky ────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The sky dome with two rings of hazy mountains, painted with vertex colours and unlit, so it costs
 * one draw call. It follows the camera, so it never comes closer.
 */
export function skyDome(r: number, top: string, horizon: string, seed: () => number) {
  const P: THREE.BufferGeometry[] = [];
  const dome = new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2 + 0.2);
  const g = dome.toNonIndexed();
  dome.dispose();
  g.deleteAttribute('uv');
  const pos = g.attributes.position as THREE.BufferAttribute;
  const a = new Float32Array(pos.count * 3);
  const ct = new THREE.Color(top);
  const ch = new THREE.Color(horizon);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const k = Math.min(1, Math.max(0, pos.getY(i) / r));
    c.copy(ch).lerp(ct, Math.sqrt(k));
    a.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  P.push(g);
  for (const [dist, col, n] of [
    [0.92, '#a9c6d6', 22],
    [0.8, '#86a8bb', 26],
  ] as const)
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + seed() * 0.2;
      const rad = r * (0.07 + seed() * 0.08);
      const h = r * (0.06 + seed() * 0.1);
      P.push(
        part(cone(rad, h, 4 + Math.floor(seed() * 2)), col, {
          p: [Math.cos(ang) * r * dist, h / 2 - 2, Math.sin(ang) * r * dist],
          r: [0, seed() * 3, 0],
        }),
      );
    }
  return merge(P);
}
