import type { Pen } from './pen';
import { cat, granny, person, YELLOW } from './people';
import { type Hud, type Lesson, type Rect, Sim, toward, type View } from './sim';

type Id = 'breaker' | 'gas' | 'granny' | 'meds' | 'cat' | 'water' | 'torch' | 'tv' | 'fan';

interface Thing {
  id: Id;
  label: string;
  x: number;
  /** Height above the floor. */
  up: number;
  pts: number;
  /** What to do first: 0 before 1, and so on. */
  rank: number;
  /** The water depth that ruins it. */
  soak: number;
  /** Walking speed while carrying it. 0: it stays, the work is done where it is. */
  carry: number;
  /** For the score sheet. */
  done: string;
  state: 'here' | 'held' | 'saved' | 'lost';
}

const thing = (
  id: Id,
  label: string,
  x: number,
  up: number,
  pts: number,
  rank: number,
  soak: number,
  carry: number,
  done: string,
): Thing => ({ id, label, x, up, pts, rank, soak, carry, done, state: 'here' });

const things = (level: number) => {
  const all = [
    thing('breaker', 'สับสะพานไฟลง', 40, 130, 500, 0, 999, 0, 'ตัดไฟก่อนน้ำถึงปลั๊ก'),
    thing('gas', 'ปิดวาล์วแก๊ส', 98, 0, 200, 1, 52, 0, 'ปิดวาล์วแก๊ส'),
    thing('granny', 'พายายขึ้นชั้นบน', 158, 0, 600, 1, 999, 0.72, 'พายายขึ้นชั้นบน'),
    thing('meds', 'ขนยาและเอกสาร', 222, 0, 450, 2, 50, 0.95, 'ยาและเอกสารแห้ง'),
    thing('cat', 'อุ้มแมว', 286, 112, 300, 3, 999, 1, 'ช่วยแมวทัน'),
  ];
  if (level > 0) {
    all.push(thing('water', 'ขนน้ำดื่ม', 342, 0, 250, 3, 66, 0.85, 'มีน้ำดื่มพอ'));
    all.push(thing('tv', 'ขนทีวี', 222, 104, 60, 5, 999, 0.5, 'ขนทีวี'));
  }
  if (level > 1) {
    all.push(thing('torch', 'หยิบไฟฉาย', 110, 138, 250, 3, 999, 1, 'มีไฟฉายใช้'));
    all.push(thing('fan', 'ขนพัดลม', 396, 0, 60, 5, 28, 0.8, 'ขนพัดลม'));
  }
  return all;
};

const FLOOR = 560;
const UPPER = 300;
const FOOT = 440;
const TOP = 322;
const FLIGHT = 286;
/** Water this deep reaches the sockets. */
const SOCKET = 30;
/** Water this deep is over the knee: time to stay upstairs. */
const KNEE = 72;
const TIME = [48, 48, 47];
/** Where the way through the house (along the floor, up the stairs, back along the upper floor) reaches `x` upstairs. */
const upstairs = (x: number) => FOOT + FLIGHT + TOP - x;
const DROP = upstairs(236);

export class Rising extends Sim {
  things = things(this.level);
  /** How far along the way the player is. */
  s = 300;
  back = false;
  step_ = 0;
  job: Thing | null = null;
  next: Thing | null = null;
  working = 0;
  streak = 0;
  leaving = false;

