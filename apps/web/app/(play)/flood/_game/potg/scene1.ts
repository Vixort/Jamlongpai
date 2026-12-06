import * as THREE from 'three';
import type { Hl } from './pick';
import {
  BED,
  type Cue,
  clamp,
  ease,
  easeOut,
  GOLD,
  INK,
  lerp,
  overArms,
  PAPER,
  type Rig,
  Stage,
  type StageOpts,
  sitPose,
} from './stage';

const FREEZE = 1.5;
const SHOT = 1.5;
const FLY = 3.5;
const LAND = 5.5;
const POSE = 5.8;

/**
 * Scene 1, "ชูต!" — the first highlight the game had:
 * 1. freeze the 2D game and zoom to the winner (with no frozen frame, a title card);
 * 2. 3D, anime style: the throw, in slow motion with rays and speed lines;
 * 3. the camera rides along with the elder until she lands on the truck;
 * 4. low on the ground, looking up at the winner pointing at the sky, the truck and elder behind.
 */
export class Scene1 extends Stage {
  readonly seconds = 8.8;
  readonly cues: Cue[] = [
    [0.05, 'hit'],
    [FREEZE + 1.15, 'throw'],
    [LAND, 'save'],
    [6.2, 'win'],
  ];
  private trail: THREE.Mesh[] = [];

