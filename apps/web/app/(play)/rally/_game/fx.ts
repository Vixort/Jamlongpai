import * as THREE from 'three';
import { F_BOOST, F_DONE, F_NITRO, F_STUN, type View } from './protocol';

/**
 * Splashes, spray, drift sparks, nitro flames, rescue sparkles and foam wakes, all worked out from
 * the views the screen already gets (so the phones show them too) and timed by race time, so a
 * slow-motion replay slows them with everything else. Two pools of GPU points (water that blends,
 * light that adds) and one foam ribbon per boat: three draw calls whatever happens.
 */

const VERT = `
attribute float size;
attribute vec4 col;
varying vec4 vCol;
uniform float uScale;
void main() {
  vCol = col;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uScale / max(0.5, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG_WATER = `
varying vec4 vCol;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0 || vCol.a < 0.01) discard;
  gl_FragColor = vec4(vCol.rgb * (1.0 - 0.22 * max(0.0, p.y)), vCol.a * smoothstep(1.0, 0.15, d));
}`;
const FRAG_LIGHT = `
varying vec4 vCol;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0 || vCol.a < 0.01) discard;
  float a = (1.0 - d);
  gl_FragColor = vec4(vCol.rgb, vCol.a * a * a);
}`;

const tmpC = new THREE.Color();

class Pool {
  readonly points: THREE.Points;
  private next = 0;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly size: Float32Array;
  private readonly vel: Float32Array;
  private readonly base: Float32Array;
  private readonly life: Float32Array;
  private readonly max: Float32Array;
  private readonly grow: Float32Array;
  private readonly grav: Float32Array;
  private readonly drag: Float32Array;

  constructor(
    readonly n: number,
    light: boolean,
    uScale: { value: number },
  ) {
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 4);
    this.size = new Float32Array(n);
    this.vel = new Float32Array(n * 3);
    this.base = new Float32Array(n * 5);
    this.life = new Float32Array(n);
    this.max = new Float32Array(n);
    this.grow = new Float32Array(n);
    this.grav = new Float32Array(n);
    this.drag = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: light ? FRAG_LIGHT : FRAG_WATER,
        uniforms: { uScale },
        transparent: true,
        depthWrite: false,
        blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = light ? 3 : 2;
  }

  /** One particle: where, how fast, for how long, size from s0 to s1, colour and opacity, fall and air drag. */
  add(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    s0: number,
    s1: number,
    color: THREE.Color,
    a: number,
    grav = 9.8,
    drag = 0.6,
  ) {
    const i = this.next;
    this.next = (i + 1) % this.n;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.base.set([color.r, color.g, color.b, a, s0], i * 5);
    this.grow[i] = s1 - s0;
    this.life[i] = life;
    this.max[i] = life;
    this.grav[i] = grav;
    this.drag[i] = drag;
  }

  clear() {
    this.life.fill(0);
    this.size.fill(0);
  }

  update(dt: number) {
    const { pos, vel, col, size, base, life, max } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i]! <= 0) {
        size[i] = 0;
        continue;
      }
      const l = life[i]! - dt;
      life[i] = l;
      const j = i * 3;
      if (l <= 0 || pos[j + 1]! < -0.3) {
        life[i] = 0;
        size[i] = 0;
        continue;
      }
      const k = 1 - l / max[i]!;
      const dr = Math.max(0, 1 - this.drag[i]! * dt);
      vel[j + 1] = vel[j + 1]! - this.grav[i]! * dt;
      vel[j] = vel[j]! * dr;
      vel[j + 1] = vel[j + 1]! * dr;
      vel[j + 2] = vel[j + 2]! * dr;
      pos[j] = pos[j]! + vel[j]! * dt;
      pos[j + 1] = pos[j + 1]! + vel[j + 1]! * dt;
      pos[j + 2] = pos[j + 2]! + vel[j + 2]! * dt;
      const b = i * 5;
      size[i] = base[b + 4]! + this.grow[i]! * k;
      col[i * 4] = base[b]!;
      col[i * 4 + 1] = base[b + 1]!;
      col[i * 4 + 2] = base[b + 2]!;
      // Full until the last third, then fade.
      col[i * 4 + 3] = base[b + 3]! * Math.min(1, (1 - k) * 3);
    }
    const g = this.points.geometry;
    g.attributes.position!.needsUpdate = true;
    g.attributes.col!.needsUpdate = true;
    g.attributes.size!.needsUpdate = true;
  }
}

/** Foam left on the water behind a boat: a ribbon that spreads and fades, white at the edges. */
const TRAIL_N = 44;
const TRAIL_DT = 0.055;
class Trail {
  readonly mesh: THREE.Mesh;
  /** Ring of samples: x, z, race time, strength (0 = in the air). */
  private s = new Float32Array(TRAIL_N * 4);
  private head = 0;
  private count = 0;
  /** Race time the head sample was started; the head itself follows the boat until the next one. */
  private born = 0;
  private readonly pos = new Float32Array(TRAIL_N * 3 * 3);
  private readonly col = new Float32Array(TRAIL_N * 3 * 4);

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let r = 0; r < TRAIL_N - 1; r++) {
      const a = r * 3;
      const b = a + 3;
      idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  reset() {
    this.count = 0;
    this.col.fill(0);
    (this.mesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  private at(k: number) {
    return ((this.head - k + TRAIL_N) % TRAIL_N) * 4;
  }

  update(x: number, z: number, t: number, power: number) {
    const s = this.s;
    const last = this.count ? this.at(0) : -1;
    if (last >= 0 && (x - s[last]!) ** 2 + (z - s[last + 1]!) ** 2 > 15 * 15) this.reset();
    if (!this.count || t - this.born >= TRAIL_DT) {
      this.head = (this.head + 1) % TRAIL_N;
      this.count = Math.min(TRAIL_N, this.count + 1);
      this.born = t;
    }
    s.set([x, z, t, power], this.at(0));
    const maxAge = TRAIL_N * TRAIL_DT;
    for (let k = 0; k < TRAIL_N; k++) {
      const o = k * 9;
      const c = k * 12;
      if (k >= this.count) {
        // Unused rows sit on the last one, so the fade never stretches to an old spot.
        if (k) this.pos.copyWithin(o, o - 9, o);
        this.col.fill(0, c, c + 12);
        continue;
      }
      const p = this.at(k);
      const q = this.at(Math.min(k + 1, this.count - 1));
      const r = this.at(Math.max(k - 1, 0));
      let dx = s[r]! - s[q]!;
      let dz = s[r + 1]! - s[q + 1]!;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const age = Math.max(0, t - s[p + 2]!);
      const f = Math.max(0, 1 - age / maxAge);
      const w = 0.9 + age * 2.4;
      const px = s[p]!;
      const pz = s[p + 1]!;
      this.pos.set([px + dz * w, 0.04, pz - dx * w, px, 0.04, pz, px - dz * w, 0.04, pz + dx * w], o);
      const a = s[p + 3]! * f * (k === 0 ? 0 : 1);
      this.col.set([1, 1, 1, a * 0.6, 0.92, 0.97, 1, a * 0.16, 1, 1, 1, a * 0.6], c);
    }
    const g = this.mesh.geometry;
    g.attributes.position!.needsUpdate = true;
    g.attributes.color!.needsUpdate = true;
  }
}

interface Was {
  y: number;
  f: number;
  deck: number;
  spray: number;
  glow: number;
}

const WHITE = new THREE.Color('#ffffff');
const SPRAY = new THREE.Color('#eef9ff');
const FOAM = new THREE.Color('#e8f6ff');
const SPARKS = ['#8fd3f4', '#ffb347', '#d59bff'].map((c) => new THREE.Color(c));
const FIRE = ['#ffd36b', '#ff8a2b', '#ff5a3c'].map((c) => new THREE.Color(c));
const NITRO = ['#9fe8ff', '#5fb4ff', '#ffffff'].map((c) => new THREE.Color(c));
const GOLD = ['#ffe27a', '#ffd23f', '#ff9ec7', '#ffffff'].map((c) => new THREE.Color(c));
const DEBRIS = ['#8a5a36', '#c98b4e', '#d24a3a', '#f4ecd8'].map((c) => new THREE.Color(c));
const DUST = ['#c9976a', '#b07c52', '#dcb48a'].map((c) => new THREE.Color(c));
const SMOKE = ['#4a3f3a', '#5c4f47', '#3a3330'].map((c) => new THREE.Color(c));
const EMBER = ['#ffb347', '#ff7a1a', '#ffd36b'].map((c) => new THREE.Color(c));
const CONFETTI = ['#e8473a', '#f5c842', '#2f7bd0', '#3fbf6f', '#d07be8'].map((c) => new THREE.Color(c));

const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Fx {
  private water: Pool;
  private light: Pool;
  private trails: Trail[] = [];
  private was: Was[] = [];
  private lastT = NaN;
  private uScale = { value: 500 };
  /** Fewer particles on a phone. */
  private rate: number;
  /** Fires in the scenery that flicker, smoke and throw embers when the camera is near: x, y, z. */
  fires: number[] = [];
  private amb = 0;

  /** `land`: dust off the wheels, no foam wakes. */
  constructor(
    scene: THREE.Scene,
    teams: number,
    phone: boolean,
    readonly land = false,
  ) {
    this.rate = phone ? 0.45 : 1;
    this.water = new Pool(phone ? 500 : 1400, false, this.uScale);
    this.light = new Pool(phone ? 300 : 800, true, this.uScale);
    scene.add(this.water.points, this.light.points);
    for (let i = 0; i < teams; i++) {
      const tr = new Trail();
      this.trails.push(tr);
      scene.add(tr.mesh);
    }
  }

  /** A one-off burst of about n particles at (x, y, z). */
  private burst(x: number, y: number, z: number, n: number, kind: 'splash' | 'crash' | 'save' | 'drop' | 'done') {
    const N = Math.ceil(n * this.rate);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const h = kind === 'drop' ? rnd(1, 3) : rnd(3, 8);
      const up = kind === 'drop' ? rnd(3, 6) : rnd(4, 10);
      if (kind === 'save') {
        this.light.add(
          x,
          y + rnd(0.5, 2.5),
          z,
          Math.cos(a) * rnd(1, 3),
          rnd(2, 5),
          Math.sin(a) * rnd(1, 3),
          rnd(0.7, 1.3),
          rnd(0.6, 1.1),
          0.1,
          pick(GOLD),
          1,
          -1.5,
          1.2,
        );
      } else if (kind === 'done') {
        this.water.add(
          x,
          y + 1,
          z,
          Math.cos(a) * h * 0.6,
          up * 1.2,
          Math.sin(a) * h * 0.6,
          rnd(1.4, 2.4),
          0.45,
          0.35,
          pick(CONFETTI),
          1,
          5,
          1.4,
        );
      } else {
        this.water.add(
          x,
          y + 0.2,
          z,
          Math.cos(a) * h,
          up,
          Math.sin(a) * h,
          rnd(0.6, 1.1),
          rnd(0.2, 0.35),
          rnd(0.4, 0.6),
          this.land ? pick(DUST) : SPRAY,
          0.9,
          11,
          0.4,
        );
      }
    }
    if (kind === 'splash' || kind === 'crash') {
      // A low ring of mist that rolls out over the water.
      for (let i = 0; i < Math.ceil(14 * this.rate); i++) {
        const a = (i / 14) * Math.PI * 2;
        const dust = this.land;
        this.water.add(
          x,
          y + 0.4,
          z,
          Math.cos(a) * 5,
          0.6,
          Math.sin(a) * 5,
          dust ? 1.5 : 0.9,
          1.2,
          dust ? 4.5 : 3.2,
          dust ? pick(DUST) : FOAM,
          dust ? 0.5 : 0.3,
          0,
          2.2,
        );
      }
    }
    if (kind === 'crash') {
      for (let i = 0; i < Math.ceil(16 * this.rate); i++) {
        const a = Math.random() * Math.PI * 2;
        this.water.add(
          x,
          y + 1,
          z,
          Math.cos(a) * rnd(3, 7),
          rnd(5, 10),
          Math.sin(a) * rnd(3, 7),
          rnd(0.9, 1.4),
          rnd(0.25, 0.45),
          0.3,
          pick(DEBRIS),
          1,
          14,
          0.2,
        );
      }
      this.light.add(x, y + 1.2, z, 0, 0, 0, 0.28, 5, 11, WHITE, 0.9, 0, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.light.add(x, y + 2.6, z, Math.cos(a) * 2.2, 0.8, Math.sin(a) * 2.2, 1.1, 0.7, 0.3, GOLD[0]!, 1, 0, 1.5);
      }
    }
    if (kind === 'save') this.light.add(x, y + 1.5, z, 0, 0, 0, 0.35, 4, 8, GOLD[3]!, 0.8, 0, 0);
  }

  /** Called once a frame with what is on screen. */
  update(v: View, camera: THREE.PerspectiveCamera, heightPx: number) {
    this.uScale.value = (heightPx * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    const jump = !(Math.abs(v.t - this.lastT) < 0.5);
    // Race time, not frame time: still while the race waits, slow in a slow-motion replay.
    const dt = jump ? 0 : Math.max(0, Math.min(0.05, v.t - this.lastT));
    this.lastT = v.t;
    v.boats.forEach((b, i) => {
      let w = this.was[i];
      if (!w || jump) {
        w = this.was[i] = { y: b.y, f: b.f, deck: b.deck, spray: 0, glow: 0 };
        this.trails[i]?.reset();
      }
      const fx = Math.sin(b.yaw);
      const fz = Math.cos(b.yaw);
      const rx = fz;
      const rz = -fx;
      const vx = fx * b.spd;
      const vz = fz * b.spd;
      const onWater = b.y < 0.1;
      // Ground under the boat (0 on water) and the boat's height in the world.
      const g = b.gy;
      const y = g + b.y;
      this.trails[i]?.update(b.x - fx * 2.3, b.z - fz * 2.3, v.t, onWater && !this.land ? Math.min(1, b.spd / 12) : 0);

      if (onWater && w.y > 0.7) this.burst(b.x, g, b.z, 46, 'splash');
      if (b.f & F_STUN && !(w.f & F_STUN)) this.burst(b.x, y, b.z, 40, 'crash');
      if (b.f & F_DONE && !(w.f & F_DONE)) this.burst(b.x, y, b.z, 80, 'done');
      if (b.deck > w.deck) this.burst(b.x - fx * 1.2, y, b.z - fz * 1.2, 26, 'save');
      if (b.deck < w.deck) this.burst(b.x - fx * 2.5, g, b.z - fz * 2.5, 22, 'drop');

      // Red dust rolling off the back wheels, a big plume out of a drift.
      if (this.land && onWater && b.spd > 4 && dt > 0) {
        w.spray += dt * this.rate * ((b.spd - 4) * 1.6 + (b.drift ? 26 : 0));
        while (w.spray >= 1) {
          w.spray--;
          const side = b.drift ? -b.drift : Math.random() < 0.5 ? -1 : 1;
          this.water.add(
            b.x - fx * 1.8 + rx * side * 1.0,
            g + 0.3,
            b.z - fz * 1.8 + rz * side * 1.0,
            vx * 0.2 + rx * side * rnd(0.5, b.drift ? 5 : 2),
            rnd(0.6, 2),
            vz * 0.2 + rz * side * rnd(0.5, b.drift ? 5 : 2),
            rnd(0.9, 1.6),
            rnd(0.5, 0.8),
            rnd(2.2, 3.4),
            pick(DUST),
            0.55,
            -0.3,
            1.6,
          );
        }
      }

      // Spray off the bow, a rooster tail in a drift.
      if (!this.land && onWater && b.spd > 5 && dt > 0) {
        w.spray += dt * this.rate * ((b.spd - 5) * 3.5 + (b.drift ? 50 : 0));
        while (w.spray >= 1) {
          w.spray--;
          const side = Math.random() < 0.5 ? -1 : 1;
          const out = rnd(2, 4.5);
          if (b.drift && Math.random() < 0.55) {
            // Out from the stern, the side the hull swings.
            const sd = -b.drift;
            this.water.add(
              b.x - fx * 2.2 + rx * sd * 1.2,
              0.3,
              b.z - fz * 2.2 + rz * sd * 1.2,
              vx * 0.25 + rx * sd * rnd(4, 8) - fx * 2,
              rnd(3.5, 7),
              vz * 0.25 + rz * sd * rnd(4, 8) - fz * 2,
              rnd(0.55, 0.9),
              0.25,
              0.6,
              SPRAY,
              0.75,
              10,
              0.8,
            );
          } else {
            this.water.add(
              b.x + fx * 1.6 + rx * side * 1.1,
              0.25,
              b.z + fz * 1.6 + rz * side * 1.1,
              vx * 0.55 + rx * side * out,
              rnd(2, 4.2),
              vz * 0.55 + rz * side * out,
              rnd(0.45, 0.75),
              0.16,
              0.32,
              SPRAY,
              0.8,
              10,
              0.5,
            );
          }
        }
      }

      // Drift sparks in the level's colour; flames or a blue jet on boost and nitro.
      const fire = b.f & (F_NITRO | F_BOOST);
      if (dt > 0 && (b.lv > 0 || fire)) {
        w.glow += dt * this.rate * ((b.lv > 0 ? 36 + b.lv * 12 : 0) + (fire ? 70 : 0));
        while (w.glow >= 1) {
          w.glow--;
          if (fire && (b.lv === 0 || Math.random() < 0.6)) {
            const nitro = b.f & F_NITRO;
            this.light.add(
              b.x - fx * 3.1 + rnd(-0.25, 0.25),
              y + 0.6 + rnd(-0.2, 0.2),
              b.z - fz * 3.1 + rnd(-0.25, 0.25),
              vx * 0.6 - fx * rnd(5, 9) + rnd(-1, 1),
              rnd(0, 1.5),
              vz * 0.6 - fz * rnd(5, 9) + rnd(-1, 1),
              rnd(0.25, 0.42),
              nitro ? 1.3 : 1.0,
              0.15,
              pick(nitro ? NITRO : FIRE),
              0.9,
              -2,
              1,
            );
          } else if (b.lv > 0) {
            const side = Math.random() < 0.5 ? -1 : 1;
            this.light.add(
              b.x - fx * 2.2 + rx * side * 1.0,
              y + 0.35,
              b.z - fz * 2.2 + rz * side * 1.0,
              vx * 0.7 + rx * side * rnd(1, 4) + rnd(-2, 2),
              rnd(2, 5),
              vz * 0.7 + rz * side * rnd(1, 4) + rnd(-2, 2),
              rnd(0.18, 0.34),
              0.45,
              0.12,
              tmpC.copy(SPARKS[b.lv - 1] ?? SPARKS[0]!).lerp(WHITE, Math.random() * 0.4),
              1,
              9,
              0.5,
            );
          }
        }
      }
      w.y = b.y;
      w.f = b.f;
      w.deck = b.deck;
    });
    this.ambient(camera, dt);
    this.water.update(dt);
    this.light.update(dt);
  }

  /** The scenery's fires near the camera: licking flames, rising embers and rolling smoke. */
  private ambient(camera: THREE.PerspectiveCamera, dt: number) {
    if (!this.fires.length || dt <= 0) return;
    const cx = camera.position.x;
    const cz = camera.position.z;
    const near: number[] = [];
    for (let i = 0; i < this.fires.length; i += 3) {
      const d = (this.fires[i]! - cx) ** 2 + (this.fires[i + 2]! - cz) ** 2;
      if (d < 130 * 130) near.push(i);
    }
    if (!near.length) return;
    this.amb += dt * this.rate * Math.min(140, 30 + near.length * 6);
    while (this.amb >= 1) {
      this.amb--;
      const k = near[Math.floor(Math.random() * near.length)]!;
      const x = this.fires[k]! + rnd(-0.8, 0.8);
      const y = this.fires[k + 1]!;
      const z = this.fires[k + 2]! + rnd(-0.8, 0.8);
      const r = Math.random();
      if (r < 0.5) {
        this.light.add(
          x,
          y + rnd(0, 0.6),
          z,
          rnd(-0.4, 0.4),
          rnd(1.5, 3),
          rnd(-0.4, 0.4),
          rnd(0.4, 0.8),
          rnd(0.9, 1.6),
          0.1,
          pick(FIRE),
          0.85,
          -1.5,
          1.5,
        );
      } else if (r < 0.8) {
        this.light.add(
          x,
          y + 1,
          z,
          rnd(-1.5, 1.5),
          rnd(3, 6),
          rnd(-1.5, 1.5),
          rnd(1.6, 3),
          rnd(0.12, 0.22),
          0.05,
          pick(EMBER),
          1,
          -0.6,
          0.4,
        );
      } else {
        this.water.add(
          x,
          y + 1.5,
          z,
          rnd(-0.5, 0.5) + 1.2,
          rnd(2, 3.5),
          rnd(-0.5, 0.5),
          rnd(2.5, 4),
          rnd(1.5, 2.5),
          rnd(6, 9),
          pick(SMOKE),
          0.32,
          -0.2,
          0.5,
        );
      }
    }
  }

  clear() {
    this.water.clear();
    this.light.clear();
    for (const t of this.trails) t.reset();
  }
}
