import * as THREE from 'three';
import type { Hl } from './highlight';
import type { Look } from './look';

/**
 * The highlight before the results, drawn into one 2D canvas so the same code shows it on the big
 * screen and records it on a phone. Shots, following HighlightStoryboard in the design:
 * 1. freeze the 2D game and zoom to the thrower (on a phone, which has no frozen frame, a title card);
 * 2. 3D, anime style: the throw, in slow motion with rays and speed lines;
 * 3. the camera rides along with the elder until she lands on the truck;
 * 4. low on the ground, looking up at the thrower pointing at the sky, the truck and elder behind.
 * The look is built from three.js shapes only; nothing is downloaded.
 */

export const FREEZE = 1.5;
const SHOT = 1.5;
const FLY = 3.5;
const LAND = 5.5;
const POSE = 5.8;
export const REEL_SECONDS = 8.8;

export interface ReelOpts {
  width: number;
  height: number;
  /** Canvas font family for the words, e.g. the page's display font. */
  font: string;
  /** The big screen's frame at the moment of the throw, and where the thrower stood on it. */
  freeze?: { img: CanvasImageSource; w: number; h: number; x: number; y: number };
}

const INK = '#1d1b18';
const PAPER = '#fbf8f2';
const ELDER: Look = {
  skin: '#f1c9a5',
  hairStyle: 'bun',
  hair: '#e9e4dc',
  shirt: '#b5537a',
  pants: '#6b4a2f',
  hat: 'none',
  hatColor: '#c8432b',
  vest: false,
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v: number) => {
  const x = clamp(v);
  return x * x * (3 - 2 * x);
};
const easeOut = (v: number) => 1 - (1 - clamp(v)) ** 3;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function rand(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ——— building blocks ———

class Kit {
  readonly ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  private grad: THREE.DataTexture;
  private mats = new Map<string, THREE.Material>();
  readonly geos: THREE.BufferGeometry[] = [];

  constructor() {
    this.grad = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]), 3, 1);
    this.grad.minFilter = THREE.NearestFilter;
    this.grad.magFilter = THREE.NearestFilter;
    this.grad.needsUpdate = true;
  }

  mat(color: string) {
    let m = this.mats.get(color);
    if (!m) {
      m = new THREE.MeshToonMaterial({ color, gradientMap: this.grad });
      this.mats.set(color, m);
    }
    return m;
  }

  geo<G extends THREE.BufferGeometry>(g: G) {
    this.geos.push(g);
    return g;
  }

  /** A toon mesh with a thick ink outline, like the 2D drawings. */
  add(parent: THREE.Object3D, g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, line = 1.08) {
    const m = new THREE.Mesh(this.geo(g), this.mat(color));
    m.position.set(x, y, z);
    if (line > 1) {
      const o = new THREE.Mesh(g, this.ink);
      o.scale.setScalar(line);
      m.add(o);
    }
    parent.add(m);
    return m;
  }

  dispose() {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats.values()) m.dispose();
    this.ink.dispose();
    this.grad.dispose();
  }
}

interface Rig {
  root: THREE.Group;
  hips: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  /** A pointing finger on the right hand, shown only in the last shot. */
  finger: THREE.Object3D;
}

