import * as THREE from 'three';
import { PAL, PIXELS, type PixelKind } from './pixels';
import { F_NITRO, F_PROP, F_SHIELD, F_STUN, type View } from './protocol';
import { TEAM_COLORS } from './sim';
import { at, halfAt, rng, STEP_M, type Track } from './track';

/**
 * The low-poly 3D course, drawn the same on the big screen and on every phone: a flooded lane marked
 * with buoys, houses and trees standing in the water, grandmas waving on flat roofs, item boxes,
 * ramps, junk, and the boats. Flat colours, no shadows, no textures but the pixel-art boxes and
 * banners, and everything repeated is instanced, so a mid-range phone keeps up.
 */

export type Cam =
  | { k: 'chase'; team: number; far?: boolean }
  | { k: 'side'; team: number; side: -1 | 1 }
  | { k: 'over'; teams: number[] }
  | { k: 'orbit'; x: number; z: number };

const C = {
  lane: '#4a8cc0',
  water: '#3a76aa',
  buoyA: '#e89b2d',
  buoyB: '#f4ecd8',
  ramp: '#f6d14a',
  rampSide: '#9a6232',
  skin: '#f1c9a5',
  hair: '#e6e6e6',
  grandma: '#7a5aa6',
  hull: '#f4ecd8',
  trunk: '#7a5230',
  leaf: '#4f8545',
  leaf2: '#3f7a3a',
  roofs: ['#c8432b', '#8a5a2b', '#2f6a9e', '#5e8a4a', '#9e2a17', '#6b6b6b'],
  walls: ['#f4ecd8', '#e8d2a8', '#d9c0a0', '#cfd8dc', '#f2dcc0', '#bfae94'],
};

const mat = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

