import * as THREE from 'three';
import {
  anchor,
  arrowBoard,
  banana,
  boatModel,
  bunting,
  buoy,
  chedi,
  cloud,
  dike,
  FLAT_ROOF_Y,
  flatHouse,
  grandma,
  type HousePal,
  hyacinth,
  junk,
  kitMat,
  lanterns,
  laundry,
  lifeRing,
  merge,
  palm,
  part,
  pole,
  ramp,
  riceTuft,
  roundTree,
  sampan,
  scarecrow,
  shophouse,
  skyDome,
  stall,
  stiltHouse,
  sunkenCar,
  templeHall,
  umbrella,
  weir,
  windmillBlades,
  windmillTower,
} from './models3d';
import { PAL, PIXELS, type PixelKind } from './pixels';
import { F_BOOST, F_NITRO, F_PROP, F_SHIELD, F_STUN, type View } from './protocol';
import { angleDiff, TEAM_COLORS } from './sim';
import { at, halfAt, rng, STEP_M, type Track } from './track';

/**
 * The low-poly 3D course, drawn the same on the big screen and on every phone: a flooded Thai
 * village under a big sky, a lane roped off with buoys, stilt houses, shophouses and temples in the
 * water, power poles with sagging wires, grandmas waving from flat roofs, item boxes, ramps, junk
 * and the rescue boats. Models come from the kit in models3d.ts: vertex colours, no textures but
 * the pixel-art boxes and the signs, everything repeated is instanced and the one-offs are merged
 * into a single mesh, so a mid-range phone keeps up.
 */

export type Cam =
  | { k: 'chase'; team: number; far?: boolean }
  | { k: 'side'; team: number; side: -1 | 1 }
  | { k: 'over'; teams: number[] }
  | { k: 'orbit'; x: number; z: number };

const C = {
  sea: '#4d8b8f',
  lane: '#68a6a4',
  skyTop: '#5fa9dc',
};

const STILT: HousePal[] = [
  { wall: '#a8744a', roof: '#9e2a17', trim: '#4a2f1c' },
  { wall: '#c9925e', roof: '#6b4a2e', trim: '#3a2a1e' },
  { wall: '#8c5a3a', roof: '#2f6a9e', trim: '#2a1d14' },
];
const SHOP: HousePal[] = [
  { wall: '#e9d8b4', roof: '#c8432b', trim: '#cfc4a8' },
  { wall: '#cfe0d8', roof: '#2f6fb0', trim: '#b4c4bc' },
  { wall: '#f0c9b0', roof: '#3f8a4a', trim: '#d4ad96' },
];
const FLAT: HousePal[] = [
  { wall: '#d8d2c4', roof: '#e8e2d4', trim: '#9aa0a6' },
  { wall: '#e3cfa8', roof: '#f4ecd8', trim: '#a8a090' },
  { wall: '#c7d3d8', roof: '#eef2f4', trim: '#8e979c' },
];
/** For a temple, `wall` is the colour of the upper roof tier. */
const TEMPLE: HousePal[] = [
  { wall: '#3f7a4a', roof: '#b8322a', trim: '#e0b13a' },
  { wall: '#d9772b', roof: '#b8322a', trim: '#e0b13a' },
];
const STALL: HousePal[] = ['#d8432b', '#2f7fd0', '#3fa34d', '#e89b2d'].map((roof) => ({ wall: '', roof, trim: '' }));
const CAR_COLORS = ['#c8432b', '#f4f4f4', '#2f6fb0', '#e8c547', '#5b636b', '#3f8a4a'];
const UMBRELLA_COLORS = ['#d8432b', '#2f7fd0', '#f6d14a', '#3fa34d'];

const mat = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