/** A chibi person facing +z with the feet at the origin. */
function person(k: Kit, look: Look, elder = false): Rig {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.85;
  root.add(hips);

  const leg = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.16, 0, 0);
    k.add(g, new THREE.CapsuleGeometry(0.13, 0.5, 4, 10), look.pants, 0, -0.42, 0);
    k.add(g, new THREE.BoxGeometry(0.26, 0.14, 0.38), '#2b2622', 0, -0.8, 0.07);
    hips.add(g);
    return g;
  };
  const legL = leg(1);
  const legR = leg(-1);

  const torso = k.add(hips, new THREE.CapsuleGeometry(0.31, 0.36, 4, 14), look.shirt, 0, 0.46, 0);
  torso.scale.set(1, 1, 0.82);
  if (look.vest) {
    const v = k.add(hips, new THREE.CylinderGeometry(0.335, 0.33, 0.5, 16), '#ef7d22', 0, 0.42, 0, 1.04);
    v.scale.z = 0.84;
    const s = k.add(hips, new THREE.CylinderGeometry(0.345, 0.345, 0.08, 16), PAPER, 0, 0.36, 0, 1);
    s.scale.z = 0.85;
  }

  const arm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.42, 0.76, 0);
    k.add(g, new THREE.CapsuleGeometry(0.1, 0.52, 4, 10), look.shirt, 0, -0.34, 0);
    k.add(g, new THREE.SphereGeometry(0.13, 12, 10), look.skin, 0, -0.7, 0);
    hips.add(g);
    return g;
  };
  const armL = arm(1);
  const armR = arm(-1);
  const finger = k.add(armR, new THREE.CapsuleGeometry(0.045, 0.16, 3, 8), look.skin, 0, -0.88, 0.02, 1.15);
  finger.visible = false;

  const head = new THREE.Group();
  head.position.y = 1.22;
  hips.add(head);
  k.add(head, new THREE.SphereGeometry(0.4, 24, 18), look.skin);
  for (const s of [1, -1]) {
    k.add(head, new THREE.SphereGeometry(0.05, 8, 8), INK, s * 0.14, 0.0, 0.37, 1);
    k.add(head, new THREE.BoxGeometry(0.13, 0.03, 0.03), INK, s * 0.15, 0.11, 0.37, 1).rotation.z = s * -0.25;
    if (elder) {
      const ring = k.add(head, new THREE.TorusGeometry(0.085, 0.015, 6, 16), INK, s * 0.14, 0.0, 0.4, 1);
      ring.rotation.y = 0;
    }
  }
  const smile = k.add(head, new THREE.TorusGeometry(0.09, 0.02, 6, 14, Math.PI), INK, 0, -0.13, 0.36, 1);
  smile.rotation.z = Math.PI;

  // Hair: a cap tilted back so the face stays clear, plus the style's own extra.
  const cap = k.add(
    head,
    new THREE.SphereGeometry(0.43, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    look.hair,
    0,
    0.02,
    -0.03,
    1.05,
  );
  cap.rotation.x = -0.55;
  if (look.hairStyle === 'spiky') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const c = k.add(
        head,
        new THREE.ConeGeometry(0.1, 0.3, 8),
        look.hair,
        Math.cos(a) * 0.24,
        0.38,
        Math.sin(a) * 0.24 - 0.06,
        1.06,
      );
      c.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    }
  } else if (look.hairStyle === 'long') {
    k.add(head, new THREE.BoxGeometry(0.76, 0.85, 0.26), look.hair, 0, -0.32, -0.26, 1.05);
  } else if (look.hairStyle === 'bun') {
    k.add(head, new THREE.SphereGeometry(0.17, 14, 12), look.hair, 0, 0.36, -0.24);
  }
  if (look.hat === 'cap') {
    const h = k.add(
      head,
      new THREE.SphereGeometry(0.45, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      look.hatColor,
      0,
      0.04,
      -0.02,
      1.04,
    );
    h.rotation.x = -0.2;
    const brim = k.add(head, new THREE.CylinderGeometry(0.3, 0.3, 0.05, 18), look.hatColor, 0, 0.16, 0.38, 1.06);
    brim.scale.z = 0.7;
  } else if (look.hat === 'helmet') {
    k.add(
      head,
      new THREE.SphereGeometry(0.48, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      look.hatColor,
      0,
      0.02,
      0,
      1.04,
    );
    k.add(head, new THREE.BoxGeometry(0.1, 0.12, 0.9), look.hatColor, 0, 0.47, 0, 1.06);
  }
  if (elder) root.scale.setScalar(0.85);
  return { root, hips, head, armL, armR, legL, legR, finger };
}

function rest(r: Rig) {
  for (const g of [r.armL, r.armR, r.legL, r.legR, r.head, r.hips]) g.rotation.set(0, 0, 0);
  r.hips.position.y = 0.85;
  r.finger.visible = false;
}

/** The rescue truck, its open bed with the green mattress on top. Faces +x. */
function truck(k: Kit) {
  const g = new THREE.Group();
  k.add(g, new THREE.BoxGeometry(4.2, 0.9, 2), PAPER, -0.6, 1.0, 0, 1.03);
  k.add(g, new THREE.BoxGeometry(4.24, 0.22, 2.04), '#e89b2d', -0.6, 1.05, 0, 1);
  k.add(g, new THREE.BoxGeometry(3.4, 0.38, 1.7), '#3ecf8e', -0.8, 1.64, 0, 1.03);
  k.add(g, new THREE.BoxGeometry(1.5, 1.6, 2), '#c8432b', 2.1, 1.3, 0, 1.03);
  k.add(g, new THREE.BoxGeometry(0.06, 0.6, 1.6), '#34404f', 2.86, 1.65, 0, 1);
  k.add(g, new THREE.BoxGeometry(0.3, 0.16, 0.5), '#ff3b30', 2.0, 2.18, 0.35, 1.05);
  k.add(g, new THREE.BoxGeometry(0.3, 0.16, 0.5), '#1f6fb2', 2.0, 2.18, -0.35, 1.05);
  for (const [x, z] of [
    [-1.9, 1],
    [-1.9, -1],
    [1.9, 1],
    [1.9, -1],
  ] as const) {
    const w = k.add(g, new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16), '#2b2622', x, 0.45, z, 1.04);
    w.rotation.x = Math.PI / 2;
  }
  return g;
}
/** A short piece of raised road under the truck for the last shot, its top at the group's origin. */
function bridge(k: Kit) {
  const g = new THREE.Group();
  k.add(g, new THREE.BoxGeometry(9, 0.5, 3.6), '#8a939b', 0, -0.25, 0, 1.02);
  k.add(g, new THREE.BoxGeometry(9, 0.3, 0.2), PAPER, 0, 0.15, 1.8, 1);
  for (const x of [-3, 3]) k.add(g, new THREE.BoxGeometry(0.8, 40, 0.8), '#7d868e', x, -20.5, 0, 1.04);
  return g;
}

