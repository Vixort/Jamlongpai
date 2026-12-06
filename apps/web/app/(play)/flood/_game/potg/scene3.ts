import * as THREE from 'three';
import type { Hl } from './pick';
import {
  BED,
  type Cue,
  cradle,
  ease,
  easeOut,
  fade,
  flood,
  GOLD,
  hold,
  INK,
  INTRO,
  lerp,
  overArms,
  PAPER,
  Stage,
  type StageOpts,
  sign,
  sitPose,
  span,
  typed,
  WATER,
} from './stage';

const TX = 34;
const DECK = BED.y;

const T = {
  side: 3.4,
  band: 3.55,
  impact: 5.0,
  throw: 10.6,
  release: 10.75,
  slow: 12.0,
  fast: 15.3,
  land: 16.4,
  pose: 16.9,
  end: 21.5,
};
/** The five quick cuts around the elder in slow motion, and where each camera sits from her. */
const ORBIT = [12.0, 12.6, 13.2, 13.8, 14.4];
const VIEWS: [number, number, number][] = [
  [2.4, -0.9, 1.4],
  [-1.6, 1.5, 2.1],
  [0.4, 0.3, -2.6],
  [2.5, 0.6, -1.0],
  [-0.9, 2.5, 1.1],
];
/** The words of the white impact frame: text, when it starts typing, typing seconds, when it goes, size. */
const LINES: [string, number, number, number, number][] = [
  ['หึ', 5.3, 0.12, 6.2, 0.2],
  ['แค่นี้ไม่ไกลมากหรอกยาย', 6.4, 1.0, 8.3, 0.085],
  ['ระยะของฉัน', 8.5, 0.6, 10.5, 0.13],
];
const P0 = new THREE.Vector3(0.1, 2.55, 0);
const P1 = new THREE.Vector3(TX + BED.x, DECK + 0.6, 0);

/**
 * Scene 3, "ชูตทั้งสนาม": the hero lifts the elder over the head like a basketball set shot. A
 * Persona-style cut-in of the eyes, then a white impact frame where the words come a letter at a
 * time. The throw, five fast cuts around her in slow motion, "คือทั้งสนาม!!", she lands on a truck
 * far away, and the hero stands in front of the line written big in 3D.
 */
export class Scene3 extends Stage {
  readonly seconds = T.end;
  readonly cues: Cue[] = [
    [0.05, 'whoosh'],
    [T.band, 'pick'],
    [T.impact, 'boom'],
    ...LINES.map(([, at]) => [at, 'tick'] as Cue),
    [T.release, 'throw'],
    [T.release + 0.02, 'boom'],
    ...ORBIT.slice(1).map((at) => [at, 'pick'] as Cue),
    [ORBIT[4] as number, 'whoosh'],
    [14.55, 'boom'],
    [T.fast, 'whoosh'],
    [T.land, 'save'],
    [19.3, 'win'],
  ];
  private water: THREE.Group;
  private pivot: THREE.Group;
  private quote: THREE.Mesh;
  private eyes: THREE.PerspectiveCamera;

  constructor(hl: Hl, o: StageOpts) {
    super(hl, o);
    this.cuts = [INTRO, T.side, T.throw, ...ORBIT, T.fast, T.pose];
    this.water = this.prop(flood(this.kit));
    this.water.position.y = WATER;
    this.pivot = this.prop(new THREE.Group());
    this.quote = this.prop(
      sign(
        this.kit,
        [
          { text: 'ระยะการชูตของฉัน', size: 230, color: PAPER },
          { text: 'มันไม่ได้สั้นหรอกนะ', size: 230, color: hl.color },
        ],
        o.font,
        11,
        4.2,
      ),
    );
    this.truck.position.set(TX, 0, 0);
    this.eyes = new THREE.PerspectiveCamera(18, o.width / o.height, 0.05, 400);
  }

  /** How far along her flight the elder is (0–1): slow motion from T.slow to T.fast. */
  private flight(t: number) {
    const r = 1 / 3.2;
    const a = (T.slow - T.release) * r;
    const b = a + (T.fast - T.slow) * r * 0.07;
    if (t < T.release) return 0;
    if (t < T.slow) return (t - T.release) * r;
    if (t < T.fast) return a + (t - T.slow) * r * 0.07;
    return Math.min(1, b + (1 - b) * span(t, T.fast, T.land));
  }

