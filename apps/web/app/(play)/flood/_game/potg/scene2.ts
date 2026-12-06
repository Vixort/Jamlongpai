import type * as THREE from 'three';
import type { Hl } from './pick';
import {
  aura,
  BED,
  type Cue,
  carryArms,
  ease,
  easeOut,
  fade,
  flicker,
  flood,
  GOLD,
  ghost,
  hold,
  INK,
  INTRO,
  lerp,
  PAPER,
  type Rig,
  runPose,
  Stage,
  type StageOpts,
  sitPose,
  span,
  WATER,
  wave,
} from './stage';

/** Where the elder falls, where the hero stops, and where the truck stands. */
const GX = -2.5;
const STOP = 3.2;
const TX = 8.8;
const DECK = BED.y;
/** The hero lands on the middle of the mattress. */
const LANDX = TX + BED.x;

/** When things happen. */
const T = {
  fall: 1.6,
  turn: 2.3,
  late: 2.9,
  power: 3.8,
  boom: 4.9,
  dash: 5.6,
  grab: 6.1,
  jump: 6.2,
  crash: 6.25,
  land: 7.5,
  top: 7.7,
  look: 8.1,
  shades: 8.6,
  thumb: 9.05,
  end: 11.4,
};

/**
 * Scene 2, "ออร่า": the hero runs for the truck and the elder behind falls, the flood wall almost on
 * her. Time slows, the hero lights up with an aura, dashes back, scoops her up and leaps onto the
 * rescue truck. Then, seen from high in the sky: face up, sunglasses on, thumb up.
 */
export class Scene2 extends Stage {
  readonly seconds = T.end;
  readonly cues: Cue[] = [
    [0.05, 'whoosh'],
    [T.turn + 0.1, 'miss'],
    [T.power + 0.2, 'aura'],
    [T.boom, 'boom'],
    [T.dash, 'whoosh'],
    [T.crash, 'splash'],
    [T.land, 'hit'],
    [T.land + 0.1, 'save'],
    [T.shades + 0.35, 'pick'],
    [T.thumb + 0.3, 'win'],
  ];
  private wave: THREE.Group;
  private water: THREE.Group;
  private aura: THREE.Group;
  private ghosts: { rig: Rig; mat: THREE.MeshBasicMaterial }[] = [];

  constructor(hl: Hl, o: StageOpts) {
    super(hl, o);
    this.cuts = [INTRO, T.turn, T.late, T.power, T.dash, T.top];
    this.wave = this.prop(wave(this.kit));
    this.water = this.prop(flood(this.kit));
    this.aura = this.prop(aura(this.kit, hl.color));
    for (let i = 0; i < 4; i++) {
      const g = ghost(this.kit, hl.look, hl.color);
      this.prop(g.rig.root);
      this.ghosts.push(g);
    }
    this.truck.position.set(TX, 0, 0);
  }

  protected frame(t: number) {
    if (t < INTRO) return this.intro(t);
    this.world(t);
    if (t < T.turn) this.wide(t);
    else if (t < T.late) this.behind(t);
    else if (t < T.power) this.tooLate(t);
    else if (t < T.dash) this.powerUp(t);
    else if (t < T.top) this.leap(t);
    else this.finale(t);
  }

  // ——— the world at time t, whatever the camera ———

  /** Where the front of the flood wall is. Time nearly stops while the hero powers up. */
  private waveX(t: number) {
    if (t < T.late) return -15 + (t - INTRO) * 4.2;
    const slow = -15 + (T.late - INTRO) * 4.2;
    if (t < T.dash) return slow + (t - T.late) * 0.5;
    return slow + (T.dash - T.late) * 0.5 + (t - T.dash) * 7.5;
  }

  /** Where the hero is and what they are doing. */
  private heroAt(t: number) {
    if (t < T.turn) return { x: 0.8 + (t - INTRO) * 2.7, y: 0, yaw: Math.PI / 2, mode: 'run' as const };
    if (t < T.dash) {
      const k = ease(span(t, T.turn, T.turn + 0.3));
      return {
        x: STOP,
        y: 0,
        yaw: lerp(Math.PI / 2, -Math.PI / 2, k),
        mode: t < T.power ? ('turn' as const) : ('power' as const),
      };
    }
    if (t < T.jump) {
      const k = span(t, T.dash, T.grab);
      return {
        x: lerp(STOP, GX + 0.8, k * k * (2 - k)),
        y: 0,
        yaw: -Math.PI / 2,
        mode: t < T.grab ? ('dash' as const) : ('grab' as const),
      };
    }
    if (t < T.land) {
      const u = span(t, T.jump, T.land);
      return {
        x: lerp(GX + 0.8, LANDX, u),
        y: lerp(0, DECK, u) + Math.sin(u * Math.PI) * 5,
        yaw: lerp(-Math.PI / 2, Math.PI / 2, ease(span(t, T.jump, T.jump + 0.25))),
        mode: 'jump' as const,
      };
    }
    return { x: LANDX, y: DECK, yaw: Math.PI / 2, mode: 'land' as const };
  }