/** Where an elder sits on the mattress, relative to the truck. */
const BED = new THREE.Vector3(-0.8, 1.83, 0);

/** The street with the flood coming from the left. */
function ground(k: Kit) {
  const g = new THREE.Group();
  const street = k.add(g, new THREE.PlaneGeometry(400, 80), '#6b747d', 0, 0, 0, 0);
  street.rotation.x = -Math.PI / 2;
  const water = k.add(g, new THREE.PlaneGeometry(60, 80), '#2f6fae', -38, 0.03, 0, 0);
  water.rotation.x = -Math.PI / 2;
  return g;
}

/**
 * The raised road (its top at y 2.2, along z −7) and the buildings behind it. Pillars and buildings
 * reach far below the street, so the group can be lifted to wherever a shot needs the truck.
 */
function city(k: Kit) {
  const g = new THREE.Group();
  const deckY = 2.2;
  const deckZ = -7;
  const road = new THREE.Group();
  road.name = 'road';
  g.add(road);
  k.add(road, new THREE.BoxGeometry(400, 0.5, 5), '#8a939b', 0, deckY - 0.25, deckZ, 1);
  k.add(road, new THREE.BoxGeometry(400, 0.3, 0.2), PAPER, 0, deckY + 0.15, deckZ + 2.5, 1);
  for (let x = -60; x <= 140; x += 9)
    k.add(road, new THREE.BoxGeometry(0.8, 40, 0.8), '#7d868e', x, deckY - 20, deckZ, 1.04);
  const r = rand(7);
  const tones = ['#c9c0b2', '#a8b6c4', '#d8cdb8', '#b9a48a', '#9fb0a0'];
  for (let x = -60; x < 160; x += 5 + r() * 4) {
    const h = 4 + r() * 9;
    const tone = tones[Math.floor(r() * tones.length)] as string;
    k.add(g, new THREE.BoxGeometry(4 + r() * 2, h + 40, 4), tone, x, (h - 40) / 2, deckZ - 16 - r() * 8, 1.01);
  }
  return g;
}

// ——— the reel ———