export function pixelCanvas(kind: PixelKind, px = 1) {
  const map = PIXELS[kind];
  const cv = document.createElement('canvas');
  cv.width = 12 * px;
  cv.height = 12 * px;
  const c = cv.getContext('2d');
  if (c)
    map.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = PAL[row[x] ?? '.'];
        if (!col) continue;
        c.fillStyle = col;
        c.fillRect(x * px, y * px, px, px);
      }
    });
  return cv;
}
function pixelTex(kind: PixelKind) {
  const t = new THREE.CanvasTexture(pixelCanvas(kind));
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function bannerTex(text: string, bg: string, fg: string) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const c = cv.getContext('2d');
  if (c) {
    c.fillStyle = bg;
    c.fillRect(0, 0, 512, 128);
    c.strokeStyle = fg;
    c.lineWidth = 8;
    c.strokeRect(10, 10, 492, 108);
    c.fillStyle = fg;
    c.font = 'bold 64px Anuphan, "IBM Plex Sans Thai Looped", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 256, 68);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Chevrons on a clear background, for the boost pads; repeats along v and scrolls forward. */
function chevronTex() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const c = cv.getContext('2d');
  if (c) {
    c.strokeStyle = '#ffd23f';
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.beginPath();
    // Points to the top of the canvas (v = 1), which the pad turns forward.
    c.moveTo(10, 50);
    c.lineTo(32, 22);
    c.lineTo(54, 50);
    c.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** White streaks on clear water, for the fast currents. */
function streakTex() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 128;
  const c = cv.getContext('2d');
  if (c) {
    const r = rng(5);
    for (let i = 0; i < 14; i++) {
      c.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`;
      const x = r() * 60;
      const y = r() * 128;
      const w = 2 + r() * 3;
      const h = 18 + r() * 30;
      c.fillRect(x, y, w, h);
      c.fillRect(x, y - 128, w, h);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}
function checkerTex() {
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 2;
  const c = cv.getContext('2d');
  if (c)
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < 2; y++) {
        c.fillStyle = (x + y) % 2 ? '#1d1b18' : '#ffffff';
        c.fillRect(x, y, 1, 1);
      }
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface BoatObj {
  g: THREE.Group;
  body: THREE.Group;
  sparks: THREE.Mesh[];
  flame: THREE.Mesh;
  shield: THREE.Mesh;
  prop: THREE.Group;
  wake: THREE.Mesh;
  shadow: THREE.Mesh;
  sirens: THREE.Mesh[];
  seats: THREE.Vector3[];
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpE = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
const SPARK = ['#8fd3f4', '#e89b2d', '#b77bff'];
const SIREN_ON: [string, string] = ['#ff3b30', '#2f7bff'];
const SIREN_OFF: [string, string] = ['#5a1a16', '#16285a'];

/** Instances of one model, collected while building and turned into one InstancedMesh. */
class Batch {
  readonly mats: THREE.Matrix4[] = [];
  readonly cols: THREE.Color[] = [];
  add(x: number, y: number, z: number, rot: number, s = 1, sy = s, color?: string) {
    tmpQ.setFromAxisAngle(UP, rot);
    this.mats.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), tmpQ.clone(), new THREE.Vector3(s, sy, s)));
    if (color) this.cols.push(new THREE.Color(color));
  }
  build(scene: THREE.Scene, geo: THREE.BufferGeometry, material: THREE.Material) {
    if (!this.mats.length) {
      geo.dispose();
      return null;
    }
    const m = new THREE.InstancedMesh(geo, material, this.mats.length);
    this.mats.forEach((x, i) => {
      m.setMatrixAt(i, x);
    });
    this.cols.forEach((c, i) => {
      m.setColorAt(i, c);
    });
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }
}

export class World {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  private boats: BoatObj[] = [];
  private grannies: [THREE.InstancedMesh, THREE.InstancedMesh];
  private boxes: THREE.InstancedMesh;
  private glow: THREE.InstancedMesh;
  private rings: THREE.Mesh[] = [];
  private ringGeo: [THREE.BufferGeometry, THREE.BufferGeometry];
  private ropes: THREE.Line[] = [];
  private waves: THREE.Mesh[] = [];
  private anchors: THREE.Mesh[] = [];
  private sky: THREE.Group;
  private clouds: THREE.InstancedMesh | null = null;
  private uTime = { value: 0 };
  private view: View | null = null;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private time = 0;
  private fov: number;
  private orbitA = 0;
  /** The one-off static pieces (ramps, gates, bridges, poles…), merged into one mesh at the end. */
  private statics: THREE.BufferGeometry[] = [];
  private kit = kitMat();
  /** Textures that scroll every frame: [texture, speed in repeats per second]. */
  private flows: [THREE.Texture, number][] = [];
  private blades: THREE.Mesh[] = [];
  private camH = 0;
  private camRoll = 0;
  private shake = 0;
  private lastY = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly track: Track,
    readonly teams: number,
    readonly phone: boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.25 : 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const map = track.map;
    this.scene.background = new THREE.Color(map.fog);
    this.scene.fog = new THREE.Fog(map.fog, phone ? 60 : 100, phone ? 200 : 400);
    this.fov = phone ? 68 : 55;
    const far = phone ? 230 : 440;
    this.camera = new THREE.PerspectiveCamera(this.fov, 16 / 9, 0.3, far);

    // Key from the afternoon sun, a sky/water fill, and a cool rim from behind.
    this.scene.add(new THREE.HemisphereLight('#eaf6ff', '#36606a', 1.5));
    const sun = new THREE.DirectionalLight('#fff0d6', 2.0);
    sun.position.set(-40, 80, -30);
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight('#bfe2ff', 0.6);
    rim.position.set(30, 25, 60);
    this.scene.add(rim);

    // Sky dome, mountains and clouds, all following the camera.
    this.sky = new THREE.Group();
    const r = rng(77);
    const dome = new THREE.Mesh(
      skyDome(far - 25, C.skyTop, map.fog, r),
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false }),
    );
    dome.renderOrder = -1;
    this.sky.add(dome);
    const nClouds = phone ? 10 : 22;
    this.clouds = new THREE.InstancedMesh(
      cloud(),
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
      nClouds,
    );
    for (let i = 0; i < nClouds; i++) {
      const a = r() * Math.PI * 2;
      const d = (far - 25) * (0.35 + r() * 0.45);
      tmpQ.setFromAxisAngle(UP, r() * 3);
      const s = 1 + r() * 1.6;
      this.clouds.setMatrixAt(
        i,
        tmpM.compose(tmpP.set(Math.cos(a) * d, 38 + r() * 40, Math.sin(a) * d), tmpQ, tmpS.set(s, s * 0.8, s)),
      );
    }
    this.clouds.frustumCulled = false;
    this.sky.add(this.clouds);
    this.scene.add(this.sky);

    this.buildWater();
    this.buildBanks();
    this.buildCourse();
    if (this.statics.length) {
      const m = new THREE.Mesh(merge(this.statics), this.kit);
      this.statics = [];
      this.scene.add(m);
    }

    const nG = track.grandmas.length + MAXSEATS * teams;
    this.grannies = [
      new THREE.InstancedMesh(grandma(0), this.kit, nG),
      new THREE.InstancedMesh(grandma(1), this.kit, nG),
    ];
    for (const m of this.grannies) {
      m.frustumCulled = false;
      this.scene.add(m);
    }

    const bx = track.boxes;
    this.boxes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.4, 1.4, 1.4),
      new THREE.MeshBasicMaterial({ map: pixelTex('box'), fog: true }),
      bx.length,
    );
    this.boxes.frustumCulled = false;
    this.scene.add(this.boxes);
    this.glow = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.95, 1.35, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f6d14a', transparent: true, opacity: 0.6, depthWrite: false }),
      bx.length,
    );
    this.glow.frustumCulled = false;
    this.scene.add(this.glow);

    for (let i = 0; i < teams; i++) this.boats.push(this.makeBoat(i));
    this.ringGeo = [lifeRing(false), lifeRing(true)];
    for (let i = 0; i < 16; i++) {
      const ring = new THREE.Mesh(this.ringGeo[0], this.kit);
      ring.visible = false;
      this.rings.push(ring);
      this.scene.add(ring);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 8), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#f4ecd8' }));
      line.frustumCulled = false;
      line.visible = false;
      this.ropes.push(line);
      this.scene.add(line);
    }
    const waveGeo = new THREE.CylinderGeometry(2.2, 2.2, 10, 8, 1, true, 0, Math.PI);
    waveGeo.rotateZ(Math.PI / 2);
    const waveMat = mat('#c8ecff', { transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const w = new THREE.Mesh(waveGeo, waveMat);
      w.visible = false;
      this.waves.push(w);
      this.scene.add(w);
    }
    const anchorGeo = anchor();
    for (let i = 0; i < 16; i++) {
      const a = new THREE.Mesh(anchorGeo, this.kit);
      a.visible = false;
      a.scale.setScalar(1.3);
      this.anchors.push(a);
      this.scene.add(a);
    }
  }

  /** Lambert water with moving ripple bands and glints, worked out on the GPU. */
  private waterMat(color: string) {
    const m = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.uTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        );
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform float uTime;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float w1 = sin(vWP.x * 0.31 + uTime * 1.2) * sin(vWP.z * 0.27 - uTime * 0.9);
          float w2 = sin((vWP.x - vWP.z) * 0.83 + uTime * 2.1) * sin(vWP.z * 0.61 + vWP.x * 0.2 + uTime * 1.4);
          diffuseColor.rgb *= 0.92 + 0.08 * w1;
          diffuseColor.rgb += smoothstep(0.6, 0.95, w2) * 0.13;`,
        );
    };
    return m;
  }

  private buildWater() {
    const t = this.track;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < t.n; i++) {
      minX = Math.min(minX, t.X[i]!);
      maxX = Math.max(maxX, t.X[i]!);
      minZ = Math.min(minZ, t.Z[i]!);
      maxZ = Math.max(maxZ, t.Z[i]!);
    }
    const pad = 320;
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(maxX - minX + pad * 2, maxZ - minZ + pad * 2, 1, 1),
      this.waterMat(C.sea),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set((minX + maxX) / 2, -0.05, (minZ + maxZ) / 2);
    this.scene.add(sea);
    // The lane, a lighter ribbon so the way ahead always reads.
    const pos: number[] = [];
    const idx: number[] = [];
    let k = 0;
    for (let i = 0; i < t.n; i += 2, k++) {
      const s = i * STEP_M;
      const w = halfAt(t, s) + 0.5;
      const a = at(t, s, -w);
      const b = at(t, s, w);
      pos.push(a.x, 0, a.z, b.x, 0, b.z);
      if (k > 0) {
        const q = (k - 1) * 2;
        idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const lane = new THREE.Mesh(g, this.waterMat(C.lane));
    lane.position.y = 0.01;
    this.scene.add(lane);
  }

  /** Adds a copy of `geo` placed at (x, y, z) turned by `rot` to the merged static mesh. */
  private stat(geo: THREE.BufferGeometry, x: number, y: number, z: number, rot: number, s = 1) {
    tmpQ.setFromAxisAngle(UP, rot);
    this.statics.push(geo.clone().applyMatrix4(tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(s, s, s))));
  }

  private buildBanks() {
    const t = this.track;
    const r = rng(t.map.id.length * 7919 + 13);
    const pick = <T>(list: T[]) => list[Math.floor(r() * list.length)]!;
    const houses = new Map<string, { make: () => THREE.BufferGeometry; b: Batch }>();
    const house = (kind: string, pi: number, make: () => THREE.BufferGeometry) => {
      const key = `${kind}${pi}`;
      let h = houses.get(key);
      if (!h) {
        h = { make, b: new Batch() };
        houses.set(key, h);
      }
      return h.b;
    };
    const stilt = () => {
      const i = Math.floor(r() * STILT.length);
      return house('stilt', i, () => stiltHouse(STILT[i]!));
    };
    const shop = () => {
      const i = Math.floor(r() * SHOP.length);
      return house('shop', i, () => shophouse(SHOP[i]!));
    };
    const temple = () => {
      const i = Math.floor(r() * TEMPLE.length);
      return house('temple', i, () => templeHall(TEMPLE[i]!));
    };
    const stallB = () => {
      const i = Math.floor(r() * STALL.length);
      return house('stall', i, () => stall(STALL[i]!));
    };
    const palms = new Batch();
    const bananas = new Batch();
    const rounds = new Batch();
    const rice = new Batch();
    const weeds = new Batch();
    const cars = new Batch();
    const umbrellas = new Batch();
    const tree = (x: number, z: number) => {
      const k = r();
      (k < 0.45 ? palms : k < 0.75 ? bananas : rounds).add(x, -0.6, z, r() * 6.28, 0.8 + r() * 0.5);
    };
    /** Turn a house so its front (+x) faces the lane. */
    const face = (h: number, side: number) => h + (side < 0 ? Math.PI : 0);

    // Grandma houses first: flat roofs at the right height.
    const flat = new Set<number>();
    for (const gs of t.grandmas) {
      const key = Math.round(gs.s / 12) * 2 + (gs.side > 0 ? 1 : 0);
      if (flat.has(key)) continue;
      flat.add(key);
      const p = at(t, gs.s + 1.5, gs.lat + gs.side * 1.2);
      const i = Math.floor(r() * FLAT.length);
      house('flat', i, () => flatHouse(FLAT[i]!)).add(p.x, 0, p.z, face(p.h, gs.side), 1, gs.y / FLAT_ROOF_Y);
    }

    for (let s = 20; s < t.length - 20; s += 9 + r() * 6) {
      for (const side of [-1, 1] as const) {
        const key = Math.round(s / 12) * 2 + (side > 0 ? 1 : 0);
        if (flat.has(key) || flat.has(key - 2) || flat.has(key + 2)) continue;
        const zone = t.map.zones[t.ZONE[Math.round(s / STEP_M)] ?? 0];
        const decor = zone?.decor ?? 'village';
        const half = halfAt(t, s);
        const k = r();
        const near = (extra: number) => at(t, s, side * (half + extra));
        if (decor === 'temple') {
          if (k < 0.4) {
            const p = near(8 + r() * 2);
            temple().add(p.x, 0, p.z, face(p.h, side));
          } else if (k < 0.75) {
            const p = near(5 + r() * 3);
            stilt().add(p.x, 0, p.z, face(p.h, side));
          } else {
            const p = near(5 + r() * 8);
            rounds.add(p.x, -0.6, p.z, r() * 6.28, 1 + r() * 0.4);
          }
        } else if (decor === 'market') {
          const p = near(2.1);
          stallB().add(p.x, 0, p.z, face(p.h, side));
          const q = near(7.5 + r());
          shop().add(q.x, 0, q.z, face(q.h, side));
          if (r() < 0.4) {
            const u = at(t, s + 4, side * (half + 4.5));
            umbrellas.add(u.x, 0, u.z, r() * 6.28, 1, 1, pick(UMBRELLA_COLORS));
          }
        } else if (decor === 'fields') {
          if (k < 0.45) {
            const p = near(4 + r() * 16);
            tree(p.x, p.z);
          } else if (k < 0.6) {
            const p = near(10 + r() * 6);
            stilt().add(p.x, 0, p.z, face(p.h, side));
          }
        } else if (decor === 'bridge') {
          const p = near(5.2 + r() * 2);
          shop().add(p.x, 0, p.z, face(p.h, side), 1, k < 0.5 ? 1.3 : 1);
        } else if (k < 0.6) {
          const p = near(5 + r() * 3);
          stilt().add(p.x, 0, p.z, face(p.h, side));
        } else if (k < 0.85) {
          const p = near(5.2 + r() * 2);
          shop().add(p.x, 0, p.z, face(p.h, side));
        } else {
          const p = near(4 + r() * 5);
          tree(p.x, p.z);
        }
        if (decor !== 'market' && r() < 0.4) {
          const q = at(t, s + 4, side * (half + 11 + r() * 9));
          tree(q.x, q.z);
        }
        // Water hyacinth drifting along the lane edge, and the odd car under the flood.
        if (r() < 0.55) {
          const q = at(t, s + r() * 6, side * (half + 1 + r() * 2.5));
          weeds.add(q.x, 0, q.z, r() * 6.28, 0.8 + r() * 0.6);
        }
        if ((decor === 'village' || decor === 'bridge') && r() < 0.18) {
          const q = at(t, s + 5, side * (half + 2.6 + r() * 1.5));
          cars.add(q.x, -0.2, q.z, q.h + (r() - 0.5) * 0.8, 1, 1, pick(CAR_COLORS));
        }
      }
    }

    // Flooded rice fields: tufts in rows out to the horizon.
    for (let s = 0; s < t.length; s += this.phone ? 5 : 2.6) {
      const zone = t.map.zones[t.ZONE[Math.round(s / STEP_M)] ?? 0];
      if (zone?.decor !== 'fields') continue;
      const half = halfAt(t, s);
      for (const side of [-1, 1])
        for (let i = 0; i < (this.phone ? 3 : 6); i++) {
          const q = at(t, s + r() * 2, side * (half + 2.5 + r() * 34));
          rice.add(q.x, 0, q.z, r() * 6.28, 0.8 + r() * 0.5);
        }
    }

    // A second row of houses behind the first, for a fuller skyline on the big screen.
    if (!this.phone)
      for (let s = 30; s < t.length; s += 15 + r() * 10)
        for (const side of [-1, 1] as const) {
          const p = at(t, s, side * (halfAt(t, s) + 19 + r() * 10));
          (r() < 0.5 ? shop() : stilt()).add(p.x, 0, p.z, face(p.h, side), 1, 0.9 + r() * 0.4);
        }

    for (const { make, b } of houses.values()) b.build(this.scene, make(), this.kit);
    palms.build(this.scene, palm(), this.kit);
    bananas.build(this.scene, banana(), this.kit);
    rounds.build(this.scene, roundTree(), this.kit);
    rice.build(this.scene, riceTuft(), this.kit);
    weeds.build(this.scene, hyacinth(), this.kit);
    cars.build(this.scene, sunkenCar(), this.kit);
    umbrellas.build(this.scene, umbrella(), this.kit);

    // Power poles with sagging wires along the village, market and bridge stretches.
    const poleA = pole(false);
    const poleB = pole(true);
    const wire: number[] = [];
    let prev: THREE.Vector3[] | null = null;
    for (let s = 40; s < t.length - 40; s += 30) {
      const zone = t.map.zones[t.ZONE[Math.round(s / STEP_M)] ?? 0];
      if (zone?.decor === 'fields' || zone?.decor === 'temple') {
        prev = null;
        continue;
      }
      const p = at(t, s, halfAt(t, s) + 2.6);
      this.stat(r() < 0.25 ? poleB : poleA, p.x, -1, p.z, p.h);
      const tips = [-0.85, 0, 0.85].map(
        (dz) => new THREE.Vector3(p.x + Math.sin(p.h) * dz, 6.2, p.z + Math.cos(p.h) * dz),
      );
      if (prev)
        tips.forEach((b, w) => {
          const a = prev![w]!;
          for (let i = 0; i < 6; i++) {
            for (const f of [i / 6, (i + 1) / 6]) {
              const sag = Math.sin(Math.PI * f) * 0.9;
              wire.push(a.x + (b.x - a.x) * f, a.y - sag, a.z + (b.z - a.z) * f);
            }
          }
        });
      prev = tips;
    }
    poleA.dispose();
    poleB.dispose();
    if (wire.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
      const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2a2a2a' }));
      lines.frustumCulled = false;
      this.scene.add(lines);
    }

    // Golden chedis rising behind the temple grounds.
    const ch = chedi();
    let lastChedi = -999;
    for (let s = 60; s < t.length; s += 20) {
      const zone = t.map.zones[t.ZONE[Math.round(s / STEP_M)] ?? 0];
      if (zone?.decor !== 'temple' || s - lastChedi < 160) continue;
      lastChedi = s;
      const side = lastChedi % 2 ? 1 : -1;
      const p = at(t, s, side * (halfAt(t, s) + 22));
      this.stat(ch, p.x, -0.6, p.z, p.h);
    }
    ch.dispose();
  }

  private buildCourse() {
    const t = this.track;
    // Buoys on both edges of the lane, joined by a floating rope.
    const buoys = [new Batch(), new Batch()];
    for (const side of [-1, 1]) {
      const rope: number[] = [];
      for (let s = 0; s < t.length; s += 8) {
        const p = at(t, s, side * (halfAt(t, s) + 0.2));
        buoys[Math.round(s / 8) % 2]!.add(p.x, 0.1, p.z, 0);
        rope.push(p.x, 0.22, p.z);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(rope, 3));
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#f4ecd8' }));
      line.frustumCulled = false;
      this.scene.add(line);
    }
    buoys[0]!.build(this.scene, buoy('#e8402b'), this.kit);
    buoys[1]!.build(this.scene, buoy('#f39a1e'), this.kit);

    // Ramps: yellow ramps with chevrons on the water ahead, earth dikes across the fields, the weir.
    for (const rp of t.ramps) {
      const mid = (rp.lo + rp.hi) / 2;
      if (rp.size === 0) {
        const p = at(t, rp.s - 3.4, 0);
        const g = dike(halfAt(t, rp.s) * 2 + 3);
        this.stat(g, p.x, -0.1, p.z, p.h);
        g.dispose();
        continue;
      }
      if (rp.size === 2) {
        const p = at(t, rp.s - 8, 0);
        const g = weir(halfAt(t, rp.s) * 2 + 0.5);
        this.stat(g, p.x, -0.15, p.z, p.h);
        g.dispose();
      } else {
        const p = at(t, rp.s - 5, mid);
        const g = ramp(rp.hi - rp.lo);
        this.stat(g, p.x, -0.1, p.z, p.h);
        g.dispose();
      }
      const lats = rp.size === 2 ? [-6, 0, 6] : [mid];
      for (const back of rp.size === 2 ? [20, 26, 32] : [14, 18])
        for (const l of lats) {
          const q = at(t, rp.s - back, l);
          const chev = merge([
            part(new THREE.BoxGeometry(2.4, 0.05, 0.6), '#f6d14a', { p: [-0.85, 0, 0], r: [0, -0.7, 0] }),
            part(new THREE.BoxGeometry(2.4, 0.05, 0.6), '#f6d14a', { p: [0.85, 0, 0], r: [0, 0.7, 0] }),
          ]);
          this.stat(chev, q.x, 0.06, q.z, q.h);
          chev.dispose();
        }
    }

    // Boost pads: a dark plate with a yellow frame, and chevrons that stream forward on top.
    if (t.pads.length) {
      const frame = merge([
        part(new THREE.BoxGeometry(3.6, 0.06, 5.4), '#173a7a'),
        part(new THREE.BoxGeometry(0.25, 0.1, 5.4), '#ffd23f', { p: [-1.8, 0.02, 0] }),
        part(new THREE.BoxGeometry(0.25, 0.1, 5.4), '#ffd23f', { p: [1.8, 0.02, 0] }),
      ]);
      const tex = chevronTex();
      tex.repeat.set(1, 2.5);
      this.flows.push([tex, -2.2]);
      const glow = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(3.2, 5.2).rotateX(-Math.PI / 2).rotateY(Math.PI),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: true }),
        t.pads.length,
      );
      t.pads.forEach((pd, i) => {
        this.stat(frame, pd.x, 0.02, pd.z, pd.h);
        tmpQ.setFromAxisAngle(UP, pd.h);
        glow.setMatrixAt(i, tmpM.compose(tmpP.set(pd.x, 0.1, pd.z), tmpQ, tmpS.set(1, 1, 1)));
      });
      frame.dispose();
      this.scene.add(glow);
    }

    // Fast currents: a ribbon of streaking white water.
    for (const c of t.currents) {
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      let k = 0;
      for (let s = c.s0; s <= c.s1; s += 2, k++) {
        const fade = Math.min(1, (s - c.s0) / 12, (c.s1 - s) / 12);
        const w = c.w * (0.4 + 0.6 * fade);
        const a = at(t, s, c.lat - w);
        const b = at(t, s, c.lat + w);
        pos.push(a.x, 0, a.z, b.x, 0, b.z);
        uv.push(0, s / 7, 1, s / 7);
        if (k > 0) {
          const q = (k - 1) * 2;
          idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      const tex = streakTex();
      this.flows.push([tex, -1.6]);
      const m = new THREE.Mesh(
        g,
        new THREE.MeshBasicMaterial({
          map: tex,
          color: '#e9fbff',
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      m.position.y = 0.05;
      this.scene.add(m);
      const tint = m.clone();
      tint.material = new THREE.MeshBasicMaterial({
        color: '#8fe3f0',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      tint.position.y = 0.035;
      this.scene.add(tint);
    }

    this.buildSetPieces();

    // Floating junk
    [0, 1, 2].forEach((ki) => {
      const b = new Batch();
      for (const d of t.debris.filter((x) => x.kind === ki)) b.add(d.x, 0.15, d.z, d.s, d.r / 1.4);
      b.build(this.scene, junk(ki), this.kit);
    });

    // Start and finish: inflatable arches with banners, a chequered line at the finish.
    const gate = (s: number, text: string, color: string, checker: boolean) => {
      const w = halfAt(t, s) + 1.2;
      const p = at(t, s, 0);
      const arch = merge([
        part(new THREE.TorusGeometry(w, 0.6, 6, 20, Math.PI), color, { s: [1, 0.62, 1] }),
        part(new THREE.CylinderGeometry(0.9, 1.0, 0.5, 8), '#f4f4f4', { p: [-w, 0.1, 0] }),
        part(new THREE.CylinderGeometry(0.9, 1.0, 0.5, 8), '#f4f4f4', { p: [w, 0.1, 0] }),
      ]);
      this.stat(arch, p.x, 0, p.z, p.h);
      arch.dispose();
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(w * 1.05, w * 0.26, 0.25),
        new THREE.MeshBasicMaterial({ map: bannerTex(text, color, '#ffffff') }),
      );
      banner.position.set(p.x, w * 0.62 - w * 0.2, p.z);
      banner.rotation.y = p.h;
      this.scene.add(banner);
      if (checker) {
        const tex = checkerTex();
        const strip = new THREE.Mesh(
          new THREE.PlaneGeometry(w * 2, 2).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ map: tex }),
        );
        strip.position.set(p.x, 0.04, p.z);
        strip.rotation.y = p.h;
        this.scene.add(strip);
      }
    };
    gate(16, 'เริ่ม · ซิ่งกู้ภัย!', '#2f7fd0', false);
    gate(t.length - 30, 'เส้นชัย · ศูนย์อพยพ', '#3fa34d', true);

    // A blue sign ahead of each new zone, so players know where they are.
    for (let i = 1; i < t.n; i++) {
      if (t.ZONE[i] === t.ZONE[i - 1]) continue;
      const zone = t.map.zones[t.ZONE[i]!];
      if (!zone) continue;
      const s = Math.max(30, i * STEP_M - 25);
      const side = i % 2 ? 1 : -1;
      const p = at(t, s, side * (halfAt(t, s) + 2.4));
      const posts = merge([
        part(new THREE.CylinderGeometry(0.1, 0.1, 5, 5), '#9aa0a6', { p: [0, 1.5, -1.8] }),
        part(new THREE.CylinderGeometry(0.1, 0.1, 5, 5), '#9aa0a6', { p: [0, 1.5, 1.8] }),
      ]);
      // Posts sit across the lane direction, so the board faces the boats coming up.
      this.stat(posts, p.x, -1, p.z, p.h + Math.PI / 2);
      posts.dispose();
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 1.2, 0.15),
        new THREE.MeshBasicMaterial({ map: bannerTex(zone.name, '#1f5fa8', '#ffffff') }),
      );
      board.position.set(p.x, 3.4, p.z);
      board.rotation.y = p.h;
      this.scene.add(board);
    }

    // The evacuation centre on a hill past the line.
    const end = at(t, t.length + 30, 0);
    const hill = merge([
      part(new THREE.CylinderGeometry(18, 34, 6, 9), '#5e8a4a'),
      part(new THREE.CylinderGeometry(17.5, 18, 0.4, 9), '#7aa85a', { p: [0, 3.1, 0] }),
    ]);
    this.stat(hill, end.x, 0, end.z, 0);
    hill.dispose();
    for (let i = 0; i < 5; i++) {
      const tent = merge([
        part(new THREE.ConeGeometry(3, 2.8, 4), i % 2 ? '#f4ecd8' : '#2f7fd0', { r: [0, Math.PI / 4, 0] }),
        part(new THREE.BoxGeometry(1.2, 1.6, 0.1), '#1d1b18', { p: [0, -0.6, 2.05] }),
      ]);
      const p = at(t, t.length + 24 + (i % 2) * 7, (i - 2) * 6);
      this.stat(tent, p.x, 4.7, p.z, p.h + Math.PI);
      tent.dispose();
    }
    {
      const p = at(t, t.length + 14, 9);
      const flag = merge([
        part(new THREE.CylinderGeometry(0.08, 0.08, 9, 5), '#d8d8d8', { p: [0, 4.5, 0] }),
        part(new THREE.BoxGeometry(0.05, 1.2, 2), '#ff5a1f', { p: [0, 8.3, 1] }),
      ]);
      this.stat(flag, p.x, 3.2, p.z, p.h);
      flag.dispose();
    }

    // Two concrete bridges over the last stretch, with railings and lamps.
    for (const s of t.map.bridges) {
      const w = halfAt(t, s) + 4;
      const p = at(t, s, 0);
      const P: THREE.BufferGeometry[] = [
        part(new THREE.BoxGeometry(w * 2 + 4, 0.8, 5), '#b9c1c8', { p: [0, 6, 0] }),
        part(new THREE.BoxGeometry(w * 2 + 4, 0.3, 5.2), '#8b939b', { p: [0, 5.5, 0] }),
      ];
      for (const z of [-2.45, 2.45]) {
        P.push(part(new THREE.BoxGeometry(w * 2 + 4, 0.12, 0.14), '#e8e8e8', { p: [0, 7.3, z] }));
        for (let x = -w - 2; x <= w + 2; x += 1.6)
          P.push(part(new THREE.BoxGeometry(0.12, 0.9, 0.12), '#e8e8e8', { p: [x, 6.85, z] }));
      }
      for (const sx of [-1, 1]) {
        P.push(part(new THREE.BoxGeometry(1.4, 7, 4), '#8b939b', { p: [sx * w, 2.5, 0] }));
        P.push(part(new THREE.CylinderGeometry(0.08, 0.08, 3, 5), '#5b636b', { p: [sx * (w - 2), 7.9, 2.3] }));
        P.push(part(new THREE.BoxGeometry(0.5, 0.25, 0.35), '#fff3b0', { p: [sx * (w - 2), 9.4, 2.3] }));
      }
      const g = merge(P);
      this.stat(g, p.x, 0, p.z, p.h);
      g.dispose();
    }
  }

  /** What makes each stretch look its own: flags, washing lines, lanterns, windmills, corner boards. */
  private buildSetPieces() {
    const t = this.track;
    const r = rng(t.map.id.length * 31 + 7);
    const zoneAt = (s: number) => t.map.zones[t.ZONE[Math.round(s / STEP_M)] ?? 0]?.decor;
    const across = (s: number, g: (w: number) => THREE.BufferGeometry) => {
      const w = (halfAt(t, s) + 2.2) * 2;
      const p = at(t, s, 0);
      // The pieces span local x; turn them so x runs across the lane.
      const geo = g(w);
      this.stat(geo, p.x, 0, p.z, p.h);
      geo.dispose();
    };
    let lastWash = -99;
    let lastLantern = -99;
    let lastFlag = -99;
    for (let s = 30; s < t.length - 40; s += 2) {
      const d = zoneAt(s);
      if (t.ramps.some((q) => Math.abs(q.s - s) < 10)) continue;
      if (d === 'temple' && s - lastFlag > 34 && s < 330) {
        lastFlag = s;
        across(s, bunting);
      } else if (d === 'village' && halfAt(t, s) < 9.5 && s - lastWash > 17 + r() * 10) {
        lastWash = s;
        across(s, (w) => laundry(w, r));
      } else if (d === 'market' && s - lastLantern > 22) {
        lastLantern = s;
        across(s, lanterns);
      }
    }
    // Sellers' boats moored along the market banks, and scarecrows out in the fields.
    const boats = new Batch();
    const crows = new Batch();
    for (let s = 20; s < t.length; s += 7 + r() * 6) {
      const d = zoneAt(s);
      const side = r() < 0.5 ? -1 : 1;
      if (d === 'market' && r() < 0.8) {
        const p = at(t, s, side * (halfAt(t, s) + 1.6));
        boats.add(p.x, 0, p.z, p.h + (r() < 0.5 ? 0 : Math.PI));
      } else if (d === 'fields' && r() < 0.5) {
        const p = at(t, s, side * (halfAt(t, s) + 6 + r() * 26));
        crows.add(p.x, 0, p.z, r() * 6);
      }
    }
    boats.build(this.scene, sampan(), this.kit);
    crows.build(this.scene, scarecrow(), this.kit);
    // Two spinning windmills mark the fields.
    let seen = 0;
    for (let s = 0; s < t.length && seen < 2; s += 10) {
      if (zoneAt(s) !== 'fields' || zoneAt(s - 60) !== 'fields') continue;
      if (seen === 1 && s < 1780) continue;
      const side = seen ? 1 : -1;
      const p = at(t, s, side * (halfAt(t, s) + 12));
      const tower = windmillTower();
      this.stat(tower, p.x, 0, p.z, p.h + Math.PI);
      tower.dispose();
      const bl = new THREE.Mesh(windmillBlades(), this.kit);
      // The blades face the boats coming up, the tail vane points away.
      bl.position.set(p.x - Math.sin(p.h) * 0.9, 11.2, p.z - Math.cos(p.h) * 0.9);
      bl.rotation.y = p.h;
      bl.rotation.order = 'YXZ';
      this.blades.push(bl);
      this.scene.add(bl);
      seen++;
      s += 200;
    }
    // Yellow corner boards on the outside of the sharp bends.
    let s0 = 0;
    const boards = [new Batch(), new Batch()];
    for (const [len, turn] of t.map.segs) {
      if (Math.abs(turn) >= 50 && Math.abs(turn) / len > 0.75) {
        const dir = turn > 0 ? 1 : -1;
        for (const u of [0.35, 0.7]) {
          const s = s0 + len * u;
          const p = at(t, s, -dir * (halfAt(t, s) + 1.6));
          // Face the boats coming round, a little into the bend.
          boards[dir > 0 ? 0 : 1]!.add(p.x, 0, p.z, p.h + dir * 0.25);
        }
      }
      s0 += len;
    }
    boards[0]!.build(this.scene, arrowBoard(1), this.kit);
    boards[1]!.build(this.scene, arrowBoard(-1), this.kit);
  }

  private makeBoat(team: number): BoatObj {
    const color = TEAM_COLORS[team] ?? '#888888';
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    body.add(new THREE.Mesh(boatModel(color), this.kit));
    const sirenGeo = new THREE.BoxGeometry(0.28, 0.16, 0.22);
    const sirens = SIREN_OFF.map((c, i) => {
      const m = new THREE.Mesh(sirenGeo, new THREE.MeshBasicMaterial({ color: c }));
      m.position.set(i ? 0.26 : -0.26, 2.48, 0.55);
      body.add(m);
      return m;
    });
    const prop = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.3, 0.08), mat('#f6d14a'));
      blade.rotation.z = (i * Math.PI * 2) / 3;
      prop.add(blade);
    }
    prop.position.set(0, 0.6, -2.8);
    prop.visible = false;
    body.add(prop);
    const sparks: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.35, 0),
        new THREE.MeshBasicMaterial({ color: SPARK[0] }),
      );
      sp.position.set(side * 1.0, 0.3, -2.2);
      sp.visible = false;
      body.add(sp);
      sparks.push(sp);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 1.6, 6),
      new THREE.MeshBasicMaterial({ color: '#f6a02d' }),
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, 0.6, -3.4);
    flame.visible = false;
    body.add(flame);
    const shield = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.8, 1),
      new THREE.MeshBasicMaterial({ color: '#8fd3f4', transparent: true, opacity: 0.25, wireframe: true }),
    );
    shield.position.y = 0.9;
    shield.visible = false;
    body.add(shield);
    // A foam V behind the stern.
    const wakeGeo = new THREE.BufferGeometry();
    wakeGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0, -1.5, 0, -1, -1.1, 0, -1, 0, 0, 0, 1.1, 0, -1, 1.5, 0, -1, -0.5, 0, 0, 0.5, 0, 0, 0, 0, -0.8],
        3,
      ),
    );
    const wake = new THREE.Mesh(
      wakeGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    wake.position.set(0, 0.06, -2.0);
    g.add(wake);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.4, 12).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#0b2a33', transparent: true, opacity: 0.28, depthWrite: false }),
    );
    shadow.scale.set(1, 1, 1.8);
    g.add(shadow);
    // Bench seats along the stern for rescued grandmas, two by two.
    const seats: THREE.Vector3[] = [];
    for (let i = 0; i < MAXSEATS; i++)
      seats.push(
        new THREE.Vector3(i % 2 ? -0.55 : 0.55, 0.75 + Math.floor(i / 6) * 0.9, -0.5 - Math.floor((i % 6) / 2) * 0.62),
      );
    this.scene.add(g);
    return { g, body, sparks, flame, shield, prop, wake, shadow, sirens, seats };
  }

  setView(v: View) {
    this.view = v;
  }

  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /** Where a point on the screen (−1..1 each way) meets the flat plane at height `y`. */
  pick(nx: number, ny: number, y = 0) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null;
  }
  /** Screen position (pixels in the canvas) of a world point, or null when behind the camera. */
  project(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    if (v.z > 1) return null;
    const el = this.renderer.domElement;
    return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight };
  }

  private place(dt: number) {
    const v = this.view;
    if (!v) return;
    const t = this.time;
    const blink = Math.floor(t * 4) % 2;
    v.boats.forEach((b, i) => {
      const o = this.boats[i];
      if (!o) return;
      o.g.position.set(b.x, b.y, b.z);
      o.g.rotation.y = b.yaw;
      // Lean into drifts and bob on the water.
      const lean = b.drift * 0.18 + (b.f & F_STUN ? Math.sin(t * 30) * 0.08 : 0);
      o.body.rotation.z += (lean - o.body.rotation.z) * Math.min(1, dt * 8);
      // Swing the hull further into the bend while drifting, so the slide reads from behind.
      o.body.rotation.y += (-b.drift * 0.38 - o.body.rotation.y) * Math.min(1, dt * 7);
      o.body.rotation.x = b.y > 0.05 ? -0.15 : Math.sin(t * 3 + i) * 0.025 - Math.min(0.08, b.spd * 0.003);
      o.body.position.y = b.y > 0.05 ? 0 : Math.sin(t * 2.4 + i * 1.7) * 0.06;
      const lv = b.lv;
      for (const sp of o.sparks) {
        sp.visible = lv > 0;
        if (lv > 0) {
          (sp.material as THREE.MeshBasicMaterial).color.set(SPARK[lv - 1] ?? SPARK[0]!);
          sp.scale.setScalar(0.7 + lv * 0.3 + Math.sin(t * 40) * 0.2);
          sp.rotation.y = t * 10;
        }
      }
      o.sirens.forEach((m, k) => {
        (m.material as THREE.MeshBasicMaterial).color.set((k === blink ? SIREN_ON : SIREN_OFF)[k]!);
      });
      o.flame.visible = (b.f & (F_NITRO | F_BOOST)) !== 0;
      if (o.flame.visible) {
        const big = b.f & F_NITRO ? 1 : 0.6;
        o.flame.scale.set(big, big * (1 + Math.sin(t * 50) * 0.3), big);
      }
      o.shield.visible = (b.f & F_SHIELD) !== 0;
      o.shield.rotation.y = t;
      o.prop.visible = (b.f & F_PROP) !== 0;
      o.prop.rotation.z = t * 25;
      o.wake.visible = b.y < 0.1 && b.spd > 4;
      o.wake.scale.set(1 + b.spd / 30, 1, 1 + b.spd / 9);
      o.shadow.position.y = 0.05 - b.y;
      o.shadow.scale.set(1 - Math.min(0.5, b.y * 0.1), 1, 1.8 - Math.min(0.9, b.y * 0.18));
    });

    // Grandmas: on roofs, on ropes and floating, on decks. Two outfits, alternating.
    const gone = new Set(v.gone);
    const n = [0, 0];
    const put = (which: number, x: number, y: number, z: number, rot: number, sway: number) => {
      const k = which & 1;
      tmpQ.setFromEuler(tmpE.set(0, rot, sway));
      const at = n[k]!;
      this.grannies[k]!.setMatrixAt(at, tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(1, 1, 1)));
      n[k] = at + 1;
    };
    this.track.grandmas.forEach((g, i) => {
      if (gone.has(i)) return;
      // Face the lane, hop and sway to be seen.
      put(i, g.x, g.y + Math.abs(Math.sin(t * 4 + i)) * 0.22, g.z, t * 0.6 + i, Math.sin(t * 6 + i) * 0.12);
    });
    for (const l of v.loose)
      put(l[0], l[2], l[3] - (l[1] === 3 ? 0.7 : 0.3), l[4], t * 2 + l[0], Math.sin(t * 8) * 0.2);
    v.boats.forEach((b, i) => {
      const o = this.boats[i];
      if (!o) return;
      o.g.updateMatrixWorld();
      for (let k = 0; k < Math.min(b.deck, MAXSEATS); k++) {
        const s = o.seats[k]!;
        tmpP.copy(s).applyMatrix4(o.body.matrixWorld);
        put(i * 3 + k, tmpP.x, tmpP.y - 0.75, tmpP.z, b.yaw + Math.PI, Math.sin(t * 5 + k) * 0.06);
      }
    });
    this.grannies.forEach((m, k) => {
      m.count = n[k]!;
      m.instanceMatrix.needsUpdate = true;
    });

    // Boxes spin over a pulsing glow; taken ones are gone until they come back.
    const off = new Set(v.off);
    this.track.boxes.forEach((bx, i) => {
      const s = off.has(i) ? 0 : 1;
      tmpQ.setFromEuler(tmpE.set(0.3, t * 1.6 + i, 0));
      this.boxes.setMatrixAt(
        i,
        tmpM.compose(tmpP.set(bx.x, 1.3 + Math.sin(t * 2 + i) * 0.2, bx.z), tmpQ, tmpS.set(s, s, s)),
      );
      tmpQ.identity();
      const g = s * (1 + Math.sin(t * 3 + i) * 0.12);
      this.glow.setMatrixAt(i, tmpM.compose(tmpP.set(bx.x, 0.06, bx.z), tmpQ, tmpS.set(g, g, g)));
    });
    this.boxes.instanceMatrix.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;

    this.rings.forEach((r, i) => {
      const ri = v.rings[i];
      r.visible = !!ri;
      if (!ri) return;
      const p = Math.min(1, Math.max(0, ri[4]));
      r.position.set(
        ri[0] + (ri[2] - ri[0]) * p,
        1.4 + Math.sin(Math.PI * p) * 4.5 - p * 0.8,
        ri[1] + (ri[3] - ri[1]) * p,
      );
      r.rotation.set(Math.PI / 2, 0, t * 8);
      r.geometry = this.ringGeo[ri[5] ? 1 : 0];
      r.scale.setScalar(ri[5] ? 1.7 : 1);
    });
    this.ropes.forEach((line, i) => {
      const rp = v.ropes[i];
      const b = rp ? v.boats[rp[0]] : undefined;
      const l = rp ? v.loose.find((x) => x[0] === rp[1]) : undefined;
      line.visible = !!(b && l);
      if (!b || !l) return;
      const pos = line.geometry.attributes.position as THREE.BufferAttribute;
      const bx = b.x - Math.sin(b.yaw) * 1.9;
      const bz = b.z - Math.cos(b.yaw) * 1.9;
      for (let k = 0; k < 8; k++) {
        const f = k / 7;
        const sag = Math.sin(Math.PI * f) * 0.6;
        pos.setXYZ(k, bx + (l[2] - bx) * f, 1.8 + (l[3] + 0.8 - 1.8) * f - sag, bz + (l[4] - bz) * f);
      }
      pos.needsUpdate = true;
    });
    this.waves.forEach((w, i) => {
      const wv = v.waves[i];
      w.visible = !!wv;
      if (!wv) return;
      w.position.set(wv[0], 0, wv[1]);
      w.rotation.y = wv[2];
      w.scale.set(1, 1 + Math.sin(t * 12) * 0.08, 1);
    });
    this.anchors.forEach((a, i) => {
      const an = v.anchors[i];
      a.visible = !!an;
      if (!an) return;
      a.position.set(an[0], 0.3 + Math.sin(t * 3 + i) * 0.1, an[1]);
      a.rotation.y = t;
    });
  }

  private aim(cam: Cam, dt: number) {
    const v = this.view;
    if (!v) return;
    const pos = new THREE.Vector3();
    const look = new THREE.Vector3();
    let fov = this.fov;
    let k = 1 - Math.exp(-dt * 6);
    if (cam.k === 'chase' || cam.k === 'side') {
      const b = v.boats[cam.team];
      if (!b) return;
      const dx = Math.sin(b.yaw);
      const dz = Math.cos(b.yaw);
      if (cam.k === 'chase') {
        // Racing-game chase: low and close behind, swinging round a beat after the boat so a drift
        // shows the hull sliding sideways, tilting into the slide, widening with speed, and a
        // thump on landing.
        if (!this.camInit) {
          this.camH = b.yaw;
          this.camRoll = 0;
        }
        this.camH += angleDiff(b.yaw, this.camH) * (1 - Math.exp(-dt * (b.drift ? 3.2 : 5.5)));
        const cx = Math.sin(this.camH);
        const cz = Math.cos(this.camH);
        const back = cam.far ? 11 : 6.6;
        const up = cam.far ? 5.2 : 2.7;
        const swing = -b.drift * 0.9;
        pos.set(b.x - cx * back - cz * swing, b.y * 0.7 + up, b.z - cz * back + cx * swing);
        look.set(b.x + dx * 9, b.y * 0.85 + 1.3, b.z + dz * 9);
        fov = (this.phone ? 76 : 62) + Math.max(0, Math.min(7, (b.spd - 14) * 0.6));
        if (b.f & F_BOOST) fov += 5;
        if (b.f & F_NITRO) fov += 9;
        this.camRoll += (b.drift * 0.05 - this.camRoll) * Math.min(1, dt * 4);
        if (this.lastY > 0.8 && b.y <= 0.05) this.shake = Math.min(0.6, 0.15 + this.lastY * 0.08);
        this.lastY = b.y;
        k = 1 - Math.exp(-dt * 12);
      } else {
        // On the stern beside the thrower, looking out over one side and a little ahead.
        const rx = -Math.cos(b.yaw) * cam.side;
        const rz = Math.sin(b.yaw) * cam.side;
        pos.set(b.x - dx * 2.2 - rx * 0.8, b.y + 3.2, b.z - dz * 2.2 - rz * 0.8);
        look.set(b.x + rx * 14 + dx * 7, 0.6, b.z + rz * 14 + dz * 7);
        fov = 72;
        k = 1 - Math.exp(-dt * 14);
      }
    } else if (cam.k === 'over') {
      const list = cam.teams.map((i) => v.boats[i]).filter((b): b is NonNullable<typeof b> => !!b);
      if (!list.length) return;
      let cx = 0;
      let cz = 0;
      let h = 0;
      for (const b of list) {
        cx += b.x / list.length;
        cz += b.z / list.length;
      }
      let spread = 10;
      for (const b of list) spread = Math.max(spread, Math.hypot(b.x - cx, b.z - cz));
      for (const b of list) h += b.yaw / list.length;
      const dist = Math.min(150, 22 + spread * 1.4);
      pos.set(cx - Math.sin(h) * dist * 0.75, dist * 0.75, cz - Math.cos(h) * dist * 0.75);
      look.set(cx + Math.sin(h) * 6, 0, cz + Math.cos(h) * 6);
      k = 1 - Math.exp(-dt * 2.5);
    } else {
      this.orbitA += dt * 0.5;
      pos.set(cam.x + Math.sin(this.orbitA) * 14, 7, cam.z + Math.cos(this.orbitA) * 14);
      look.set(cam.x, 1, cam.z);
      k = 1 - Math.exp(-dt * 4);
    }
    if (!this.camInit) {
      this.camPos.copy(pos);
      this.camLook.copy(look);
      this.camInit = true;
    }
    this.camPos.lerp(pos, k);
    this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) {
      const a = this.shake * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * a * 1.4;
      this.camera.position.x += (Math.random() - 0.5) * a * 0.8;
      this.shake = Math.max(0, this.shake - dt * 1.6);
    }
    this.camera.lookAt(this.camLook);
    if (cam.k === 'chase' && this.camRoll) this.camera.rotateZ(this.camRoll);
    if (Math.abs(this.camera.fov - fov) > 0.1) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }
  }

  /** Jump the camera instead of gliding (after a cut). */
  cut() {
    this.camInit = false;
  }

  render(cam: Cam, dt: number) {
    this.time += dt;
    this.uTime.value = this.time;
    this.place(dt);
    this.aim(cam, dt);
    this.sky.position.set(this.camera.position.x, 0, this.camera.position.z);
    if (this.clouds) this.clouds.rotation.y = this.time * 0.004;
    for (const [tex, v] of this.flows) tex.offset.y = (this.time * v) % 1;
    for (const b of this.blades) b.rotation.z = this.time * 1.6;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    const seen = new Set<unknown>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !seen.has(m.geometry)) {
        seen.add(m.geometry);
        m.geometry.dispose();
      }
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const x of mats) {
        if (seen.has(x)) continue;
        seen.add(x);
        (x as THREE.MeshBasicMaterial).map?.dispose();
        x.dispose();
      }
    });
    for (const g of this.ringGeo) g.dispose();
    this.renderer.dispose();
  }
}

