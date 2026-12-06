import * as THREE from 'three';
import type { Look } from '../look';
import type { sound } from '../sound';
import type { Hl } from './pick';

/**
 * What every Play of the Game scene is built from. A scene is drawn into one 2D canvas as a pure
 * function of time, so it can be scrubbed: three.js renders the toon 3D picture, and the words,
 * speed lines, flashes and the like are drawn over it in 2D. Nothing is downloaded: every person,
 * truck and wave is made of three.js shapes.
 */

export type Cue = [number, Parameters<typeof sound>[0]];

export interface StageOpts {
  width: number;
  height: number;
  /** Canvas font family for the words, e.g. the page's display font. */
  font: string;
  /** The big screen's frame at the moment of the winner's best throw, and where they stood on it. */
  freeze?: { img: CanvasImageSource; w: number; h: number; x: number; y: number };
  /** The viewer asked for less motion: no strobing, softer shakes and flashes. */
  calm?: boolean;
}

export const INK = '#1d1b18';
export const PAPER = '#fbf8f2';
export const GOLD = '#f2c230';
export const ELDER: Look = {
  skin: '#f1c9a5',
  hairStyle: 'bun',
  hair: '#e9e4dc',
  shirt: '#b5537a',
  pants: '#6b4a2f',
  hat: 'none',
  hatColor: '#c8432b',
  vest: false,
};
export const RESCUER: Look = {
  skin: '#e8b48a',
  hairStyle: 'round',
  hair: '#2b2622',
  shirt: '#1f6fb2',
  pants: '#34404f',
  hat: 'helmet',
  hatColor: '#f2c230',
  vest: true,
};
/** The height of flood water on the street. */
export const WATER = 0.3;
/** Seconds of the title card that opens scenes 2–4. */
export const INTRO = 1.4;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (v: number) => {
  const x = clamp(v);
  return x * x * (3 - 2 * x);
};
export const easeOut = (v: number) => 1 - (1 - clamp(v)) ** 3;
export const easeIn = (v: number) => clamp(v) ** 3;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 → 1 as t goes from a to b. */
export const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
/** 1 while a ≤ t ≤ b, easing in and out over f seconds at each end. */
export const fade = (t: number, a: number, b: number, f = 0.25) => Math.min(span(t, a, a + f), 1 - span(t, b - f, b));
export function rand(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Splits Thai text into the letters a reader sees, so typing it out never leaves a vowel mark alone. */
export function letters(text: string) {
  const out: string[] = [];
  for (const ch of text) {
    if (out.length && /[ัิ-ฺ็-๎]/.test(ch)) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}
/** The first k (0–1) of the text, a letter at a time. */
export const typed = (text: string, k: number) => {
  const l = letters(text);
  return l.slice(0, Math.ceil(l.length * clamp(k))).join('');
};

// ——— building blocks ———

export class Kit {
  readonly ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  private grad: THREE.DataTexture;
  private mats = new Map<string, THREE.Material>();
  readonly geos: THREE.BufferGeometry[] = [];
  private owned: { dispose(): void }[] = [];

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

  /** Anything else to free with the kit: glow materials, text textures. */
  own<T extends { dispose(): void }>(x: T) {
    this.owned.push(x);
    return x;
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
    for (const x of this.owned) x.dispose();
    this.ink.dispose();
    this.grad.dispose();
  }
}

export interface Rig {
  root: THREE.Group;
  hips: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  /** A pointing finger on the right hand. */
  finger: THREE.Object3D;
  /** A thumb up on the right hand. */
  thumb: THREE.Object3D;
  /** Sunglasses, slid down onto the face by moving them in y from above. */
  shades: THREE.Group;
  smile: THREE.Object3D;
  /** Where someone carried in the arms lies, and where someone held up over the head lies. */
  arms: THREE.Group;
  over: THREE.Group;
}

/** A chibi person facing +z with the feet at the origin. */
export function person(k: Kit, look: Look, elder = false): Rig {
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
  const thumb = k.add(armR, new THREE.CapsuleGeometry(0.05, 0.13, 3, 8), look.skin, 0, -0.72, 0.15, 1.15);
  thumb.rotation.x = Math.PI / 2;
  thumb.visible = false;

  const head = new THREE.Group();
  head.position.y = 1.22;
  hips.add(head);
  k.add(head, new THREE.SphereGeometry(0.4, 24, 18), look.skin);
  for (const s of [1, -1]) {
    k.add(head, new THREE.SphereGeometry(0.05, 8, 8), INK, s * 0.14, 0.0, 0.37, 1);
    k.add(head, new THREE.BoxGeometry(0.13, 0.03, 0.03), INK, s * 0.15, 0.11, 0.37, 1).rotation.z = s * -0.25;
    if (elder) k.add(head, new THREE.TorusGeometry(0.085, 0.015, 6, 16), INK, s * 0.14, 0.0, 0.4, 1);
  }
  const smile = k.add(head, new THREE.TorusGeometry(0.09, 0.02, 6, 14, Math.PI), INK, 0, -0.13, 0.36, 1);
  smile.rotation.z = Math.PI;

  const shades = new THREE.Group();
  head.add(shades);
  for (const s of [1, -1]) k.add(shades, new THREE.BoxGeometry(0.24, 0.13, 0.05), '#121215', s * 0.15, 0.02, 0.4, 1.06);
  k.add(shades, new THREE.BoxGeometry(0.12, 0.03, 0.03), '#121215', 0, 0.06, 0.42, 1);
  shades.visible = false;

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

  const arms = new THREE.Group();
  arms.position.set(0, 0.5, 0.58);
  hips.add(arms);
  const over = new THREE.Group();
  over.position.set(0, 1.7, 0);
  hips.add(over);
  if (elder) root.scale.setScalar(0.85);
  return { root, hips, head, armL, armR, legL, legR, finger, thumb, shades, smile, arms, over };
}

export function rest(r: Rig) {
  for (const g of [r.armL, r.armR, r.legL, r.legR, r.head, r.hips]) g.rotation.set(0, 0, 0);
  r.hips.position.y = 0.85;
  r.finger.visible = false;
  r.thumb.visible = false;
  r.shades.visible = false;
  r.shades.position.set(0, 0, 0);
  r.smile.scale.setScalar(1);
}

/** Running, `ph` being the stride's phase in radians; k scales how big the stride is. */
export function runPose(r: Rig, ph: number, k = 1) {
  const s = Math.sin(ph);
  r.legL.rotation.x = s * 0.95 * k;
  r.legR.rotation.x = -s * 0.95 * k;
  r.armL.rotation.x = -s * 0.85 * k;
  r.armR.rotation.x = s * 0.85 * k;
  r.hips.position.y = 0.85 + Math.abs(Math.cos(ph)) * 0.1 * k;
  r.hips.rotation.x = 0.28 * k;
}
export function carryArms(r: Rig) {
  r.armL.rotation.set(-1.25, 0, 0.12);
  r.armR.rotation.set(-1.25, 0, -0.12);
}
export function overArms(r: Rig) {
  r.armL.rotation.set(-Math.PI * 0.97, 0, 0.25);
  r.armR.rotation.set(-Math.PI * 0.97, 0, -0.25);
}
/** Lying across someone's arms, or held up over the head. */
export function heldPose(g: Rig) {
  g.armL.rotation.z = 2.4;
  g.armR.rotation.z = -1.2;
  g.legL.rotation.x = -0.4;
}
/** Sitting, legs out in front; `wave` > 0 waves the right hand. */
export function sitPose(g: Rig, wave = 0) {
  g.legL.rotation.x = -1.4;
  g.legR.rotation.x = -1.4;
  g.hips.position.y = 0.5;
  g.armR.rotation.set(0, 0, wave ? -2.6 + Math.sin(wave * 9) * 0.35 : -0.3);
  g.armL.rotation.z = 0.3;
}
/** Puts the elder in the hero's arms or up over the head. */
export function hold(hero: Rig, gran: Rig, how: 'arms' | 'over') {
  cradle(how === 'arms' ? hero.arms : hero.over, gran);
}
/** Lays the elder down with the middle of her body at `parent`'s origin, to carry or throw her. */
export function cradle(parent: THREE.Object3D, gran: Rig) {
  parent.add(gran.root);
  gran.root.position.set(-0.72, 0, 0);
  gran.root.rotation.set(0, 0, -Math.PI / 2);
  heldPose(gran);
}

/** The rescue truck, its open bed with the green mattress on top. Faces +x. */
export function truck(k: Kit) {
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
/** Where an elder sits on the mattress, relative to the truck. */
export const BED = new THREE.Vector3(-0.8, 1.83, 0);

/** A short piece of raised road under the truck, its top at the group's origin. */
export function bridge(k: Kit) {
  const g = new THREE.Group();
  k.add(g, new THREE.BoxGeometry(9, 0.5, 3.6), '#8a939b', 0, -0.25, 0, 1.02);
  k.add(g, new THREE.BoxGeometry(9, 0.3, 0.2), PAPER, 0, 0.15, 1.8, 1);
  for (const x of [-3, 3]) k.add(g, new THREE.BoxGeometry(0.8, 40, 0.8), '#7d868e', x, -20.5, 0, 1.04);
  return g;
}

/** The street with the flood coming from the left. */
export function ground(k: Kit) {
  const g = new THREE.Group();
  const street = k.add(g, new THREE.PlaneGeometry(400, 80), '#6b747d', 0, 0, 0, 0);
  street.rotation.x = -Math.PI / 2;
  const water = k.add(g, new THREE.PlaneGeometry(60, 80), '#2f6fae', -38, 0.03, 0, 0);
  water.rotation.x = -Math.PI / 2;
  return g;
}

/** Flood water over the whole street; move it in y to raise it. */
export function flood(k: Kit) {
  const g = new THREE.Group();
  const w = k.add(g, new THREE.PlaneGeometry(400, 80), '#2f6fae', 0, 0, 0, 0);
  w.rotation.x = -Math.PI / 2;
  return g;
}

/**
 * The raised road (its top at y 2.2, along z −7) and the buildings behind it. Pillars and buildings
 * reach far below the street, so the group can be lifted to wherever a shot needs the truck.
 */
export function city(k: Kit) {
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

/** A wall of flood water rolling towards +x, with a foaming crest, 60 wide in z. */
export function wave(k: Kit) {
  const g = new THREE.Group();
  k.add(g, new THREE.BoxGeometry(2.4, 2.5, 60), '#2f6fae', -0.4, 1.25, 0, 1.01);
  const crest = k.add(g, new THREE.CylinderGeometry(0.75, 0.75, 60, 14), '#5b97cf', 0.55, 2.45, 0, 1.02);
  crest.rotation.x = Math.PI / 2;
  const r = rand(3);
  for (let z = -14; z <= 14; z += 0.9)
    k.add(g, new THREE.SphereGeometry(0.28 + r() * 0.2, 10, 8), PAPER, 0.9 + r() * 0.4, 2.7 + r() * 0.5, z, 1.04);
  return g;
}

/**
 * Shackles on both ankles and heavy chains pulling back to two iron balls. Stand it where the
 * person stands; it faces +z like a person does.
 */
export function shackles(k: Kit) {
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    k.add(g, new THREE.CylinderGeometry(0.19, 0.19, 0.2, 16), '#5c5f66', s * 0.16, 0.24, 0, 1.12);
  }
  const link = new THREE.TorusGeometry(0.15, 0.05, 6, 14);
  k.geo(link);
  const chain = (from: THREE.Vector3, to: THREE.Vector3, sag: number, n: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = new THREE.Vector3().lerpVectors(from, to, u);
      p.y -= Math.sin(u * Math.PI) * sag;
      pts.push(p);
    }
    for (let i = 0; i < n; i++) {
      const a = pts[i] as THREE.Vector3;
      const b = pts[i + 1] as THREE.Vector3;
      const holder = new THREE.Group();
      holder.position.copy(a).lerp(b, 0.5);
      holder.lookAt(b);
      holder.rotateZ(i % 2 ? Math.PI / 2 : 0);
      const m = k.add(holder, link, '#6d7078', 0, 0, 0, 1.12);
      m.rotation.y = Math.PI / 2;
      m.scale.set(1, 1, 1.55);
      g.add(holder);
    }
  };
  for (const s of [1, -1]) {
    const from = new THREE.Vector3(s * 0.16, 0.24, -0.12);
    const to = new THREE.Vector3(s * 2.2, 0.5, -3.4);
    chain(from, to, 0.3, 12);
    k.add(g, new THREE.SphereGeometry(0.55, 16, 12), '#3a3c42', to.x + s * 0.3, 0.55, to.z - 0.4, 1.05);
  }
  chain(new THREE.Vector3(0.16, 0.2, 0.08), new THREE.Vector3(-0.16, 0.2, 0.08), 0.12, 3);
  return g;
}

/** Flames of light around a person: additive cones that flicker. */
export function aura(k: Kit, color: string) {
  const g = new THREE.Group();
  const mat = k.own(
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const core = k.own(mat.clone());
  core.color.set(color);
  core.opacity = 0.07;
  const cone = k.geo(new THREE.ConeGeometry(0.6, 3, 12, 1, true));
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(cone, mat);
    const a = (i / 7) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.25, 1.5, Math.sin(a) * 0.25);
    m.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
    g.add(m);
  }
  g.add(new THREE.Mesh(k.geo(new THREE.CapsuleGeometry(0.75, 1.6, 4, 14)), core)).position.y = 1.3;
  return g;
}
/** Makes the aura breathe and flicker; k fades it in (0–1). */
export function flicker(g: THREE.Group, t: number, k: number) {
  g.visible = k > 0;
  g.children.forEach((m, i) => {
    const f = 0.75 + Math.sin(t * 23 + i * 2.1) * 0.15 + Math.sin(t * 37 + i) * 0.1;
    m.scale.set(k * (1 + (1 - f) * 0.4), k * f * 1.1, k * (1 + (1 - f) * 0.4));
    m.rotation.y = t * 1.5 + i;
  });
}

/** A see-through copy of a person in one colour: the afterimages of someone very fast. */
export function ghost(k: Kit, look: Look, color: string) {
  const r = person(k, look);
  const mat = k.own(
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  r.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.material === k.ink) o.visible = false;
    else o.material = mat;
  });
  return { rig: r, mat };
}

