import type { Pen } from './pen';
import { YELLOW } from './people';
import { clamp, type Hud, type Lesson, type Rect, Sim, type View } from './sim';

/** Points are along the plan of the flat, with its long side first. On a tall screen the long side goes down. */
type P = [number, number];
interface Way {
  id: string;
  name: string;
  /** Where the opening is, then the way to the child's bed. */
  path: P[];
  /** 0 open, 1 closed, 2 its gaps are sealed too. */
  shut: number;
  from: number;
}
interface Spot {
  id: string;
  at: P;
  on: boolean;
}
interface Mote {
  path: P[];
  leg: number;
  at: P;
  hp: number;
  big: boolean;
}

const DOOR: P[] = [
  [330, 175],
  [215, 175],
  [120, 290],
];
const LEVELS = [
  { waves: 3, every: 1.15, speed: 46, big: 0 },
  { waves: 4, every: 0.95, speed: 52, big: 0.15 },
  { waves: 4, every: 0.84, speed: 58, big: 0.25 },
];
const INCENSE: P = [545, 365];
const WAVE = 13;
const BREAK = 3;
const FILTER = 100;
const REACH = 92;
const SHUT = [40, 60];
const LEAK = [1, 0.35, 0.08];

export class Dustguard extends Sim {
  rule = LEVELS[this.level] as (typeof LEVELS)[0];
  coins = 60;
  indoor = 14;
  motes: Mote[] = [];
  due = 1;
  incense = 0;
  wipes: { at: P; age: number }[] = [];
  ways: Way[] = [
    { id: 'w0', name: 'หน้าต่างห้องนั่งเล่น', from: 0, shut: 0, path: [[360, -40], [360, 30], ...DOOR] },
    { id: 'w1', name: 'หน้าต่างครัว', from: 0, shut: 0, path: [[500, 500], [500, 420], [420, 260], ...DOOR] },
    { id: 'w2', name: 'ประตูหน้าบ้าน', from: 1, shut: 0, path: [[640, 150], [570, 150], [440, 170], ...DOOR] },
    {
      id: 'w3',
      name: 'หน้าต่างห้องนอน',
      from: this.level > 1 ? 2 : 9,
      shut: 0,
      path: [
        [110, -40],
        [110, 30],
        [120, 290],
      ],
    },
  ];
  slots: Spot[] = [
    { id: 's0', at: [290, 95], on: false },
    { id: 's1', at: [430, 250], on: false },
    { id: 's2', at: [150, 175], on: false },
  ];

