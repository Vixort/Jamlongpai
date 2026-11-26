import * as THREE from 'three';
import type { FireCity, FireRun } from '../_lib/fire';

/**
 * Fire on the building meshes, done in the shaders so a whole community can burn at no CPU cost.
 *
 * A float texture holds one texel per building: (minute it catches, minute it goes out,
 * flags: 1 = wooden, 2 = within reach of the hoses, spare). `uTime` is the fire clock in minutes;
 * every vertex works out its own building's state from it:
 *
 * - burning: an orange glow that flickers, and the walls blacken as it goes on;
 * - burnt out: charcoal, and wooden houses slump to a low black heap;
 * - not reached: optionally tinted blue where the hoses can reach (`uReach`).
 */

const W = 1024;

export interface FireUniforms {
  uFire: { value: THREE.DataTexture };
  /** Fire clock, minutes since the first flame (−1 = before). */
  uTime: { value: number };
  /** Real seconds, for flicker and smoke. */
  uFlick: { value: number };
  /** 0–1: tint buildings the hoses can reach. */
  uReach: { value: number };
}

export function fireUniforms(): FireUniforms {
  const tex = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return { uFire: { value: tex }, uTime: { value: -1 }, uFlick: { value: 0 }, uReach: { value: 0 } };
}

const NEVER = 1e6;

export function setFireData(u: FireUniforms, fc: FireCity, run: FireRun) {
  const n = run.ign.length;
  const rows = Math.max(1, Math.ceil(n / W));
  const data = new Float32Array(W * rows * 4);
  for (let i = 0; i < n; i++) {
    const ign = run.ign[i] as number;
    data[i * 4] = Number.isFinite(ign) ? ign : NEVER;
    data[i * 4 + 1] = Number.isFinite(ign) ? (run.out[i] as number) : NEVER;
    data[i * 4 + 2] = (fc.wood[i] ? 1 : 0) + (run.reach[i] ? 2 : 0);
  }
  u.uFire.value.dispose();
  const tex = new THREE.DataTexture(data, W, rows, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  u.uFire.value = tex;
}

/** Shared GLSL: reads the building's texel and works out how far its fire has got. */
export const FIRE_COMMON = /* glsl */ `
uniform sampler2D uFire;
uniform float uTime;
uniform float uFlick;
uniform float uReach;
vec4 fireData(float b) {
  return texelFetch(uFire, ivec2(int(mod(b, ${W}.0)), int(floor(b / ${W}.0))), 0);
}
// 0 before it catches, rising to 1 when it is out.
float fireProgress(vec4 fd) {
  return clamp((uTime - fd.x) / max(1.0, fd.y - fd.x), 0.0, 1.0) * step(fd.x, uTime);
}
// How strongly it is burning now, 0–1.
float fireBurning(vec4 fd) {
  float on = step(fd.x, uTime) * (1.0 - step(fd.y, uTime));
  float p = fireProgress(fd);
  return on * smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.75, 1.0, p));
}
// Wooden houses slump as they burn: height factor 1 → 0.3.
float fireSlump(vec4 fd) {
  float wood = mod(fd.z, 2.0);
  return 1.0 - wood * 0.7 * smoothstep(0.35, 1.0, fireProgress(fd));
}
`;

const HEAD = /* glsl */ `
${FIRE_COMMON}
attribute float aBld;
varying vec3 vFireEm;
varying float vChar;
varying float vReach;
`;

const PROJECT = /* glsl */ `
  vec4 fd = fireData(aBld);
  mvPosition.y *= fireSlump(fd);
  float fb = fireBurning(fd);
  float flick = 0.75 + 0.25 * sin(uFlick * 9.0 + aBld * 2.3) * sin(uFlick * 5.3 + aBld);
  // Glow strongest low down, where the fire is inside the house.
  vFireEm = vec3(1.0, 0.38, 0.08) * fb * flick * (1.6 - 0.8 * clamp(mvPosition.y / 12.0, 0.0, 1.0));
  vChar = smoothstep(0.15, 0.9, fireProgress(fd));
  vReach = uReach * step(2.0, fd.z) * (1.0 - step(fd.x, uTime));
  mvPosition = modelViewMatrix * mvPosition;`;

const FRAG_HEAD = /* glsl */ `
varying vec3 vFireEm;
varying float vChar;
varying float vReach;
`;

const FRAG = /* glsl */ `
#include <emissivemap_fragment>
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.8, 0.95), vReach * 0.55);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.065, 0.06), vChar);
  totalEmissiveRadiance = totalEmissiveRadiance * (1.0 - vChar) + vFireEm;
`;

/** Adds the fire to a building material (and to the depth material, `colour` false, so shadows slump too). */
export function patchFire<M extends THREE.Material>(m: M, u: FireUniforms, colour = true): M {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    prev?.call(m, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${HEAD}\nvoid main() {`)
      .replace(
        '#include <project_vertex>',
        THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', PROJECT),
      );
    if (colour)
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${FRAG_HEAD}\nvoid main() {`)
        .replace('#include <emissivemap_fragment>', FRAG);
  };
  m.customProgramCacheKey = () => `fire-${colour ? 1 : 0}`;
  m.needsUpdate = true;
  return m;
}