  safe(): Rect {
    return { x: 0, y: 0, w: 480 * this.k, h: 600 };
  }
  /** The house is wider on a wide screen. */
  get k() {
    return this.wide ? 1.75 : 1;
  }
  get depth() {
    return KNEE * (this.t / (TIME[this.level] as number)) ** 1.15;
  }
  get powerOff() {
    return this.things[0]?.state === 'saved';
  }
  hud(): Hud {
    const cm = Math.round(this.depth * 0.75);
    return {
      note: this.streak > 1 ? `ถูกลำดับติดกัน ×${this.streak}` : 'แตะสิ่งที่ต้องทำก่อน',
      bar: { name: 'น้ำในบ้าน', value: `${cm} ซม.`, fill: this.depth / KNEE, color: '#7fb2d8' },
    };
  }
  teach(): Lesson[] {
    const lesson = (id: Id, text: string, when: () => boolean): Lesson => {
      const i = this.things.find((o) => o.id === id) as Thing;
      return { id, text, when, at: () => [i.x * this.k, FLOOR - i.up - 32] };
    };
    return [
      lesson('breaker', 'น้ำกำลังขึ้น แตะสะพานไฟ เพื่อตัดไฟเป็นอย่างแรก', () => this.t > 0.6),
      lesson('granny', 'ตัดไฟแล้ว ต่อไปช่วยคน แตะยาย', () => this.powerOff),
      lesson('meds', 'ยายปลอดภัยแล้ว ค่อยขนของ แตะยาและเอกสาร', () =>
        this.things.some((i) => i.id === 'granny' && i.state === 'saved'),
      ),
    ];
  }
  spots() {
    return this.things.filter((i) => i.state === 'here').map((i) => ({ id: i.id, label: i.label }));
  }
  press(id: string) {
    const t = this.things.find((i) => i.id === id && i.state === 'here');
    if (!t || this.leaving || t === this.job) return;
    this.sound('tap');
    if (this.job && (this.working > 0 || this.job.state === 'held')) this.next = t;
    else this.job = t;
  }
  tap(x: number, y: number) {
    let best: Thing | undefined;
    let near = 54;
    for (const i of this.things) {
      if (i.state !== 'here') continue;
      const d = Math.hypot(i.x * this.k - x, FLOOR - i.up - 32 - y);
      if (d < near) {
        near = d;
        best = i;
      }
    }
    if (best) this.press(best.id);
  }

  private score_(i: Thing) {
    const left = this.things.filter((o) => o.state === 'here' || o.state === 'held');
    const first = left.every((o) => o.rank >= i.rank);
    this.streak = first ? this.streak + 1 : 0;
    i.state = 'saved';
    this.add(i.done, i.pts);
    if (this.streak > 1) this.add('ทำถูกลำดับติดกัน', this.streak * 40);
    this.sound(first ? 'great' : 'good');
    const at = this.place(this.s);
    this.pop(`+${i.pts} ${i.done}`, at.x, at.y - 170);
    this.job = this.next;
    this.next = null;
    if (this.job?.state !== 'here') this.job = null;
  }

  protected update(dt: number) {
    const { depth } = this;
    const deep = this.s < FOOT ? 1 - (depth / KNEE) * 0.35 : 1;
    for (const i of this.things) {
      if (i.state !== 'here' || depth < i.soak) continue;
      i.state = 'lost';
      this.pop(
        i.id === 'gas' ? 'ถังแก๊สลอยไปแล้ว' : `${i.label.replace(/^ขน/, '')} เปียกแล้ว`,
        i.x * this.k,
        FLOOR - 110,
        true,
      );
      if (this.job === i) this.job = null;
      if (this.next === i) this.next = null;
    }
    if (!this.powerOff && depth > SOCKET) {
      this.finish(false, 'ไฟรั่วลงน้ำแล้ว', 'น้ำถึงปลั๊กเมื่อไร น้ำทั้งบ้านอาจมีไฟดูด รอบหน้าสับสะพานไฟลงเป็นอย่างแรก ตอนที่พื้นยังแห้ง');
      return;
    }
    if (depth >= KNEE) this.leaving = true;

    const { job } = this;
    const held = job?.state === 'held';
    let goal = this.s;
    if (held) goal = DROP;
    else if (this.leaving) {
      goal = DROP;
      this.job = null;
    } else if (job) goal = job.x;
    const was = this.s;
    this.s = toward(this.s, goal, dt * 225 * deep * (held ? (job as Thing).carry : 1));
    const moved = this.s - was;
    if (moved) {
      this.back = this.s > FOOT ? moved > 0 : moved < 0;
      this.step_ += Math.abs(moved) * 0.055;
    } else if (held) this.score_(job as Thing);
    else if (job && !this.leaving) {
      this.working += dt;
      if (this.working > (job.carry ? 0.25 : 0.7)) {
        this.working = 0;
        if (job.carry) {
          job.state = 'held';
          this.sound('tap');
        } else this.score_(job);
      }
    }
    if (!moved) return this.check();
  }

