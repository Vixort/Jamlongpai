import type { Pen } from './pen';
import { person, YELLOW } from './people';
import { type Btn, clamp, type Hud, type Lesson, type Rect, Sim, toward, type View } from './sim';

/** `low` is jumped over, `high` is ducked under, `loot` costs time. */
type Kind = 'low' | 'high' | 'person' | 'loot';
interface Item {
  kind: Kind;
  /** How far along the road. */
  d: number;
  look: number;
  done: boolean;
}

const LEVELS = [
  { speed: 235, gap: 430, length: 8200 },
  { speed: 275, gap: 420, length: 10400 },
  { speed: 310, gap: 420, length: 12600 },
];
const GOAL = 30;
const JUMP = 620;
const GRAVITY = 1560;
const TILT = -0.12;
const SHIRTS = ['#c8321b', '#f4efe6', '#7a4fb0', '#1f6fb2', '#e58f86'];
const LOOT = ['กระเป๋า', 'มือถือ', 'กล้อง'];

function road(level: number, random: () => number) {
  const { gap, length } = LEVELS[level] as (typeof LEVELS)[0];
  const items: Item[] = [];
  let i = 0;
  for (let d = 900; d < length - 300; i++) {
    const r = random();
    const kind: Kind =
      i % 4 === 1 ? 'person' : i % 4 === 3 ? (r < 0.5 ? 'loot' : 'person') : level > 0 && r < 0.36 ? 'high' : 'low';
    items.push({ kind, d, look: Math.floor(random() * 3), done: false });
    d += gap * (0.85 + random() * 0.4) * (kind === 'person' ? 0.75 : 1);
  }
  return items;
}

export class Climb extends Sim {
  rule = LEVELS[this.level] as (typeof LEVELS)[0];
  items = road(this.level, this.random);
  d = 0;
  y = 0;
  vy = 0;
  ducking = false;
  /** How far behind the wave is: 100 is a safe lead, 0 is caught. */
  lead = 100;
  slow = 0;
  step_ = 0;
  friends = 0;
  asked = false;
  /** A jump pressed just before landing still counts. */
  wish = 0;

  safe(): Rect {
    return this.wide ? { x: -190, y: -270, w: 700, h: 360 } : { x: -150, y: -400, w: 500, h: 590 };
  }
  get height() {
    return Math.min(GOAL, Math.floor((this.d / this.rule.length) * GOAL));
  }
  hud(): Hud {
    return {
      note: this.lead < 45 ? 'คลื่นใกล้แล้ว!' : this.friends ? `พามาด้วย ${this.friends} คน` : 'แตะจอเพื่อกระโดด',
      bar: { name: 'ขึ้นที่สูง', value: `${this.height} จาก ${GOAL} ม.`, fill: this.d / this.rule.length, color: '#3f9c6c' },
    };
  }
  teach(): Lesson[] {
    const items: [Kind, number][] = [
      ['low', 480],
      ['person', 900],
      ['loot', 1300],
    ];
    this.items = items.map(([kind, d]) => ({ kind, d, look: 0, done: false }));
    return [
      { id: 'jump', text: 'มีของขวางทาง แตะจอเพื่อกระโดดข้าม', anywhere: true, when: () => this.d > 388 },
      {
        id: '',
        text: 'เจอคนข้างทาง วิ่งผ่านได้เลย เขาจะวิ่งตามขึ้นที่สูงและได้แต้ม',
        at: () => [900 - this.d, -80],
        when: () => this.d > 700,
      },
      {
        id: 'jump',
        text: 'มีกระเป๋าตกอยู่ อย่าเสียเวลาเก็บ กระโดดข้ามไป',
        anywhere: true,
        when: () => this.d > 1208,
      },
    ];
  }
  buttons(): Btn[] {
    const jump = { id: 'jump', label: 'กระโดด', keys: ['ArrowUp', ' '], cls: 'bg-[#f5b22e] text-ink' };
    return this.level
      ? [{ id: 'duck', label: 'กดค้างเพื่อก้ม', keys: ['ArrowDown'], cls: 'bg-surface text-ink' }, jump]
      : [jump];
  }
  press(id: string) {
    if (id === 'jump') {
      this.wish = 0.14;
      this.ducking = false;
    }
    if (id === 'duck') this.ducking = true;
  }
  release(id: string) {
    if (id === 'duck') this.ducking = false;
  }
  tap() {
    this.press('jump');
  }