  constructor(hl: Hl, o: StageOpts) {
    super(hl, o);
    this.cuts = [FREEZE, FLY, POSE];
    const dot = this.kit.geo(new THREE.SphereGeometry(0.16, 10, 8));
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(dot, this.kit.own(new THREE.MeshBasicMaterial({ color: hl.color, transparent: true })));
      this.trail.push(m);
      this.scene.add(m);
    }
  }

  protected frame(t: number) {
    for (const m of this.trail) m.visible = false;
    if (t < FREEZE) this.freeze(t);
    else if (t < FLY) this.shot(t - SHOT);
    else if (t < POSE) this.fly(t);
    else this.pose(t - POSE);
  }

  // 1. the frozen game, zooming in on the winner.
  private freeze(t: number) {
    const c = this.ctx;
    const { w, h, m } = this;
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
      // No frozen frame (the winner made no save on camera): a title card in their colour instead.
      this.fill(INK);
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
    this.word('POTG!', w / 2, h * (f ? 0.2 : 0.4), m * 0.13, GOLD, -0.08, k);
    this.say('ฉากเด็ดประจำเกม', w / 2, h * (f ? 0.2 : 0.4) + m * 0.11, m * 0.04, {
      fill: PAPER,
      line: INK,
      alpha: easeOut((t - 0.2) / 0.3),
    });
    this.word(this.hl.name, w / 2, h * (f ? 0.82 : 0.58), m * 0.08, this.hl.color, 0.04, easeOut((t - 0.3) / 0.4));
  }

  // 2. the throw in 3D, slow motion.
  private shot(s: number) {
    const { w, h, m } = this;
    const hl = this.hl;
    this.fill(INK);
    this.rays(s, hl.color);
    this.glow();
    const rel = 1.15;
    const r = this.hero;
    this.show(r.root, this.gran.root);
    r.root.rotation.set(0, Math.PI / 2, 0);
    const lift = hl.air ? Math.sin(clamp(s / 2.2) * Math.PI) * 1.1 + 0.2 : 0;
    r.root.position.y = lift;
    const throwK = ease((s - rel) / 0.16);
    const up = -Math.PI * 0.97;
    r.armL.rotation.set(lerp(up, -Math.PI * 0.45, throwK), 0, 0.25);
    r.armR.rotation.set(lerp(up, -Math.PI * 0.45, throwK), 0, -0.25);
    r.hips.rotation.x = lerp(-0.18, 0.25, throwK);
    r.head.rotation.x = -0.25;
    r.legL.rotation.x = hl.air ? -0.9 : -0.25;
    r.legR.rotation.x = hl.air ? 0.5 : 0.3;
    if (s < rel) overArms(r);
    // The elder rides on the hands until the release, then leaves forward and up.
    const g = this.gran;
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

    // Low and in front, swinging round to the side as the throw goes.
    const a = lerp(0.95, -0.25, ease(s / 2));
    const rad = 6.4 - s * 0.5;
    this.jolt = s > rel && s < rel + 0.35 ? 0.8 : 0;
    this.cam.position.set(Math.sin(a) * rad, lerp(0.6, 2.2, ease(s / 2)) + lift * 0.5, Math.cos(a) * rad);
    this.cam.lookAt(0.6, lift + 2.2, 0);
    this.render();

    this.lines(s, 'rgba(255,255,255,0.75)', 0.38);
    const k = easeOut((s - 0.15) / 0.3);
    this.word('ชูต!', w * 0.5, h * 0.2, m * 0.2, PAPER, -0.12, k * (1 - clamp((s - 1.7) / 0.3)));
    if (hl.air) this.tag('ชูตกลางอากาศ', w * 0.5, h * 0.86, hl.color, easeOut((s - 0.5) / 0.3));
  }

  private glow() {
    const { w, h } = this;
    const c = this.ctx;
    const g = c.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.hypot(w, h) * 0.5);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(29,27,24,0.55)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }

  // 3. riding along with the elder to the truck.
  private fly(t: number) {
    const { w, h, m } = this;
    const hl = this.hl;
    this.sky();
    this.show(this.ground, this.city, this.truck, this.gran.root);
    this.city.position.set(0, 0, 0);
    this.setRoad(true);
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
    if (u < 1) {
      g.root.position.copy(at(u));
      g.root.rotation.set(u * 0.6, 0, -Math.PI / 2 - u * Math.PI * 2);
      g.armL.rotation.z = 2.6;
      g.armR.rotation.z = -2.6;
      for (let i = 0; i < this.trail.length; i++) {
        const d = this.trail[i] as THREE.Mesh;
        const k = u - (i + 1) * 0.025;
        d.visible = k > 0;
        if (k > 0) {
          d.position.copy(at(k)).y += 0.4;
          d.scale.setScalar(1 - i / this.trail.length);
          (d.material as THREE.MeshBasicMaterial).opacity = 0.9 - i / this.trail.length;
        }
      }
    } else this.seat(g, t - LAND);
    // The camera trails behind and to the side of her, looking ahead at the truck.
    const gp = g.root.position;
    const settle = ease((t - LAND) / 0.3);
    this.cam.position.set(gp.x - lerp(4.2, 6, settle), gp.y + lerp(1.0, 3.4, settle), gp.z + lerp(5.2, 8.5, settle));
    this.cam.lookAt(gp.x + lerp(3, 0.4, settle), gp.y + lerp(-0.4, 0.2, settle), gp.z - lerp(1.2, 0, settle));
    this.jolt = t > LAND && t < LAND + 0.3 ? 0.6 : 0;
    this.render();
    this.lines(t, 'rgba(255,255,255,0.5)', 0.45, u < 1 ? 1 : 0);

    if (t >= LAND) {
      const k = clamp((t - LAND) / 0.3);
      const [sx, sy] = this.screen(gp);
      this.burst(sx, sy, k, hl.color);
      this.word(`+${hl.pts}`, sx, sy - m * 0.16, m * 0.14, '#3ecf8e', -0.08, easeOut(k * 1.6));
      if (hl.bull) this.tag('กลางที่นอน!', w / 2, h * 0.86, GOLD, easeOut((t - LAND - 0.1) / 0.25));
      if (hl.late) this.tag('ทันรถก่อนออก!', w / 2, h * (hl.bull ? 0.76 : 0.86), hl.color, easeOut((t - LAND) / 0.25));
    }
  }

  /** The elder sitting on the mattress, waving. */
  private seat(g: Rig, since: number) {
    g.root.position.copy(this.truck.position).add(BED);
    g.root.position.y -= 0.35;
    g.root.rotation.set(0, 0.5, 0);
    sitPose(g, since + 0.01);
    g.hips.position.y = 0.85;
  }

  // 4. low angle, pointing at the sky, the saved elder behind.
  private pose(p: number) {
    const hl = this.hl;
    this.sky();
    const r = this.hero;
    this.show(r.root, this.gran.root, this.truck, this.ground, this.city);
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
    const cp = new THREE.Vector3(1.6, 0.25, 5.6 - p * 0.12);
    const look = new THREE.Vector3(-0.9, 2.3, 0);
    this.cam.position.copy(cp);
    this.cam.lookAt(look);
    this.cam.updateMatrixWorld();
    // The truck sits up and to the right in the frame, far behind, on the raised road.
    const right = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1);
    const aim = look.clone().addScaledVector(right, -1.9).addScaledVector(up, 1.1);
    const spot = cp.clone().add(aim.sub(cp).normalize().multiplyScalar(17));
    const drive = hl.late ? p * 1.4 : 0;
    this.truck.position.set(spot.x - 0.8 + drive, spot.y - 1.6, spot.z);
    this.city.position.set(0, 0, spot.z - 2);
    this.setRoad(false);
    this.bridge.position.set(spot.x - 0.8 + drive * 0.3, spot.y - 1.6, spot.z);
    this.seat(this.gran, p + 1);
    this.render();

    this.sparkle(p);
    const line = hl.late
      ? 'ทันรถก่อนออก!'
      : hl.air
        ? 'ชูตกลางอากาศ ลงรถพอดี'
        : hl.bull
          ? 'ลงกลางที่นอนเป๊ะ'
          : 'ช่วยคุณยายขึ้นรถได้';
    this.banner(`อันดับ ${hl.rank} · ${line}`, easeOut((p - 0.35) / 0.35));
  }
}
