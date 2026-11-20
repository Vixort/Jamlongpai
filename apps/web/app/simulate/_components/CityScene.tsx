'use client';

import { depthColor } from '@jamlongpai/ui';
import { Html, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { CityData, TerrainMeta } from '../_lib/model';
import { buildBuildings, buildingMaterials } from './buildings';
import { buildStreets, buildTrees, grainTexture } from './streets';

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
}

// City x (east) → three x, city y (north) → three -z.
const toV = ([x, y]: Pt, h = 0) => new THREE.Vector3(x, h, -y);

const SKY = '#0E1F1D';

function Buildings({ city, hero }: { city: CityData; hero: boolean }) {
  const built = useMemo(() => buildBuildings(city), [city]);
  const materials = useMemo(() => buildingMaterials(hero ? 0.6 : 0.4), [hero]);
  const clutter = useRef<THREE.InstancedMesh>(null);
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
      <mesh geometry={built.geometry} material={materials} />
      <instancedMesh ref={clutter} args={[undefined, undefined, built.clutter.length]}>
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
      <instancedMesh ref={canopy} args={[undefined, undefined, trees.length]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
      <instancedMesh ref={trunk} args={[undefined, undefined, trees.length]}>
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
    <instancedMesh ref={ref} args={[undefined, undefined, piers.length]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#9C9A92" roughness={0.9} />
    </instancedMesh>
  );
}

function Ground({ city }: { city: CityData }) {
  const streets = useMemo(() => buildStreets(city), [city]);
  const tex = useMemo(() => {
    const ground = grainTexture(5, true);
    ground.repeat.set(city.sizeM / 16, city.sizeM / 16);
    return { ground, asphalt: grainTexture(9, true), pavement: grainTexture(13, false) };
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
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[city.sizeM, city.sizeM]} />
        <meshStandardMaterial color="#6A6E68" map={tex.ground} roughness={1} />
      </mesh>
      <mesh geometry={green} position-y={0.05}>
        <meshStandardMaterial color="#4F7A3F" roughness={1} />
      </mesh>
      <mesh geometry={streets.pavement}>
        <meshStandardMaterial color="#A9A49A" map={tex.pavement} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={streets.canals}>
        <meshStandardMaterial color="#3D6B66" roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={ponds} position-y={0.14}>
        <meshStandardMaterial color="#3D6B66" roughness={0.35} />
      </mesh>
      <mesh geometry={streets.asphalt}>
        <meshStandardMaterial color="#4C4F53" map={tex.asphalt} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={streets.deck}>
        <meshStandardMaterial color="#B3B0A6" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={streets.white}>
        <meshStandardMaterial color="#EDEBE4" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={streets.yellow}>
        <meshStandardMaterial color="#E9B43C" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <Piers piers={streets.piers} />
      <Trees city={city} />
    </group>
  );
}

function Water({ meta, depth, depthVersion }: Pick<CitySceneProps, 'meta' | 'depth' | 'depthVersion'>) {
  const tex = useMemo(() => {
    const t = new THREE.DataTexture(new Uint8Array(meta.width * meta.height * 4), meta.width, meta.height);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [meta]);
  const invalidate = useThree((s) => s.invalidate);
  // biome-ignore lint/correctness/useExhaustiveDependencies: depthVersion signals a new depth array
  useEffect(() => {
    const data = tex.image.data as Uint8Array;
    const c = new THREE.Color();
    for (let i = 0; i < depth.length; i++) {
      const cm = (depth[i] as number) * 100;
      const hex = cm >= 3 ? (depthColor(cm) ?? '#CFE3F3') : null;
      if (!hex) {
        data[i * 4 + 3] = 0;
        continue;
      }
      c.set(hex);
      data[i * 4] = Math.round(c.r * 255);
      data[i * 4 + 1] = Math.round(c.g * 255);
      data[i * 4 + 2] = Math.round(c.b * 255);
      data[i * 4 + 3] = Math.round(Math.min(0.85, 0.45 + cm / 200) * 255);
    }
    tex.needsUpdate = true;
    invalidate();
  }, [tex, depth, depthVersion, invalidate]);
  const w = meta.width * meta.cellSize;
  const h = meta.height * meta.cellSize;
  return (
    <mesh rotation-x={-Math.PI / 2} position={[meta.origin[0] + w / 2, 0.6, -(meta.origin[1] + h / 2)]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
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
      if (offset.length() < 250 || offset.length() > 2200) return;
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

export default function CityScene(props: CitySceneProps) {
  const { city, meta, depth, depthVersion, barrier, rain, peakCm, reducedMotion, zoomRef } = props;
  const { variant = 'explore', label = 'น้ำลึกสุด' } = props;
  const hero = variant === 'hero';
  const animating = (rain > 0 || hero) && !reducedMotion;
  const low = toV([city.lowSpot.x, city.lowSpot.y]);

  return (
    <Canvas
      frameloop={animating ? 'always' : 'demand'}
      dpr={[1, 1.5]}
      camera={{ position: [620, 760, 880], fov: 40, near: 10, far: 6000 }}
      gl={{ antialias: true }}
      aria-hidden="true"
      style={hero ? { pointerEvents: 'none' } : undefined}
    >
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={hero ? [SKY, 1500, 3400] : [SKY, 1600, 3200]} />
      {hero ? (
        <>
          <hemisphereLight args={['#FFF3E2', '#1B2C29', 1.15]} />
          <directionalLight position={[-500, 800, 400]} intensity={2} color="#FFE3BD" />
        </>
      ) : (
        <>
          <hemisphereLight args={['#E6F1EC', '#0E1F1D', 1.1]} />
          <directionalLight position={[400, 900, 300]} intensity={1.6} />
        </>
      )}
      <Ground city={city} />
      <Buildings city={city} hero={hero} />
      <Water meta={meta} depth={depth} depthVersion={depthVersion} />
      {barrier && <Barrier line={city.barrier} />}
      {animating && rain > 0 && <Rain intensity={rain} size={city.sizeM} />}
      <Html position={[low.x, 70, low.z]} center zIndexRange={[5, 0]}>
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
            minDistance={250}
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
  );
}