  safe(): Rect {
    return this.wide ? { x: -24, y: -24, w: 648, h: 508 } : { x: -24, y: -24, w: 508, h: 648 };
  }
  private xy([a, b]: P): P {
    return this.wide ? [a, b] : [b, a];
  }
  teach(): Lesson[] {
    const [, way] = this.ways as [Way, Way];
    const [, slot] = this.slots as [Spot, Spot];
    this.coins = (SHUT[0] as number) + FILTER;
    // One mote, and no more after it.
    this.due = 999;
    this.spawn(way.path, false);
    const [mote] = this.motes as [Mote];
    return [
      {
        id: 'wipe',
        text: 'ฝุ่นกำลังไปห้องเด็ก แตะก้อนฝุ่นเพื่อเช็ดทิ้ง',
        at: () => this.xy(mote.at),
        when: () => this.t > 2.6,
      },
      {
        id: way.id,
        text: 'ฝุ่นเข้าทางหน้าต่างนี้ ใช้งบ 40 แตะเพื่อปิด',
        at: () => this.xy(way.path[1] as P),
        when: () => this.t > 3.2,
      },
      {
        id: slot.id,
        text: 'เช็ดฝุ่นได้งบเพิ่ม พอครบ 100 แตะวางเครื่องฟอก ช่วยดักฝุ่นให้',
        at: () => this.xy(slot.at),
        when: () => this.t > 4.4,
      },
    ];
  }
  get wave() {
    return Math.min(this.rule.waves - 1, Math.floor(this.t / (WAVE + BREAK)));
  }
  hud(): Hud {
    return {
      note: `มีงบ ${this.coins}`,
      bar: {
        name: `ฝุ่นห้องเด็ก · ระลอก ${this.wave + 1}/${this.rule.waves}`,
        value: `${Math.round(this.indoor)}`,
        fill: this.indoor / 90,
        color: this.indoor > 60 ? '#e0563b' : this.indoor > 37.5 ? '#f08a4b' : '#6fc3ae',
      },
    };
  }
  spots() {
    return [
      ...(this.motes.length ? [{ id: 'wipe', label: 'เช็ดฝุ่นที่ใกล้เด็กที่สุด' }] : []),
      ...(this.incense > 0 ? [{ id: 'incense', label: 'ดับธูป' }] : []),
      ...this.ways
        .filter((w) => w.from <= this.wave && w.shut < 2 && this.coins >= (SHUT[w.shut] as number))
        .map((w) => ({ id: w.id, label: `${w.shut ? 'อุดช่อง' : 'ปิด'}${w.name} งบ ${SHUT[w.shut]}` })),
      ...this.slots
        .filter((s) => !s.on && this.coins >= FILTER)
        .map((s, i) => ({ id: s.id, label: `วางเครื่องฟอก จุดที่ ${i + 1} งบ ${FILTER}` })),
    ];
  }
  press(id: string) {
    if (id === 'incense' && this.incense > 0) {
      this.incense = -1;
      this.add('ดับธูปในบ้าน', 150);
      this.sound('great');
      const [x, y] = this.xy(INCENSE);
      this.pop('ดับธูปแล้ว +150', x, y - 30);
    }
    if (id === 'wipe') {
      const near = [...this.motes].sort((a, b) => a.path.length - a.leg - (b.path.length - b.leg))[0];
      if (near) this.wipe(near);
    }
    const way = this.ways.find((w) => w.id === id);
    if (way && way.shut < 2 && way.from <= this.wave) {
      const cost = SHUT[way.shut] as number;
      const [x, y] = this.xy(way.path[1] as P);
      if (!this.pay(cost, x, y)) return;
      way.shut++;
      this.add(way.shut === 1 ? 'ปิดช่องที่ฝุ่นเข้า' : 'อุดช่องว่างจนสนิท', 100);
      this.pop(way.shut === 1 ? `ปิด${way.name}` : 'อุดช่องสนิท', x, y);
    }
    const slot = this.slots.find((s) => s.id === id);
    if (slot && !slot.on) {
      const [x, y] = this.xy(slot.at);
      if (!this.pay(FILTER, x, y)) return;
      slot.on = true;
      this.add('วางเครื่องฟอก HEPA', 100);
      this.pop('เปิดเครื่องฟอกแล้ว', x, y - 40);
    }
  }
  private pay(cost: number, x: number, y: number) {
    if (this.coins < cost) {
      this.pop(`งบขาดอีก ${cost - this.coins}`, x, y, true);
      this.sound('tap');
      return false;
    }
    this.coins -= cost;
    this.sound('great');
    return true;
  }
  private wipe(m: Mote) {
    this.wipes.push({ at: m.at, age: 0 });
    m.hp -= 1;
    this.sound('tap');
    if (m.hp <= 0) this.caught(m);
  }
  private caught(m: Mote) {
    this.motes.splice(this.motes.indexOf(m), 1);
    this.coins += m.big ? 12 : 7;
    this.add('ดักฝุ่นได้', 20);
  }
  tap(x: number, y: number) {
    const away = (at: P) => {
      const [px, py] = this.xy(at);
      return Math.hypot(px - x, py - y);
    };
    // Dust first: it moves, so it gets the widest reach.
    const mote = this.motes.filter((m) => away(m.at) < 44).sort((a, b) => away(a.at) - away(b.at))[0];
    if (mote) return this.wipe(mote);
    if (this.incense > 0 && away(INCENSE) < 46) return this.press('incense');
    const slot = this.slots.find((s) => !s.on && away(s.at) < 42);
    if (slot) return this.press(slot.id);
    const way = this.ways.find(
      (w) => w.from <= this.wave && w.shut < 2 && away([w.path[1]?.[0] ?? 0, w.path[1]?.[1] ?? 0]) < 56,
    );
    if (way) this.press(way.id);
  }