  private pose(r: Rig, t: number) {
    const s = this.heroAt(t);
    r.root.position.set(s.x, s.y, 0);
    r.root.rotation.y = s.yaw;
    if (s.mode === 'run') runPose(r, t * 13);
    else if (s.mode === 'turn') {
      r.armR.rotation.set(-1.45, 0, -0.2);
      r.armL.rotation.set(0.3, 0, 0.3);
      r.legL.rotation.x = -0.3;
      r.legR.rotation.x = 0.35;
      r.hips.rotation.x = 0.1;
    } else if (s.mode === 'power') {
      const up = ease(span(t, T.boom - 0.1, T.boom + 0.1));
      r.armL.rotation.set(0.15, 0, lerp(0.55, 0.9, up));
      r.armR.rotation.set(0.15, 0, -lerp(0.55, 0.9, up));
      r.legL.rotation.z = 0.2;
      r.legR.rotation.z = -0.2;
      r.hips.position.y = 0.8;
      r.hips.rotation.x = lerp(0.25, -0.1, up);
      r.head.rotation.x = lerp(0.35, -0.12, up) + Math.sin(t * 40) * 0.015;
    } else if (s.mode === 'dash') {
      runPose(r, t * 26, 1.2);
      r.hips.rotation.x = 0.5;
    } else if (s.mode === 'grab') {
      carryArms(r);
      r.hips.position.y = 0.62;
      r.hips.rotation.x = 0.4;
    } else if (s.mode === 'jump') {
      carryArms(r);
      r.legL.rotation.x = -1.1;
      r.legR.rotation.x = 0.3;
    } else {
      const crouch = 1 - ease(span(t, T.land, T.land + 0.3));
      r.hips.position.y = 0.85 - crouch * 0.25;
      r.legL.rotation.x = -crouch * 0.6;
      r.legR.rotation.x = crouch * 0.3;
      carryArms(r);
    }
  }

  private world(t: number) {
    const wx = this.waveX(t);
    const fall = ease(span(t, T.crash + 0.05, T.crash + 1));
    this.wave.position.set(wx - 1, 0, 0);
    this.wave.scale.set(1, 1 - fall * 0.92, 1);
    // The flood behind the wave, spreading over the whole street once it breaks.
    const edge = wx + span(t, T.crash, T.crash + 1.3) * 60;
    this.water.position.set(edge - 200, lerp(0.04, WATER + 0.12, span(t, T.crash, T.crash + 1.3)), 0);
    this.show(this.wave, this.water);

    this.pose(this.hero, t);
    this.show(this.hero.root, this.gran.root);
    const g = this.gran;
    if (t >= T.grab && t < T.top + 0.2) hold(this.hero, g, 'arms');
    else if (t >= T.top + 0.2) {
      g.root.position.set(LANDX - 1.1, DECK - 0.12, 0.5);
      g.root.rotation.y = 0.9;
      sitPose(g, t);
    } else if (t < T.fall) {
      g.root.position.set(GX - 0.5 + (t - INTRO) * 1.4, 0, 0);
      g.root.rotation.y = Math.PI / 2;
      runPose(g, t * 9, 0.6);
    } else {
      const k = ease(span(t, T.fall, T.fall + 0.25));
      g.root.position.set(GX, 0, 0);
      g.root.rotation.set(0, Math.PI / 2, 0);
      sitPose(g);
      g.hips.position.y = lerp(0.85, 0.5, k);
      g.armR.rotation.set(-1.6 + Math.sin(t * 6) * 0.08, 0, -0.2);
      g.armL.rotation.set(-0.4, 0, 0.6);
      g.head.rotation.set(-0.15, 0.5, 0);
    }
    this.show(this.truck, this.ground, this.city);
    this.setRoad(false);
    this.bridge.visible = false;

    // The aura goes with the hero from the moment it lights.
    const k =
      t < T.power + 0.2
        ? 0
        : t < T.top
          ? easeOut(span(t, T.power + 0.2, T.power + 0.8))
          : lerp(1, 0.35, span(t, T.top, T.top + 1));
    this.aura.position.copy(this.hero.root.position);
    flicker(this.aura, t, k);

    // Spray off the crest, the crash where she sat, and the landing.
    for (let i = 0; i < 4; i++)
      this.splash(
        wx + 0.6,
        2.6,
        -3 + i * 2,
        ((t * 1.4 + i * 0.27) % 1) * 0.9,
        40 + i + Math.floor(t * 1.4 + i * 0.27) * 9,
        4,
        0.5,
      );
    this.splash(GX, WATER, 0, t - T.crash, 7, 46, 2.1);
    this.splash(GX + 1.5, WATER, 1, t - T.crash - 0.12, 8, 24, 1.5);
    this.dust(LANDX, DECK + 0.1, 0, t - T.land, 9, 10, 0.8);
    if (t > T.land) this.ring(LANDX, DECK + 0.05, 0, 0.4 + (t - T.land) * 4, 1 - (t - T.land) / 0.5);
  }

