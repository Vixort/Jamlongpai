import * as THREE from 'three';
import type { Look } from '../look';
import type { Hl } from './pick';
import {
  BED,
  type Cue,
  carryArms,
  cradle,
  ease,
  easeOut,
  fade,
  flood,
  GOLD,
  ghost,
  hold,
  INK,
  INTRO,
  lerp,
  PAPER,
  RESCUER,
  type Rig,
  rand,
  runPose,
  Stage,
  type StageOpts,
  shackles,
  sitPose,
  span,
  typed,
  WATER,
} from './stage';

const DECK = BED.y;
const T = {
  leave: INTRO,
  bloom: 4.7,
  back: 5.2,
  walk: 5.4,
  pat: 7.1,
  legs: 13.8,
  kon: 14.3,
  kae: 15.3,
  warn: 16.8,
  strobe: 18.6,
  half: 21.6,
  glass: 23.2,
  crack: 23.9,
  smash: 24.2,
  ahead: 24.8,
  eye: 26.2,
  toss: 28.1,
  catch: 28.6,
  face: 28.8,
  end: 31.6,
};
/** The father's words in the flashback: text, from, until. */
const DAD: [string, number, number][] = [
  ['บาปของพวกคนเห็นแก่ตัว', 7.4, 9.2],
  ['คือการไม่รู้จักช่วยเหลือคนอื่น', 9.6, 11.4],
  ['ก็เลยไม่มีใครเข้าใจ คนที่ต้องการความช่วยเหลือซักคน', 11.8, 13.6],
];
const SHOUT = ['ไม่เข้าใจคนที่ต้องการความช่วยเหลือ', 'หรอกเว้ยย!!'] as const;
const SPEED = 11;
/** Where the runner is from the glass on: x along the street. */
/** After the throw the runner moves out to run beside the truck. */
const lane = (t: number) => -2.8 * ease(span(t, T.toss, T.toss + 0.7));
const rx = (t: number) => (Math.min(t, T.toss) - T.smash) * SPEED + Math.max(0, t - T.toss) * 5.6;
/** The truck pulling away in the last part; the runner catches it at T.toss. */
const tx = (t: number) => rx(T.toss) + 4 - BED.x + (t - T.toss) * 5;
/** The people in the water trying to reach the truck too. */
const HELPERS: { x: number; z: number; shirt: string }[] = [
  { x: 27, z: 1.7, shirt: '#1f6fb2' },
  { x: 33, z: -1.8, shirt: '#c8432b' },
  { x: 39, z: 1.3, shirt: '#3ecf8e' },
];
const helperX = (i: number, t: number) => (HELPERS[i]?.x ?? 0) + (t - 24) * 1.2;

/**
 * Scene 4, "เงาซ้อน": the truck leaves without them. A flashback to childhood and the father's words.
 * The legs, white on black and chained; "คนอย่าง แก"; a warning before the flashing line. Then the
 * picture turns into a pane of glass with the last moment frozen in it, and the hero, elder in arms,
 * smashes through it, runs past everyone in first person with afterimages trailing, throws her onto
 * the truck, and grins.
 */
export class Scene4 extends Stage {
  readonly seconds = T.end;
  readonly cues: Cue[] = [
    [0.05, 'whoosh'],
    [T.leave + 0.3, 'honk'],
    [T.bloom, 'whoosh'],
    [T.legs, 'chain'],
    [T.kon, 'boom'],
    [T.kae, 'boom'],
    [T.strobe, 'boom'],
    [T.half, 'chain'],
    [T.glass, 'hit'],
    [T.crack, 'pick'],
    [T.smash, 'glass'],
    [T.smash + 0.05, 'boom'],
    [T.ahead, 'whoosh'],
    [T.eye, 'whoosh'],
    [T.toss, 'throw'],
    [T.catch, 'save'],
    [T.face + 0.6, 'win'],
  ];
  private water: THREE.Group;
  private chains: THREE.Group;
  private pivot: THREE.Group;
  private kid: Rig;
  private dad: Rig;
  private helpers: Rig[];
  private ghosts: { rig: Rig; mat: THREE.MeshBasicMaterial }[] = [];
  private pane: HTMLCanvasElement;
  private paneDone = false;
  private shards: { pts: [number, number][]; c: [number, number]; v: [number, number]; spin: number }[] = [];
  private cracks: [number, number][][] = [];

