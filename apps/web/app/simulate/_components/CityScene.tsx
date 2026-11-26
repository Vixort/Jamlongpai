'use client';

import type { FloodTool } from '@jamlongpai/sim-core';
import { depthColor } from '@jamlongpai/ui';
import { Environment, Html, Lightformer, Line, OrbitControls } from '@react-three/drei';
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { CityData, TerrainMeta } from '../_lib/model';
import { buildBuildings, buildingMaterials } from './buildings';
import { onPbrLoaded, pbr } from './pbr';
import { fullFlags, type PerfFlags, PerfMeter, PerfPanel, PerfStore, perfEnabled } from './perf';
import { buildProps, depthAt, type Instance, vehicleMatrices } from './props';
import { AUTO_START, LADDER, liveQuality, type QualityPref, TIERS, type Tier } from './quality';
import { buildStreets, buildTrees, grainTexture, groundTexture } from './streets';
import { waterMaterial } from './water';

type Pt = [number, number];

export interface CitySceneProps {
  city: CityData;
  meta: TerrainMeta;
  /** Water depth per terrain cell, metres. */
  depth: Float32Array;
  /** Bumps whenever `depth` is recomputed. */
  depthVersion: number;
  barrier: boolean;
  /** Rain intensity 0–1; 0 hides the rain. */
  rain: number;
  peakCm: number;
  reducedMotion: boolean;
  zoomRef?: React.RefObject<((dir: 1 | -1) => void) | null>;
  /** 'hero' = homepage backdrop: coloured by building use, slow orbit, no controls. */
  variant?: 'explore' | 'hero';
  /** Text before the depth in the low-spot pin. */
  label?: string;
  /** Night: lit windows, glowing shop signs and street lamps, moonlight instead of sun. */
  night?: boolean;
  /** Called with local metres (x east, y north) when the ground is clicked (not dragged). */
  onPick?: (x: number, y: number) => void;
  /** CSS cursor over the scene, e.g. crosshair while placing. */
  cursor?: string;
  /** The point being probed, with the depth there. */
  probe?: { x: number; y: number; cm: number } | null;
  tools?: FloodTool[];
  /** Walk to safety from the probe, local metres. */
  route?: Pt[] | null;
  /** Graphics quality chosen by the user; 'auto' follows the measured frame rate. */
  quality?: QualityPref;
}

/**
 * Measures the frame rate on every drawn frame and, in auto mode, moves along LADDER.
 *
 * - Only runs of back-to-back frames count: an on-demand canvas sits idle between drags, and those
 *   gaps are not slow frames.
 * - Down: two slow half-second windows in a row (under 40 fps), so a slow machine is helped within
 *   about a second; two steps at once when it is very slow (under 20 fps).
 * - Up: 55 fps or better for 5 s of drawing. A step that was too slow before needs twice as long
 *   each time it failed, and after three failures is not tried again, so quality does not flicker.
 * - After any change it waits a second for shaders to compile before judging again.
 */
function AutoQuality({ step, onStep, adjust }: { step: number; onStep: (s: number) => void; adjust: boolean }) {
  const a = useRef({ t: 0, n: 0, rt: 0, rn: 0, slow: 0, good: 0, warm: 1.5, fails: [] as number[] });
  // A new step (from here or the user) restarts the warm-up.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `step` and `adjust` are the triggers
  useEffect(() => {
    a.current.warm = 1;
    a.current.t = 0;
    a.current.n = 0;
  }, [step, adjust]);
  useFrame((_, dt) => {
    const c = a.current;
    if (dt > 0.25) {
      c.t = 0;
      c.n = 0;
      return;
    }
    // Shown in the quality menu, once a second.
    c.rt += dt;
    c.rn++;
    if (c.rt >= 1) {
      liveQuality.set({ fps: c.rn / c.rt, at: performance.now() });
      c.rt = 0;
      c.rn = 0;
    }
    if (!adjust) return;
    if (c.warm > 0) {
      c.warm -= dt;
      return;
    }
    c.t += dt;
    c.n++;
    if (c.t < 0.5) return;
    const fps = c.n / c.t;
    c.t = 0;
    c.n = 0;
    if (fps < 40) {
      c.good = 0;
      if (++c.slow >= 2 && step > 0) {
        c.slow = 0;
        c.fails[step] = (c.fails[step] ?? 0) + 1;
        onStep(Math.max(0, step - (fps < 20 ? 2 : 1)));
      }
    } else if (fps >= 55) {
      c.slow = 0;
      c.good += 0.5;
      const failed = c.fails[step + 1] ?? 0;
      if (step < LADDER.length - 1 && failed < 3 && c.good >= 5 * 2 ** failed) {
        c.good = 0;
        onStep(step + 1);
      }
    } else {
      c.slow = 0;
      c.good = 0;
    }
  });
  return null;
}

