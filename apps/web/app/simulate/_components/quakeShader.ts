import * as THREE from 'three';
import type { CityData } from '../_lib/model';
import { type CityShake, LEVEL_INFO, type QuakeLevel } from '../_lib/quake';

/**
 * Earthquake sway for the building meshes, done in the vertex shader so thousands of buildings
 * move at no CPU cost.
 *
 * Each vertex carries `aBld`, the index of its building. A float texture holds one texel per
 * building: (sway amplitude m, period s, height m, risk level). Every vertex moves sideways by
 * amplitude × envelope × sin(2πt / period) × (height share)², so the base stays put and the roof
 * swings the most, the way a building's first mode does.
 */

const W = 1024;

export interface QuakeUniforms {
  uQuake: { value: THREE.DataTexture };
  uTime: { value: number };
  /** Shaking strength now, 0–1. */
  uEnv: { value: number };
  /** How strongly buildings take their risk colour, 0–1. */
  uMix: { value: number };
  /** Sway direction in the ground plane, three.js (x, z). */
  uDir: { value: THREE.Vector2 };
  uLevelCol: { value: THREE.Color[] };
}

/** Real roof sway is centimetres; scaled up so it can be seen from above the city. */
export const SWAY_SCALE = 80;

export function quakeUniforms(): QuakeUniforms {
  const tex = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return {
    uQuake: { value: tex },
    uTime: { value: 0 },
    uEnv: { value: 0 },
    uMix: { value: 0 },
    uDir: { value: new THREE.Vector2(1, 0) },
    uLevelCol: { value: ([0, 1, 2, 3] as QuakeLevel[]).map((l) => new THREE.Color(LEVEL_INFO[l].color)) },
  };
}

/** Fills the per-building texture for a new scenario. */
export function setQuakeData(u: QuakeUniforms, city: CityData, shake: CityShake) {
  const n = city.buildings.length;
  const rows = Math.max(1, Math.ceil(n / W));
  const data = new Float32Array(W * rows * 4);
  city.buildings.forEach((b, i) => {
    const h = Math.max(3, b.h);
    const roof = shake.roofM[i] ?? 0;
    const level = shake.level[i] ?? 0;
    // Low buildings barely sway but still judder; capped so nothing leans absurdly.
    data[i * 4] = Math.min(0.1 * h, roof * SWAY_SCALE + level * 0.2);
    data[i * 4 + 1] = shake.period[i] ?? 0.3;
    data[i * 4 + 2] = h;
    data[i * 4 + 3] = level;
  });
  u.uQuake.value.dispose();
  const tex = new THREE.DataTexture(data, W, rows, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  u.uQuake.value = tex;
}

/** Sway direction from the bearing the waves come from (degrees from north). */
export function swayDir(bearing: number) {
  const a = (bearing * Math.PI) / 180;
  // Local metres: x east = sin, y north = cos; three.js z = −north.
  return new THREE.Vector2(Math.sin(a), -Math.cos(a));
}

const HEAD = /* glsl */ `
uniform sampler2D uQuake;
uniform float uTime;
uniform float uEnv;
uniform float uMix;
uniform vec2 uDir;
uniform vec3 uLevelCol[4];
attribute float aBld;
`;

const FETCH = /* glsl */ `
  vec4 qd = texelFetch(uQuake, ivec2(int(mod(aBld, ${W}.0)), int(floor(aBld / ${W}.0))), 0);
`;

const SWAY = /* glsl */ `
  float qShare = clamp(mvPosition.y / max(qd.z, 3.0), 0.0, 1.3);
  float qPeriod = max(qd.y, 0.1);
  mvPosition.xz += uDir * qd.x * uEnv * sin(6.2832 * uTime / qPeriod + aBld * 1.7) * qShare * qShare;
  mvPosition = modelViewMatrix * mvPosition;`;

const TINT = /* glsl */ `
#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  int qLevel = int(qd.w + 0.5);
  vColor.rgb = mix(vColor.rgb, uLevelCol[qLevel], uMix * (qLevel == 0 ? 0.6 : 0.85));
#endif
`;

/**
 * Adds the sway (and, unless `tint` is false, the risk colour) to a material. Works for plain
 * and instanced meshes alike, and for the depth material so shadows sway with the buildings.
 */
export function patchQuake<M extends THREE.Material>(m: M, u: QuakeUniforms, tint = true): M {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prev?.call(m, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${HEAD}\nvoid main() {\n${FETCH}`)
      .replace(
        '#include <project_vertex>',
        THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', SWAY),
      );
    if (tint)
      shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>\n${TINT}`);
  };
  // Keep a separate program from unpatched copies of the same material type.
  m.customProgramCacheKey = () => `quake-${tint ? 1 : 0}`;
  m.needsUpdate = true;
  return m;
}