  private spawn(path: P[], big: boolean) {
    const j = () => this.random() * 22 - 11;
    const own = path.map(([a, b], i): P => (i === path.length - 1 ? [a, b] : [a + j(), b + j()]));
    this.motes.push({ path: own, leg: 1, at: own[0] as P, hp: big ? 3 : 1, big });
  }

  protected update(dt: number) {
    const { rule, wave } = this;
    const into = this.t % (WAVE + BREAK);
    const over = this.t > rule.waves * (WAVE + BREAK) - BREAK;
    if (!over && into < WAVE) {
      this.due -= dt;
      if (this.due <= 0) {
        this.due = rule.every * (1 - wave * 0.08);
        // Closed openings still leak a little; sealed ones hardly at all.
        const open = this.ways.filter((w) => w.from <= wave);
        const way = open[Math.floor(this.random() * open.length)];
        if (way && this.random() < (LEAK[way.shut] ?? 0)) this.spawn(way.path, this.random() < rule.big);
        if (this.incense > 0 && this.random() < 0.6) this.spawn([INCENSE, [440, 250], ...DOOR], false);
      }
    }
    if (wave === 1 && into > 4 && this.incense === 0) {
      this.incense = 1;
      const [x, y] = this.xy(INCENSE);
      this.pop('มีคนจุดธูปในบ้าน', x, y - 30, true);
    }
    for (const m of [...this.motes]) {
      const to = m.path[m.leg] as P;
      const gap = Math.hypot(to[0] - m.at[0], to[1] - m.at[1]);
      const go = rule.speed * (m.big ? 0.75 : 1) * dt;
      if (gap <= go) {
        m.at = to;
        m.leg++;
        if (m.leg < m.path.length) continue;
        this.motes.splice(this.motes.indexOf(m), 1);
        this.indoor += m.big ? 9 : 5.5;
        this.sound('bad');
        const [x, y] = this.xy(to);
        this.pop('ฝุ่นถึงห้องเด็ก', x, y - 20, true);
        continue;
      }
      m.at = [m.at[0] + ((to[0] - m.at[0]) / gap) * go, m.at[1] + ((to[1] - m.at[1]) / gap) * go];
      for (const s of this.slots)
        if (s.on && Math.hypot(s.at[0] - m.at[0], s.at[1] - m.at[1]) < REACH) m.hp -= dt * 0.9;
      if (m.hp <= 0) this.caught(m);
    }
    for (const w of this.wipes) w.age += dt;
    this.wipes = this.wipes.filter((w) => w.age < 0.35);
    this.indoor = Math.max(8, this.indoor - dt * (this.slots[2]?.on ? 1.1 : 0.15));

    if (this.indoor >= 90) {
      this.finish(false, 'ห้องเด็กฝุ่นเต็มแล้ว', 'ปิดช่องที่ฝุ่นเข้าก่อน แล้วค่อยวางเครื่องฟอก ถ้ายังเปิดหน้าต่างอยู่ เครื่องฟอกจะกรองไม่ทัน');
      return;
    }
    if (!over || this.motes.length) return;
    this.add(this.indoor <= 37.5 ? 'ห้องเด็กอากาศดี' : 'ห้องเด็กพอหายใจได้', Math.round(90 - this.indoor) * 15);
    this.question(
      'พรุ่งนี้ฝุ่นยังแดง ต้องออกไปข้างนอก ใส่อะไร',
      'N95 ที่แนบหน้า',
      'หน้ากากผ้า 2 ชั้น',
      'N95 กรองฝุ่นเล็กได้อย่างน้อย 95% แต่ต้องแนบหน้า กดลวดที่จมูกแล้วลองเป่าลม ถ้าลมรั่วข้างแก้มให้ใส่ใหม่',
      200,
      () => this.finish(true, 'เด็กหลับสบาย', 'วันฝุ่นสูง ปิดหน้าต่าง เปิดเครื่องฟอกในห้องที่อยู่นานที่สุด และงดจุดธูปหรือปิ้งย่างในบ้าน'),
    );
  }

