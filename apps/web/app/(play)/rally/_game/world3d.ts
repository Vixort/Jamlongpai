import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Backdrop } from './backdrop';
import { Fx } from './fx';
import { cloud, kitMat, merge, part, skyDome } from './models3d';
import { PAL, PIXELS, type PixelKind } from './pixels';
import { F_BOOST, F_CUT, F_NITRO, F_PROP, F_SHIELD, F_STUN, type View } from './protocol';
import { angleDiff, TEAM_COLORS } from './sim';
import { at, cutAt, cutLocal, groundAt, groundS, halfAt, rng, STEP_M, type Track } from './track';

/**
 * The low-poly 3D course, drawn the same on the big screen and on every phone: a flooded Thai
 * village under a big sky. The scenery (houses, trees, walls, the tunnel, bridges) is built in Blender
 * and loaded from a file; this draws what the course and the race need on top of it: the water and
 * the buoys along the lane, ramps, pads, currents, junk, arches, zone signs, item boxes, grandmas and
 * the rescue boats. Vertex colours, no textures but the pixel-art boxes and the signs, everything
 * repeated is instanced and the one-offs are merged into a single mesh, so a mid-range phone keeps up.
 */

export type Cam =
  /** Behind the boat; `far` for the big screen, `high` for the thrower (up over the stern, both banks in view). */
  | { k: 'chase'; team: number; far?: boolean; high?: boolean }
  | { k: 'side'; team: number; side: -1 | 1 }
  | { k: 'over'; teams: number[] }
  /** Circling a boat at height y; `yaw` (its heading) picks where the circle starts after a cut. */
  | { k: 'orbit'; x: number; z: number; y?: number; yaw?: number };

const C = {
  sea: '#4d8b8f',
  lane: '#68a6a4',
  skyTop: '#5fa9dc',
};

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
  hull: THREE.Mesh;
  sparks: THREE.Mesh[];
  flame: THREE.Mesh;
  shield: THREE.Mesh;
  prop: THREE.Group;
  wake: THREE.Mesh;
  shadow: THREE.Mesh;
  sirens: THREE.Mesh[];
  seats: THREE.Vector3[];
  /** Which way the boat is actually going (it slides in a drift), from where it last was. */
  mh: number;
  lx: number;
  lz: number;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpE = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);