  private check() {
    const open = this.things.some((i) => (i.state === 'here' && i.rank < 5) || i.state === 'held');
    if (open && !(this.leaving && this.s === DROP)) return;
    if (this.things.some((i) => i.id === 'granny' && i.state !== 'saved')) {
      this.finish(false, 'ยายยังอยู่ชั้นล่าง', 'ของซื้อใหม่ได้ รอบหน้าพาคนที่เดินช้าขึ้นชั้นบนก่อน แล้วค่อยขนของ');
      return;
    }
    const spare = Math.round(((TIME[this.level] as number) - this.t) * 10);
    if (spare > 0) this.add('เสร็จก่อนน้ำสูง', spare);
    const lost = this.things.find((i) => i.state === 'lost' && i.rank < 5);
    const tip =
      lost?.id === 'gas'
        ? 'น้ำพัดถังแก๊สลอยได้ ปิดวาล์วและผูกถังไว้ตั้งแต่น้ำยังตื้น'
        : lost?.id === 'meds'
          ? 'ใส่ยาและเอกสารในถุงกันน้ำไว้ใบเดียว ตอนน้ำมาจะหยิบได้ทันที'
          : 'จำลำดับไว้: ตัดไฟ ช่วยคน แล้วจึงขนของ';
    this.question(
      'น้ำยังไม่ลด และยายเริ่มไม่สบาย ทำอย่างไร',
      'โทร 1669 แล้วรอชั้นบน',
      'อุ้มยายลุยน้ำออกไป',
      '1669 คือสายการแพทย์ฉุกเฉิน น้ำเชี่ยวสูงแค่เข่าก็พัดผู้ใหญ่ล้มได้ รอในที่แห้งปลอดภัยกว่า',
      200,
      () => this.finish(true, 'ทุกคนปลอดภัย', tip),
    );
  }

  private place(s: number) {
    const { k } = this;
    if (s <= FOOT) return { x: s * k, y: FLOOR };
    const f = (s - FOOT) / FLIGHT;
    if (f < 1) return { x: (FOOT + (TOP - FOOT) * f) * k, y: FLOOR + (UPPER - FLOOR) * f };
    return { x: (TOP - (s - FOOT - FLIGHT)) * k, y: UPPER };
  }

  /** The thing itself, standing on the origin. */
  private art(p: Pen, id: Id) {
    const { clock } = this;
    if (id === 'breaker') {
      p.box(-24, -62, 48, 62, '#fbf8f2', 5);
      p.box(-13, -51, 26, 40, '#1d1b18', 3);
      p.box(-9, this.powerOff ? -28 : -47, 18, 15, this.powerOff ? '#6b747d' : '#e0391f', 2);
    } else if (id === 'gas') {
      p.box(-20, -54, 40, 54, '#e07b2a', 12);
      p.box(-8, -68, 16, 16, '#7a3c10', 3);
      p.line('M-14 -66H14', '#c8321b', 6);
    } else if (id === 'granny') {
      p.line('M-24 0V-28M22 0V-28M-24 -28H22M-26 -30V-74', '#6b3a1b', 8);
      p.at(0, -32, () => granny(p));
    } else if (id === 'meds') {
      p.box(-25, -46, 50, 40, '#fbf8f2', 6);
      p.line('M-10 -48V-56H10V-48', '#fbf8f2', 6);
      p.box(-5, -38, 10, 24, '#0f7a4f');
      p.box(-12, -31, 24, 10, '#0f7a4f');
    } else if (id === 'cat') cat(p, clock);
    else if (id === 'water') {
      for (const x of [-20, 0, 20]) {
        p.box(x - 8, -42, 16, 42, '#8fd0f0', 5);
        p.box(x - 5, -50, 10, 9, '#1f6fb2', 2);
        p.box(x - 8, -28, 16, 13, '#fbf8f2');
      }
    } else if (id === 'tv') {
      p.box(-38, -58, 76, 48, '#1d1b18', 4);
      p.box(-32, -52, 64, 36, this.powerOff ? '#34404a' : '#57b3c9');
      p.box(-14, -10, 28, 10, '#1d1b18');
    } else if (id === 'torch') {
      p.line('M-18 -14H8', '#c8321b', 15);
      p.fill('M6 -22L24 -28V0L6 -6Z', '#34404a');
    } else {
      p.line('M0 -2V-44M-16 -2H16', '#34404a', 7);
      p.dot(0, -62, 25, '#dfe9ec');
      p.at(0, -62, () => p.line('M0 0V-15M0 0L13 8M0 0L-13 8', '#1f6fb2', 9), this.powerOff ? 0.4 : clock * 8);
    }
  }