// City x (east) → three x, city y (north) → three -z.
const toV = ([x, y]: Pt, h = 0) => new THREE.Vector3(x, h, -y);

const SKY = '#0E1F1D';
const NIGHT_SKY = '#060E0D';

function Buildings({
  city,
  hero,
  night,
  details,
}: {
  city: CityData;
  hero: boolean;
  night: boolean;
  details: boolean;
}) {
  const built = useMemo(() => buildBuildings(city), [city]);
  const materials = useMemo(() => buildingMaterials(hero ? 0.6 : 0.4), [hero]);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    // Night lights every window and shop that the textures mark as lit.
    for (const m of materials) if (m.emissiveMap) m.emissiveIntensity = night ? 1.9 : hero ? 0.6 : 0.4;
    invalidate();
  }, [materials, night, hero, invalidate]);
  const clutter = useRef<THREE.InstancedMesh>(null);
  const detail = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const im = detail.current;
    if (!im) return;
    built.details.forEach((c, i) => {
      im.setMatrixAt(i, c.m);
      im.setColorAt(i, c.c);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [built]);
  // Level of detail: awnings, AC units and balconies only once the camera is close enough to see them.
  const near = useRef(false);
  useFrame(({ camera, controls }) => {
    const im = detail.current;
    if (!im) return;
    const target = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    const d = target ? camera.position.distanceTo(target) : camera.position.length();
    // Hysteresis so it does not flicker at the threshold.
    near.current = near.current ? d < 720 : d < 650;
    const show = details && near.current;
    if (im.visible !== show) {
      im.visible = show;
      invalidate();
    }
  });
  useEffect(() => {
    const im = clutter.current;
    if (!im) return;
    built.clutter.forEach((c, i) => {
      im.setMatrixAt(i, c.m);
      im.setColorAt(i, c.c);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [built]);
  useEffect(
    () => () => {
      built.geometry.dispose();
    },
    [built],
  );
  return (
    <group>
      <mesh geometry={built.geometry} material={materials} castShadow receiveShadow />
      <instancedMesh ref={clutter} args={[undefined, undefined, built.clutter.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={detail} args={[undefined, undefined, built.details.length]} visible={false} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </group>
  );
}

const TREE_COLORS = ['#3E7A3A', '#4C8A3E', '#356B34', '#5C9445', '#2F6331'].map((c) => new THREE.Color(c));

function Trees({ city }: { city: CityData }) {
  const trees = useMemo(() => buildTrees(city), [city]);
  const canopy = useRef<THREE.InstancedMesh>(null);
  const trunk = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    trees.forEach((t, i) => {
      const top = t.r * 1.15 + 1.6;
      m.compose(new THREE.Vector3(t.x, top, -t.y), q, new THREE.Vector3(t.r, t.r * 0.9, t.r));
      canopy.current?.setMatrixAt(i, m);
      canopy.current?.setColorAt(i, TREE_COLORS[Math.floor(t.shade * TREE_COLORS.length)] as THREE.Color);
      m.compose(new THREE.Vector3(t.x, top / 2, -t.y), q, new THREE.Vector3(0.6, top, 0.6));
      trunk.current?.setMatrixAt(i, m);
    });
    for (const im of [canopy.current, trunk.current]) {
      if (!im) continue;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
    }
  }, [trees]);
  return (
    <group>
      <instancedMesh ref={canopy} args={[undefined, undefined, trees.length]} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
      <instancedMesh ref={trunk} args={[undefined, undefined, trees.length]} castShadow>
        <cylinderGeometry args={[0.35, 0.5, 1, 5]} />
        <meshStandardMaterial color="#5A4636" roughness={1} />
      </instancedMesh>
    </group>
  );
}

function Piers({ piers }: { piers: THREE.Matrix4[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    piers.forEach((m, i) => {
      ref.current?.setMatrixAt(i, m);
    });
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
    }
  }, [piers]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, piers.length]} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#9C9A92" roughness={0.9} />
    </instancedMesh>
  );
}