const MAXSEATS = 10;

/** In-between of two views, for smooth motion between network frames. */
export function lerpView(a: View, b: View, k: number): View {
  const L = (x: number, y: number) => x + (y - x) * k;
  const A = (x: number, y: number) => {
    let d = y - x;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return x + d * k;
  };
  const near = k < 0.5 ? a : b;
  return {
    ...near,
    t: L(a.t, b.t),
    boats: b.boats.map((bb, i) => {
      const aa = a.boats[i];
      if (!aa) return bb;
      return {
        ...near.boats[i]!,
        x: L(aa.x, bb.x),
        z: L(aa.z, bb.z),
        y: L(aa.y, bb.y),
        h: A(aa.h, bb.h),
        yaw: A(aa.yaw, bb.yaw),
        spd: L(aa.spd, bb.spd),
      };
    }),
    loose: b.loose.map((lb) => {
      const la = a.loose.find((x) => x[0] === lb[0]);
      return la ? [lb[0], lb[1], L(la[2], lb[2]), L(la[3], lb[3]), L(la[4], lb[4])] : lb;
    }),
    rings: b.rings.map((rb, i) => {
      const ra = a.rings[i];
      return ra && ra[2] === rb[2] ? [rb[0], rb[1], rb[2], rb[3], L(ra[4], rb[4]), rb[5]] : rb;
    }),
    waves: b.waves.map((wb, i) => {
      const wa = a.waves[i];
      return wa ? [L(wa[0], wb[0]), L(wa[1], wb[1]), A(wa[2], wb[2])] : wb;
    }),
  };
}