export class Reel {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private gl: THREE.WebGLRenderer;
  private kit = new Kit();
  private scene = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;
  private hero: Rig;
  private gran: Rig;
  private truck: THREE.Group;
  private ground: THREE.Group;
  private city: THREE.Group;
  private bridge: THREE.Group;
  private trail: THREE.Mesh[] = [];
  private port: boolean;
  private v = new THREE.Vector3();

  constructor(
    private hl: Hl,
    private o: ReelOpts,
  ) {
    const { width: w, height: h } = o;
    this.port = h > w;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.gl.setPixelRatio(1);
    this.gl.setSize(w, h, false);
    this.cam = new THREE.PerspectiveCamera(this.port ? 62 : 42, w / h, 0.1, 400);

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8a7f70', 1.6));
    const sun = new THREE.DirectionalLight('#ffffff', 2.2);
    sun.position.set(-4, 10, 8);
    this.scene.add(sun);

    this.ground = ground(this.kit);
    this.city = city(this.kit);
    this.bridge = bridge(this.kit);
    this.scene.add(this.ground, this.city, this.bridge);
    this.truck = truck(this.kit);
    this.scene.add(this.truck);
    this.hero = person(this.kit, hl.look);
    this.scene.add(this.hero.root);
    this.gran = person(this.kit, ELDER, true);
    this.scene.add(this.gran.root);
    const dot = new THREE.SphereGeometry(0.16, 10, 8);
    this.kit.geo(dot);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ color: hl.color, transparent: true }));
      this.trail.push(m);
      this.scene.add(m);
    }
  }

  dispose() {
    this.kit.dispose();
    for (const m of this.trail) (m.material as THREE.Material).dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }

  /** Draws the reel at time t (seconds), so a recorder and a screen get the same frames. */
  draw(t: number) {
    const c = this.ctx;
    const { width: w, height: h } = this.o;
    c.save();
    c.clearRect(0, 0, w, h);
    if (t < FREEZE) this.freeze(t);
    else if (t < FLY) this.shot(t - SHOT);
    else if (t < POSE) this.fly(t);
    else this.pose(t - POSE);
    // A white flash on each cut.
    for (const cut of [FREEZE, FLY, POSE]) {
      const k = 1 - Math.abs(t - cut) / 0.18;
      if (k > 0) {
        c.fillStyle = `rgba(255,255,255,${k * 0.9})`;
        c.fillRect(0, 0, w, h);
      }
    }
    const end = clamp((REEL_SECONDS - t) / 0.4);
    if (end < 1) {
      c.fillStyle = `rgba(29,27,24,${1 - end})`;
      c.fillRect(0, 0, w, h);
    }
    c.restore();
  }

  // 1. the frozen game, zooming in on the thrower.
  private freeze(t: number) {
    const c = this.ctx;
    const { width: w, height: h } = this.o;
    const f = this.o.freeze;
    const z = easeOut((t - 0.25) / 1.1);
    if (f) {
      const s = Math.max(w / f.w, h / f.h);
      const zoom = lerp(1, 2.8, z);
      const cx = lerp(f.w / 2, f.x, z);
      const cy = lerp(f.h / 2, f.y - 70, z);
      c.save();
      c.translate(w / 2, h / 2);
      c.scale(s * zoom, s * zoom);
      c.translate(-cx, -cy);
      c.filter = `saturate(${lerp(1, 0.35, z)}) contrast(1.1)`;
      c.drawImage(f.img, 0, 0, f.w, f.h);
      c.filter = 'none';
      c.lineWidth = 6;
      c.strokeStyle = this.hl.color;
      c.beginPath();
      c.ellipse(f.x, f.y - 70, 70 + 30 * (1 - z), 100 + 30 * (1 - z), 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    } else {
      // A phone has no frozen frame: a title card in the player's colour instead.
      c.fillStyle = INK;
      c.fillRect(0, 0, w, h);
      c.save();
      c.translate(w / 2, h / 2);
      c.rotate(-0.12);
      c.fillStyle = this.hl.color;
      c.fillRect(-w, -h * 0.12, w * 2, h * 0.24 * easeOut(t / 0.5));
      c.restore();
    }
    // Comic "paused" bars and the name.
    const k = easeOut(t / 0.35);
    c.fillStyle = INK;
    c.fillRect(0, 0, w, h * 0.09 * k);
    c.fillRect(0, h - h * 0.09 * k, w, h * 0.09 * k);
    this.word('ไฮไลต์!', w / 2, h * (f ? 0.2 : 0.42), Math.min(w, h) * 0.13, '#f2c230', -0.08, k);
    this.word(
      this.hl.name,
      w / 2,
      h * (f ? 0.82 : 0.58),
      Math.min(w, h) * 0.08,
      this.hl.color,
      0.04,
      easeOut((t - 0.3) / 0.4),
    );
  }

  // 2. the throw in 3D, slow motion.
  private shot(s: number) {
    const c = this.ctx;
    const { width: w, height: h } = this.o;
    const hl = this.hl;
    this.rays(s, hl.color);
    const rel = 1.15;
    const r = this.hero;
    rest(r);
    r.root.position.set(0, 0, 0);
    r.root.rotation.set(0, Math.PI / 2, 0);
    const lift = hl.air ? Math.sin(clamp(s / 2.2) * Math.PI) * 1.1 + 0.2 : 0;
    r.root.position.y = lift;
    const throwK = ease((s - rel) / 0.16);
    const up = -Math.PI * 0.97;
    r.armL.rotation.set(lerp(up, -Math.PI * 0.45, throwK), 0, 0.25);
    r.armR.rotation.set(lerp(up, -Math.PI * 0.45, throwK), 0, -0.25);
    r.hips.rotation.x = lerp(-0.18, 0.25, throwK);
    r.head.rotation.x = -0.25;
    if (hl.air) {
      r.legL.rotation.x = -0.9;
      r.legR.rotation.x = 0.5;
    } else {
      r.legL.rotation.x = -0.25;
      r.legR.rotation.x = 0.3;
    }
    // The elder rides on the hands until the release, then leaves forward and up.
    const g = this.gran;
    rest(g);
    const handY = lift + 2.55;
    if (s < rel) {
      g.root.position.set(0, handY, 0);
      g.root.rotation.set(0, 0, -Math.PI / 2);
      g.armL.rotation.z = 2.4;
      g.armR.rotation.z = -1.2;
      g.legL.rotation.x = -0.4;
    } else {
      const u = s - rel;
      g.root.position.set(u * 4.2, handY + u * 5 - 2.5 * u * u, 0);
      g.root.rotation.set(0, 0, -Math.PI / 2 - u * 3);
      g.armL.rotation.z = 2.6;
      g.armR.rotation.z = -2.6;
    }
    this.truck.visible = false;
    this.ground.visible = false;
    this.city.visible = false;
    this.bridge.visible = false;
    for (const m of this.trail) m.visible = false;

    // Low and in front, swinging round to the side as the throw goes.
    const a = lerp(0.95, -0.25, ease(s / 2));
    const rad = (this.port ? 8.2 : 6.4) - s * 0.5;
    const shake = s > rel && s < rel + 0.3 ? Math.sin(s * 90) * 0.06 : 0;
    this.cam.position.set(Math.sin(a) * rad + shake, lerp(0.6, 2.2, ease(s / 2)) + lift * 0.5, Math.cos(a) * rad);
    this.cam.lookAt(0.6, lift + 2.2, 0);
    this.render();

    this.lines(s, 'rgba(255,255,255,0.75)', 0.38);
    const k = easeOut((s - 0.15) / 0.3);
    this.word(
      'ชูต!',
      w * 0.5,
      h * (this.port ? 0.2 : 0.2),
      Math.min(w, h) * 0.2,
      PAPER,
      -0.12,
      k * (1 - clamp((s - 1.7) / 0.3)),
    );
    if (hl.air) this.tag('ชูตกลางอากาศ', w * 0.5, h * 0.86, hl.color, easeOut((s - 0.5) / 0.3));
    c.globalAlpha = 1;
  }

  // 3. riding along with the elder to the truck.
  private fly(t: number) {
    const c = this.ctx;
    const { width: w, height: h } = this.o;
    const hl = this.hl;
    this.sky();
    this.ground.visible = true;
    this.city.visible = true;
    this.city.position.set(0, 0, 0);
    this.setRoad(true);
    this.truck.visible = true;
    this.hero.root.visible = false;
    const tx = (at: number) => 16 + (hl.late ? Math.max(0, at - 2.5) * 3.2 : 0);
    this.truck.position.set(tx(t), 2.2, -7);
    const p0 = new THREE.Vector3(1, 3.2, 0);
    const p1 = new THREE.Vector3(tx(LAND), 2.2, -7).add(BED);
    if (!hl.bull) p1.x += 0.9;
    const u = clamp((t - FLY) / (LAND - FLY));
    const at = (k: number) => {
      const v = new THREE.Vector3().lerpVectors(p0, p1, k);
      v.y += Math.sin(k * Math.PI) * 5.5;
      return v;
    };
    const g = this.gran;
    rest(g);
    if (u < 1) {
      const p = at(u);
      g.root.position.copy(p);
      g.root.rotation.set(u * 0.6, 0, -Math.PI / 2 - u * Math.PI * 2);
      g.armL.rotation.z = 2.6;
      g.armR.rotation.z = -2.6;
      for (let i = 0; i < this.trail.length; i++) {
        const m = this.trail[i] as THREE.Mesh;
        const k = u - (i + 1) * 0.025;
        m.visible = k > 0;
        if (k > 0) {
          m.position.copy(at(k)).y += 0.4;
          m.scale.setScalar(1 - i / this.trail.length);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.9 - i / this.trail.length;
        }
      }
    } else {
      for (const m of this.trail) m.visible = false;
      this.seat(g, t - LAND);
    }
    // The camera trails behind and to the side of her, looking ahead at the truck.
    const gp = g.root.position;
    const back = this.port ? 1.35 : 1;
    const settle = ease((t - LAND) / 0.3);
    this.cam.position.set(
      gp.x - lerp(4.2, 6, settle) * back,
      gp.y + lerp(1.0, 3.4, settle),
      gp.z + lerp(5.2, 8.5, settle) * back,
    );
    this.cam.lookAt(gp.x + lerp(3, 0.4, settle), gp.y + lerp(-0.4, 0.2, settle), gp.z - lerp(1.2, 0, settle));
    this.render();
    this.lines(t, 'rgba(255,255,255,0.5)', 0.45, u < 1 ? 1 : 0);

    if (t >= LAND) {
      const k = clamp((t - LAND) / 0.3);
      this.v.copy(gp).project(this.cam);
      const sx = (this.v.x * 0.5 + 0.5) * w;
      const sy = (-this.v.y * 0.5 + 0.5) * h;
      this.burst(sx, sy, k, hl.color);
      this.word(
        `+${hl.pts}`,
        sx,
        sy - Math.min(w, h) * 0.16,
        Math.min(w, h) * 0.14,
        '#3ecf8e',
        -0.08,
        easeOut(k * 1.6),
      );
      if (hl.bull) this.tag('กลางที่นอน!', w / 2, h * 0.86, '#f2c230', easeOut((t - LAND - 0.1) / 0.25));
      if (hl.late) this.tag('ทันรถก่อนออก!', w / 2, h * (hl.bull ? 0.76 : 0.86), hl.color, easeOut((t - LAND) / 0.25));
    }
    c.globalAlpha = 1;
  }

  /** The elder sitting on the mattress, waving. */
  private seat(g: Rig, since: number) {
    g.root.position.copy(this.truck.position).add(BED);
    g.root.rotation.set(0, 0.5, 0);
    g.legL.rotation.x = -1.4;
    g.legR.rotation.x = -1.4;
    g.root.position.y -= 0.35;
    g.armR.rotation.set(0, 0, -2.6 + Math.sin(since * 9) * 0.35);
    g.armL.rotation.z = 0.3;
  }

  // 4. low angle, pointing at the sky, the saved elder behind.
  private pose(p: number) {
    const { width: w, height: h } = this.o;
    const hl = this.hl;
    this.sky();
    for (const m of this.trail) m.visible = false;
    const r = this.hero;
    rest(r);
    r.root.visible = true;
    r.root.position.set(0, 0, 0);
    r.root.rotation.set(0, 0.25, 0);
    const k = ease(p / 0.45);
    r.armR.rotation.set(lerp(0, -0.3, k), 0, lerp(-0.3, -2.92, k));
    r.finger.visible = k > 0.5;
    r.armL.rotation.set(0.15, 0, 0.38);
    r.head.rotation.set(-0.28 * k, -0.1, 0.06);
    r.hips.rotation.z = -0.06 * k;
    r.legL.rotation.z = 0.12;
    r.legR.rotation.z = -0.12;

    // The camera on the ground, pushing in slowly, looking up.
    const push = p * 0.12;
    const cp = this.port ? new THREE.Vector3(0.9, 0.25, 6.6 - push) : new THREE.Vector3(1.6, 0.25, 5.6 - push);
    const look = new THREE.Vector3(this.port ? 0.2 : -0.9, 2.3, 0);
    this.cam.position.copy(cp);
    this.cam.lookAt(look);
    this.cam.updateMatrixWorld();
    // The truck sits up and to the right in the frame, far behind, on the raised road.
    const right = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1);
    const aim = look
      .clone()
      .addScaledVector(right, this.port ? 0.3 : -1.9)
      .addScaledVector(up, this.port ? 2.1 : 1.1);
    const spot = cp.clone().add(aim.sub(cp).normalize().multiplyScalar(17));
    const drive = hl.late ? p * 1.4 : 0;
    this.truck.position.set(spot.x - 0.8 + drive, spot.y - 1.6, spot.z);
    this.truck.rotation.y = 0;
    this.ground.visible = true;
    this.city.visible = true;
    this.city.position.set(0, 0, spot.z - 2);
    this.setRoad(false);
    this.bridge.position.set(spot.x - 0.8 + drive * 0.3, spot.y - 1.6, spot.z);
    this.seat(this.gran, p + 1);
    this.render();

    this.sparkle(p);
    const bk = easeOut((p - 0.35) / 0.35);
    const line = hl.late
      ? 'ทันรถก่อนออก!'
      : hl.air
        ? 'ชูตกลางอากาศ ลงรถพอดี'
        : hl.bull
          ? 'ลงกลางที่นอนเป๊ะ'
          : 'ช่วยคุณยายขึ้นรถได้';
    this.banner(hl.name, `อันดับ ${hl.rank} · ${line}`, bk, w, h);
  }

  private setRoad(long: boolean) {
    const road = this.city.getObjectByName('road');
    if (road) road.visible = long;
    this.bridge.visible = !long;
  }

  private render() {
    this.gl.render(this.scene, this.cam);
    this.ctx.drawImage(this.gl.domElement, 0, 0, this.o.width, this.o.height);
    this.hero.root.visible = true;
  }

  // ——— 2D touches ———

  private sky() {
    const c = this.ctx;
    const { width: w, height: h } = this.o;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5f9fd2');
    g.addColorStop(0.7, '#cfe2ee');
    g.addColorStop(1, '#eef3f4');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }

  /** Anime background: rays from the middle in the player's colour, turning slowly. */
  private rays(s: number, color: string) {
    const c = this.ctx;
    const { width: w, height: h } = this.o;
    c.fillStyle = INK;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h * 0.45);
    c.rotate(s * 0.25);
    c.fillStyle = color;
    const R = Math.hypot(w, h);
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      c.lineTo(Math.cos(a + Math.PI / n) * R, Math.sin(a + Math.PI / n) * R);
      c.closePath();
      c.fill();
    }
    c.restore();
    const g = c.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, R * 0.5);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(29,27,24,0.55)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }

  /** Speed lines from the edges, redrawn a few times a second like hand-drawn frames. */
  private lines(t: number, color: string, hole: number, alpha = 1) {
    if (alpha <= 0) return;
    const c = this.ctx;
    const { width: w, height: h } = this.o;
    const r = rand(Math.floor(t * 12) + 3);
    const R = Math.hypot(w, h) / 2;
    c.save();
    c.globalAlpha = alpha;
    c.translate(w / 2, h / 2);
    c.fillStyle = color;
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2;
      const inner = R * (hole + r() * 0.35);
      const wid = 0.004 + r() * 0.012;
      c.beginPath();
      c.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      c.lineTo(Math.cos(a - wid) * R * 1.1, Math.sin(a - wid) * R * 1.1);
      c.lineTo(Math.cos(a + wid) * R * 1.1, Math.sin(a + wid) * R * 1.1);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  private burst(x: number, y: number, k: number, color: string) {
    if (k >= 1) return;
    const c = this.ctx;
    const m = Math.min(this.o.width, this.o.height);
    c.save();
    c.translate(x, y);
    c.globalAlpha = 1 - k;
    c.fillStyle = color;
    c.strokeStyle = INK;
    c.lineWidth = 4;
    const n = 12;
    const R = m * (0.08 + k * 0.22);
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      const rr = i % 2 ? R * 0.45 : R;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  private sparkle(p: number) {
    const c = this.ctx;
    const { width: w, height: h } = this.o;
    const r = rand(11);
    for (let i = 0; i < 9; i++) {
      const x = r() * w;
      const y = r() * h * 0.5;
      const s = (0.5 + 0.5 * Math.sin(p * 5 + i * 1.7)) * Math.min(w, h) * 0.025;
      c.save();
      c.translate(x, y);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath();
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2;
        const rr = j % 2 ? s * 0.25 : s;
        c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
      c.restore();
    }
  }

  /** A big word with a thick ink outline, popping in as k goes 0 → 1. */
  private word(text: string, x: number, y: number, size: number, fill: string, rot: number, k: number) {
    if (k <= 0) return;
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    const s = k < 1 ? 0.6 + 0.4 * easeOut(k) + Math.sin(k * Math.PI) * 0.15 : 1;
    c.scale(s, s);
    c.globalAlpha = clamp(k * 2);
    c.font = `700 ${size}px ${this.o.font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = size * 0.2;
    c.strokeStyle = INK;
    c.strokeText(text, 0, 0);
    c.fillStyle = fill;
    c.fillText(text, 0, 0);
    c.restore();
  }

  private tag(text: string, x: number, y: number, bg: string, k: number) {
    if (k <= 0) return;
    const c = this.ctx;
    const size = Math.min(this.o.width, this.o.height) * 0.055;
    c.save();
    c.font = `700 ${size}px ${this.o.font}`;
    const tw = c.measureText(text).width + size * 1.2;
    c.translate(x + (1 - k) * this.o.width * 0.6, y);
    c.rotate(-0.04);
    c.fillStyle = bg;
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(-tw / 2, -size * 0.8, tw, size * 1.6, size * 0.4);
    c.fill();
    c.stroke();
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 0, size * 0.05);
    c.restore();
  }

  private banner(name: string, line: string, k: number, w: number, h: number) {
    if (k <= 0) return;
    const c = this.ctx;
    const m = Math.min(w, h);
    const y = h * (this.port ? 0.8 : 0.78);
    c.save();
    c.translate(-(1 - k) * w, 0);
    c.save();
    c.translate(0, y);
    c.rotate(-0.05);
    c.fillStyle = this.hl.color;
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.fillRect(-20, -m * 0.09, w * (this.port ? 0.95 : 0.6), m * 0.18);
    c.strokeRect(-20, -m * 0.09, w * (this.port ? 0.95 : 0.6), m * 0.18);
    c.fillStyle = INK;
    c.font = `700 ${m * 0.1}px ${this.o.font}`;
    c.textBaseline = 'middle';
    c.fillText(name, m * 0.06, -m * 0.005);
    c.restore();
    c.font = `600 ${m * 0.045}px ${this.o.font}`;
    c.textBaseline = 'middle';
    c.lineWidth = m * 0.012;
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.strokeText(line, m * 0.06, y + m * 0.15);
    c.fillStyle = PAPER;
    c.fillText(line, m * 0.06, y + m * 0.15);
    c.restore();
  }
}