  private bump(text: string, cost: number) {
    this.lead -= cost * (1 + this.level * 0.35);
    this.slow = 0.55;
    this.sound('bad');
    this.pop(text, 40, -190, true);
  }

  protected update(dt: number) {
    const { rule } = this;
    this.slow = Math.max(0, this.slow - dt);
    const speed = rule.speed * (this.slow ? 0.5 : 1);
    this.d += speed * dt;
    this.step_ += speed * dt * 0.043;
    this.lead = Math.min(100, this.lead + dt * (1.6 - this.level * 0.4));
    this.wish -= dt;
    if (this.wish > 0 && this.y === 0) {
      this.vy = JUMP;
      this.wish = 0;
      this.sound('tap');
    }
    if (this.vy || this.y) {
      this.vy -= GRAVITY * dt;
      this.y = Math.max(0, this.y + this.vy * dt);
      if (!this.y) this.vy = 0;
    }

    for (const i of this.items) {
      const dx = i.d - this.d;
      if (i.done || dx > 34 || dx < -44) continue;
      if (i.kind === 'person') {
        i.done = true;
        this.friends++;
        this.add('ชวนคนขึ้นที่สูง', 120);
        this.sound('great');
        this.pop('มาด้วยกัน! +120', 60, -190);
      } else if (i.kind === 'loot') {
        if (this.y > 34) continue;
        i.done = true;
        this.bump(`เสียเวลาเก็บ${LOOT[i.look]}`, 17);
      } else if (i.kind === 'low' ? this.y < 40 : !this.ducking) {
        i.done = true;
        this.bump(i.kind === 'low' ? 'สะดุด! กระโดดข้าม' : 'ชนหัว! ต้องก้ม', 21);
      }
    }
    // Cleared without a scratch.
    for (const i of this.items)
      if (!i.done && i.d - this.d < -44) {
        i.done = true;
        if (i.kind === 'loot') this.add('ไม่เสียเวลาเก็บของ', 60);
        else this.add('หลบสิ่งกีดขวาง', 50);
        this.sound('good');
      }

    if (this.lead <= 0) {
      this.finish(
        false,
        'คลื่นตามทันแล้ว',
        'คลื่นสึนามิวิ่งเร็วกว่าคน ต้องออกตัวก่อนเห็นคลื่น ทิ้งของไว้แล้วขึ้นที่สูงทันทีที่แผ่นดินไหวแรงหรือน้ำทะเลลดผิดปกติ',
      );
      return;
    }
    if (!this.asked && this.d > rule.length * 0.5) {
      this.asked = true;
      this.question(
        'ถึงทางแยก ป้ายชี้ขึ้นเขา แต่ถนนริมหาดโล่งกว่า',
        'ขึ้นเขาตามป้าย',
        'ไปทางริมหาด',
        'ป้ายหนีคลื่นสีน้ำเงินพาไปที่สูงหรืออาคารที่แข็งแรง ยิ่งห่างทะเลและยิ่งสูงยิ่งปลอดภัย',
        200,
      );
    }
    if (this.d < rule.length) return;
    this.add('ทิ้งห่างคลื่น', Math.round(this.lead) * 5);
    this.question(
      'คลื่นลูกแรกลดลงแล้ว ทำอย่างไรต่อ',
      'รอบนเขาจนมีประกาศ',
      'ลงไปดูบ้าน',
      'สึนามิมาหลายลูก ห่างกันได้เป็นชั่วโมง และลูกหลังอาจสูงกว่าลูกแรก',
      300,
      () => this.finish(true, 'ถึงที่สูงแล้ว', 'ไปเที่ยวทะเลครั้งหน้า มองหาป้ายหนีคลื่นสึนามิสีน้ำเงินตั้งแต่วันแรก'),
    );
  }