/** A wedge 1×1×1: flat at the back edge (z = 0), rising to y = 1 at z = 1. */
function wedge() {
  const g = new THREE.BufferGeometry();
  const p = [
    // slope
    -0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 1, -0.5, 0, 0, 0.5, 1, 1, -0.5, 1, 1,
    // back face
    -0.5, 0, 1, -0.5, 1, 1, 0.5, 1, 1, -0.5, 0, 1, 0.5, 1, 1, 0.5, 0, 1,
    // sides
    -0.5, 0, 0, -0.5, 1, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0, 1, 0.5, 1, 1,
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** A pitched roof 1 wide (x), 1 deep (z), 1 high. */
function prism() {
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

/** A boat hull: a box that narrows and lifts toward the bow (+z). */
function hullGeo() {
  const g = new THREE.BoxGeometry(2, 0.9, 4.2, 1, 1, 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const y = pos.getY(i);
    if (z > 2) {
      pos.setX(i, pos.getX(i) * 0.25);
      if (y > 0) pos.setY(i, y + 0.25);
    }
    if (y < 0) pos.setX(i, pos.getX(i) * 0.75);
  }
  g.computeVertexNormals();
  return g;
}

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
  cv.height = 96;
  const c = cv.getContext('2d');
  if (c) {
    c.fillStyle = bg;
    c.fillRect(0, 0, 512, 96);
    c.fillStyle = fg;
    c.font = 'bold 60px Anuphan, "IBM Plex Sans Thai Looped", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 256, 52);
  }
  const t = new THREE.CanvasTexture(cv);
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
  seats: THREE.Vector3[];
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const SPARK = ['#8fd3f4', '#e89b2d', '#b77bff'];

export class World {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  private boats: BoatObj[] = [];
  private gBody: THREE.InstancedMesh;
  private gHead: THREE.InstancedMesh;
  private gHair: THREE.InstancedMesh;
  private boxes: THREE.InstancedMesh;
  private rings: THREE.Mesh[] = [];
  private ropes: THREE.Line[] = [];
  private waves: THREE.Mesh[] = [];
  private anchors: THREE.Mesh[] = [];
  private view: View | null = null;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camInit = false;
  private time = 0;
  private fov: number;
  private orbitA = 0;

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
    this.scene.background = new THREE.Color(map.sky);
    this.scene.fog = new THREE.Fog(map.fog, phone ? 50 : 90, phone ? 190 : 380);
    this.fov = phone ? 68 : 55;
    this.camera = new THREE.PerspectiveCamera(this.fov, 16 / 9, 0.3, phone ? 220 : 420);

    this.scene.add(new THREE.HemisphereLight('#e8f4ff', '#2d5a80', 1.6));
    const sun = new THREE.DirectionalLight('#fff4e0', 1.8);
    sun.position.set(-40, 80, -30);
    this.scene.add(sun);

    this.buildWater();
    this.buildBanks();
    this.buildCourse();

    const nG = track.grandmas.length + MAXSEATS * teams;
    this.gBody = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.42, 0.95, 6), mat(C.grandma), nG);
    this.gHead = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.26, 0), mat(C.skin), nG);
    this.gHair = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.17, 0), mat(C.hair), nG);
    for (const m of [this.gBody, this.gHead, this.gHair]) {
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

    for (let i = 0; i < teams; i++) this.boats.push(this.makeBoat(i));
    const ringGeo = new THREE.TorusGeometry(0.75, 0.2, 5, 10);
    const ringMat = mat('#d8432b');
    const bigMat = mat('#f6d14a');
    for (let i = 0; i < 16; i++) {
      const r = new THREE.Mesh(ringGeo, i % 2 ? bigMat : ringMat);
      r.visible = false;
      this.rings.push(r);
      this.scene.add(r);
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
    const anchorGeo = new THREE.OctahedronGeometry(0.8, 0);
    const anchorMat = mat('#3a3f45');
    for (let i = 0; i < 8; i++) {
      const w = new THREE.Mesh(waveGeo, waveMat);
      w.visible = false;
      this.waves.push(w);
      this.scene.add(w);
    }
    for (let i = 0; i < 16; i++) {
      const a = new THREE.Mesh(anchorGeo, anchorMat);
      a.visible = false;
      this.anchors.push(a);
      this.scene.add(a);
    }
  }

  private buildWater() {
    const t = this.track;
    // The far water, one big plane under everything.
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
    const pad = 300;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX + pad * 2, maxZ - minZ + pad * 2), mat(C.water));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set((minX + maxX) / 2, -0.05, (minZ + maxZ) / 2);
    this.scene.add(sea);
    // The lane, a lighter ribbon so the way ahead always reads.
    const pos: number[] = [];
    const idx: number[] = [];
    const every = 2;
    let k = 0;
    for (let i = 0; i < t.n; i += every, k++) {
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
    const lane = new THREE.Mesh(g, mat(C.lane, { side: THREE.DoubleSide }));
    lane.position.y = 0.01;
    this.scene.add(lane);
  }

  private buildBanks() {
    const t = this.track;
    const r = rng(t.map.id.length * 7919 + 13);
    const walls: { x: number; z: number; h: number; w: number; d: number; y: number; rot: number; c: string }[] = [];
    const roofs: { x: number; z: number; h: number; w: number; d: number; y: number; rot: number; c: string }[] = [];
    const trees: { x: number; z: number; s: number }[] = [];
    const flat = new Set<number>();
    // Grandma houses first: flat roofs at the right height.
    for (const gs of t.grandmas) {
      const key = Math.round(gs.s / 12) * 2 + (gs.side > 0 ? 1 : 0);
      if (flat.has(key)) continue;
      flat.add(key);
      const p = at(t, gs.s + 1.5, gs.lat + gs.side * 1.2);
      walls.push({ x: p.x, z: p.z, w: 6, d: 7, h: gs.y + 1, y: -1, rot: p.h, c: C.walls[Math.floor(r() * 6)]! });
    }
    for (let s = 20; s < t.length - 20; s += 9 + r() * 6) {
      for (const side of [-1, 1] as const) {
        const key = Math.round(s / 12) * 2 + (side > 0 ? 1 : 0);
        if (flat.has(key) || flat.has(key - 2) || flat.has(key + 2)) continue;
        const zone = t.map.zones[t.ZONE[Math.round(s / STEP_M)] ?? 0];
        const decor = zone?.decor ?? 'village';
        const half = halfAt(t, s);
        if (decor === 'fields' && r() < 0.65) {
          const p = at(t, s, side * (half + 4 + r() * 14));
          trees.push({ x: p.x, z: p.z, s: 0.8 + r() * 0.8 });
          continue;
        }
        const lat = side * (half + 5 + r() * 3);
        const p = at(t, s, lat);
        const w = 4.5 + r() * 2.5;
        const d = 5 + r() * 3;
        const h = decor === 'market' ? 2.2 + r() : 2.6 + r() * 2.2;
        const wallC = decor === 'temple' ? (r() < 0.5 ? '#f4ecd8' : '#e8d2a8') : C.walls[Math.floor(r() * 6)]!;
        walls.push({ x: p.x, z: p.z, w, d, h: h + 1, y: -1, rot: p.h, c: wallC });
        const roofC = decor === 'temple' ? (r() < 0.5 ? '#c8432b' : '#e89b2d') : C.roofs[Math.floor(r() * 6)]!;
        const tall = decor === 'temple' ? 2.6 : 1.4 + r() * 0.6;
        roofs.push({ x: p.x, z: p.z, w: w + 0.6, d: d + 0.6, h: tall, y: h, rot: p.h, c: roofC });
        if (decor === 'market') {
          // Striped awnings over the water.
          const a = at(t, s, side * (half + 2.2));
          roofs.push({
            x: a.x,
            z: a.z,
            w: 3,
            d: w,
            h: 0.4,
            y: 1.8,
            rot: a.h + Math.PI / 2,
            c: r() < 0.5 ? '#f6d14a' : '#d8432b',
          });
        }
        if (r() < 0.35) {
          const q = at(t, s + 4, side * (half + 10 + r() * 8));
          trees.push({ x: q.x, z: q.z, s: 0.8 + r() * 0.7 });
        }
      }
    }
    // Far houses behind the first row, for a fuller skyline on the big screen.
    if (!this.phone)
      for (let s = 30; s < t.length; s += 16 + r() * 10)
        for (const side of [-1, 1] as const) {
          const p = at(t, s, side * (halfAt(t, s) + 18 + r() * 10));
          const h = 2.5 + r() * 3;
          walls.push({ x: p.x, z: p.z, w: 5, d: 5, h: h + 1, y: -1, rot: p.h, c: C.walls[Math.floor(r() * 6)]! });
          roofs.push({ x: p.x, z: p.z, w: 5.6, d: 5.6, h: 1.5, y: h, rot: p.h, c: C.roofs[Math.floor(r() * 6)]! });
        }

    const place = (geo: THREE.BufferGeometry, list: typeof walls, yOrigin: 'base' | 'center') => {
      const m = new THREE.InstancedMesh(geo, mat('#ffffff'), list.length);
      const col = new THREE.Color();
      list.forEach((o, i) => {
        tmpQ.setFromAxisAngle(UP, o.rot);
        tmpS.set(o.w, o.h, o.d);
        tmpP.set(o.x, yOrigin === 'center' ? o.y + o.h / 2 : o.y, o.z);
        tmpM.compose(tmpP, tmpQ, tmpS);
        m.setMatrixAt(i, tmpM);
        m.setColorAt(i, col.set(o.c));
      });
      m.frustumCulled = false;
      this.scene.add(m);
    };
    place(new THREE.BoxGeometry(1, 1, 1), walls, 'center');
    place(prism(), roofs, 'base');

    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 1, 5), mat(C.trunk), trees.length);
    const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.6, 0), mat(C.leaf), trees.length);
    trees.forEach((o, i) => {
      tmpQ.identity();
      tmpM.compose(tmpP.set(o.x, 1.5 * o.s, o.z), tmpQ, tmpS.set(o.s, 3 * o.s, o.s));
      trunk.setMatrixAt(i, tmpM);
      tmpM.compose(tmpP.set(o.x, 3.4 * o.s, o.z), tmpQ, tmpS.set(o.s, o.s * 1.1, o.s));
      leaf.setMatrixAt(i, tmpM);
    });
    for (const m of [trunk, leaf]) {
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }

  private buildCourse() {
    const t = this.track;
    // Buoys on both edges of the lane.
    const pts: [number, number, number][] = [];
    for (let s = 0; s < t.length; s += 8)
      for (const side of [-1, 1]) {
        const p = at(t, s, side * (halfAt(t, s) + 0.2));
        pts.push([p.x, p.z, Math.round(s / 8) % 2]);
      }
    const buoyGeo = new THREE.IcosahedronGeometry(0.45, 0);
    for (const which of [0, 1]) {
      const list = pts.filter((p) => p[2] === which);
      const m = new THREE.InstancedMesh(buoyGeo, mat(which ? C.buoyA : C.buoyB), list.length);
      list.forEach((p, i) => {
        tmpM.makeTranslation(p[0], 0.2, p[1]);
        m.setMatrixAt(i, tmpM);
      });
      m.frustumCulled = false;
      this.scene.add(m);
    }
    // Ramps
    const wg = wedge();
    const rm = mat(C.ramp);
    for (const rp of t.ramps) {
      const mid = (rp.lo + rp.hi) / 2;
      const p = at(t, rp.s - 5, mid);
      const m = new THREE.Mesh(wg, rm);
      m.scale.set(rp.hi - rp.lo, 1.2, 5);
      m.position.set(p.x, -0.1, p.z);
      m.rotation.y = p.h;
      this.scene.add(m);
      // A pair of arrows painted ahead of each ramp.
      const q = at(t, rp.s - 14, mid);
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(1, 2.4, 3), mat('#f6d14a'));
      arrow.rotation.set(Math.PI / 2, 0, 0);
      const holder = new THREE.Group();
      holder.add(arrow);
      holder.position.set(q.x, 0.08, q.z);
      holder.rotation.y = q.h;
      arrow.scale.set(1, 1, 0.1);
      this.scene.add(holder);
    }
    // Floating junk
    const kinds = [
      { geo: new THREE.CylinderGeometry(0.4, 0.4, 3, 6).rotateZ(Math.PI / 2), m: mat('#7a5230') },
      { geo: new THREE.BoxGeometry(1.4, 1, 1.4), m: mat('#b98a4a') },
      { geo: new THREE.BoxGeometry(1.8, 0.7, 2.6), m: mat('#c8432b') },
    ];
    kinds.forEach((k, ki) => {
      const list = t.debris.filter((d) => d.kind === ki);
      const m = new THREE.InstancedMesh(k.geo, k.m, list.length);
      list.forEach((d, i) => {
        tmpQ.setFromAxisAngle(UP, d.s);
        tmpM.compose(tmpP.set(d.x, 0.15, d.z), tmpQ, tmpS.set(d.r / 1.4, d.r / 1.4, d.r / 1.4));
        m.setMatrixAt(i, tmpM);
      });
      m.frustumCulled = false;
      this.scene.add(m);
    });
    // Start and finish gates.
    const gate = (s: number, text: string, bg: string) => {
      const w = halfAt(t, s) + 1;
      const p = at(t, s, 0);
      const g = new THREE.Group();
      const post = new THREE.CylinderGeometry(0.35, 0.35, 7, 6);
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(post, mat('#f4ecd8'));
        m.position.set(side * w, 3.5, 0);
        g.add(m);
      }
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(w * 2, 1.8, 0.3),
        new THREE.MeshBasicMaterial({ map: bannerTex(text, bg, '#ffffff') }),
      );
      banner.position.y = 6.4;
      banner.rotation.y = Math.PI;
      g.add(banner);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.h;
      this.scene.add(g);
    };
    gate(16, 'เริ่ม · ซิ่งกู้ภัย!', '#2f7fd0');
    gate(t.length - 30, 'เส้นชัย · ศูนย์อพยพ', '#3fa34d');
    // The evacuation centre on a hill past the line.
    const end = at(t, t.length + 30, 0);
    const hill = new THREE.Mesh(new THREE.CylinderGeometry(18, 34, 6, 9), mat('#5e8a4a'));
    hill.position.set(end.x, 0, end.z);
    this.scene.add(hill);
    for (let i = 0; i < 3; i++) {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.2, 4), mat(i === 1 ? '#f4ecd8' : '#2f7fd0'));
      const p = at(t, t.length + 26 + (i - 1) * 3, (i - 1) * 7);
      tent.position.set(p.x, 4.6, p.z);
      tent.rotation.y = Math.PI / 4 + p.h;
      this.scene.add(tent);
    }
    // Two bridges over the last stretch.
    for (const s of [t.length - 330, t.length - 140]) {
      const w = halfAt(t, s) + 4;
      const p = at(t, s, 0);
      const g = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.8, 5), mat('#b9c1c8'));
      deck.position.y = 6;
      g.add(deck);
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7, 4), mat('#8b939b'));
        pier.position.set(side * w, 2.5, 0);
        g.add(pier);
      }
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.h;
      this.scene.add(g);
    }
  }

  private makeBoat(team: number): BoatObj {
    const color = TEAM_COLORS[team] ?? '#888888';
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const hull = new THREE.Mesh(hullGeo(), mat(C.hull));
    hull.position.y = 0.25;
    body.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.3, 3.4), mat(color));
    stripe.position.set(0, 0.45, -0.3);
    body.add(stripe);
    const console_ = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.6), mat('#5b636b'));
    console_.position.set(0, 1.0, 0.7);
    body.add(console_);
    // Driver at the console, thrower at the stern, both in the team colour.
    const person = (x: number, z: number, h: number) => {
      const p = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, h, 6), mat(color));
      b.position.y = h / 2;
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 0), mat(C.skin));
      head.position.y = h + 0.25;
      const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, h * 0.5, 6), mat('#e89b2d'));
      vest.position.y = h * 0.62;
      p.add(b, vest, head);
      p.position.set(x, 0.7, z);
      return p;
    };
    body.add(person(0, 0.05, 1.0));
    body.add(person(0.45, -1.7, 1.05));
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.6), mat('#1d1b18'));
    motor.position.set(0, 0.6, -2.3);
    body.add(motor);
    const prop = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.3, 0.08), mat('#f6d14a'));
      blade.rotation.z = (i * Math.PI * 2) / 3;
      prop.add(blade);
    }
    prop.position.set(0, 0.6, -2.7);
    prop.visible = false;
    body.add(prop);
    const sparks: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.35, 0),
        new THREE.MeshBasicMaterial({ color: SPARK[0] }),
      );
      sp.position.set(side * 0.9, 0.3, -2.2);
      sp.visible = false;
      body.add(sp);
      sparks.push(sp);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 1.6, 6),
      new THREE.MeshBasicMaterial({ color: '#f6a02d' }),
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, 0.6, -3.3);
    flame.visible = false;
    body.add(flame);
    const shield = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.8, 1),
      new THREE.MeshBasicMaterial({ color: '#8fd3f4', transparent: true, opacity: 0.25, wireframe: true }),
    );
    shield.position.y = 0.9;
    shield.visible = false;
    body.add(shield);
    const wakeGeo = new THREE.BufferGeometry();
    wakeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -1.4, 0, -1, 1.4, 0, -1], 3));
    const wake = new THREE.Mesh(
      wakeGeo,
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
    );
    wake.position.set(0, 0.05, -1.8);
    g.add(wake);
    // Bench seats along the stern for rescued grandmas, two by two.
    const seats: THREE.Vector3[] = [];
    for (let i = 0; i < MAXSEATS; i++)
      seats.push(
        new THREE.Vector3(i % 2 ? -0.55 : 0.55, 0.75 + Math.floor(i / 6) * 0.9, -0.6 - Math.floor((i % 6) / 2) * 0.62),
      );
    this.scene.add(g);
    return { g, body, sparks, flame, shield, prop, wake, seats };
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
    v.boats.forEach((b, i) => {
      const o = this.boats[i];
      if (!o) return;
      o.g.position.set(b.x, b.y, b.z);
      o.g.rotation.y = b.yaw;
      // Lean into drifts and bob on the water.
      const lean = b.drift * 0.18 + (b.f & F_STUN ? Math.sin(t * 30) * 0.08 : 0);
      o.body.rotation.z += (lean - o.body.rotation.z) * Math.min(1, dt * 8);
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
      o.flame.visible = (b.f & F_NITRO) !== 0;
      if (o.flame.visible) o.flame.scale.set(1, 1 + Math.sin(t * 50) * 0.3, 1);
      o.shield.visible = (b.f & F_SHIELD) !== 0;
      o.shield.rotation.y = t;
      o.prop.visible = (b.f & F_PROP) !== 0;
      o.prop.rotation.z = t * 25;
      o.wake.visible = b.y < 0.1 && b.spd > 4;
      o.wake.scale.set(1 + b.spd / 20, 1, 1 + b.spd / 4);
    });

    // Grandmas: on roofs, on ropes and floating, on decks.
    const gone = new Set(v.gone);
    let n = 0;
    const put = (x: number, y: number, z: number, rot: number, wave: number) => {
      tmpQ.setFromAxisAngle(UP, rot);
      tmpS.set(1, 1, 1);
      this.gBody.setMatrixAt(n, tmpM.compose(tmpP.set(x, y + 0.48, z), tmpQ, tmpS));
      this.gHead.setMatrixAt(n, tmpM.compose(tmpP.set(x, y + 1.2, z), tmpQ, tmpS));
      this.gHair.setMatrixAt(n, tmpM.compose(tmpP.set(x + Math.sin(wave) * 0.05, y + 1.42, z), tmpQ, tmpS));
      n++;
    };
    this.track.grandmas.forEach((g, i) => {
      if (gone.has(i)) return;
      put(g.x, g.y + Math.abs(Math.sin(t * 4 + i)) * 0.25, g.z, t + i, t * 6 + i);
    });
    for (const l of v.loose) put(l[2], l[3] - (l[1] === 3 ? 0.7 : 0.3), l[4], t * 2 + l[0], t * 8);
    v.boats.forEach((b, i) => {
      const o = this.boats[i];
      if (!o) return;
      o.g.updateMatrixWorld();
      for (let k = 0; k < Math.min(b.deck, MAXSEATS); k++) {
        const s = o.seats[k]!;
        tmpP.copy(s).applyMatrix4(o.body.matrixWorld);
        put(tmpP.x, tmpP.y - 0.75, tmpP.z, b.yaw + Math.PI, t * 5 + k);
      }
    });
    for (const m of [this.gBody, this.gHead, this.gHair]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }

    // Boxes spin; taken ones are gone until they come back.
    const off = new Set(v.off);
    this.track.boxes.forEach((bx, i) => {
      if (off.has(i)) tmpS.set(0, 0, 0);
      else tmpS.set(1, 1, 1);
      tmpQ.setFromEuler(new THREE.Euler(0.3, t * 1.6 + i, 0));
      this.boxes.setMatrixAt(i, tmpM.compose(tmpP.set(bx.x, 1.3 + Math.sin(t * 2 + i) * 0.2, bx.z), tmpQ, tmpS));
    });
    this.boxes.instanceMatrix.needsUpdate = true;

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
      r.material = ri[5] ? (this.rings[1]!.material as THREE.Material) : (this.rings[0]!.material as THREE.Material);
      r.scale.setScalar(ri[5] ? 1.7 : 1);
    });
    this.ropes.forEach((line, i) => {
      const rp = v.ropes[i];
      const b = rp ? v.boats[rp[0]] : undefined;
      const l = rp ? v.loose.find((x) => x[0] === rp[1]) : undefined;
      line.visible = !!(b && l);
      if (!b || !l) return;
      const pos = line.geometry.attributes.position as THREE.BufferAttribute;
      const bx = b.x - Math.sin(b.yaw) * 1.7;
      const bz = b.z - Math.cos(b.yaw) * 1.7;
      for (let k = 0; k < 8; k++) {
        const f = k / 7;
        const sag = Math.sin(Math.PI * f) * 0.6;
        pos.setXYZ(k, bx + (l[2] - bx) * f, 1.6 + (l[3] + 0.8 - 1.6) * f - sag, bz + (l[4] - bz) * f);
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
        const back = cam.far ? 13 : 8.5;
        const up = cam.far ? 6.5 : 3.8;
        pos.set(b.x - dx * back, b.y * 0.6 + up, b.z - dz * back);
        look.set(b.x + dx * 8, b.y * 0.8 + 1.2, b.z + dz * 8);
        if (b.f & F_NITRO) fov += 9;
        k = 1 - Math.exp(-dt * 7);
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
    this.camera.lookAt(this.camLook);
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
    this.place(dt);
    this.aim(cam, dt);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const x of mats) {
        (x as THREE.MeshBasicMaterial).map?.dispose();
        x.dispose();
      }
    });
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
