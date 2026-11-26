'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { FireCity } from '../_lib/fire';
import type { CityData } from '../_lib/model';
import { FIRE_COMMON, type FireUniforms } from './fireShader';

/**
 * Flames on the roofs and smoke rising above them. One flame and three smoke puffs per building,
 * all instanced; the shaders hide every one whose building is not burning, so nothing is
 * rebuilt as the fire moves.
 */

const PUFFS = 3;

const FLAME_VERT = /* glsl */ `
${FIRE_COMMON}
attribute float aBld;
attribute vec3 aRoof;
attribute float aSize;
varying float vY;
varying float vHeat;
void main() {
  vec4 fd = fireData(aBld);
  float fb = fireBurning(fd);
  float roof = aRoof.y * fireSlump(fd);
  float flick = 0.8 + 0.2 * sin(uFlick * 11.0 + aBld * 3.1);
  vec3 p = position;
  vY = p.y;
  vHeat = fb;
  // Lick sideways near the tip.
  p.x += sin(uFlick * 7.0 + aBld + p.y * 3.0) * 0.18 * p.y;
  p.z += cos(uFlick * 6.0 + aBld * 1.3 + p.y * 2.0) * 0.18 * p.y;
  p.xz *= aSize;
  p.y *= aSize * 1.8 * flick;
  p *= fb;
  vec3 world = vec3(aRoof.x, roof, aRoof.z) + p;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FLAME_FRAG = /* glsl */ `
varying float vY;
varying float vHeat;
void main() {
  vec3 base = vec3(1.0, 0.85, 0.35);
  vec3 tip = vec3(1.0, 0.3, 0.05);
  vec3 c = mix(base, tip, clamp(vY, 0.0, 1.0));
  float a = (1.0 - clamp(vY, 0.0, 1.0)) * 0.9 * step(0.01, vHeat);
  gl_FragColor = vec4(c * 2.2, a);
}
`;

const SMOKE_VERT = /* glsl */ `
${FIRE_COMMON}
attribute float aBld;
attribute vec3 aRoof;
attribute float aSize;
attribute float aPhase;
varying float vFade;
varying vec3 vN;
void main() {
  vec4 fd = fireData(aBld);
  // Smoke keeps rising a while after the flames die down.
  float on = step(fd.x, uTime) * (1.0 - smoothstep(fd.y, fd.y + 8.0, uTime));
  float ph = fract(uFlick * 0.07 + aPhase);
  float s = aSize * (0.8 + ph * 3.5) * on;
  vec3 p = position * s;
  vec3 world = vec3(aRoof.x, aRoof.y * fireSlump(fd) + 2.0 + ph * 45.0, aRoof.z) + p;
  // Drift with height.
  world.x += ph * ph * 18.0;
  vFade = (1.0 - ph) * on;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const SMOKE_FRAG = /* glsl */ `
varying float vFade;
varying vec3 vN;
void main() {
  float shade = 0.22 + 0.12 * vN.y;
  gl_FragColor = vec4(vec3(shade), 0.55 * vFade);
}
`;

function attrs(city: CityData, fc: FireCity, puffs: number) {
  const n = city.buildings.length;
  const count = n * puffs;
  const bld = new Float32Array(count);
  const roof = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const phase = new Float32Array(count);
  for (let i = 0; i < n; i++) {
    const b = city.buildings[i] as CityData['buildings'][number];
    const [x, y] = fc.centre[i] as [number, number];
    let r = 0;
    for (const [px, py] of b.p) r = Math.max(r, Math.hypot(px - x, py - y));
    for (let k = 0; k < puffs; k++) {
      const at = i * puffs + k;
      bld[at] = i;
      roof[at * 3] = x;
      roof[at * 3 + 1] = Math.max(3, b.h);
      roof[at * 3 + 2] = -y;
      size[at] = Math.min(9, Math.max(2.2, r * 0.75));
      phase[at] = k / puffs + ((i * 0.618) % 1) * 0.3;
    }
  }
  return { count, bld, roof, size, phase };
}

export function FireEffects({ city, fc, uniforms }: { city: CityData; fc: FireCity; uniforms: FireUniforms }) {
  const flames = useMemo(() => {
    const a = attrs(city, fc, 1);
    const geo = new THREE.InstancedBufferGeometry();
    const cone = new THREE.ConeGeometry(0.5, 1, 7, 4, true).translate(0, 0.5, 0);
    geo.index = cone.index;
    geo.setAttribute('position', cone.getAttribute('position'));
    geo.setAttribute('aBld', new THREE.InstancedBufferAttribute(a.bld, 1));
    geo.setAttribute('aRoof', new THREE.InstancedBufferAttribute(a.roof, 3));
    geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(a.size, 1));
    geo.instanceCount = a.count;
    const mat = new THREE.ShaderMaterial({
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    return mesh;
  }, [city, fc, uniforms]);

  const smoke = useMemo(() => {
    const a = attrs(city, fc, PUFFS);
    const geo = new THREE.InstancedBufferGeometry();
    const ball = new THREE.IcosahedronGeometry(1, 1);
    geo.setAttribute('position', ball.getAttribute('position'));
    geo.setAttribute('normal', ball.getAttribute('normal'));
    geo.setAttribute('aBld', new THREE.InstancedBufferAttribute(a.bld, 1));
    geo.setAttribute('aRoof', new THREE.InstancedBufferAttribute(a.roof, 3));
    geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(a.size, 1));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(a.phase, 1));
    geo.instanceCount = a.count;
    const mat = new THREE.ShaderMaterial({
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
      vertexShader: SMOKE_VERT,
      fragmentShader: SMOKE_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }, [city, fc, uniforms]);

  useEffect(
    () => () => {
      for (const m of [flames, smoke]) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    },
    [flames, smoke],
  );

  useFrame(({ clock }) => {
    uniforms.uFlick.value = clock.elapsedTime;
  });

  return (
    <>
      <primitive object={flames} />
      <primitive object={smoke} />
    </>
  );
}