  /** Afterimages of the hero at earlier moments. */
  private ghostsAt(t: number, gap: number, alpha: number) {
    this.ghosts.forEach((g, i) => {
      const r = g.rig;
      for (const p of [r.armL, r.armR, r.legL, r.legR, r.head, r.hips]) p.rotation.set(0, 0, 0);
      r.hips.position.y = 0.85;
      this.pose(r, t - (i + 1) * gap);
      g.mat.opacity = alpha * (1 - i / this.ghosts.length);
      r.root.visible = alpha > 0;
    });
  }

  // ——— shots ———

  private wide(t: number) {
    this.sky();
    const k = span(t, INTRO, T.turn);
    this.cam.position.set(lerp(-0.5, 0.5, k), 2.6, 15);
    this.cam.lookAt(lerp(-1, 0.5, k), 1.3, 0);
    this.render();
    this.wind(t, 0.25);
    this.word(
      '!',
      ...this.screen(this.on(this.gran.head, 0, 0.7, 0)),
      this.m * 0.12,
      GOLD,
      0.1,
      easeOut(span(t, T.fall + 0.05, T.fall + 0.25)),
    );
  }

  private behind(t: number) {
    this.sky();
    const k = span(t, T.turn, T.late);
    this.cam.position.set(STOP + 3.4, 2.1, lerp(4.6, 3.8, k));
    this.cam.lookAt(GX + 0.5, 1.2, 0);
    this.render();
    this.word(
      'คุณยาย!',
      this.w * 0.68,
      this.h * 0.2,
      this.m * 0.1,
      PAPER,
      -0.06,
      easeOut(span(t, T.turn + 0.15, T.turn + 0.35)),
    );
  }

  private tooLate(t: number) {
    const k = span(t, T.late, T.power);
    this.sky('#3d5f80', '#8aa4b8', '#c9d2d6');
    this.tone = `saturate(${lerp(0.45, 0.2, k)}) contrast(1.1)`;
    this.cam.position.set(lerp(0.6, 0.3, k), 0.75, lerp(3.6, 3.1, k));
    this.cam.lookAt(GX - 1.2, 1.9, 0);
    this.jolt = 0.25;
    this.render();
    this.vignette(0.55);
    this.say('ไม่ทันแล้ว…!', this.w / 2, this.h * 0.14, this.m * 0.085, {
      fill: PAPER,
      line: INK,
      alpha: fade(t, T.late + 0.1, T.power, 0.2),
      shake: true,
    });
  }

  private powerUp(t: number) {
    const { w, h, m } = this;
    const lit = span(t, T.power + 0.2, T.power + 0.8);
    this.sky('#3d5f80', '#8aa4b8', '#c9d2d6');
    const a = lerp(-0.35, 0.3, span(t, T.power, T.dash));
    const d = lerp(3.6, 2.7, ease(span(t, T.power, T.dash)));
    this.cam.position.set(STOP - Math.cos(a) * d, 1.35 + lit * 0.2, Math.sin(a) * d);
    this.cam.lookAt(STOP, 1.55, 0);
    this.tone = `saturate(${lerp(0.25, 1.15, lit)}) contrast(${lerp(1.1, 1.2, lit)})`;
    const boom = 1 - span(t, T.boom, T.boom + 0.5);
    this.jolt = lit * 0.45 + (t > T.boom ? boom * 0.9 : 0);
    // Dust and rings rolling out from the hero's feet.
    for (let i = 0; i < 3; i++) {
      const age = (t - T.power - 0.2 - i * 0.4) % 1.2;
      if (t > T.power + 0.2 + i * 0.4)
        this.dust(STOP, 0.1, 0, age, 21 + i + Math.floor((t - T.power) / 1.2) * 3, 8, 0.9);
      if (t > T.power + 0.2 + i * 0.4) this.ring(STOP, 0.05, 0, 0.5 + age * 3, (1 - age / 1.2) * 0.8, this.hl.color);
    }
    this.render();
    this.lines(t, 'rgba(255,255,255,0.55)', 0.5, lit);
    this.wind(t, lit * 0.6, -Math.PI / 2, this.hl.color, 30);
    // Eyes that flash when the head comes up.
    const e = ease(span(t, T.boom - 0.05, T.boom + 0.15)) * (1 - span(t, T.dash - 0.3, T.dash));
    for (const s of [1, -1]) {
      const [x, y] = this.screen(this.on(this.hero.head, s * 0.14, 0, 0.4));
      this.star(this.ctx, x, y, m * 0.05 * e * (0.85 + Math.sin(t * 30) * 0.15), PAPER);
    }
    this.word('!!', w * 0.78, h * 0.25, m * 0.16, GOLD, 0.1, easeOut(span(t, T.boom, T.boom + 0.2)));
  }