  private price(p: Pen, at: P, cost: number, what = '') {
    const [x, y] = this.xy(at);
    const ok = this.coins >= cost;
    const text = `${what}${cost}`;
    const half = p.width(text, 18) / 2 + 9;
    const { x: left, w } = this.safe();
    const mid = clamp(x, left + half + 26, left + w - half - 26);
    p.box(mid - half, y - 14, half * 2, 28, ok ? YELLOW : '#5a534a', 14);
    p.text(text, mid, y + 6.5, 18, ok ? '#1d1b18' : '#fff');
  }

  protected paint(p: Pen, v: View) {
    const { clock, wave } = this;
    const box = (a: number, b: number, w: number, h: number, color: string, r = 0) =>
      this.wide ? p.box(a, b, w, h, color, r) : p.box(b, a, h, w, color, r);
    const spot = (at: P, fn: () => void, turn = 0, scale = 1) => {
      const [x, y] = this.xy(at);
      p.at(x, y, fn, turn, scale);
    };
    p.box(v.x, v.y, v.w, v.h, '#c4b290');
    for (let i = 0; i < 9; i++) {
      const x = v.x + ((i * 211 + clock * 9) % (v.w + 300)) - 150;
      p.dot(x, v.y + ((i * 347) % v.h), 70 + ((i * 29) % 50), '#b7a27e');
    }

    box(-8, -8, 616, 476, '#232a31');
    box(8, 8, 224, 444, '#a9d6c8');
    box(246, 8, 346, 300, '#e8c88f');
    box(246, 322, 346, 130, '#f2e3c6');
    for (let a = 300; a < 590; a += 58) box(a, 8, 3, 300, '#d9b373');
    for (let a = 300; a < 590; a += 58) box(a, 322, 3, 130, '#dccba8');
    box(230, 130, 18, 92, '#e8c88f');
    box(390, 306, 64, 18, '#e8c88f');
    box(470, 306, 64, 18, '#f2e3c6');

    // Furniture, seen from above.
    box(282, 208, 96, 62, '#c8432b', 30);
    box(398, 20, 120, 46, '#0f5c55', 10);
    box(404, 30, 52, 32, '#1c7a71', 6);
    box(460, 30, 52, 32, '#1c7a71', 6);
    box(290, 404, 150, 40, '#b9673a', 4);
    box(304, 412, 44, 24, '#dfe9ec', 5);
    spot([404, 424], () => p.ring(0, 0, 11, '#232a31', 5));
    box(24, 24, 44, 44, '#8d4f26', 6);

    // The child, asleep.
    const bed: P = [120, 350];
    spot(bed, () => {
      p.box(-58, -78, 116, 156, '#8d4f26', 10);
      p.box(-50, -70, 100, 140, '#fbf8f2', 8);
      p.box(-34, -62, 68, 36, '#dfe9ec', 12);
      p.at(
        0,
        0,
        () => {
          p.dot(0, -32, 19, '#1d1b18');
          p.fill('M-14 -27A14 14 0 0 0 14 -27Q0 -38 -14 -27Z', '#d9976a');
          p.box(-50, -12, 100, 82, '#c8432b', 8);
          p.line('M-46 12Q0 2 46 12M-46 40Q0 30 46 40', '#f6dca6', 5);
        },
        0,
        1 + Math.sin(clock * 2) * 0.012,
      );
    });

    // Openings.
    for (const w of this.ways) {
      const [a, b] = w.path[1] as P;
      const onLong = b < 60 || b > 400;
      const x = onLong ? a - 44 : 592;
      const y = onLong ? (b < 60 ? -8 : 452) : b - 44;
      const [ww, hh] = onLong ? [88, 16] : [16, 88];
      box(x, y, ww, hh, w.from > wave ? '#3f93d1' : '#c4b290');
      if (w.shut > 0) box(x, y, ww, hh, '#3f93d1');
      if (w.shut > 1) box(x - 3, y - 3, ww + 6, hh + 6, '#f5b22e', 5);
      if (w.shut > 1) box(x + 3, y + 3, ww - 6, hh - 6, '#3f93d1', 3);
    }

    for (const s of this.slots) {
      const [x, y] = this.xy(s.at);
      if (s.on) {
        p.dot(x, y, REACH, 'rgb(255 255 255 / .22)');
        const pull = 1 - ((clock * 0.5) % 1);
        p.alpha(pull, () => p.ring(x, y, 24 + pull * (REACH - 24), '#fff', 5));
        p.box(x - 26, y - 26, 52, 52, '#fbf8f2', 13);
        p.dot(x, y, 19, '#0f5c55');
        p.at(x, y, () => p.line('M0 0V-13M0 0L11 7M0 0L-11 7', '#a9d6c8', 6), clock * 5);
      } else {
        p.c.setLineDash([9, 8]);
        p.ring(x, y, 33, this.coins >= FILTER ? '#0f5c55' : '#7d7466', 4);
        p.c.setLineDash([]);
        p.box(x - 13, y - 20, 26, 26, '#fbf8f2', 7);
        p.dot(x, y - 7, 8, '#0f5c55');
        this.price(p, [s.at[0] + (this.wide ? 0 : 22), s.at[1] + (this.wide ? 22 : 0)], FILTER);
      }
    }
    if (this.incense !== 0)
      spot(INCENSE, () => {
        p.dot(0, 0, 21, '#8d4f26');
        p.dot(0, 0, 13, YELLOW);
        if (this.incense < 0) return;
        for (let i = 0; i < 3; i++) {
          const f = (clock * 0.6 + i / 3) % 1;
          p.alpha(1 - f, () => p.dot(f * 20, -f * 56, 6 + f * 13, '#6b5c50'));
        }
        p.ring(0, 0, 30 + Math.sin(clock * 7) * 4, '#a82a12', 5);
      });

    for (const m of this.motes) {
      const [x, y] = this.xy(m.at);
      p.at(
        x,
        y,
        () => {
          const c = m.big ? '#7a2f16' : '#4a3830';
          p.c.setLineDash([5, 5.7]);
          p.ring(0, 0, 17, c, 13);
          p.c.setLineDash([]);
          p.dot(0, 0, 17, c);
          p.dot(-6, -3, 4.6, '#fff');
          p.dot(7, -3, 4.6, '#fff');
          p.dot(-5, -2, 2, '#1d1b18');
          p.dot(8, -2, 2, '#1d1b18');
          p.line('M-5 8Q1 4 7 8', '#fff', 2.6);
        },
        Math.sin(clock * 4 + x * 0.05) * 0.14,
        m.big ? 1.35 : 0.95,
      );
    }
    for (const w of this.wipes) {
      const [x, y] = this.xy(w.at);
      p.alpha(1 - w.age / 0.35, () => p.ring(x, y, 14 + w.age * 100, '#fff', 8));
    }
    for (const w of this.ways)
      if (w.from <= wave && w.shut < 2) this.price(p, this.tag(w), SHUT[w.shut] as number, w.shut ? 'อุดช่อง ' : 'ปิด ');
    if (this.t < 5 && this.motes[0] && this.level === 0) {
      const [x, y] = this.xy(this.motes[0].at);
      p.at(x, y - 34 - Math.abs(Math.sin(clock * 5)) * 8, () => p.area([-13, -18, 13, -18, 0, 0], '#c8321b'));
    }
    const rest = clamp(this.t % (WAVE + BREAK) > WAVE ? 1 : 0);
    if (rest && !this.end && this.t < this.rule.waves * (WAVE + BREAK) - BREAK)
      p.text(`ระลอก ${wave + 2} กำลังมา`, v.x + v.w / 2, this.wide ? 236 : 300, 34, '#1d1b18');
  }
  /** Where an opening's price is written: just inside it. */
  private tag(w: Way): P {
    const [a, b] = w.path[1] as P;
    if (b < 60) return [a, 34];
    if (b > 400) return [a, 426];
    return [566, b];
  }
}