  private palm(p: Pen) {
    p.line('M0 6Q22 -120 -8 -236', '#6b3a1b', 16);
    p.at(
      -8,
      -236,
      () => {
        p.fill(
          'M0 0Q-64 -66 -132 -8Q-66 -26 0 0Z M0 0Q-34 -104 -108 -92Q-40 -66 0 0Z M0 0Q30 -112 108 -86Q44 -66 0 0Z M0 0Q70 -58 132 8Q62 -18 0 0Z M0 0Q-62 -8 -84 66Q-34 20 0 0Z M0 0Q58 0 78 72Q32 24 0 0Z',
          '#14543a',
        );
        p.dot(-9, 8, 9, '#6b3a1b');
        p.dot(10, 9, 9, '#8d4f26');
      },
      Math.sin(this.clock * 2) * 0.05,
    );
  }
  private sign(p: Pen) {
    p.line('M0 6V-150', '#fbf8f2', 9);
    p.box(-50, -198, 100, 100, '#1455a0', 8);
    p.fill('M-40 -110Q-34 -152 -10 -148Q-24 -140 -18 -128Q-10 -114 2 -110Z M0 -110L40 -152V-110Z', '#fff');
    p.dot(12, -182, 6, '#fff');
    p.line('M7 -171L2 -155L-9 -148M2 -155L14 -148L12 -137M7 -169L21 -162M7 -169L-7 -166', '#fff', 5);
  }
  private art(p: Pen, i: Item) {
    if (i.kind === 'person') person(p, SHIRTS[(i.look + Math.round(i.d)) % 5] as string, { arms: 'up' });
    else if (i.kind === 'loot') {
      p.at(0, -8 - Math.abs(Math.sin(this.clock * 4)) * 5, () => {
        if (i.look === 0) {
          p.box(-19, -32, 38, 30, '#8d4f26', 6);
          p.line('M-9 -33Q0 -50 9 -33', '#8d4f26', 5);
        } else if (i.look === 1) {
          p.box(-11, -40, 22, 40, '#1d1b18', 4);
          p.box(-8, -35, 16, 28, '#8fd0f0');
        } else {
          p.box(-22, -32, 44, 30, '#34404a', 6);
          p.dot(0, -17, 10, '#8fd0f0');
        }
      });
    } else if (i.kind === 'high') {
      p.line('M-46 0V-178M46 0V-178', '#8d4f26', 9);
      p.box(-60, -176, 120, 70, '#c8321b', 5);
      p.text('ตลาดริมหาด', 0, -134, 19, '#fff');
    } else if (i.look === 0) {
      p.ring(-34, -15, 14, '#1d1b18', 8);
      p.ring(34, -15, 14, '#1d1b18', 8);
      p.fill('M-46 -28Q-34 -46 -12 -38L-6 -20H12L24 -52H34L38 -26Q18 -6 -6 -10Q-34 -12 -46 -28Z', '#c8321b');
      p.line('M-44 -44H-12M18 -56L34 -62', '#1d1b18', 7);
    } else if (i.look === 1) {
      p.box(-30, -36, 60, 34, '#1f6fb2', 5);
      p.box(-34, -46, 68, 13, '#fbf8f2', 5);
    } else {
      p.line('M-36 0L-18 -26H18L36 0M18 -26L38 -52', '#8d4f26', 7);
      p.line('M-20 -28H18L36 -52', '#f08a4b', 9);
    }
  }