  protected frame(t: number) {
    if (t < INTRO) return this.intro(t);
    this.world(t);
    if (t < T.side) this.above(t);
    else if (t < T.impact) this.side(t);
    else if (t < T.throw) this.impact(t);
    else if (t < T.slow) this.release(t);
    else if (t < T.fast) this.orbit(t);
    else if (t < T.pose) this.landing(t);
    else this.pose(t);
  }

  private world(t: number) {
    const r = this.hero;
    const g = this.gran;
    this.show(this.water, this.ground, this.city, this.truck, r.root, g.root);
    this.setRoad(false);
    this.bridge.visible = false;
    r.root.rotation.y = Math.PI / 2;
    // Knees bent for the set shot, and a small tremble while holding.
    const dip = ease(span(t, INTRO, T.side));
    r.hips.position.y = 0.85 - dip * 0.08;
    r.legL.rotation.x = -0.2 * dip;
    r.legR.rotation.x = 0.25 * dip;
    r.head.rotation.x = -0.25;
    overArms(r);
    if (t < T.release) {
      hold(r, g, 'over');
      r.hips.rotation.z = Math.sin(t * 31) * 0.006;
    } else {
      const k = ease(span(t, T.release, T.release + 0.14));
      for (const a of [r.armL, r.armR]) a.rotation.x = lerp(-Math.PI * 0.97, -Math.PI * 0.62, k);
      r.armR.rotation.x -= 0.25 * k;
      r.hips.rotation.x = 0.15 * k;
      r.hips.position.y = 0.85;
      r.legL.rotation.x = 0;
      r.legR.rotation.x = 0;
      const u = this.flight(t);
      if (u < 1) {
        const p = new THREE.Vector3().lerpVectors(P0, P1, u);
        p.y += Math.sin(u * Math.PI) * 13;
        this.pivot.position.copy(p);
        this.pivot.rotation.set(u * 2, 0, u * Math.PI * 5);
        this.show(this.pivot);
        cradle(this.pivot, g);
        g.armL.rotation.z = 2.6;
        g.armR.rotation.z = -2.6;
      } else {
        g.root.position.set(TX + BED.x, DECK - 0.12, 0);
        g.root.rotation.y = 0.6;
        sitPose(g, t);
      }
    }
    for (let i = 0; i < 2; i++) {
      const age = (t * 0.7 + i / 2) % 1;
      this.ring(0, WATER + 0.02, 0, 0.6 + age * 2.2, (1 - age) * 0.5);
    }
  }

  // 1. From above and in front, looking down into the hero's face.
  private above(t: number) {
    const k = ease(span(t, INTRO, T.side));
    this.sky();
    this.cam.position.set(lerp(4.4, 3.3, k), lerp(4.1, 3.6, k), lerp(1.6, 1.0, k));
    this.cam.lookAt(0, 1.9, 0);
    for (let i = 0; i < 4; i++)
      this.dust(0, WATER, 0, (t * 0.8 + i / 4) % 1.4, 31 + i + Math.floor(t * 0.8 + i / 4) * 5, 4, 0.6, '#cfe0ee');
    this.render();
    this.wind(t, 0.35, Math.PI * 1.1);
    this.vignette(0.35);
  }

  // 2. From the side, with the Persona-style cut-in of the eyes.
  private side(t: number) {
    const { w, h, m } = this;
    const c = this.ctx;
    this.sky();
    this.cam.position.set(0.8, 1.7, 8.5);
    this.cam.lookAt(0.8, 1.9, 0);
    this.render();
    const inK = easeOut(span(t, T.band, T.band + 0.22));
    const outK = ease(span(t, T.impact - 0.2, T.impact));
    if (inK <= 0) return;
    const dx = (1 - inK) * w * 1.1 - outK * w * 1.2;
    const cy = h * 0.32;
    const bh = h * 0.24;
    const slant = h * 0.09;
    const band = (pad: number) => {
      const p = new Path2D();
      p.moveTo(-50 + dx, cy - bh / 2 - pad + slant);
      p.lineTo(w + 50 + dx, cy - bh / 2 - pad - slant);
      p.lineTo(w + 50 + dx, cy + bh / 2 + pad - slant);
      p.lineTo(-50 + dx, cy + bh / 2 + pad + slant);
      p.closePath();
      return p;
    };
    c.save();
    c.fillStyle = INK;
    c.globalAlpha = 0.45 * inK;
    c.fillRect(0, 0, w, h);
    c.restore();
    c.fillStyle = this.hl.color;
    c.fill(band(m * 0.045));
    c.fillStyle = INK;
    c.fill(band(m * 0.025));
    // The eyes, from a camera close in front of the face.
    const head = this.on(this.hero.head);
    this.eyes.position.set(head.x + 1.6, head.y + 0.02, head.z + lerp(0.12, -0.12, span(t, T.band, T.impact)));
    this.eyes.lookAt(head.x, head.y + 0.02, head.z);
    this.render({ cam: this.eyes, clip: band(-m * 0.005) });
    c.save();
    c.clip(band(-m * 0.005));
    c.globalCompositeOperation = 'overlay';
    c.fillStyle = this.hl.color;
    c.globalAlpha = 0.35;
    c.fillRect(0, 0, w, h);
    c.restore();
    this.say('โหมดชูต', w * 0.86 + dx, cy + bh / 2 + m * 0.02 - slant * 0.7, m * 0.045, { fill: INK, alpha: inK });
    this.lines(t, 'rgba(255,255,255,0.5)', 0.6, inK * 0.8);
  }