  protected paint(p: Pen, v: View) {
    const { k, clock, depth } = this;
    const W = 480 * k;
    const dark = this.level > 0;
    p.box(v.x, v.y, v.w, v.h, dark ? '#143a59' : '#24618f');
    for (let i = Math.floor(v.x / 190); i * 190 < v.x + v.w; i++) {
      const h = 150 + ((i * 37) % 60);
      p.at(i * 190, FLOOR + 40, () => {
        p.area([-6, -h, 80, -h - 62, 166, -h], dark ? '#0e2c45' : '#1b4f78');
        p.box(8, -h, 144, h, dark ? '#0e2c45' : '#1b4f78');
        p.box(34, -h + 28, 34, 34, YELLOW);
        p.box(92, -h + 28, 34, 34, i % 2 ? '#163f60' : YELLOW);
      });
    }
    for (let i = 0; i < 46; i++) {
      const x = v.x + ((((i * 97.3 + 40 - clock * 110) % (v.w + 60)) + v.w + 60) % (v.w + 60));
      const y = v.y + ((i * 173.1 + clock * 620) % (v.h + 60)) - 30;
      p.poly([x, y, x - 5, y + 26], '#6ea6cf', 2.5);
    }

    // The house, cut open.
    p.area([-26, 102, W / 2, 8, W + 26, 102], '#c8432b');
    for (const f of [0.3, 0.6])
      p.poly([W / 2 - (W / 2 + 26) * f, 8 + 94 * f, W / 2 + (W / 2 + 26) * f, 8 + 94 * f], '#9c2f1b', 4);
    p.box(-32, 98, W + 64, 14, '#6e2213');
    p.box(-8, 110, W + 16, v.y + v.h - 110, '#5a3019');
    p.box(2, 112, W - 4, UPPER - 100, '#f6dca6');
    p.box(2, UPPER + 14, W - 4, FLOOR - UPPER - 14, this.powerOff ? '#c08f55' : '#e6b06a');
    p.box(-8, UPPER, TOP * k + 8, 14, '#5a3019');
    p.box(FOOT * k + 14, UPPER, W - FOOT * k - 6, 14, '#5a3019');
    p.at(150 * k, 150, () => {
      p.box(0, 0, 84, 72, '#5a3019');
      p.box(7, 7, 32, 58, '#7fb2d8');
      p.box(45, 7, 32, 58, '#7fb2d8');
    });
    p.at(16 * k, UPPER, () => {
      p.box(0, -64, 10, 64, '#8d4f26');
      p.box(0, -20, 110, 14, '#8d4f26');
      p.box(6, -36, 104, 18, '#fbf8f2', 5);
      p.box(100, -20, 10, 20, '#8d4f26');
    });

    // Stairs.
    const steps = 9;
    for (let i = 0; i < steps; i++) {
      const a = this.place(FOOT + (FLIGHT * (i + 0.5)) / steps);
      p.box(a.x - 11 * k, a.y, 22 * k, 9, '#f3d08f');
      p.box(a.x - 11 * k, a.y + 9, 22 * k, 20, '#8d4f26');
    }

    // Furniture, then what can be saved.
    p.at(222 * k, FLOOR, () => {
      if (this.level > 0) {
        p.box(-40, -104, 80, 8, '#8d4f26');
        p.line('M-30 -96V-82M30 -96V-82', '#8d4f26', 6);
      }
    });
    p.at(286 * k, FLOOR, () => {
      p.box(-30, -112, 60, 112, '#dfe9ec', 5);
      p.line('M-30 -70H30', '#9fb3ba', 3);
      p.line('M-20 -96V-84M-20 -58V-36', '#6b747d', 5);
    });
    if (this.level > 1) p.box(110 * k - 28, FLOOR - 138, 56, 7, '#8d4f26');
    p.at(20 * k + 46, FLOOR - 30, () => {
      p.box(-11, -9, 22, 18, '#fbf8f2', 3);
      p.line('M-4 -2V3M4 -2V3', '#1d1b18', 3);
      if (!this.powerOff && depth > SOCKET * 0.55 && Math.sin(clock * 14) > 0) p.ring(0, 0, 18, '#ffd23e', 4);
    });
    const left = this.things.filter((i) => i.state === 'here');
    const top = Math.min(...left.map((i) => i.rank));
    for (const i of this.things) {
      if (i.state === 'lost' || i.state === 'held' || (i.state === 'saved' && i.carry)) continue;
      p.at(i.x * k, FLOOR - i.up, () => {
        this.art(p, i.id);
        if (i.state !== 'here') return;
        const chosen = i === this.job || i === this.next;
        const pulse = (clock * 0.9 + i.x / 90) % 1;
        if (chosen) p.ring(0, -32, 42, YELLOW, 5);
        else p.alpha((1 - pulse) * 0.8, () => p.ring(0, -32, 28 + pulse * 18, '#fff', 3.5));
        // The first level points at what comes first.
        if (this.level === 0 && i.rank === top && !this.job)
          p.at(0, -92 - Math.abs(Math.sin(clock * 5)) * 9, () => p.area([-14, 0, 14, 0, 0, 19], '#c8321b'));
      });
    }
    let slot = 146;
    for (const i of this.things) {
      if (i.state !== 'saved' || !i.carry) continue;
      if (i.id === 'granny') p.at(80, UPPER - 36, () => granny(p));
      else {
        p.at(slot * k, UPPER, () => this.art(p, i.id), 0, 0.72);
        slot += i.id === 'tv' ? 40 : 30;
      }
    }

    const me = this.place(this.s);
    const moving = !!this.job || this.leaving;
    p.at(
      me.x,
      me.y,
      () => {
        person(p, YELLOW, {
          step: this.step_,
          stride: moving && !this.working ? 0.5 : 0,
          arms: this.job?.state === 'held' ? 'carry' : this.end?.won ? 'up' : 'swing',
        });
        const { job } = this;
        if (job?.state === 'held') p.at(44, -76, () => this.art(p, job.id), 0, 0.82);
        if (this.working) p.ring(0, -178, 13, '#fff', 6, this.working / 0.7);
      },
      0,
      (this.back ? -1 : 1) * 0.94,
      0.94,
    );

    // Water, inside and out.
    const level = FLOOR + 8 - depth;
    for (const [color, lift, speed] of [
      ['rgb(127 178 216 / .75)', -5, 34],
      ['rgb(31 111 178 / .86)', 3, -46],
    ] as const) {
      const pts = [v.x, v.y + v.h];
      for (let x = v.x; x <= v.x + v.w + 20; x += 20)
        pts.push(x, level + lift + Math.sin((x + clock * speed) / 26) * 3.5);
      pts.push(v.x + v.w + 20, v.y + v.h);
      p.area(pts, color);
    }
  }
}