  private leap(t: number) {
    const { w, h } = this;
    this.sky();
    const s = this.heroAt(t);
    const air = span(t, T.jump, T.land);
    this.cam.position.set(s.x + lerp(0, 1.5, air), 1.6 + s.y * 0.55, lerp(8.5, 11.5, air));
    this.cam.lookAt(s.x + (t < T.jump ? -1.2 : 1), 1.1 + s.y * 0.75, 0);
    const speed = t < T.jump ? 1 : t < T.land ? 0.6 : 0;
    this.ghostsAt(t, 0.045, speed * 0.55);
    this.jolt = Math.max(1 - span(t, T.crash, T.crash + 0.35), 1 - span(t, T.land, T.land + 0.3)) * 0.8;
    if (t < T.crash) this.jolt = 0.2;
    this.render();
    this.lines(t, 'rgba(255,255,255,0.6)', 0.42, speed);
    this.wind(t, speed * 0.5, t < T.jump ? 0 : Math.PI + 0.3);
    if (t > T.land) {
      const [x, y] = this.screen(this.hero.root.position);
      this.burst(x, y, span(t, T.land, T.land + 0.35), this.hl.color);
      this.tag('ทันฉิวเฉียด!', w / 2, h * 0.86, GOLD, easeOut(span(t, T.land + 0.05, T.land + 0.3)));
    }
  }

  private finale(t: number) {
    const r = this.hero;
    const k = ease(span(t, T.top, T.end));
    // Standing on the truck, turning to face the sky.
    r.root.rotation.y = lerp(Math.PI / 2, 0.15, ease(span(t, T.top + 0.1, T.look)));
    if (t >= T.top + 0.2) {
      r.armL.rotation.set(0.1, 0, 0.75);
      r.armR.rotation.set(0, 0, -0.3);
      r.legL.rotation.set(0, 0, 0.1);
      r.legR.rotation.set(0, 0, -0.1);
    }
    const up = ease(span(t, T.look, T.look + 0.4));
    r.head.rotation.x = -0.85 * up;
    r.hips.rotation.x = -0.2 * up;
    // Sunglasses slide down from above the head.
    const sh = span(t, T.shades, T.shades + 0.35);
    r.shades.visible = t > T.shades;
    r.shades.position.y = lerp(0.9, 0, easeOut(sh));
    // Thumb up at the camera in the sky.
    const th = ease(span(t, T.thumb, T.thumb + 0.25));
    r.armR.rotation.set(lerp(0, -Math.PI * 0.88, th), 0, lerp(-0.3, -0.12, th));
    r.thumb.visible = th > 0.6;
    r.smile.scale.setScalar(1 + up * 0.4);

    const head = this.on(r.head);
    this.sky('#4f8fc4', '#a9c8de', '#dfe9ee');
    const a = lerp(0.5, 0.1, k);
    const y = lerp(7.5, 15, k);
    const d = lerp(4.2, 2.6, k);
    this.cam.position.set(head.x + Math.sin(a) * d, y, head.z + Math.cos(a) * d);
    this.cam.lookAt(head.x, head.y - 0.6, head.z);
    for (let i = 0; i < 3; i++) {
      const age = (t * 0.6 + i / 3) % 1;
      this.ring(TX - 0.5, WATER + 0.13, 0, 3 + age * 5, (1 - age) * 0.6);
    }
    this.render();
    this.wind(t, 0.3, Math.PI * 0.85);
    this.sparkle(t, 9, 1);
    const glint = span(t, T.shades + 0.35, T.shades + 0.75);
    if (glint > 0 && glint < 1) {
      const [x, y2] = this.screen(this.on(r.head, 0.15, 0.02, 0.43));
      this.star(this.ctx, x, y2, this.m * 0.09 * Math.sin(glint * Math.PI), PAPER);
    }
    this.banner(`อันดับ ${this.hl.rank} · ออร่าพุ่ง ช่วยคุณยายทันฉิวเฉียด`, easeOut(span(t, T.thumb + 0.4, T.thumb + 0.8)));
  }
}