/** Big words on a flat sign standing in the 3D scene. */
export function sign(
  k: Kit,
  lines: { text: string; size: number; color: string }[],
  font: string,
  w: number,
  h: number,
) {
  const cv = document.createElement('canvas');
  cv.width = 2048;
  cv.height = Math.round((2048 * h) / w);
  const c = cv.getContext('2d') as CanvasRenderingContext2D;
  const total = lines.reduce((s, l) => s + l.size * 1.25, 0);
  let y = (cv.height - total) / 2;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  for (const l of lines) {
    y += l.size * 0.625;
    c.font = `700 ${l.size}px ${font}`;
    c.lineWidth = l.size * 0.16;
    c.strokeStyle = INK;
    c.strokeText(l.text, cv.width / 2, y);
    c.fillStyle = l.color;
    c.fillText(l.text, cv.width / 2, y);
    y += l.size * 0.625;
  }
  const tex = k.own(new THREE.CanvasTexture(cv));
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = k.own(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  return new THREE.Mesh(k.geo(new THREE.PlaneGeometry(w, h)), mat);
}

// ——— the stage ———

export abstract class Stage {
  readonly canvas: HTMLCanvasElement;
  abstract readonly seconds: number;
  /** Sounds to play, by time. */
  abstract readonly cues: Cue[];
  protected ctx: CanvasRenderingContext2D;
  protected gl: THREE.WebGLRenderer;
  protected kit = new Kit();
  protected scene = new THREE.Scene();
  protected cam: THREE.PerspectiveCamera;
  protected w: number;
  protected h: number;
  /** The shorter side, to size words by. */
  protected m: number;
  protected hero: Rig;
  protected gran: Rig;
  protected truck: THREE.Group;
  protected ground: THREE.Group;
  protected city: THREE.Group;
  protected bridge: THREE.Group;
  /** Times of cuts, each a quick white flash. */
  protected cuts: number[] = [];
  /** The time being drawn. */
  protected t = 0;
  /** How hard the picture shakes this frame, 0–1. */
  protected jolt = 0;
  /** A canvas filter for this frame's 3D picture, e.g. 'saturate(0.3)'. */
  protected tone = '';
  protected v = new THREE.Vector3();
  private props: THREE.Object3D[] = [];
  private rigs: Rig[] = [];
  private monoBlack = new THREE.MeshBasicMaterial({ color: INK });
  private monoWhite = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  private drops: THREE.Mesh[] = [];
  private puffs: THREE.Mesh[] = [];
  private rings: THREE.Mesh[] = [];
  private pool = { drop: 0, puff: 0, ring: 0 };

  constructor(
    protected hl: Hl,
    protected o: StageOpts,
  ) {
    const { width: w, height: h } = o;
    this.w = w;
    this.h = h;
    this.m = Math.min(w, h);
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.gl.setPixelRatio(1);
    this.gl.setSize(w, h, false);
    this.cam = new THREE.PerspectiveCamera(42, w / h, 0.1, 400);

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8a7f70', 1.6));
    const sun = new THREE.DirectionalLight('#ffffff', 2.2);
    sun.position.set(-4, 10, 8);
    this.scene.add(sun);

    const k = this.kit;
    this.ground = this.prop(ground(k));
    this.city = this.prop(city(k));
    this.bridge = this.prop(bridge(k));
    this.truck = this.prop(truck(k));
    this.hero = this.rig(hl.look);
    this.gran = this.rig(ELDER, true);

    const drop = k.geo(new THREE.SphereGeometry(0.07, 6, 5));
    const dropMat = k.own(new THREE.MeshBasicMaterial({ color: '#e8f4ff' }));
    for (let i = 0; i < 160; i++) this.drops.push(this.pooled(new THREE.Mesh(drop, dropMat)));
    const puff = k.geo(new THREE.SphereGeometry(0.5, 10, 8));
    for (let i = 0; i < 48; i++)
      this.puffs.push(
        this.pooled(new THREE.Mesh(puff, k.own(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })))),
      );
    const ring = k.geo(new THREE.TorusGeometry(1, 0.035, 6, 48));
    for (let i = 0; i < 16; i++) {
      const m = this.pooled(
        new THREE.Mesh(
          ring,
          k.own(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })),
        ),
      );
      m.rotation.x = Math.PI / 2;
      this.rings.push(m);
    }
  }

  dispose() {
    this.kit.dispose();
    this.monoBlack.dispose();
    this.monoWhite.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }

  /** Draws the scene at time t (seconds). The same t always gives the same picture. */
  draw(t: number) {
    const c = this.ctx;
    const { w, h } = this;
    this.t = t;
    c.save();
    c.clearRect(0, 0, w, h);
    this.reset();
    this.frame(t);
    for (const cut of this.cuts) {
      const k = 1 - Math.abs(t - cut) / 0.16;
      if (k > 0) {
        c.fillStyle = `rgba(255,255,255,${k * (this.o.calm ? 0.35 : 0.9)})`;
        c.fillRect(0, 0, w, h);
      }
    }
    const end = clamp((this.seconds - t) / 0.45);
    if (end < 1) {
      c.fillStyle = `rgba(29,27,24,${1 - end})`;
      c.fillRect(0, 0, w, h);
    }
    c.restore();
  }

  protected abstract frame(t: number): void;

  /** Something in the scene that is hidden unless a frame shows it. */
  protected prop<T extends THREE.Object3D>(o: T): T {
    this.scene.add(o);
    this.props.push(o);
    return o;
  }
  /** A person, put back at rest at the start of every frame. */
  protected rig(look: Look, elder = false, scale = 1) {
    const r = person(this.kit, look, elder);
    if (scale !== 1) r.root.scale.setScalar(scale);
    this.prop(r.root);
    this.rigs.push(r);
    return r;
  }
  protected show(...os: THREE.Object3D[]) {
    for (const o of os) o.visible = true;
  }
  protected fov(f: number) {
    this.cam.fov = f;
    this.cam.updateProjectionMatrix();
  }

  private pooled(m: THREE.Mesh) {
    this.scene.add(m);
    return m;
  }

  protected reset() {
    for (const p of this.props) p.visible = false;
    for (const r of this.rigs) {
      rest(r);
      r.root.position.set(0, 0, 0);
      r.root.rotation.set(0, 0, 0);
    }
    this.scene.add(this.gran.root);
    this.cam.up.set(0, 1, 0);
    if (this.cam.fov !== 42) this.fov(42);
    this.tone = '';
    this.jolt = 0;
    for (const m of [...this.drops, ...this.puffs, ...this.rings]) m.visible = false;
    this.pool = { drop: 0, puff: 0, ring: 0 };
  }

  // ——— particles, worked out from time so frames can be drawn in any order ———

  protected drop(x: number, y: number, z: number, s = 1) {
    const m = this.drops[this.pool.drop++];
    if (!m) return;
    m.visible = true;
    m.position.set(x, y, z);
    m.scale.setScalar(s);
  }
  protected puff(x: number, y: number, z: number, s: number, alpha: number, color = '#ddd6ca') {
    const m = this.puffs[this.pool.puff++];
    if (!m || alpha <= 0) return;
    m.visible = true;
    m.position.set(x, y, z);
    m.scale.setScalar(s);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.color.set(color);
    mat.opacity = alpha;
  }
  protected ring(x: number, y: number, z: number, r: number, alpha: number, color = '#ffffff') {
    const m = this.rings[this.pool.ring++];
    if (!m || alpha <= 0) return;
    m.visible = true;
    m.position.set(x, y, z);
    m.scale.setScalar(r);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.color.set(color);
    mat.opacity = alpha;
  }
  /** Droplets thrown up from (x, y, z), `age` seconds after the splash. */
  protected splash(x: number, y: number, z: number, age: number, seed: number, n = 14, power = 1) {
    if (age < 0 || age > 1.5) return;
    const r = rand(seed);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const sp = (1.2 + r() * 2.6) * power;
      const vy = (3 + r() * 4) * power;
      const py = y + vy * age - 4.9 * age * age;
      const s = 0.8 + r() * 1.4;
      if (py > y - 0.1) this.drop(x + Math.cos(a) * sp * age, py, z + Math.sin(a) * sp * age, s * Math.sqrt(power));
    }
    if (age < 0.8) this.ring(x, y + 0.02, z, 0.3 + age * 2.4 * power, (1 - age / 0.8) * 0.9);
  }
  /** Dust or smoke rolling out from a point and fading. */
  protected dust(x: number, y: number, z: number, age: number, seed: number, n = 8, size = 1, color?: string) {
    if (age < 0 || age > 1.6) return;
    const r = rand(seed);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const sp = (0.8 + r() * 1.6) * size;
      const d = sp * (1 - (1 - age / 1.6) ** 2);
      this.puff(
        x + Math.cos(a) * d,
        y + age * (0.3 + r() * 0.5) * size,
        z + Math.sin(a) * d,
        (0.35 + age * 0.6 + r() * 0.2) * size,
        (1 - age / 1.6) * 0.75,
        color,
      );
    }
  }
  /** Splashes at the feet of someone running through water at `speed` along +x. */
  protected wade(x: number, z: number, t: number, seed: number, speed = 4) {
    for (let i = 0; i < 3; i++) {
      const ph = t * 3.2 + i / 3;
      const age = (ph % 1) * 0.5;
      this.splash(x - speed * age, WATER, z + (i % 2 ? 0.15 : -0.15), age, seed + Math.floor(ph) * 13 + i, 5, 0.42);
    }
  }

  // ——— the 3D picture ———

  /** Renders the 3D scene into the canvas, optionally as a one-colour silhouette or clipped to a shape. */
  protected render(o: { cam?: THREE.Camera; mono?: 'black' | 'white'; clip?: Path2D } = {}) {
    this.scene.overrideMaterial = o.mono === 'black' ? this.monoBlack : o.mono === 'white' ? this.monoWhite : null;
    this.gl.render(this.scene, o.cam ?? this.cam);
    this.scene.overrideMaterial = null;
    const c = this.ctx;
    const { w, h } = this;
    c.save();
    if (o.clip) c.clip(o.clip);
    if (this.tone) c.filter = this.tone;
    const [dx, dy, rot, s] = this.shakeAt();
    c.translate(w / 2 + dx, h / 2 + dy);
    c.rotate(rot);
    c.scale(s, s);
    c.translate(-w / 2, -h / 2);
    c.drawImage(this.gl.domElement, 0, 0, w, h);
    c.restore();
  }
  private shakeAt(): [number, number, number, number] {
    const j = this.jolt * (this.o.calm ? 0.25 : 1);
    if (j <= 0) return [0, 0, 0, 1];
    const t = this.t;
    return [
      (Math.sin(t * 91) + Math.sin(t * 53.7) * 0.6) * j * this.w * 0.008,
      (Math.sin(t * 77.3) + Math.sin(t * 41.1) * 0.6) * j * this.h * 0.012,
      Math.sin(t * 63) * j * 0.012,
      1 + j * 0.04,
    ];
  }
  /** Where a point in the scene lands on the canvas. */
  protected screen(p: THREE.Vector3): [number, number] {
    this.v.copy(p).project(this.cam);
    return [(this.v.x * 0.5 + 0.5) * this.w, (-this.v.y * 0.5 + 0.5) * this.h];
  }
  /** A point on a person, in world space. */
  protected on(part: THREE.Object3D, x = 0, y = 0, z = 0) {
    part.updateWorldMatrix(true, false);
    return part.localToWorld(new THREE.Vector3(x, y, z));
  }
  protected setRoad(long: boolean) {
    const road = this.city.getObjectByName('road');
    if (road) road.visible = long;
    this.bridge.visible = !long;
  }

  // ——— 2D touches ———

  protected fill(color: string) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.w, this.h);
  }
  protected sky(top = '#5f9fd2', mid = '#cfe2ee', low = '#eef3f4') {
    const c = this.ctx;
    const g = c.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, top);
    g.addColorStop(0.7, mid);
    g.addColorStop(1, low);
    c.fillStyle = g;
    c.fillRect(0, 0, this.w, this.h);
  }
  /** Anime background: rays from a point in the player's colour, turning slowly. */
  protected rays(s: number, color: string, alpha = 1, cx = this.w / 2, cy = this.h * 0.45) {
    const c = this.ctx;
    const { w, h } = this;
    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, cy);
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
  }
  /** Speed lines from the edges, redrawn a few times a second like hand-drawn frames. */
  protected lines(t: number, color: string, hole: number, alpha = 1, cx = this.w / 2, cy = this.h / 2) {
    if (alpha <= 0) return;
    const c = this.ctx;
    const r = rand(Math.floor(t * 12) + 3);
    const R = Math.hypot(this.w, this.h);
    c.save();
    c.globalAlpha = clamp(alpha);
    c.translate(cx, cy);
    c.fillStyle = color;
    for (let i = 0; i < 46; i++) {
      const a = r() * Math.PI * 2;
      const inner = R * 0.5 * (hole + r() * 0.35);
      const wid = 0.004 + r() * 0.012;
      c.beginPath();
      c.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      c.lineTo(Math.cos(a - wid) * R, Math.sin(a - wid) * R);
      c.lineTo(Math.cos(a + wid) * R, Math.sin(a + wid) * R);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  /** Wind: thin streaks blowing across the picture at an angle (radians, 0 = to the right). */
  protected wind(t: number, alpha: number, angle = Math.PI, color = 'rgba(255,255,255,0.8)', n = 26) {
    if (alpha <= 0) return;
    const c = this.ctx;
    const { w, h } = this;
    const r = rand(5);
    const D = Math.hypot(w, h);
    c.save();
    c.globalAlpha = clamp(alpha);
    c.translate(w / 2, h / 2);
    c.rotate(angle);
    c.strokeStyle = color;
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const y = (r() - 0.5) * D;
      const len = D * (0.06 + r() * 0.16);
      const sp = 1.6 + r() * 1.8;
      const x = (((t * sp + r()) % 1) - 0.5) * D * 1.3;
      c.lineWidth = 1.5 + r() * 3;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - len, y);
      c.stroke();
    }
    c.restore();
  }
  /** Falling rain, slanted. */
  protected rain(t: number, alpha: number) {
    if (alpha <= 0) return;
    const c = this.ctx;
    const { w, h } = this;
    const r = rand(17);
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = 'rgba(220,232,245,0.7)';
    c.lineWidth = 2;
    for (let i = 0; i < 90; i++) {
      const x0 = r() * w * 1.3;
      const sp = 1.3 + r() * 0.8;
      const y = ((t * sp + r()) % 1) * (h + 80) - 40;
      const x = x0 - y * 0.25;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - 10, y + 36);
      c.stroke();
    }
    c.restore();
  }
  /** Old film: grain, scratches and flicker. */
  protected film(t: number, alpha: number) {
    const c = this.ctx;
    const { w, h } = this;
    const r = rand(Math.floor(t * 18) + 1);
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = 'rgba(40,25,10,0.55)';
    for (let i = 0; i < 220; i++) c.fillRect(r() * w, r() * h, 2, 2);
    c.fillStyle = 'rgba(255,245,220,0.5)';
    for (let i = 0; i < 60; i++) c.fillRect(r() * w, r() * h, 2, 2);
    c.strokeStyle = 'rgba(255,240,210,0.35)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const x = r() * w;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + (r() - 0.5) * 30, h);
      c.stroke();
    }
    c.fillStyle = `rgba(255,236,200,${0.04 + r() * 0.05})`;
    c.fillRect(0, 0, w, h);
    c.restore();
  }
  protected vignette(alpha: number, color = '0,0,0') {
    const c = this.ctx;
    const { w, h } = this;
    const g = c.createRadialGradient(w / 2, h / 2, this.m * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    g.addColorStop(0, `rgba(${color},0)`);
    g.addColorStop(1, `rgba(${color},${alpha})`);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  /** Cinema bars, sliding in as k goes 0 → 1. */
  protected letterbox(k: number, size = 0.1) {
    if (k <= 0) return;
    const c = this.ctx;
    c.fillStyle = '#000';
    c.fillRect(0, 0, this.w, this.h * size * k);
    c.fillRect(0, this.h - this.h * size * k, this.w, this.h * size * k);
  }
  /** Tints the picture so far with a colour while keeping its light and dark, e.g. sepia. */
  protected tint(color: string, alpha: number) {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = 'color';
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.fillRect(0, 0, this.w, this.h);
    c.restore();
  }

  protected burst(x: number, y: number, k: number, color: string) {
    if (k >= 1 || k < 0) return;
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.globalAlpha = 1 - k;
    c.fillStyle = color;
    c.strokeStyle = INK;
    c.lineWidth = 4;
    const n = 12;
    const R = this.m * (0.08 + k * 0.22);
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
  /** A ring of air blasting out from a point. */
  protected shock(x: number, y: number, k: number, color = PAPER) {
    if (k >= 1 || k < 0) return;
    const c = this.ctx;
    c.save();
    c.globalAlpha = 1 - k;
    c.strokeStyle = color;
    c.lineWidth = this.m * 0.03 * (1 - k);
    c.beginPath();
    c.ellipse(x, y, this.m * (0.05 + k * 0.7), this.m * (0.03 + k * 0.4), -0.2, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  protected sparkle(p: number, n = 9, top = 0.5) {
    const c = this.ctx;
    const r = rand(11);
    for (let i = 0; i < n; i++) {
      const x = r() * this.w;
      const y = r() * this.h * top;
      const s = (0.5 + 0.5 * Math.sin(p * 5 + i * 1.7)) * this.m * 0.025;
      this.star(c, x, y, s, 'rgba(255,255,255,0.9)');
    }
  }
  /** A four-point glint. */
  protected star(c: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
    if (s <= 0) return;
    c.save();
    c.translate(x, y);
    c.fillStyle = color;
    c.beginPath();
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * Math.PI * 2;
      const rr = j % 2 ? s * 0.22 : s;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  /** A big word with a thick ink outline, popping in as k goes 0 → 1. */
  protected word(text: string, x: number, y: number, size: number, fill: string, rot: number, k: number, line = INK) {
    if (k <= 0) return;
    const c = this.ctx;
    const [dx, dy] = this.shakeAt();
    c.save();
    c.translate(x + dx, y + dy);
    c.rotate(rot);
    const s = k < 1 ? 0.6 + 0.4 * easeOut(k) + Math.sin(k * Math.PI) * 0.15 : 1;
    c.scale(s, s);
    c.globalAlpha = clamp(k * 2);
    c.font = `700 ${size}px ${this.o.font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = size * 0.2;
    c.strokeStyle = line;
    c.strokeText(text, 0, 0);
    c.fillStyle = fill;
    c.fillText(text, 0, 0);
    c.restore();
  }
  /** Plain words, no pop: subtitles and typed lines. */
  protected say(
    text: string,
    x: number,
    y: number,
    size: number,
    o: { fill?: string; line?: string; alpha?: number; align?: CanvasTextAlign; weight?: number; shake?: boolean } = {},
  ) {
    if (!text || (o.alpha ?? 1) <= 0) return;
    const c = this.ctx;
    const [dx, dy] = o.shake ? this.shakeAt() : [0, 0];
    c.save();
    c.globalAlpha = clamp(o.alpha ?? 1);
    c.font = `${o.weight ?? 700} ${size}px ${this.o.font}`;
    c.textAlign = o.align ?? 'center';
    c.textBaseline = 'middle';
    if (o.line) {
      c.lineJoin = 'round';
      c.lineWidth = size * 0.16;
      c.strokeStyle = o.line;
      c.strokeText(text, x + dx, y + dy);
    }
    c.fillStyle = o.fill ?? PAPER;
    c.fillText(text, x + dx, y + dy);
    c.restore();
  }
  protected textWidth(text: string, size: number) {
    this.ctx.font = `700 ${size}px ${this.o.font}`;
    return this.ctx.measureText(text).width;
  }

  protected tag(text: string, x: number, y: number, bg: string, k: number) {
    if (k <= 0) return;
    const c = this.ctx;
    const size = this.m * 0.055;
    c.save();
    c.font = `700 ${size}px ${this.o.font}`;
    const tw = c.measureText(text).width + size * 1.2;
    c.translate(x + (1 - k) * this.w * 0.6, y);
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

  /** The winner's name on a slanted strip, with a line under it. */
  protected banner(line: string, k: number) {
    if (k <= 0) return;
    const c = this.ctx;
    const { w, h, m } = this;
    const y = h * 0.78;
    c.save();
    c.translate(-(1 - k) * w, 0);
    c.save();
    c.translate(0, y);
    c.rotate(-0.05);
    c.fillStyle = this.hl.color;
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.fillRect(-20, -m * 0.09, w * 0.6, m * 0.18);
    c.strokeRect(-20, -m * 0.09, w * 0.6, m * 0.18);
    c.fillStyle = INK;
    c.font = `700 ${m * 0.1}px ${this.o.font}`;
    c.textBaseline = 'middle';
    c.fillText(this.hl.name, m * 0.06, -m * 0.005);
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

  /** The Play of the Game title card, for the first INTRO seconds. */
  protected intro(t: number) {
    const c = this.ctx;
    const { w, h, m } = this;
    const hl = this.hl;
    this.fill(INK);
    this.rays(t, hl.color, 0.22, w / 2, h * 0.52);
    const inK = easeOut(t / 0.35);
    const out = easeIn(span(t, INTRO - 0.3, INTRO)) * w * 1.3;
    c.save();
    c.translate(w / 2 + out, h * 0.52);
    c.rotate(-0.08);
    const bw = w * 1.7 * inK;
    c.fillStyle = PAPER;
    c.fillRect(-w * 0.85, -m * 0.2, bw * 0.92, m * 0.025);
    c.fillStyle = hl.color;
    c.strokeStyle = INK;
    c.lineWidth = 8;
    c.fillRect(-w * 0.85, -m * 0.15, bw, m * 0.3);
    c.strokeRect(-w * 0.85, -m * 0.15, bw, m * 0.3);
    c.restore();
    const nk = easeOut(span(t, 0.15, 0.45));
    this.word(hl.name, w / 2 + out + (1 - nk) * w * 0.3, h * 0.52, m * 0.16, PAPER, -0.08, nk);
    this.say('PLAY OF THE GAME', w / 2 - out * 0.6, h * 0.52 - m * 0.3, m * 0.05, {
      fill: GOLD,
      alpha: span(t, 0.1, 0.3),
    });
    this.say('ฉากเด็ดประจำเกม · อันดับ 1', w / 2 - out * 0.6, h * 0.52 + m * 0.3, m * 0.05, {
      fill: PAPER,
      alpha: span(t, 0.25, 0.45),
    });
    this.wind(t, 0.35);
  }
}