const FOREST_FOG = new THREE.Color('#8fae7f');
const FOREST_LIGHT = new THREE.Color('#d2ecb4');
const SMOKE_FOG = new THREE.Color('#9a5f48');
const SMOKE_LIGHT = new THREE.Color('#ffb27a');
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
  /** Course pieces from the kit file, placed once it has loaded: [name, x, y, z, turn, width scale]. */
  private kitPlaced: [string, number, number, number, number, number][] = [];
  /** Instanced kit pieces (buoys, junk) waiting for the kit file: the batch and the piece's name. */
  private kitBatches: [Batch, string][] = [];
  private kit = kitMat();
  /** Textures that scroll every frame: [texture, speed in repeats per second]. */
  private flows: [THREE.Texture, number][] = [];
  /** Windmill blades from the scenery file, turned about their own axis. */
  private blades: THREE.Object3D[] = [];
  /** The tunnel ceiling and the expressway over it, hidden when the camera is up above them. */
  private roofs: THREE.Object3D[] = [];
  private disposed = false;
  private fog: THREE.Fog;
  private hemi = new THREE.HemisphereLight('#eaf6ff', '#36606a', 1.5);
  private sun = new THREE.DirectionalLight('#fff0d6', 2.0);
  /** 0..1, how far into the flooded forest the camera is looking: greener, shadier, hazier. */
  private forest = 0;
  /** 0..1, how deep in the smoke of the burning ridge the camera is. */
  private smoke = 0;
  /** The far land round a land course, drawn first in its own pass. */
  private back: Backdrop | null = null;
  /** Ground height under each item box (land courses). */
  private boxY: number[] = [];
  private camH = 0;
  private camRoll = 0;
  private shake = 0;
  private lastY = 0;
  private fx: Fx;
  /** How fast the scenery's own clock runs (water, flags, bobbing): under 1 in a slow-motion replay. */
  slow = 1;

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
    const land = track.land;
    if (!land) this.scene.background = new THREE.Color(map.fog);
    this.renderer.setClearColor(map.fog);
    this.fog = new THREE.Fog(map.fog, phone ? 60 : 100, phone ? 200 : 400);
    this.scene.fog = this.fog;
    this.fov = phone ? 68 : 55;
    const far = phone ? 230 : 440;
    this.camera = new THREE.PerspectiveCamera(this.fov, 16 / 9, 0.3, far);

    // Key from the afternoon sun, a sky/water fill, and a cool rim from behind.
    this.scene.add(this.hemi);
    this.sun.position.set(-40, 80, -30);
    this.scene.add(this.sun);
    const rim = new THREE.DirectionalLight('#bfe2ff', 0.6);
    rim.position.set(30, 25, 60);
    this.scene.add(rim);

    // Sky dome, mountains and clouds, all following the camera.
    this.sky = new THREE.Group();
    const r = rng(77);
    if (land) {
      // Warm smoky light, and the painted land all round instead of the sky dome and the skyline.
      this.hemi.color.set('#ffe2c4');
      this.hemi.groundColor.set('#5a3a2a');
      this.sun.color.set('#ffc890');
      let x0 = Infinity;
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (let i = 0; i < track.n; i++) {
        x0 = Math.min(x0, track.X[i]!);
        x1 = Math.max(x1, track.X[i]!);
        z0 = Math.min(z0, track.Z[i]!);
        z1 = Math.max(z1, track.Z[i]!);
      }
      this.back = new Backdrop((x0 + x1) / 2, (z0 + z1) / 2, map.sky, map.fog, phone);
      this.boxY = track.boxes.map((b) => groundAt(track, b.x, b.z));
    }
    const dome = new THREE.Mesh(
      skyDome(far - 25, C.skyTop, map.fog, r),
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false }),
    );
    dome.renderOrder = -1;
    if (!land) this.sky.add(dome);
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
    if (!land) this.sky.add(this.clouds);
    // A made-up town on the horizon in front of the mountains: two rings of rendered skyline
    // (scripts/rally-skyline.py), hazed by the fog like everything else that far.
    const tl = new THREE.TextureLoader();
    for (const [name, dist, aspect, order] of land
      ? []
      : ([
          ['far', 0.74, 392 / 2048, -3],
          ['near', 0.6, 208 / 2048, -2],
        ] as const)) {
      const R = (far - 25) * dist;
      const reps = 5;
      const h = ((2 * Math.PI * R) / reps) * aspect;
      const tex = tl.load(`/games/rally/skyline-${name}.png`);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.repeat.x = reps;
      tex.anisotropy = 4;
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(R, R, h, 64, 1, true),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.BackSide }),
      );
      ring.position.y = h / 2 - 1.5;
      // Before every other see-through thing, which doesn't write depth either.
      ring.renderOrder = order;
      this.sky.add(ring);
    }
    this.scene.add(this.sky);

    if (!land) this.buildWater();
    this.loadScenery();
    this.buildCourse();
    this.loadKit();
    if (this.statics.length) {
      const m = new THREE.Mesh(merge(this.statics), this.kit);
      this.statics = [];
      this.scene.add(m);
    }

    const nG = track.grandmas.length + MAXSEATS * teams;
    // Grandmas, item crates, boats, rings and anchors get their shapes when kit.glb arrives.
    this.grannies = [
      new THREE.InstancedMesh(new THREE.BufferGeometry(), this.kit, nG),
      new THREE.InstancedMesh(new THREE.BufferGeometry(), this.kit, nG),
    ];
    for (const m of this.grannies) {
      m.frustumCulled = false;
      this.scene.add(m);
    }

    const bx = track.boxes;
    this.boxes = new THREE.InstancedMesh(new THREE.BufferGeometry(), this.kit, bx.length);
    this.boxes.frustumCulled = false;
    this.scene.add(this.boxes);
    this.glow = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.95, 1.35, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f6d14a', transparent: true, opacity: 0.6, depthWrite: false }),
      bx.length,
    );
    this.glow.frustumCulled = false;
    this.scene.add(this.glow);

    for (let i = 0; i < teams; i++) this.boats.push(this.makeBoat());
    this.fx = new Fx(this.scene, teams, phone, land);
    this.ringGeo = [new THREE.BufferGeometry(), new THREE.BufferGeometry()];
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
    const anchorGeo = new THREE.BufferGeometry();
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

  /**
   * Houses, trees, walls, the tunnel, bridges and the evacuation centre: built in Blender by
   * scripts/rally-map.py and loaded from /games/rally/<map>.glb. The course is playable before it
   * arrives; a missing file only leaves open water.
   */
  /**
   * The boats, people and course pieces: built in Blender by scripts/rally-kit.py and loaded from
   * /games/rally/kit.glb by name. Boat parts painted pure magenta take the team's colour.
   */
  private loadKit() {
    new GLTFLoader().load(
      '/games/rally/kit.glb',
      (gltf) => {
        if (this.disposed) return;
        const k = new Map<string, THREE.BufferGeometry>();
        gltf.scene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) k.set(o.name.replace(/^kit_/, ''), (o as THREE.Mesh).geometry);
        });
        const get = (name: string) => k.get(name) ?? new THREE.BufferGeometry();
        this.grannies[0]!.geometry = get('grandma0');
        this.grannies[1]!.geometry = get('grandma1');
        this.boxes.geometry = get('crate');
        this.ringGeo = [get('ring'), get('ring_big')];
        for (const a of this.anchors) a.geometry = get('anchor');
        this.boats.forEach((o, i) => {
          o.hull.geometry = teamPaint(
            get(this.track.land && k.has('pickup') ? 'pickup' : 'boat'),
            TEAM_COLORS[i] ?? '#888888',
          );
        });
        for (const [b, name] of this.kitBatches) b.build(this.scene, get(name), this.kit);
        const parts = this.kitPlaced
          .filter(([name]) => k.has(name))
          .map(([name, x, y, z, rot, sx]) => {
            tmpQ.setFromAxisAngle(UP, rot);
            return get(name)
              .clone()
              .applyMatrix4(tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, 1, 1)));
          });
        if (parts.length) this.scene.add(new THREE.Mesh(merge(parts), this.kit));
      },
      undefined,
      (e) => console.warn('rally kit did not load', e),
    );
  }

  /** A kit piece at (x, y, z) turned by rot; `sx` stretches it across the lane. */
  private kitAt(name: string, x: number, y: number, z: number, rot: number, sx = 1) {
    this.kitPlaced.push([name, x, y, z, rot, sx]);
  }

  private loadScenery() {
    new GLTFLoader().load(
      `/games/rally/${this.track.map.id}.glb`,
      (gltf) => {
        if (this.disposed) return;
        gltf.scene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            (o as THREE.Mesh).material = this.kit;
            o.frustumCulled = !(o as THREE.InstancedMesh).isInstancedMesh;
          }
          if (o.name.startsWith('I_roof')) this.roofs.push(o);
          // The scenery's flames and burning trees flicker, smoke and throw embers (fx.ts).
          const im = o as THREE.InstancedMesh;
          if (im.isInstancedMesh && /flames|burning/.test(`${o.name} ${o.parent?.name}`)) {
            const top = /burning/.test(`${o.name} ${o.parent?.name}`) ? 6.6 : 0.3;
            o.updateWorldMatrix(true, false);
            for (let i = 0; i < im.count; i++) {
              im.getMatrixAt(i, tmpM);
              tmpP.setFromMatrixPosition(tmpM.premultiply(o.matrixWorld));
              this.fx.fires.push(tmpP.x, tmpP.y + top, tmpP.z);
            }
          }
          if (o.name.startsWith('spin_')) {
            o.userData.q = o.quaternion.clone();
            this.blades.push(o);
          }
        });
        this.scene.add(gltf.scene);
      },
      undefined,
      (e) => console.warn('rally scenery did not load', e),
    );
  }

  private buildCourse() {
    const t = this.track;
    const gy = (x: number, z: number) => groundAt(t, x, z);
    // Buoys on both edges of the lane, joined by a floating rope, open at the mouths of the shortcuts.
    const buoys = [new Batch(), new Batch()];
    const ropeMat = new THREE.LineBasicMaterial({ color: '#f4ecd8' });
    for (const side of t.land ? [] : [-1, 1]) {
      const gaps = t.cuts
        .filter((c) => c.side === side)
        .flatMap((c) => [c.s0, c.s1].map((m): [number, number] => [m - c.half - 0.5, m + c.half + 0.5]));
      const stops: number[] = gaps.flat();
      for (let s = 0; s < t.length; s += 8) if (!gaps.some(([a, b]) => s > a - 3 && s < b + 3)) stops.push(s);
      stops.sort((a, b) => a - b);
      let rope: number[] = [];
      const lay = () => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(rope, 3));
        const line = new THREE.Line(g, ropeMat);
        line.frustumCulled = false;
        this.scene.add(line);
        rope = [];
      };
      for (const s of stops) {
        const p = at(t, s, side * (halfAt(t, s) + 0.2));
        buoys[Math.round(s / 8) % 2]!.add(p.x, 0.1, p.z, 0);
        rope.push(p.x, 0.22, p.z);
        if (gaps.some(([a]) => a === s)) lay();
      }
      lay();
    }
    this.kitBatches.push([buoys[0]!, 'buoy0'], [buoys[1]!, 'buoy1']);

    // Ramps: yellow ramps with chevrons on the water ahead, the fallen log between the trees, the
    // fallen shop sign that leaps the roofs, earth dikes across the fields, the weir. Ramps, dikes
    // and the weir are slices lined up across their width, stretched a little to fit it.
    const across = (name: string, s: number, y: number, lo: number, hi: number, slice: number) => {
      const p = at(t, s, 0);
      const n = Math.max(1, Math.round((hi - lo) / slice));
      for (let i = 0; i < n; i++) {
        const l = lo + ((i + 0.5) * (hi - lo)) / n;
        this.kitAt(name, p.x - Math.cos(p.h) * l, y, p.z + Math.sin(p.h) * l, p.h, (hi - lo) / (n * slice));
      }
      return p;
    };
    for (const rp of t.ramps) {
      const mid = (rp.lo + rp.hi) / 2;
      const half = halfAt(t, rp.s);
      if (rp.size === 0) {
        // Alternate red and white flags along the bank.
        const p = at(t, rp.s - 3.4, 0);
        const n = Math.max(1, Math.round((half * 2 + 3) / 3));
        const w = (half * 2 + 3) / n;
        for (let i = 0; i < n; i++) {
          const l = -half - 1.5 + (i + 0.5) * w;
          this.kitAt(`dike${i % 2}`, p.x - Math.cos(p.h) * l, -0.1, p.z + Math.sin(p.h) * l, p.h, w / 3);
        }
        continue;
      }
      if (rp.size === 2) {
        const w = half + 0.25;
        const p = across('weir', rp.s - 8, -0.15, -w, w, 2.4);
        for (const l of [-w - 0.8, w + 0.8])
          this.kitAt('weir_wall', p.x - Math.cos(p.h) * l, -0.15, p.z + Math.sin(p.h) * l, p.h);
      } else if (rp.size === 3) {
        const p = at(t, rp.s - 6, mid);
        this.kitAt('log', p.x, 0, p.z, p.h);
      } else if (rp.to !== undefined && !t.land) {
        // A leap's sign points over the roofs to where it lands.
        const p = at(t, rp.s - 5.5, mid);
        const to = at(t, rp.to, 0);
        const h = p.h + angleDiff(Math.atan2(to.x - p.x, to.z - p.z), p.h) * 0.4;
        this.kitAt('sign', p.x, -0.05, p.z, h, (rp.hi - rp.lo) / 4.5);
      } else {
        const y = groundS(t, rp.s - 5) - 0.1;
        across('ramp_deck', rp.s - 5, y, rp.lo, rp.hi, 1.4);
        const p = at(t, rp.s - 5, 0);
        for (const l of [rp.lo, rp.hi])
          this.kitAt('ramp_side', p.x - Math.cos(p.h) * l, y, p.z + Math.sin(p.h) * l, p.h);
      }
      const lats = rp.size === 2 ? [-6, 0, 6] : [mid];
      for (const back of rp.size === 2 ? [20, 26, 32] : [14, 18])
        for (const l of lats) {
          const q = at(t, rp.s - back, l);
          this.kitAt('chevron', q.x, gy(q.x, q.z) + 0.06, q.z, q.h);
        }
    }

    // Boost pads: a dark plate with a yellow frame, and chevrons that stream forward on top.
    if (t.pads.length) {
      const tex = chevronTex();
      tex.repeat.set(1, 2.5);
      this.flows.push([tex, -2.2]);
      const glow = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(3.2, 5.2).rotateX(-Math.PI / 2).rotateY(Math.PI),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: true }),
        t.pads.length,
      );
      t.pads.forEach((pd, i) => {
        const y = gy(pd.x, pd.z);
        this.kitAt('pad', pd.x, y + 0.08, pd.z, pd.h);
        tmpQ.setFromAxisAngle(UP, pd.h);
        glow.setMatrixAt(i, tmpM.compose(tmpP.set(pd.x, y + 0.16, pd.z), tmpQ, tmpS.set(1, 1, 1)));
      });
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

    // Floating junk
    [0, 1, 2].forEach((ki) => {
      const b = new Batch();
      for (const d of t.debris.filter((x) => x.kind === ki && !t.land)) b.add(d.x, 0.15, d.z, d.s, d.r / 1.4);
      this.kitBatches.push([b, `junk${ki}`]);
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
      this.stat(arch, p.x, gy(p.x, p.z), p.z, p.h);
      arch.dispose();
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(w * 1.05, w * 0.26, 0.25),
        new THREE.MeshBasicMaterial({ map: bannerTex(text, color, '#ffffff') }),
      );
      banner.position.set(p.x, gy(p.x, p.z) + w * 0.62 - w * 0.2, p.z);
      banner.rotation.y = p.h;
      this.scene.add(banner);
      if (checker) {
        const tex = checkerTex();
        const strip = new THREE.Mesh(
          new THREE.PlaneGeometry(w * 2, 2).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ map: tex }),
        );
        strip.position.set(p.x, gy(p.x, p.z) + 0.06, p.z);
        strip.rotation.y = p.h;
        this.scene.add(strip);
      }
    };
    gate(16, 'เริ่ม · ซิ่งกู้ภัย!', '#2f7fd0', false);
    gate(t.finish, 'เส้นชัย · ศูนย์อพยพ', '#3fa34d', true);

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
      const py = groundS(t, s);
      this.stat(posts, p.x, py - 1, p.z, p.h + Math.PI / 2);
      posts.dispose();
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 1.2, 0.15),
        new THREE.MeshBasicMaterial({ map: bannerTex(zone.name, '#1f5fa8', '#ffffff') }),
      );
      board.position.set(p.x, py + 3.4, p.z);
      board.rotation.y = p.h;
      this.scene.add(board);
    }
  }

  private makeBoat(): BoatObj {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const hull = new THREE.Mesh(new THREE.BufferGeometry(), this.kit);
    body.add(hull);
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
        new THREE.Vector3(
          i % 2 ? -0.55 : 0.55,
          (this.track.land ? 1.2 : 0.75) + Math.floor(i / 6) * 0.9,
          -0.5 - Math.floor((i % 6) / 2) * 0.62,
        ),
      );
    this.scene.add(g);
    return { g, body, hull, sparks, flame, shield, prop, wake, shadow, sirens, seats, mh: 0, lx: NaN, lz: NaN };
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
      const land = this.track.land;
      o.g.position.set(b.x, b.gy + b.y, b.z);
      o.g.rotation.y = b.yaw;
      const mx = b.x - o.lx;
      const mz = b.z - o.lz;
      if (!(mx * mx + mz * mz < 1)) {
        o.mh = mx * mx + mz * mz < 25 ? Math.atan2(mx, mz) : b.yaw;
        o.lx = b.x;
        o.lz = b.z;
      }
      // Lean into drifts and bob on the water.
      const lean = b.drift * 0.18 + (b.f & F_STUN ? Math.sin(t * 30) * 0.08 : 0);
      o.body.rotation.z += (lean - o.body.rotation.z) * Math.min(1, dt * 8);
      // The hull really slides now; a little extra swing still sells it.
      o.body.rotation.y += (-b.drift * 0.12 - o.body.rotation.y) * Math.min(1, dt * 7);
      // On land the truck tips with the slope (and its jumps); on water it bobs.
      o.body.rotation.x = land
        ? -b.pt
        : b.y > 0.05
          ? -0.15
          : Math.sin(t * 3 + i) * 0.025 - Math.min(0.08, b.spd * 0.003);
      o.body.position.y =
        b.y > 0.05
          ? 0
          : land
            ? Math.sin(t * 30 + i) * Math.min(0.04, b.spd * 0.002)
            : Math.sin(t * 2.4 + i * 1.7) * 0.06;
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
      o.wake.visible = !land && b.y < 0.1 && b.spd > 4;
      o.wake.scale.set(1 + b.spd / 30, 1, 1 + b.spd / 9);
      o.shadow.position.y = (land ? 0.15 : 0.05) - b.y;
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
      const y = g.y + (this.track.land ? groundS(this.track, g.s) : 0);
      put(i, g.x, y + Math.abs(Math.sin(t * 4 + i)) * 0.22, g.z, t * 0.6 + i, Math.sin(t * 6 + i) * 0.12);
    });
    for (const l of v.loose)
      put(
        l[0],
        l[2],
        groundAt(this.track, l[2], l[4]) + l[3] - (l[1] === 3 ? 0.7 : 0.3),
        l[4],
        t * 2 + l[0],
        Math.sin(t * 8) * 0.2,
      );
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
        tmpM.compose(
          tmpP.set(bx.x, (this.boxY[i] ?? 0) + 1.3 + Math.sin(t * 2 + i) * 0.2, bx.z),
          tmpQ,
          tmpS.set(s, s, s),
        ),
      );
      tmpQ.identity();
      const g = s * (1 + Math.sin(t * 3 + i) * 0.12);
      this.glow.setMatrixAt(i, tmpM.compose(tmpP.set(bx.x, (this.boxY[i] ?? 0) + 0.12, bx.z), tmpQ, tmpS.set(g, g, g)));
    });
    this.boxes.instanceMatrix.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;

    this.rings.forEach((r, i) => {
      const ri = v.rings[i];
      r.visible = !!ri;
      if (!ri) return;
      const p = Math.min(1, Math.max(0, ri[4]));
      const g0 = groundAt(this.track, ri[0], ri[1]);
      const g1 = groundAt(this.track, ri[2], ri[3]);
      r.position.set(
        ri[0] + (ri[2] - ri[0]) * p,
        g0 + (g1 - g0) * p + 1.4 + Math.sin(Math.PI * p) * 4.5 - p * 0.8,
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
      const y0 = b.gy + b.y + 1.8;
      const y1 = groundAt(this.track, l[2], l[4]) + l[3] + 0.8;
      for (let k = 0; k < 8; k++) {
        const f = k / 7;
        const sag = Math.sin(Math.PI * f) * 0.6;
        pos.setXYZ(k, bx + (l[2] - bx) * f, y0 + (y1 - y0) * f - sag, bz + (l[4] - bz) * f);
      }
      pos.needsUpdate = true;
    });
    this.waves.forEach((w, i) => {
      const wv = v.waves[i];
      w.visible = !!wv;
      if (!wv) return;
      w.position.set(wv[0], groundAt(this.track, wv[0], wv[1]), wv[1]);
      w.rotation.y = wv[2];
      w.scale.set(1, 1 + Math.sin(t * 12) * 0.08, 1);
    });
    this.anchors.forEach((a, i) => {
      const an = v.anchors[i];
      a.visible = !!an;
      if (!an) return;
      a.position.set(an[0], groundAt(this.track, an[0], an[1]) + 0.3 + Math.sin(t * 3 + i) * 0.1, an[1]);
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
    // Ground under the boat being followed: the camera stays above land near that height (not on
    // the trestle overhead, nor under it).
    let gy = Number.NaN;
    if (cam.k === 'chase' || cam.k === 'side') {
      const b = v.boats[cam.team];
      if (!b) return;
      gy = b.gy;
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
        // Behind where the boat is going, not where its nose points: a drift shows the hull sideways.
        const mh = b.spd > 4 ? (this.boats[cam.team]?.mh ?? b.yaw) : b.yaw;
        this.camH += angleDiff(mh, this.camH) * (1 - Math.exp(-dt * 4.5));
        const cx = Math.sin(this.camH);
        const cz = Math.cos(this.camH);
        const back = cam.high ? 8 : cam.far ? 11 : 6.6;
        // A pickup with crew in the bed stands taller than a boat: sit a little higher behind it.
        const up = (cam.high ? 7.5 : cam.far ? 5.2 : 2.7) + (this.track.land ? 0.6 : 0);
        const swing = cam.high ? 0 : -b.drift * 0.9;
        const ahead = cam.high ? 14 : 9;
        pos.set(b.x - cx * back - cz * swing, b.gy + b.y * 0.7 + up, b.z - cz * back + cx * swing);
        look.set(b.x + cx * ahead, b.gy + b.y * 0.85 + (cam.high ? 0.4 : 1.3), b.z + cz * ahead);
        // In a narrow shortcut: close behind, under its low roof, on its centre line clear of the posts.
        const c = b.f & F_CUT ? this.track.cuts.find((c) => Math.abs(cutLocal(c, b.x, b.z).d) < c.half + 2) : null;
        if (c) {
          const u = cutLocal(c, b.x, b.z).u;
          const p = cutAt(c, u - 4.4, 0);
          const l = cutAt(c, u + 9, 0);
          pos.set(p.x, b.gy + b.y * 0.7 + 2.5, p.z);
          look.set(l.x, b.gy + 1.3, l.z);
          this.camH = c.h;
        }
        fov = (this.phone ? 76 : 62) + (cam.high ? 4 : Math.max(0, Math.min(7, (b.spd - 14) * 0.6)));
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
        pos.set(b.x - dx * 2.2 - rx * 0.8, b.gy + b.y + 3.2, b.z - dz * 2.2 - rz * 0.8);
        look.set(b.x + rx * 14 + dx * 7, b.gy + 0.6, b.z + rz * 14 + dz * 7);
        fov = 72;
        k = 1 - Math.exp(-dt * 14);
      }
    } else if (cam.k === 'over') {
      const list = cam.teams.map((i) => v.boats[i]).filter((b): b is NonNullable<typeof b> => !!b);
      if (!list.length) return;
      let cx = 0;
      let cz = 0;
      let cy = 0;
      let h = 0;
      for (const b of list) {
        cx += b.x / list.length;
        cz += b.z / list.length;
        cy += b.gy / list.length;
      }
      let spread = 10;
      for (const b of list) spread = Math.max(spread, Math.hypot(b.x - cx, b.z - cz));
      for (const b of list) h += b.yaw / list.length;
      const dist = Math.min(150, 22 + spread * 1.4);
      pos.set(cx - Math.sin(h) * dist * 0.75, cy + dist * 0.75, cz - Math.cos(h) * dist * 0.75);
      look.set(cx + Math.sin(h) * 6, cy, cz + Math.cos(h) * 6);
      k = 1 - Math.exp(-dt * 2.5);
    } else {
      if (!this.camInit && cam.yaw !== undefined) this.orbitA = cam.yaw + 2.3;
      this.orbitA += dt * 0.35;
      const y = (cam.y ?? 0) + groundAt(this.track, cam.x, cam.z);
      pos.set(cam.x + Math.sin(this.orbitA) * 11, 4.5 + y * 0.8, cam.z + Math.cos(this.orbitA) * 11);
      look.set(cam.x, 1.2 + y, cam.z);
      k = 1 - Math.exp(-dt * 5);
    }
    if (!this.camInit) {
      this.camPos.copy(pos);
      this.camLook.copy(look);
      this.camInit = true;
    }
    this.camPos.lerp(pos, k);
    // Never under a hill between the camera and the truck.
    if (this.track.land && !Number.isNaN(gy)) {
      const g = groundAt(this.track, this.camPos.x, this.camPos.z);
      if (g < gy + 5) this.camPos.y = Math.max(this.camPos.y, g + 1.2);
    }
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
    this.time += dt * this.slow;
    this.uTime.value = this.time;
    this.place(dt);
    this.aim(cam, dt);
    if (this.view) this.fx.update(this.view, this.camera, this.renderer.domElement.height);
    this.sky.position.set(this.camera.position.x, 0, this.camera.position.z);
    if (this.clouds) this.clouds.rotation.y = this.time * 0.004;
    for (const [tex, v] of this.flows) tex.offset.y = (this.time * v) % 1;
    for (const b of this.blades)
      b.quaternion.copy(b.userData.q).multiply(tmpQ.setFromAxisAngle(AXIS_Z, this.time * 1.6));
    const above = this.camera.position.y > 7.2;
    for (const o of this.roofs) o.visible = !above;
    this.atmosphere(dt);
    if (this.back) {
      this.back.update(this.camera, this.time);
      this.renderer.autoClear = false;
      this.renderer.clear();
      this.renderer.render(this.back.scene, this.back.camera);
      this.renderer.clearDepth();
      this.renderer.render(this.scene, this.camera);
    } else this.renderer.render(this.scene, this.camera);
  }

  /** Under the forest canopy the light turns green and shady and the haze closes in. */
  private atmosphere(dt: number) {
    const t = this.track;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < t.n; i += 2) {
      const d = ((t.X[i] ?? 0) - this.camLook.x) ** 2 + ((t.Z[i] ?? 0) - this.camLook.z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    const decor = t.map.zones[t.ZONE[best] ?? 0]?.decor;
    const want = decor === 'forest' && bd < 60 * 60 ? 1 : 0;
    this.forest += (want - this.forest) * Math.min(1, dt * 1.2);
    this.smoke += ((decor === 'burning' ? 1 : 0) - this.smoke) * Math.min(1, dt * 0.8);
    const f = this.forest;
    const sm = this.smoke;
    this.fog.color
      .set(t.map.fog)
      .lerp(FOREST_FOG, f * 0.75)
      .lerp(SMOKE_FOG, sm * 0.6);
    this.fog.near = (this.phone ? 60 : 100) * (1 - 0.55 * f - 0.5 * sm);
    this.fog.far = (this.phone ? 200 : 400) * (1 - 0.5 * f - 0.35 * sm);
    this.renderer.setClearColor(this.fog.color);
    this.hemi.color
      .set(t.land ? '#ffe2c4' : '#eaf6ff')
      .lerp(FOREST_LIGHT, f)
      .lerp(SMOKE_LIGHT, sm * 0.7);
    this.hemi.intensity = 1.5 - 0.3 * f;
    this.sun.intensity = 2.0 - 0.7 * f;
  }

  dispose() {
    this.disposed = true;
    this.back?.dispose();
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

/** A copy of a kit piece with its pure magenta parts painted `hex`. */
function teamPaint(geo: THREE.BufferGeometry, hex: string) {
  const g = geo.clone();
  const c = g.attributes.color as THREE.BufferAttribute | undefined;
  const team = new THREE.Color(hex);
  if (c)
    for (let i = 0; i < c.count; i++)
      if (c.getX(i) > 0.95 && c.getY(i) < 0.05 && c.getZ(i) > 0.95) c.setXYZ(i, team.r, team.g, team.b);
  return g;
}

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
        gy: L(aa.gy, bb.gy),
        pt: L(aa.pt, bb.pt),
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