  // 3. The white impact frame and its words.
  private impact(t: number) {
    const { w, h, m } = this;
    const inverted = t < T.impact + 0.12;
    this.fill(inverted ? INK : '#ffffff');
    this.cam.position.set(2.4, 0.55, 5.4);
    this.cam.lookAt(1.9, 2.0, 0);
    this.water.visible = false;
    this.ground.visible = false;
    this.city.visible = false;
    this.truck.visible = false;
    let pop = 0;
    for (const [, at] of LINES) pop = Math.max(pop, 1 - span(t, at, at + 0.25));
    this.jolt = 0.12 + pop * 0.5 + (1 - span(t, T.impact, T.impact + 0.4)) * 0.8;
    this.render({ mono: inverted ? 'white' : 'black' });
    this.lines(t, inverted ? PAPER : INK, 0.55, 0.85);
    for (const [text, at, dur, until, size] of LINES) {
      const a = fade(t, at, until, 0.15);
      this.say(typed(text, span(t, at, at + dur)), w * 0.6, h * 0.48, m * size, {
        fill: INK,
        line: '#ffffff',
        alpha: t < until - 0.15 ? 1 : a,
        shake: true,
      });
    }
  }

  // 4. The throw, the camera tilting up after her.
  private release(t: number) {
    const { m } = this;
    this.sky();
    const gp = this.pivot.position;
    const up = t < T.release ? 2.6 : Math.max(2.6, gp.y * 0.85);
    this.cam.position.set(1.5, 1.8, 9.5);
    this.cam.lookAt(1.5 + (t > T.release ? Math.min(gp.x, 6) * 0.5 : 0), up, 0);
    this.jolt = t > T.release ? (1 - span(t, T.release, T.release + 0.5)) * 1 : 0.1;
    this.splash(0.3, WATER, 0, t - T.release, 51, 30, 1.4);
    this.render();
    const [hx, hy] = this.screen(P0);
    this.shock(hx, hy, span(t, T.release, T.release + 0.45));
    this.lines(t, 'rgba(255,255,255,0.6)', 0.45, 1 - span(t, T.release + 0.3, T.slow));
    this.wind(t, 0.5 * (1 - span(t, T.release + 0.5, T.slow)), -Math.PI * 0.35);
    this.word(
      'ชูต!',
      this.w * 0.3,
      this.h * 0.22,
      m * 0.15,
      PAPER,
      -0.1,
      easeOut(span(t, T.release, T.release + 0.2)) * (1 - span(t, T.slow - 0.3, T.slow)),
    );
  }