  protected paint(p: Pen, v: View) {
    const { clock, d } = this;
    const right = v.x + v.w;
    const foot = v.y + v.h;
    p.box(v.x, v.y, v.w, v.h, '#f9ab7c');
    p.dot(right - 130, this.wide ? -230 : -300, 60, '#ffe3b8');
    const sea = -128;
    p.box(v.x, sea, v.w, foot - sea, '#2b8f93');
    const isle = ((-d * 0.04) % 620) - 100;
    for (let i = -1; i < 4; i++)
      p.at(isle + i * 620, sea, () => {
        p.fill(
          'M-70 0Q-64 -60 -40 -80Q-22 -138 6 -120Q30 -136 44 -70Q64 -46 64 0Z M90 0Q96 -44 116 -56Q142 -84 160 -42Q176 -30 178 0Z',
          '#c4674f',
        );
      });

    p.at(
      0,
      0,
      () => {
        const from = v.x - 120;
        const wide = v.w + 260;
        const each = (gap: number, speed: number, fn: (x: number, i: number) => void) => {
          const first = Math.floor((from + d * speed) / gap);
          for (let i = first; i * gap < from + wide + d * speed; i++) fn(i * gap - d * speed, i);
        };
        const hill: number[] = [from, 600];
        for (let x = from; x <= from + wide; x += 40) hill.push(x, -44 - Math.sin((x + d * 0.5) / 130) * 24);
        hill.push(from + wide, 600);
        p.area(hill, '#2f7a52');
        each(520, 1, (x, i) => p.at(x + 120, -10, () => this.palm(p), -TILT, 0.72 + (Math.abs(i * 7) % 4) * 0.08));
        each(1560, 1, (x) => p.at(x + 420, -10, () => this.sign(p), -TILT, 0.86));
        // The wave. It stays off the left edge while the lead is good.
        const at =
          toward(-120 - this.lead * 1.8, -20, this.end && !this.end.won ? 160 : 0) + Math.sin(clock * 1.7) * 12;
        p.at(
          at,
          60,
          () => {
            p.box(-2400, -300, 2200, 1200, '#0c5d68');
            p.fill(
              'M-210 900V-300C-120 -360 10 -330 60 -250C92 -196 88 -150 62 -120C60 -160 26 -186 -12 -170C-56 -150 -50 -80 0 -20C60 60 110 300 190 900Z',
              '#0c5d68',
            );
            p.fill(
              'M-210 900V-180C-150 -250 -90 -240 -50 -200C-90 -170 -96 -100 -56 -30C0 60 40 400 90 900Z',
              '#17808a',
            );
            for (const [x, y, r] of [
              [58, -126, 17],
              [74, -160, 21],
              [66, -200, 23],
              [40, -240, 25],
              [4, -274, 26],
              [-40, -298, 25],
              [-90, -312, 24],
              [-140, -314, 24],
              [-196, -306, 24],
            ] as const)
              p.dot(x, y + Math.sin(clock * 5 + x) * 4, r, '#fbf8f2');
            for (let i = 0; i < 5; i++) p.dot(60 + i * 24, 110 + i * 100, 24 + Math.sin(clock * 6 + i) * 5, '#fbf8f2');
          },
          -TILT,
        );
        p.box(from, -12, wide, 700, '#14543a');
        p.box(from, -12, wide, 52, '#f3d39b');
        p.box(from, 36, wide, 10, '#c99a56');
        each(260, 1, (x) => p.poly([x, 16, x + 60, 16], '#fff', 6));
        each(170, 1, (x, i) => p.at(x, 90 + (Math.abs(i * 53) % 90), () => p.area([0, 0, 13, -30, 26, 0], '#2f7a52')));
        p.at(
          this.rule.length - d + 170,
          0,
          () => {
            p.line('M0 0V-230', '#fbf8f2', 9);
            p.fill('M4 -228H150L122 -196L150 -164H4Z', '#0f7a4f');
            p.text('จุดรวมพล', 62, -188, 23, '#fff');
          },
          -TILT,
        );
        for (const i of this.items) {
          const x = i.d - d;
          if (x < from || x > from + wide || (i.done && (i.kind === 'person' || i.kind === 'loot'))) continue;
          p.at(x, 6, () => this.art(p, i), -TILT);
          if (this.level === 0 && d < 2400 && (i.kind === 'low' || i.kind === 'loot') && x > 60 && x < 260)
            p.at(x, -96 - Math.abs(Math.sin(clock * 6)) * 8, () => p.area([-13, 0, 13, 0, 0, -18], '#1d1b18'), -TILT);
        }
        for (let i = Math.min(3, this.friends); i > 0; i--)
          p.at(
            -48 * i - 14,
            6,
            () => person(p, SHIRTS[i] as string, { step: this.step_ + i * 1.3, stride: this.end ? 0 : 0.8 }),
            -TILT,
            0.84,
          );
        const duck = this.ducking && !this.y;
        p.at(
          0,
          8 - this.y,
          () =>
            person(p, YELLOW, {
              step: this.y ? 1.2 : this.step_,
              stride: this.end ? 0 : 0.8,
              arms: this.end?.won ? 'up' : 'swing',
              lean: this.slow ? -0.2 : 0.1,
            }),
          -TILT,
          duck ? 1.1 : 1,
          duck ? 0.6 : 1,
        );
      },
      TILT,
    );

    if (this.t > 0 && this.t < 2.6 && !this.end) {
      const size = clamp(v.w * 0.058, 22, 34);
      const w = p.width('น้ำทะเลลดผิดปกติ', size) + size * 1.6;
      const mid = v.x + v.w / 2;
      const y = this.wide ? -262 : -372;
      p.alpha(clamp((2.6 - this.t) * 2), () => {
        p.box(mid - w / 2, y, w, size * 3.3, '#fbf8f2', 14);
        p.text('น้ำทะเลลดผิดปกติ', mid, y + size * 1.3, size, '#1d1b18');
        p.text('ขึ้นที่สูงเดี๋ยวนี้!', mid, y + size * 2.7, size, '#a82a12');
      });
    }
  }
}
