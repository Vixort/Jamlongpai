import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Painted low-poly pieces built in code for ซิ่งกู้ภัย!: the sky, clouds and the few course parts the
 * game sizes itself (arches, sign posts). Each is coloured with vertex colours and merged into one
 * geometry. The boats, people, ramps and the scenery are made in Blender (scripts/rally-kit.py,
 * scripts/rally-map.py) and drawn with the same material, kitMat.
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

const ball = (r: number, d = 0) => new THREE.IcosahedronGeometry(r, d);
const cone = (r: number, h: number, n = 6) => new THREE.ConeGeometry(r, h, n);

/* ── Clouds ──────────────────────────────────────────────────────────────────────────────────────── */

export function cloud() {
  const P: THREE.BufferGeometry[] = [];
  P.push(part(ball(4, 0), '#ffffff', { p: [0, 0, 0], s: [1.4, 0.7, 1] }));
  P.push(part(ball(3, 0), '#f4f8fb', { p: [4, 0.8, 1], s: [1.2, 0.8, 1] }));
  P.push(part(ball(2.6, 0), '#eef3f7', { p: [-4.2, -0.3, -0.6], s: [1.2, 0.7, 1] }));
  return merge(P);
}

/* ── Sky ────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The sky dome with two rings of hazy mountains, painted with vertex colours and unlit, so it costs
 * one draw call. It follows the camera, so it never comes closer.
 */
export function skyDome(r: number, top: string, horizon: string, seed: () => number, peaks = true) {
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
  for (const [dist, col, n] of peaks
    ? ([
        [0.92, '#a9c6d6', 22],
        [0.8, '#86a8bb', 26],
      ] as const)
    : [])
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