  constructor(hl: Hl, o: StageOpts) {
    super(hl, o);
    this.cuts = [INTRO, T.legs, T.half, T.glass, T.ahead, T.eye, T.face];
    const k = this.kit;
    this.water = this.prop(flood(k));
    this.water.position.y = WATER;
    this.chains = this.prop(shackles(k));
    this.pivot = this.prop(new THREE.Group());
    const kidLook: Look = { ...hl.look, hat: 'none', vest: false };
    this.kid = this.rig(kidLook, false, 0.62);
    const dadLook: Look = {
      skin: hl.look.skin,
      hairStyle: 'round',
      hair: '#2b2622',
      shirt: '#55606e',
      pants: '#2b2622',
      hat: 'none',
      hatColor: INK,
      vest: false,
    };
    this.dad = this.rig(dadLook, false, 1.15);
    this.helpers = HELPERS.map((x) => this.rig({ ...RESCUER, shirt: x.shirt }));
    for (let i = 0; i < 5; i++) {
      const g = ghost(k, hl.look, hl.color);
      this.prop(g.rig.root);
      this.ghosts.push(g);
    }
    this.pane = document.createElement('canvas');
    this.pane.width = o.width;
    this.pane.height = o.height;

    // The glass breaks into triangles from a jittered grid.
    const r = rand(29);
    const cols = 7;
    const rows = 5;
    const grid: [number, number][][] = [];
    for (let j = 0; j <= rows; j++) {
      const row: [number, number][] = [];
      for (let i = 0; i <= cols; i++) {
        const edge = i === 0 || j === 0 || i === cols || j === rows;
        row.push([(i + (edge ? 0 : (r() - 0.5) * 0.7)) / cols, (j + (edge ? 0 : (r() - 0.5) * 0.7)) / rows]);
      }
      grid.push(row);
    }
    const at = (i: number, j: number) => (grid[j] as [number, number][])[i] as [number, number];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = at(i, j);
        const b = at(i + 1, j);
        const c = at(i + 1, j + 1);
        const d = at(i, j + 1);
        for (const pts of r() < 0.5
          ? [
              [a, b, c],
              [a, c, d],
            ]
          : [
              [a, b, d],
              [b, c, d],
            ]) {
          const [p0, p1, p2] = pts as [[number, number], [number, number], [number, number]];
          const cx = (p0[0] + p1[0] + p2[0]) / 3;
          const cy = (p0[1] + p1[1] + p2[1]) / 3;
          const dx = cx - 0.5;
          const dy = cy - 0.5;
          const len = Math.hypot(dx, dy) || 1;
          const sp = 0.5 + r() * 0.9;
          this.shards.push({
            pts: pts as [number, number][],
            c: [cx, cy],
            v: [(dx / len) * sp, (dy / len) * sp],
            spin: (r() - 0.5) * 7,
          });
        }
      }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.5;
      const line: [number, number][] = [[0.5, 0.5]];
      let x = 0.5;
      let y = 0.5;
      for (let s = 0; s < 5; s++) {
        const d = 0.06 + r() * 0.08;
        x += Math.cos(a + (r() - 0.5) * 0.8) * d;
        y += Math.sin(a + (r() - 0.5) * 0.8) * d * 1.4;
        line.push([x, y]);
      }
      this.cracks.push(line);
    }
  }

  protected frame(t: number) {
    if (t < INTRO) return this.intro(t);
    if (t >= T.glass) this.snap();
    if (t < T.back) this.leaving(t);
    else if (t < T.legs) this.flashback(t);
    else if (t < T.warn) this.legs(t);
    else if (t < T.strobe) this.warning(t);
    else if (t < T.half) this.strobe(t);
    else if (t < T.glass) this.half(t);
    else if (t < T.ahead) this.glass(t);
    else if (t < T.eye) this.ahead(t);
    else if (t < T.face) this.firstPerson(t);
    else this.grin(t);
  }

  /** Freezes the last moment of the chained shot into the pane of glass, once. */
  private snap() {
    if (this.paneDone) return;
    this.paneDone = true;
    const keep = this.t;
    this.t = T.glass - 0.001;
    this.half(this.t);
    const p = this.pane.getContext('2d') as CanvasRenderingContext2D;
    p.clearRect(0, 0, this.w, this.h);
    p.drawImage(this.canvas, 0, 0);
    this.ctx.clearRect(0, 0, this.w, this.h);
    this.t = keep;
    this.reset();
  }

  // ——— the street at the end, used by every shot from the glass on ———

  private street(t: number, ghostAlpha: number) {
    const r = this.hero;
    this.show(this.ground, this.city, this.water, this.truck, r.root, this.gran.root);
    this.setRoad(false);
    this.bridge.visible = false;
    this.city.position.set(0, 0, 0);
    this.truck.position.set(tx(t), 0, 0);
    r.root.position.set(rx(t), 0, lane(t));
    r.root.rotation.y = Math.PI / 2;
    runPose(r, t * 20, 1.1);
    r.hips.rotation.x = 0.45;
    if (t < T.toss) {
      carryArms(r);
      hold(r, this.gran, 'arms');
    } else if (t < T.catch) {
      // The throw: from the arms onto the mattress.
      const u = span(t, T.toss, T.catch);
      const from = new THREE.Vector3(rx(T.toss) + 1.5, 1.0, 0);
      const to = new THREE.Vector3(tx(T.catch) + BED.x, DECK + 0.6, 0);
      this.pivot.position.lerpVectors(from, to, u);
      this.pivot.position.y += Math.sin(u * Math.PI) * 3.2;
      this.pivot.rotation.set(0, Math.PI / 2, u * Math.PI * 2);
      this.show(this.pivot);
      cradle(this.pivot, this.gran);
      this.gran.armL.rotation.z = 2.6;
      this.gran.armR.rotation.z = -2.6;
    } else {
      this.gran.root.position.set(tx(t) + BED.x - 0.3, DECK - 0.12, 0.3);
      this.gran.root.rotation.y = 0.9;
      sitPose(this.gran, t);
    }
    this.helpers.forEach((h, i) => {
      const z = HELPERS[i]?.z ?? 0;
      h.root.position.set(helperX(i, t), 0, z);
      h.root.rotation.y = Math.PI / 2;
      runPose(h, t * 7 + i, 0.6);
      h.armR.rotation.x = -1.4;
      this.wade(helperX(i, t), z, t + i * 0.3, 70 + i * 5, 1.2);
    });
    this.wade(rx(t), lane(t), t, 90, SPEED);
    this.splash(tx(t) - 2.5, WATER, 1, (t * 1.5) % 1, 95 + Math.floor(t * 1.5), 6, 0.6);
    this.splash(tx(t) - 2.5, WATER, -1, (t * 1.5 + 0.5) % 1, 96 + Math.floor(t * 1.5 + 0.5), 6, 0.6);
    // The afterimages, each a moment behind on the same path.
    this.ghosts.forEach((g, i) => {
      const gr = g.rig;
      const at = t - (i + 1) * 0.055;
      for (const p of [gr.armL, gr.armR, gr.legL, gr.legR, gr.head, gr.hips]) p.rotation.set(0, 0, 0);
      gr.root.position.set(rx(at), 0, lane(at) + Math.sin(i * 1.7 + t * 3) * 0.06);
      gr.root.rotation.y = Math.PI / 2;
      runPose(gr, at * 20, 1.1);
      gr.hips.rotation.x = 0.45;
      if (at < T.toss) carryArms(gr);
      g.mat.opacity = ghostAlpha * (0.5 - i * 0.08);
      gr.root.visible = ghostAlpha > 0;
    });
  }

  // ——— shots ———

  // 1. The truck leaves; the camera slowly turns after it.
  private leaving(t: number) {
    const r = this.hero;
    const k = ease(span(t, T.leave, T.bloom));
    const truckX = 5 + (t - T.leave) ** 2 * 1.6;
    this.show(this.ground, this.city, this.water, this.truck, r.root, this.gran.root);
    this.setRoad(false);
    this.bridge.visible = false;
    this.truck.position.set(truckX, 0, 0);
    r.root.rotation.y = Math.PI / 2;
    carryArms(r);
    hold(r, this.gran, 'arms');
    r.hips.position.y = 0.85 + Math.sin(t * 2.4) * 0.012;
    r.head.rotation.y = -0.1 * k;
    r.armL.rotation.x += 0.15 * k;
    r.armR.rotation.x += 0.15 * k;
    this.splash(truckX - 2.5, WATER, 1, (t * 1.6) % 1, 5 + Math.floor(t * 1.6), 7, 0.7);
    this.splash(truckX - 2.5, WATER, -1, (t * 1.6 + 0.5) % 1, 6 + Math.floor(t * 1.6 + 0.5), 7, 0.7);
    for (let i = 0; i < 2; i++) {
      const age = (t * 0.5 + i / 2) % 1;
      this.ring(0, WATER + 0.02, 0, 0.6 + age * 2, (1 - age) * 0.5);
    }

    this.sky('#55697c', '#a7b4bd', '#cdd3d6');
    this.fov(lerp(42, 30, k));
    this.cam.position.set(lerp(-2.4, -1.9, k), 2.5, lerp(1.9, 1.3, k));
    this.cam.lookAt(lerp(2, truckX, k), lerp(1.5, 1.3, k), 0);
    this.tone = `saturate(${lerp(1, 0.45, k)})`;
    this.render();
    // The truck's lights still flashing as it goes.
    const lit = Math.floor(t * 4) % 2;
    const [lx, ly] = this.screen(new THREE.Vector3(truckX + 2, 2.2, lit ? 0.35 : -0.35));
    this.star(this.ctx, lx, ly, this.m * 0.035, lit ? 'rgba(255,70,60,0.9)' : 'rgba(80,140,255,0.9)');
    this.rain(t, 0.55);
    this.vignette(0.5);
    this.say('รถออกไปแล้ว…', this.w / 2, this.h * 0.86, this.m * 0.055, {
      fill: PAPER,
      line: INK,
      alpha: fade(t, 2.4, 4.5, 0.4),
    });
    this.white(span(t, T.bloom, T.back));
  }

  private white(a: number) {
    if (a <= 0) return;
    this.ctx.fillStyle = `rgba(255,250,240,${a})`;
    this.ctx.fillRect(0, 0, this.w, this.h);
  }

  // 2. The flashback: the father comes to the crying child.
  private flashback(t: number) {
    const { w, h, m } = this;
    const c = this.ctx;
    const kid = this.kid;
    const dad = this.dad;
    this.show(this.ground, kid.root, dad.root);
    // The child crying, hands at the eyes, shoulders shaking.
    const calm = span(t, 12.2, 13.4);
    kid.root.rotation.y = 0.35;
    kid.armL.rotation.set(-2.45 + calm * 0.9, 0, 0.55);
    kid.armR.rotation.set(-2.45 + calm * 0.9, 0, -0.55);
    kid.head.rotation.set(lerp(0.38, 0.1, calm) + Math.sin(t * 13) * 0.03 * (1 - calm), 0, 0);
    kid.hips.position.y = 0.85 + Math.abs(Math.sin(t * 7)) * 0.025 * (1 - calm);
    kid.smile.scale.set(0.7, -1, 1);
    // The father walks in slowly and strokes the child's head.
    const walk = span(t, T.walk, T.pat - 0.1);
    dad.root.position.set(lerp(4.8, 0.9, walk), 0, -0.1);
    dad.root.rotation.y = -Math.PI / 2 + ease(span(t, T.pat - 0.4, T.pat)) * -0.25;
    if (walk < 1) runPose(dad, t * 5, 0.35);
    dad.head.rotation.x = 0.35 * ease(span(t, T.pat - 0.5, T.pat));
    const reach = ease(span(t, T.pat - 0.3, T.pat + 0.3));
    dad.armL.rotation.set(
      lerp(0, -1.15, reach) + Math.sin(t * 3) * 0.07 * reach,
      0,
      lerp(0, -0.5, reach) + Math.sin(t * 3 + 1) * 0.08 * reach,
    );

    this.sky('#f0dcb8', '#e8d2ae', '#d9c29a');
    const k = span(t, T.back, T.legs);
    this.fov(31);
    this.cam.position.set(lerp(-2.6, -2.1, k), lerp(1.5, 1.4, k), lerp(6.6, 5.6, k));
    this.cam.lookAt(0.7, 1.2, 0);
    this.render();
    // Warm light dots, then the sepia of an old memory.
    const r = rand(41);
    for (let i = 0; i < 14; i++) {
      c.fillStyle = `rgba(255,236,190,${0.12 + r() * 0.12})`;
      c.beginPath();
      c.arc(r() * w + Math.sin(t * 0.3 + i) * 20, r() * h * 0.6, m * (0.03 + r() * 0.05), 0, Math.PI * 2);
      c.fill();
    }
    // Tears, dropping from the eyes while the child still cries.
    if (calm < 1)
      for (const s of [1, -1]) {
        const [ex, ey] = this.screen(this.on(kid.head, s * 0.14, -0.05, 0.38));
        for (let i = 0; i < 2; i++) {
          const age = (t * 1.4 + i * 0.5 + (s > 0 ? 0.25 : 0)) % 1;
          c.fillStyle = `rgba(120,180,240,${(1 - age) * (1 - calm)})`;
          c.beginPath();
          c.ellipse(ex + s * age * m * 0.01, ey + age * m * 0.12, m * 0.008, m * 0.013, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
    this.tint('#7a5230', 0.55);
    this.film(t, 0.8);
    this.vignette(0.7, '40,25,10');
    this.letterbox(1, 0.11);
    for (const [text, from, until] of DAD)
      this.say(`“${text}”`, w / 2, h * 0.81, m * 0.052, {
        fill: PAPER,
        line: INK,
        alpha: fade(t, from, until, 0.3),
        weight: 600,
      });
    this.say('— พ่อ', w / 2, h * 0.81 + m * 0.07, m * 0.03, {
      fill: '#e8d2ae',
      alpha: fade(t, DAD[0]?.[1] ?? 0, 13.6, 0.3) * 0.8,
    });
    this.white(1 - span(t, T.back, T.back + 0.6));
  }

  /** The legs and the chains, from low and close. */
  private legsCam(push = 0) {
    this.fov(34 - push);
    this.cam.position.set(1.05, 0.35, 1.5);
    this.cam.lookAt(0, 0.42, 0);
  }

  // 3. White legs on black, chained.
  private legs(t: number) {
    const { w, h, m } = this;
    this.show(this.hero.root, this.chains);
    this.hero.legL.rotation.z = 0.05;
    this.hero.legR.rotation.z = -0.05;
    this.fill('#000');
    this.legsCam(span(t, T.legs, T.warn) * 4);
    const hit = Math.max(1 - span(t, T.kon, T.kon + 0.35), 1 - span(t, T.kae, T.kae + 0.4));
    this.jolt = 0.12 + (t > T.kon ? hit * 0.9 : 0);
    this.chains.position.x = Math.sin(t * 40) * 0.006;
    this.render({ mono: 'white' });
    const s1 = m * 0.13;
    const s2 = m * 0.24;
    const a = 'คนอย่าง';
    const b = 'แก';
    const wa = this.textWidth(a, s1);
    const wb = this.textWidth(b, s2);
    const x0 = w / 2 - (wa + wb + m * 0.03) / 2;
    const y = h * 0.42;
    const ka = easeOut(span(t, T.kon, T.kon + 0.18));
    const kb = easeOut(span(t, T.kae, T.kae + 0.18));
    this.word(a, x0 + wa / 2, y, s1, PAPER, -0.04, ka);
    this.word(b, x0 + wa + m * 0.03 + wb / 2, y - m * 0.02, s2, PAPER, -0.06, kb);
  }

  // 4. A warning before the flashing.
  private warning(t: number) {
    const { w, h, m } = this;
    const c = this.ctx;
    this.fill('#000');
    const a = fade(t, T.warn + 0.1, T.strobe - 0.1, 0.25);
    c.save();
    c.globalAlpha = a;
    c.translate(w / 2, h * 0.36);
    c.fillStyle = GOLD;
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(0, -m * 0.09);
    c.lineTo(m * 0.1, m * 0.08);
    c.lineTo(-m * 0.1, m * 0.08);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    this.say('!', w / 2, h * 0.37, m * 0.1, { fill: INK, alpha: a });
    this.say('คำเตือน: ฉากต่อไปมีแสงกะพริบ', w / 2, h * 0.56, m * 0.065, { fill: PAPER, alpha: a });
    this.say(
      this.o.calm ? 'เครื่องนี้ตั้งให้ลดการเคลื่อนไหว จึงปิดแสงกะพริบให้แล้ว' : 'ถ้าแพ้แสงกะพริบ ให้มองออกนอกจอสักครู่',
      w / 2,
      h * 0.65,
      m * 0.04,
      { fill: '#c9c0b2', alpha: a, weight: 500 },
    );
  }

  // 5. Black and white swapping fast, the line shouted.
  private strobe(t: number) {
    const { w, h, m } = this;
    const beat = Math.floor((t - T.strobe) / 0.2);
    const dark = this.o.calm ? true : beat % 2 === 0;
    this.show(this.hero.root, this.chains);
    this.fill(dark ? '#000' : '#ffffff');
    this.legsCam(4 + (beat % 2) * 3);
    this.jolt = 0.7;
    this.chains.position.x = Math.sin(t * 50) * 0.01;
    this.render({ mono: dark ? 'white' : 'black' });
    const fg = dark ? PAPER : INK;
    const bg = dark ? INK : '#ffffff';
    const a = SHOUT[0];
    const b = SHOUT[1];
    const n = a.length + b.length;
    const k = span(t, T.strobe + 0.1, T.strobe + 1.6);
    const ka = Math.min(1, (k * n) / a.length);
    const kb = Math.max(0, (k * n - a.length) / b.length);
    this.say(typed(a, ka), w / 2, h * 0.36, m * 0.075, { fill: fg, line: bg, shake: true });
    this.say(typed(b, kb), w / 2, h * 0.56, m * 0.16, { fill: fg, line: bg, shake: true });
  }

  // 6. In colour again, from the chained legs up to the half body, the elder in the arms.
  private half(t: number) {
    const r = this.hero;
    const k = ease(span(t, T.half, T.glass - 0.3));
    this.show(this.ground, r.root, this.gran.root, this.chains);
    this.setRoad(false);
    carryArms(r);
    hold(r, this.gran, 'arms');
    r.hips.rotation.x = 0.12;
    r.head.rotation.x = 0.28;
    this.chains.position.x = Math.sin(t * 45) * 0.012 * (1 + k);
    this.sky('#141a24', '#2a3442', '#3a4350');
    this.fov(lerp(34, 40, k));
    this.cam.position.set(lerp(1.05, 2.3, k), lerp(0.35, 1.5, k), lerp(1.5, 3.4, k));
    this.cam.lookAt(0, lerp(0.42, 1.25, k), 0);
    this.tone = 'saturate(0.7) brightness(0.85) contrast(1.15)';
    this.jolt = lerp(0.15, 0.55, k);
    this.render();
    this.rain(t, 0.6);
    this.wind(t, 0.3, Math.PI * 0.9);
    this.vignette(0.6);
  }

  // 7. The frozen moment becomes a pane of glass, and the hero smashes through it.
  private glass(t: number) {
    const { w, h, m } = this;
    const c = this.ctx;
    this.street(t, 0.9);
    this.sky();
    const cx = Math.max(2.6, rx(t) + 3.4);
    this.cam.position.set(cx, 1.6, 0.25);
    this.cam.lookAt(cx - 12, 1.25, 0);
    this.jolt = t > T.smash ? (1 - span(t, T.smash, T.smash + 0.5)) * 1 : span(t, T.crack, T.smash) * 0.3;
    this.render();
    this.lines(t, 'rgba(255,255,255,0.5)', 0.5, span(t, T.smash, T.smash + 0.1));

    const shrink = easeOut(span(t, T.glass, T.glass + 0.35));
    const s = lerp(1, 0.86, shrink);
    const pw = w * s;
    const ph = h * s;
    const px = (w - pw) / 2;
    const py = (h - ph) / 2;
    const map = (p: [number, number]): [number, number] => [px + p[0] * pw, py + p[1] * ph];
    if (t < T.smash) {
      c.save();
      c.translate(w / 2, h / 2);
      c.rotate(-0.025 * shrink);
      c.translate(-w / 2, -h / 2);
      c.globalAlpha = lerp(1, 0.84, shrink);
      c.drawImage(this.pane, px, py, pw, ph);
      c.globalAlpha = 1;
      // A sheen sliding across, and the frame of the pane.
      const sx = px + pw * (span(t, T.glass + 0.2, T.smash) * 1.6 - 0.3);
      const g = c.createLinearGradient(sx - pw * 0.15, py, sx + pw * 0.15, py + ph);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${0.3 * shrink})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(px, py, pw, ph);
      c.strokeStyle = `rgba(220,240,255,${0.9 * shrink})`;
      c.lineWidth = m * 0.012;
      c.strokeRect(px, py, pw, ph);
      c.strokeStyle = `rgba(255,255,255,${0.5 * shrink})`;
      c.lineWidth = 2;
      c.strokeRect(px + m * 0.015, py + m * 0.015, pw - m * 0.03, ph - m * 0.03);
      // Cracks spreading from the middle as the hero comes.
      const ck = span(t, T.crack, T.smash);
      if (ck > 0) {
        c.strokeStyle = 'rgba(255,255,255,0.95)';
        c.lineWidth = 2.5;
        for (const line of this.cracks) {
          const n = Math.ceil((line.length - 1) * ck);
          c.beginPath();
          line.slice(0, n + 1).forEach((p, i) => {
            const [x, y] = map(p);
            if (i) c.lineTo(x, y);
            else c.moveTo(x, y);
          });
          c.stroke();
        }
      }
      c.restore();
      return;
    }
    // Shards flying out towards the camera.
    const age = t - T.smash;
    if (age > 0.9) return;
    for (const sh of this.shards) {
      const [ccx, ccy] = map(sh.c);
      c.save();
      c.globalAlpha = 1 - age / 0.9;
      c.translate(ccx + sh.v[0] * age * w * 0.9, ccy + sh.v[1] * age * h * 0.9 + age * age * h * 0.6);
      c.rotate(sh.spin * age);
      c.scale(1 + age * 1.3, 1 + age * 1.3);
      c.translate(-ccx, -ccy);
      const path = new Path2D();
      sh.pts.forEach((p, i) => {
        const [x, y] = map(p);
        if (i) path.lineTo(x, y);
        else path.moveTo(x, y);
      });
      path.closePath();
      c.save();
      c.clip(path);
      c.drawImage(this.pane, px, py, pw, ph);
      c.restore();
      c.strokeStyle = 'rgba(230,245,255,0.9)';
      c.lineWidth = 2;
      c.stroke(path);
      c.restore();
    }
  }

  // 8. Behind the runner, zooming down the street at the truck and everyone trying.
  private ahead(t: number) {
    const k = ease(span(t, T.ahead, T.eye));
    this.street(t, 0.3);
    this.sky();
    const x = rx(t);
    this.fov(lerp(46, 30, k));
    this.cam.position.set(x - 4.6, 2.3, 1.5);
    this.cam.lookAt(x + 14, 1.3, 0);
    this.jolt = 0.3;
    this.render();
    this.lines(t, 'rgba(255,255,255,0.5)', 0.55, 0.7);
    this.wind(t, 0.45, Math.PI);
  }

  // 9. First person: past everyone, catching the truck, the throw.
  private firstPerson(t: number) {
    const { w, h, m } = this;
    const c = this.ctx;
    this.street(t, 0);
    this.hero.root.visible = false;
    const x = rx(t);
    // The elder in front of the camera until the throw.
    if (t < T.toss) {
      this.pivot.position.set(x + 1.5, 1.0 + Math.sin(t * 20) * 0.03, 0);
      this.pivot.rotation.set(0, Math.PI / 2, 0);
      this.show(this.pivot);
      cradle(this.pivot, this.gran);
    }
    this.sky();
    this.fov(64);
    const bob = Math.sin(t * 20) * 0.05;
    this.cam.position.set(x + 0.1, 2.05 + bob, lane(t) + Math.sin(t * 10) * 0.04);
    const after = ease(span(t, T.toss, T.toss + 0.25));
    const aim = t < T.catch ? this.pivot.position : new THREE.Vector3(tx(t) + BED.x, DECK + 0.4, 0);
    this.cam.lookAt(lerp(x + 10, aim.x + 2, after), lerp(1.4, aim.y + 0.6, after), 0);
    this.jolt = 0.35 + (1 - span(t, T.catch, T.catch + 0.3)) * (t > T.catch ? 0.6 : 0);
    this.render();
    this.lines(t, 'rgba(255,255,255,0.6)', 0.6, 0.9);
    this.wind(t, 0.6, Math.PI);
    // Afterimage colour at the edges of the eyes.
    const g = c.createRadialGradient(w / 2, h / 2, m * 0.4, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, this.hl.color);
    c.save();
    c.globalAlpha = 0.45;
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.restore();
    if (t > T.catch) {
      const [bx, by] = this.screen(new THREE.Vector3(tx(t) + BED.x, DECK + 0.4, 0));
      const k = span(t, T.catch, T.catch + 0.3);
      this.burst(bx, by, k, this.hl.color);
      this.word(`+${this.hl.pts}`, bx, by - m * 0.15, m * 0.12, '#3ecf8e', -0.08, easeOut(k * 1.6));
    }
  }

  // 10. In front of the face, running, grinning, afterimages streaming behind.
  private grin(t: number) {
    const r = this.hero;
    this.street(t, 1);
    r.smile.scale.set(1.8, 1.4, 1);
    r.hips.rotation.x = 0.18;
    r.head.rotation.set(-0.35, -0.3, 0.05);
    this.sky();
    const head = this.on(r.head);
    const k = ease(span(t, T.face, T.face + 1.2));
    this.fov(40);
    this.cam.position.set(head.x + lerp(1.4, 2.6, k), head.y + lerp(-0.2, 0.1, k), head.z - lerp(0.25, 1.3, k));
    this.cam.lookAt(head.x - lerp(0, 1.4, k), head.y - lerp(0, 0.4, k), head.z + lerp(0, 0.6, k));
    this.jolt = 0.2;
    this.render();
    this.lines(t, 'rgba(255,255,255,0.45)', 0.6, 0.6);
    this.wind(t, 0.5, Math.PI);
    this.sparkle(t, 6, 0.5);
    this.banner(`อันดับ ${this.hl.rank} · ไม่ทิ้งใครไว้ข้างหลัง`, easeOut(span(t, T.face + 0.7, T.face + 1.1)));
  }
}