/** Soft round falloff for the pools of lamplight on the road. */
function glowTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function fill(im: THREE.InstancedMesh | null, list: Instance[]) {
  if (!im) return;
  list.forEach((p, i) => {
    im.setMatrixAt(i, p.m);
    im.setColorAt(i, p.c);
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.computeBoundingSphere();
}

/**
 * Street life: power poles and wires, BTS viaduct, stalls, bus shelters, hoardings and traffic.
 * Cars read the simulated depth under them, so a flooded street shows its cars going under.
 */
function StreetLife({
  city,
  meta,
  depth,
  depthVersion,
  night,
}: Pick<CitySceneProps, 'city' | 'meta' | 'depth' | 'depthVersion'> & { night: boolean }) {
  const props = useMemo(() => buildProps(city, typeof window !== 'undefined' && window.innerWidth < 768), [city]);
  const boxes = useRef<THREE.InstancedMesh>(null);
  const poles = useRef<THREE.InstancedMesh>(null);
  const canopies = useRef<THREE.InstancedMesh>(null);
  const bodies = useRef<THREE.InstancedMesh>(null);
  const tops = useRef<THREE.InstancedMesh>(null);
  const lamps = useRef<THREE.InstancedMesh>(null);
  const pools = useRef<THREE.InstancedMesh>(null);
  const poolTex = useMemo(() => glowTexture(), []);
  useEffect(() => {
    const l = lamps.current;
    const p = pools.current;
    if (!l || !p) return;
    props.lamps.forEach((m, i) => {
      l.setMatrixAt(i, m);
    });
    const m = new THREE.Matrix4();
    const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    props.pools.forEach(([x, y], i) => {
      p.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0.4, -y), flat, new THREE.Vector3(16, 16, 1)));
    });
    for (const im of [l, p]) {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    }
  }, [props]);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const lastShadow = useRef(0);
  const wires = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(props.wires, 3));
    g.computeBoundingSphere();
    return g;
  }, [props]);
  useEffect(() => {
    fill(boxes.current, props.boxes);
    fill(poles.current, props.poles);
    fill(canopies.current, props.canopies);
    gl.shadowMap.needsUpdate = true;
    invalidate();
    return () => wires.dispose();
  }, [props, wires, gl, invalidate]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: depthVersion signals a new depth array
  useEffect(() => {
    const b = bodies.current;
    const t = tops.current;
    if (!b || !t) return;
    const mb = new THREE.Matrix4();
    const mt = new THREE.Matrix4();
    const c = new THREE.Color();
    props.vehicles.forEach((v, i) => {
      const topColor = vehicleMatrices(v, depthAt(meta, depth, v.x, v.y), mb, mt);
      b.setMatrixAt(i, mb);
      t.setMatrixAt(i, mt);
      b.setColorAt(i, v.color);
      t.setColorAt(i, c.set(topColor));
    });
    for (const im of [b, t]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
    }
    // Shadows are drawn on demand; refresh them at most twice a second while cars move.
    const now = performance.now();
    if (now - lastShadow.current > 500) {
      lastShadow.current = now;
      gl.shadowMap.needsUpdate = true;
    }
    invalidate();
  }, [props, meta, depth, depthVersion, gl, invalidate]);
  return (
    <group>
      <instancedMesh ref={boxes} args={[undefined, undefined, props.boxes.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={poles} args={[undefined, undefined, props.poles.length]} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 1, 6]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={canopies} args={[undefined, undefined, props.canopies.length]} castShadow>
        <coneGeometry args={[1, 1, 8]} />
        <meshStandardMaterial roughness={0.8} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={bodies} args={[undefined, undefined, props.vehicles.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.35} metalness={0.3} />
      </instancedMesh>
      <instancedMesh ref={tops} args={[undefined, undefined, props.vehicles.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.2} metalness={0.4} />
      </instancedMesh>
      <lineSegments geometry={wires}>
        <lineBasicMaterial color="#1E1E1C" transparent opacity={0.75} />
      </lineSegments>
      <instancedMesh ref={lamps} args={[undefined, undefined, props.lamps.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#E8E4DA" emissive="#FFC774" emissiveIntensity={night ? 6 : 0} />
      </instancedMesh>
      <instancedMesh ref={pools} args={[undefined, undefined, props.pools.length]} visible={night} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={poolTex}
          color="#FFB861"
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

function Ground({ city, trees = true, plain = false }: { city: CityData; trees?: boolean; plain?: boolean }) {
  const streets = useMemo(() => buildStreets(city), [city]);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => onPbrLoaded(invalidate), [invalidate]);
  const tex = useMemo(() => {
    const ground = groundTexture();
    ground.repeat.set(city.sizeM / 64, city.sizeM / 64);
    // Street UVs are world metres / 14 (asphalt) and / 10 (pavement); ground UVs span the whole place.
    return {
      ground,
      groundNormal: pbr('concrete', 'normal', city.sizeM / 3),
      groundRough: pbr('concrete', 'rough', city.sizeM / 3),
      asphalt: pbr('asphalt', 'color', 14 / 3.5),
      asphaltNormal: pbr('asphalt', 'normal', 14 / 3.5),
      asphaltRough: pbr('asphalt', 'rough', 14 / 3.5),
      pavement: grainTexture(13, false),
      pavementNormal: pbr('concrete', 'normal', 10 / 3),
    };
  }, [city.sizeM]);
  const green = useMemo(() => {
    const shapes = (city.green ?? [])
      .filter((g) => g.p.length >= 3)
      .map((g) => new THREE.Shape(g.p.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ShapeGeometry(shapes);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [city]);
  const ponds = useMemo(() => {
    const shapes = city.water
      .filter((w) => w.p)
      .map((w) => new THREE.Shape((w.p as Pt[]).map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ShapeGeometry(shapes);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [city]);
  // A new key builds a new material: three only recompiles a shader when maps come or go that way.
  const k = plain ? 'plain' : 'full';
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[city.sizeM, city.sizeM]} />
        <meshStandardMaterial
          key={k}
          color="#FFFFFF"
          map={tex.ground}
          normalMap={plain ? null : tex.groundNormal}
          normalScale={[0.6, 0.6]}
          roughnessMap={plain ? null : tex.groundRough}
          roughness={1}
        />
      </mesh>
      <mesh geometry={green} position-y={0.05} receiveShadow>
        <meshStandardMaterial color="#4F7A3F" roughness={1} />
      </mesh>
      <mesh geometry={streets.pavement} receiveShadow>
        <meshStandardMaterial
          key={k}
          color="#A9A49A"
          map={tex.pavement}
          normalMap={plain ? null : tex.pavementNormal}
          roughness={0.95}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={streets.canals}>
        <meshStandardMaterial color="#3D6B66" roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={ponds} position-y={0.14} receiveShadow>
        <meshStandardMaterial color="#3D6B66" roughness={0.35} />
      </mesh>
      <mesh geometry={streets.asphalt} receiveShadow>
        <meshStandardMaterial
          key={k}
          color="#FFFFFF"
          map={tex.asphalt}
          normalMap={plain ? null : tex.asphaltNormal}
          roughnessMap={plain ? null : tex.asphaltRough}
          roughness={1}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={streets.deck} castShadow receiveShadow>
        <meshStandardMaterial color="#B3B0A6" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={streets.white} receiveShadow>
        <meshStandardMaterial color="#EDEBE4" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={streets.yellow} receiveShadow>
        <meshStandardMaterial color="#E9B43C" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <Piers piers={streets.piers} />
      {trees && <Trees city={city} />}
    </group>
  );
}

const SUN_HERO: [number, number, number] = [-700, 750, 550];
const SUN_EXPLORE: [number, number, number] = [650, 800, 450];

type WaterProps = Pick<CitySceneProps, 'meta' | 'depth' | 'depthVersion' | 'rain' | 'reducedMotion'> & {
  hero: boolean;
  night: boolean;
};

/** Flood water: legend colour per depth, with ripples, sky reflection, sun glint and rain rings. */
function Water({ meta, depth, depthVersion, rain, reducedMotion, hero, night }: WaterProps) {
  const tex = useMemo(() => {
    const t = new THREE.DataTexture(new Uint8Array(meta.width * meta.height * 4), meta.width, meta.height);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [meta]);
  const material = useMemo(
    () => waterMaterial(tex, new THREE.Vector3(...(hero ? SUN_HERO : SUN_EXPLORE))),
    [tex, hero],
  );
  useEffect(() => () => material.dispose(), [material]);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    // At night the water mirrors a dark sky and the moon instead of the overcast day.
    const u = material.uniforms;
    (u.uSkyLow as THREE.IUniform<THREE.Color>).value.set(night ? '#14232A' : '#6F8A90');
    (u.uSkyHigh as THREE.IUniform<THREE.Color>).value.set(night ? '#24363E' : '#A9BEC1');
    (u.uSunColor as THREE.IUniform<THREE.Color>).value.set(night ? '#9DB2D6' : '#FFE6C4');
    (u.uNight as THREE.IUniform<number>).value = night ? 1 : 0;
    invalidate();
  }, [material, night, invalidate]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: depthVersion signals a new depth array
  useEffect(() => {
    const data = tex.image.data as Uint8Array;
    const c = new THREE.Color();
    // Dry cells keep the shallowest colour so the soft edge fades out in water colour, not black.
    const dry = new THREE.Color(depthColor(3) ?? '#CFE3F3');
    for (let i = 0; i < depth.length; i++) {
      const m = depth[i] as number;
      const hex = m * 100 >= 3 ? depthColor(m * 100) : null;
      if (hex) c.set(hex);
      else c.copy(dry);
      data[i * 4] = Math.round(c.r * 255);
      data[i * 4 + 1] = Math.round(c.g * 255);
      data[i * 4 + 2] = Math.round(c.b * 255);
      data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, m) / 2) * 255);
    }
    tex.needsUpdate = true;
    invalidate();
  }, [tex, depth, depthVersion, invalidate]);
  useFrame((_, dt) => {
    const u = material.uniforms;
    (u.uRain as THREE.IUniform<number>).value = reducedMotion ? 0 : rain;
    if (!reducedMotion) (u.uTime as THREE.IUniform<number>).value += Math.min(dt, 0.1);
  });
  const w = meta.width * meta.cellSize;
  const h = meta.height * meta.cellSize;
  return (
    <mesh
      rotation-x={-Math.PI / 2}
      position={[meta.origin[0] + w / 2, 0.6, -(meta.origin[1] + h / 2)]}
      material={material}
      renderOrder={1}
    >
      <planeGeometry args={[w, h]} />
    </mesh>
  );
}

function Barrier({ line }: { line: Pt[] }) {
  const meshes = [];
  for (let i = 1; i < line.length; i++) {
    const a = toV(line[i - 1] as Pt);
    const b = toV(line[i] as Pt);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    const ang = Math.atan2(-(b.z - a.z), b.x - a.x);
    meshes.push(
      <mesh key={i} position={[mid.x, 2, mid.z]} rotation-y={ang}>
        <boxGeometry args={[len, 4, 3]} />
        <meshStandardMaterial color="#C8432B" emissive="#C8432B" emissiveIntensity={0.35} />
      </mesh>,
    );
  }
  return <group>{meshes}</group>;
}

const TOOL_BADGE: Record<FloodTool['kind'], { text: string; bg: string }> = {
  sandbag: { text: 'กระสอบทราย', bg: '#B59B6A' },
  pump: { text: 'เครื่องสูบน้ำ', bg: '#E9B43C' },
  clog: { text: 'ท่ออุดตัน', bg: '#C8432B' },
};

/** Sandbag blocks, pumps and clogged-drain areas placed by the user. */
function ToolMarkers({ tools }: { tools: FloodTool[] }) {
  return (
    <group>
      {tools.map((t, i) => {
        const v = toV([t.x, t.y]);
        const badge = TOOL_BADGE[t.kind];
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: tools are only appended or removed as a whole list
          <group key={i} position={[v.x, 0, v.z]}>
            {t.kind === 'sandbag' && (
              <mesh position-y={0.9} castShadow>
                <boxGeometry args={[28, 1.8, 28]} />
                <meshStandardMaterial color="#B59B6A" roughness={1} />
              </mesh>
            )}
            {t.kind === 'pump' && (
              <mesh position-y={1.6} castShadow>
                <boxGeometry args={[6, 3.2, 4]} />
                <meshStandardMaterial color="#E9B43C" roughness={0.6} />
              </mesh>
            )}
            {t.kind === 'clog' && (
              <mesh rotation-x={-Math.PI / 2} position-y={0.9} renderOrder={2}>
                <ringGeometry args={[56, 60, 48]} />
                <meshBasicMaterial color="#C8432B" transparent opacity={0.85} depthWrite={false} />
              </mesh>
            )}
            <Html position={[0, 14, 0]} center pointerEvents="none" zIndexRange={[4, 0]}>
              <span
                className="pointer-events-none whitespace-nowrap rounded-full px-2 py-0.5 font-semibold text-[#1A1206] text-[12px]"
                style={{ background: badge.bg }}
              >
                {badge.text}
              </span>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

/** The probe pin and the walk to safety from it. */
function ProbeMarker({ probe, route }: { probe: { x: number; y: number; cm: number }; route?: Pt[] | null }) {
  const v = toV([probe.x, probe.y]);
  const pts = useMemo(() => (route && route.length > 1 ? route.map((p) => toV(p, 2.5)) : null), [route]);
  const endV = pts?.[pts.length - 1];
  return (
    <group>
      {pts && <Line points={pts} color="#3BD16F" lineWidth={5} />}
      {endV && (
        <mesh position={[endV.x, 3, endV.z]}>
          <cylinderGeometry args={[6, 6, 2, 24]} />
          <meshBasicMaterial color="#3BD16F" />
        </mesh>
      )}
      <Html position={[v.x, 40, v.z]} center pointerEvents="none" zIndexRange={[6, 0]}>
        <div className="pointer-events-none flex flex-col items-center">
          <span className="whitespace-nowrap rounded-full bg-[#4B8CC4] px-3 py-1 font-bold text-sm text-white">
            <span className="font-mono">{Math.round(probe.cm)}</span> ซม.
          </span>
          <span className="h-9 w-0.5 bg-[#4B8CC4]" />
          <span className="size-2.5 rounded-full bg-[#4B8CC4]" />
        </div>
      </Html>
    </group>
  );
}

function Rain({ intensity, size }: { intensity: number; size: number }) {
  const COUNT = 2400;
  const ref = useRef<THREE.LineSegments>(null);
  const geo = useMemo(() => {
    const pos = new Float32Array(COUNT * 6);
    for (let i = 0; i < COUNT; i++) {
      const x = (Math.random() - 0.5) * size;
      const z = (Math.random() - 0.5) * size;
      const y = Math.random() * 500;
      pos.set([x, y, z, x + 2, y + 18, z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, [size]);
  useFrame((_, dt) => {
    const attr = geo.getAttribute('position') as THREE.BufferAttribute;
    const a = attr.array as Float32Array;
    const fall = Math.min(dt, 0.05) * 420;
    for (let i = 0; i < COUNT; i++) {
      const o = i * 6;
      let y = (a[o + 1] as number) - fall;
      if (y < 0) y += 500;
      a[o + 1] = y;
      a[o + 4] = y + 18;
    }
    attr.needsUpdate = true;
    geo.setDrawRange(0, Math.round(COUNT * intensity) * 2);
  });
  return (
    <lineSegments ref={ref} geometry={geo}>
      <lineBasicMaterial color="#CDE6FA" transparent opacity={0.4} />
    </lineSegments>
  );
}

/** Aim at the low spot; back off on narrow (portrait) screens so the flood stays in view. */
function CameraRig({ target }: { target: THREE.Vector3 }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const k = aspect < 1 ? 1.7 : aspect < 1.4 ? 1.25 : 1;
    const t = new THREE.Vector3(target.x * 0.6, 0, target.z * 0.6);
    camera.position.set(t.x + 520 * k, 640 * k, t.z + 740 * k);
    controls?.target.copy(t);
    controls?.update();
    invalidate();
  }, [camera, controls, aspect, target.x, target.z, invalidate]);
  return null;
}

/**
 * Homepage framing: a slow orbit around the low spot, with the projection shifted so the
 * city sits right of the headline on wide screens and below it on narrow ones.
 */
function HeroRig({ target, reducedMotion }: { target: THREE.Vector3; reducedMotion: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  const angle = useRef(0.62);
  const narrow = width / Math.max(1, height) < 1;
  useEffect(() => {
    // Narrow: the hero text fills the top, so put the low spot ~120px above the bottom edge.
    if (narrow) camera.setViewOffset(width, height, 0, -(height / 2 - 120), width, height);
    else camera.setViewOffset(width, height, -width * 0.17, -height * 0.03, width, height);
    return () => camera.clearViewOffset();
  }, [camera, width, height, narrow]);
  useFrame((_, dt) => {
    if (!reducedMotion) angle.current += Math.min(dt, 0.1) * 0.03;
    const r = narrow ? 1000 : 950;
    const y = narrow ? 720 : 620;
    camera.position.set(target.x + Math.sin(angle.current) * r, y, target.z + Math.cos(angle.current) * r);
    camera.lookAt(target);
  });
  return null;
}

function Zoom({ zoomRef }: { zoomRef: NonNullable<CitySceneProps['zoomRef']> }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    zoomRef.current = (dir) => {
      const target = controls?.target ?? new THREE.Vector3();
      const offset = camera.position
        .clone()
        .sub(target)
        .multiplyScalar(dir > 0 ? 0.8 : 1.25);
      if (offset.length() < 120 || offset.length() > 2200) return;
      camera.position.copy(target).add(offset);
      controls?.update();
      invalidate();
    };
    return () => {
      zoomRef.current = null;
    };
  }, [camera, controls, invalidate, zoomRef]);
  return null;
}

/**
 * Image-based light made in code (no HDRI download): an overcast bright dome, a warm patch on the
 * sun's side and a darker street-level band. Rendered once into a small cube map, it gives glass
 * and metal something to reflect and lifts the faces the sun misses.
 */
function Sky({ hero, night }: { hero: boolean; night: boolean }) {
  const sunSide = hero ? -1 : 1;
  return (
    <Environment resolution={128} frames={1} environmentIntensity={night ? 0.12 : 0.55}>
      <color attach="background" args={['#3B4A4A']} />
      <Lightformer
        form="circle"
        intensity={1.6}
        color="#E9F0F2"
        position={[0, 60, 0]}
        rotation-x={Math.PI / 2}
        scale={90}
      />
      <Lightformer
        form="rect"
        intensity={2.4}
        color="#FFD9A8"
        position={[sunSide * 50, 25, 30]}
        scale={[40, 18, 1]}
        target={[0, 0, 0]}
      />
      <Lightformer
        form="ring"
        intensity={0.6}
        color="#9FB3B5"
        position={[0, 6, 0]}
        rotation-x={Math.PI / 2}
        scale={120}
      />
    </Environment>
  );
}

/**
 * Ambient occlusion: darkens the creases between buildings, where walls meet the ground and under
 * the expressway, so the city sits on the ground instead of floating. Desktop only; phones skip it.
 * The composer takes over tone mapping, so ACES is re-applied as the last pass.
 */
/** AO on capable screens; bloom at night so lamps, windows and signs halo a little. */
function Effects({ ao, bloom }: { ao: boolean; bloom: boolean }) {
  if (!ao && !bloom) return null;
  const fx = [];
  if (ao)
    fx.push(<N8AO key="ao" aoRadius={10} distanceFalloff={1.5} intensity={2.2} quality="medium" color="#1A1612" />);
  if (bloom)
    fx.push(<Bloom key="bloom" intensity={0.8} luminanceThreshold={0.7} luminanceSmoothing={0.25} mipmapBlur />);
  fx.push(<ToneMapping key="tone" mode={ToneMappingMode.ACES_FILMIC} />);
  return <EffectComposer multisampling={4}>{fx}</EffectComposer>;
}

/** Landmark names fade in as the camera comes within ~750 m, so the overview stays uncluttered. */
function Landmarks({ city }: { city: CityData }) {
  const items = useMemo(() => city.landmarks ?? [], [city]);
  const els = useRef<(HTMLDivElement | null)[]>([]);
  const at = useMemo(() => items.map((l) => toV([l.x, l.y], l.h + 6)), [items]);
  useFrame(({ camera }) => {
    for (let i = 0; i < at.length; i++) {
      const el = els.current[i];
      const p = at[i];
      if (!el || !p) continue;
      const show = camera.position.distanceTo(p) < 750;
      const v = show ? '1' : '0';
      if (el.style.opacity !== v) el.style.opacity = v;
    }
  });
  return (
    <>
      {items.map((l, i) => (
        <Html key={l.n} position={at[i]} center pointerEvents="none" zIndexRange={[4, 0]}>
          <div
            ref={(el) => {
              els.current[i] = el;
            }}
            className="pointer-events-none flex flex-col items-center opacity-0 transition-opacity duration-300 motion-reduce:transition-none"
          >
            <span className="max-w-48 truncate whitespace-nowrap rounded-md bg-[rgba(14,22,21,0.82)] px-2 py-1 text-[13px] text-white leading-tight">
              {l.n}
            </span>
            <span className="h-3 w-px bg-white/70" />
          </div>
        </Html>
      ))}
    </>
  );
}

/**
 * Afternoon sun with a shadow map over the whole place. The city never moves, so the shadow map is
 * rendered once (and again when textures arrive) instead of every frame, which keeps rain smooth.
 */
function Sun({ size, hero, night, mapSize }: { size: number; hero: boolean; night: boolean; mapSize: number }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const l = light.current;
    if (!l) return;
    // A new tier may change the map size: drop the old map so three allocates one at the new size.
    if (mapSize > 0) l.shadow.mapSize.set(mapSize, mapSize);
    l.shadow.map?.dispose();
    l.shadow.map = null;
    const half = size * 0.6;
    const cam = l.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.near = 100;
    cam.far = 3000;
    cam.updateProjectionMatrix();
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.6;
    gl.shadowMap.autoUpdate = false;
    const redraw = () => {
      gl.shadowMap.needsUpdate = true;
      invalidate();
    };
    redraw();
    return onPbrLoaded(redraw);
  }, [size, gl, invalidate, mapSize]);
  return (
    <directionalLight
      ref={light}
      position={hero ? SUN_HERO : SUN_EXPLORE}
      intensity={night ? 0.35 : hero ? 2.4 : 2.2}
      color={night ? '#9DB2D6' : '#FFE6C4'}
      castShadow={mapSize > 0}
    />
  );
}

export default function CityScene(props: CitySceneProps) {
  const { city, meta, depth, depthVersion, barrier, rain, peakCm, reducedMotion, zoomRef } = props;
  const { variant = 'explore', label = 'น้ำลึกสุด', night = false, onPick, cursor, probe, tools, route } = props;
  const { quality: pref = 'auto' } = props;
  // A click, not the end of a drag to turn the camera.
  const pick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (!onPick || e.delta > 6) return;
      e.stopPropagation();
      onPick(e.point.x, -e.point.z);
    },
    [onPick],
  );
  const hero = variant === 'hero';
  // `?perf=1`: the performance lab overrides the tiers with its own switches and keeps drawing.
  const [perf] = useState(() => (!hero && perfEnabled() ? new PerfStore() : null));
  const [pf, setPf] = useState<PerfFlags>(fullFlags);
  const animating = perf ? true : (rain > 0 || hero) && !reducedMotion;
  const [step, setStep] = useState(AUTO_START);
  const rung = LADDER[step] ?? { tier: 'medium' as const, dpr: 1 };
  const quality = pref === 'auto' ? rung.tier : pref;
  useEffect(() => liveQuality.set({ tier: quality }), [quality]);
  // Stop drawing while the scene is scrolled out of view: rain would keep the GPU busy for nothing
  // and make scrolling the rest of the page stutter.
  const canvasEl = useRef<HTMLCanvasElement>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = canvasEl.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setInView(!!e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const tier: Tier = perf
    ? {
        dpr: pf.dpr,
        ao: pf.effects,
        shadow: pf.shadows ? 4096 : 0,
        details: pf.details,
        trees: pf.trees,
        streetLife: pf.streetLife,
        plainGround: false,
        bloom: pf.effects,
      }
    : TIERS[quality];
  // Never more pixels than the screen has; fewer on the low tiers.
  const [screenDpr] = useState(() => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1));
  const dpr = perf ? tier.dpr : Math.min(screenDpr, pref === 'auto' ? rung.dpr : tier.dpr);
  const bg = night ? NIGHT_SKY : SKY;
  const low = toV([city.lowSpot.x, city.lowSpot.y]);

  return (
    <>
      {perf && <PerfPanel flags={pf} onFlags={setPf} store={perf} />}
      <Canvas
        ref={canvasEl}
        frameloop={!inView ? 'never' : animating ? 'always' : 'demand'}
        dpr={dpr}
        camera={{ position: [620, 760, 880], fov: 40, near: 5, far: 6000 }}
        gl={{ antialias: true }}
        shadows="soft"
        aria-hidden="true"
        style={hero ? { pointerEvents: 'none' } : cursor ? { cursor } : undefined}
      >
        <color attach="background" args={[bg]} />
        {/* Heavier rain = thicker haze: the far edge of the city fades sooner. */}
        <fog attach="fog" args={hero ? [bg, 1500, 3400] : [bg, 1500 - rain * 500, 3300 - rain * 900]} />
        <Sky hero={hero} night={night} />
        <hemisphereLight
          args={
            night ? ['#33465E', '#0A1214', 0.35] : hero ? ['#FFF3E2', '#1B2C29', 0.9] : ['#E6F1EC', '#0E1F1D', 0.85]
          }
        />
        <Sun size={city.sizeM} hero={hero} night={night} mapSize={tier.shadow} />
        <Effects ao={tier.ao && !hero} bloom={night && tier.bloom} />
        {perf && <PerfMeter store={perf} />}
        {!perf && <AutoQuality step={step} onStep={setStep} adjust={pref === 'auto'} />}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: a three.js group, not a DOM element */}
        <group onClick={onPick ? pick : undefined}>
          <Ground city={city} trees={tier.trees} plain={tier.plainGround} />
          {(!perf || pf.buildings) && (
            <Buildings city={city} hero={hero} night={night} details={tier.details && !hero} />
          )}
          {(!perf || pf.water) && (
            <Water
              meta={meta}
              depth={depth}
              depthVersion={depthVersion}
              rain={rain}
              reducedMotion={reducedMotion}
              hero={hero}
              night={night}
            />
          )}
        </group>
        {tier.streetLife && (
          <StreetLife city={city} meta={meta} depth={depth} depthVersion={depthVersion} night={night} />
        )}
        {barrier && <Barrier line={city.barrier} />}
        {tools && tools.length > 0 && <ToolMarkers tools={tools} />}
        {probe && <ProbeMarker probe={probe} route={route} />}
        {animating && rain > 0 && (!perf || pf.rain) && <Rain intensity={rain} size={city.sizeM} />}
        {!hero && (!perf || pf.landmarks) && <Landmarks city={city} />}
        <Html position={[low.x, 70, low.z]} center pointerEvents="none" zIndexRange={[5, 0]}>
          <div className="pointer-events-none flex flex-col items-center">
            <span
              className={`whitespace-nowrap rounded-full bg-accent font-bold text-[#1A1206] ${hero ? 'px-3 py-1.5 text-sm' : 'px-4 py-2 text-base'}`}
            >
              {label} <span className="font-mono">{peakCm}</span> ซม.
            </span>
            <span className={`w-0.5 bg-accent ${hero ? 'h-10' : 'h-14'}`} />
            <span className="size-3 rounded-full bg-accent outline-[5px] outline-[rgba(232,155,45,0.3)] outline-solid" />
          </div>
        </Html>
        {hero ? (
          <HeroRig target={low} reducedMotion={reducedMotion} />
        ) : (
          <>
            <OrbitControls
              makeDefault
              enableDamping
              minDistance={120}
              maxDistance={2200}
              minPolarAngle={0.35}
              maxPolarAngle={1.25}
              screenSpacePanning={false}
            />
            {zoomRef && <Zoom zoomRef={zoomRef} />}
            <CameraRig target={low} />
          </>
        )}
      </Canvas>
    </>
  );
}