  // 5. Slow motion, five quick cuts around her.
  private orbit(t: number) {
    const { w, h, m } = this;
    let i = 0;
    while (i < ORBIT.length - 1 && t >= (ORBIT[i + 1] as number)) i++;
    const local = t - (ORBIT[i] as number);
    const [ox, oy, oz] = VIEWS[i] as [number, number, number];
    const off = new THREE.Vector3(ox, oy, oz)
      .multiplyScalar(1.3)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), local * 0.35);
    const gp = this.pivot.position;
    this.sky('#3f7fb8', '#b8d4e8', '#eef3f4');
    this.cam.position.copy(gp).add(off);
    this.cam.lookAt(gp);
    this.tone = 'contrast(1.15) saturate(1.2)';
    this.jolt = (1 - span(t, 14.55, 14.9)) * 0.9 * (t > 14.55 ? 1 : 0);
    this.render();
    this.vignette(0.45);
    this.lines(t, 'rgba(255,255,255,0.45)', 0.55, 0.6);
    this.sparkle(t, 7, 1);
    this.word('คือทั้งสนาม!!', w / 2, h * 0.8, m * 0.15, GOLD, -0.06, easeOut(span(t, 14.55, 14.75)));
    this.say(`${i + 1}`, w - m * 0.08, m * 0.08, m * 0.04, { fill: PAPER, alpha: 0.6 });
  }

  // 6. Back to full speed: she comes down on the truck.
  private landing(t: number) {
    const { w, h, m } = this;
    this.sky();
    const g = this.gran;
    const landed = t >= T.land;
    const gp = landed ? this.on(g.hips) : this.pivot.position.clone();
    const settle = ease(span(t, T.land - 0.1, T.land + 0.3));
    const chase = new THREE.Vector3(gp.x - 5, gp.y + 2.2, gp.z + 4);
    const rest = new THREE.Vector3(TX + BED.x - 4, DECK + 3, 8.5);
    this.cam.position.lerpVectors(chase, rest, settle);
    this.cam.lookAt(lerp(gp.x + 4, TX + BED.x, settle), lerp(gp.y - 1, DECK + 0.6, settle), 0);
    this.jolt = landed ? (1 - span(t, T.land, T.land + 0.35)) * 0.8 : 0;
    this.dust(TX + BED.x, DECK + 0.1, 0, t - T.land, 61, 10, 0.8);
    this.render();
    this.lines(t, 'rgba(255,255,255,0.55)', 0.45, landed ? 0 : 1);
    if (landed) {
      const [x, y] = this.screen(gp);
      const k = span(t, T.land, T.land + 0.3);
      this.burst(x, y, k, this.hl.color);
      this.word(`+${this.hl.pts}`, x, y - m * 0.16, m * 0.13, '#3ecf8e', -0.08, easeOut(k * 1.6));
      this.tag('ลงรถพอดี!', w / 2, h * 0.86, GOLD, easeOut(span(t, T.land + 0.1, T.land + 0.35)));
    }
  }

  // 7. From the eyes out to the whole body, the line standing big behind.
  private pose(t: number) {
    const { w, h } = this;
    const r = this.hero;
    this.water.visible = false;
    this.ground.visible = false;
    this.city.visible = false;
    this.truck.visible = false;
    this.gran.root.visible = false;
    r.root.rotation.y = 0;
    r.hips.position.y = 0.85;
    r.hips.rotation.set(0, 0, 0);
    r.legL.rotation.set(0, 0, 0.08);
    r.legR.rotation.set(0, 0, -0.08);
    r.armR.rotation.set(-2.55, 0, -0.1);
    r.armL.rotation.set(-1.5, 0, 0.45);
    r.head.rotation.set(0.05, 0, 0.08);
    r.smile.scale.set(1.2, 0.8, 1);

    this.fill(INK);
    this.rays(t, this.hl.color, 0.35, w / 2, h * 0.42);
    const k = ease(span(t, T.pose + 0.2, 19.3));
    const head = this.on(r.head);
    const near = new THREE.Vector3(head.x + 0.05, head.y + 0.02, head.z + 0.95);
    const far = new THREE.Vector3(0.7, 1.7, 8.2);
    this.cam.position.lerpVectors(near, far, k);
    this.cam.lookAt(lerp(head.x, 0, k), lerp(head.y + 0.02, 1.85, k), lerp(head.z + 0.37, -0.5, k));
    this.quote.position.set(0.2 + (t - T.pose) * 0.05, 3.9, -3.4);
    this.quote.rotation.set(0, -0.16, 0.04);
    (this.quote.material as THREE.MeshBasicMaterial).opacity = span(t, 17.6, 18.4);
    this.show(this.quote);
    this.ring(0, 0.02, 0, 1.1 + Math.sin(t * 3) * 0.05, 0.8, this.hl.color);
    this.render();
    this.wind(t, 0.25, Math.PI * 1.05);
    this.sparkle(t, 8, 0.6);
    this.banner(`อันดับ ${this.hl.rank} · ชูตไกลทั้งสนาม`, easeOut(span(t, 19.3, 19.7)));
  }
}
