import type { Pen } from './pen';
import { crawler, person, YELLOW } from './people';
import { type Btn, clamp, type Hud, type Lesson, type Rect, Sim, type View } from './sim';

interface Door {
  kind: 'door';
  x: number;
  hot: boolean;
  touched: boolean;
  state: 'shut' | 'open' | 'closed' | 'left';
}
/** A question on the way. */
interface Stop {
  kind: 'lift' | 'full';
  x: number;
  done: boolean;
}
interface Friend {
  x: number;
  with: boolean;
}

const FLOOR = 400;
const WALK = 178;
const CRAWL = 92;
const LENGTH = [4000, 5400, 6900];
/** How high the smoke hangs where the air is clear, and how low it comes elsewhere. */
const CLEAR = 205;
const LOW = 296;

export class Smoke extends Sim {
  x = 0;
  low = false;
  held = false;
  air = 100;
  step_ = 0;
  /** Seconds left of going round through a side room. */
  aside = 0;
  doors: Door[] = [];
  stops: Stop[] = [];
  friends: Friend[] = [];
  /** Stretches where the smoke comes down: from, to. */
  dips: [number, number][] = [];
  coughing = false;
  length = LENGTH[this.level] as number;

  constructor(level: number, random: () => number = Math.random) {
    super(level, random);
    const gap = 660 - level * 40;
    let i = 0;
    for (let x = 720; x < this.length - 300; x += gap, i++) {
      if (i % 3 === 2) this.stops.push({ kind: i > 4 ? 'full' : 'lift', x, done: i > 5 });
      else
        this.doors.push({
          kind: 'door',
          x,
          hot: level === 0 ? i % 3 === 1 : random() < 0.5,
          touched: false,
          state: 'shut',
        });
    }
    this.stops = this.stops.filter((s) => !s.done);
    for (let x = 240; x < this.length - 260; ) {
      const w = 150 + random() * (110 + level * 50);
      this.dips.push([x, x + w]);
      x += w + 210 - level * 25 + random() * 120;
    }
    for (let x = 520; x < this.length - 400; x += 900 - level * 60)
      this.friends.push({ x: x + random() * 90, with: false });
  }

  safe(): Rect {
    return this.wide ? { x: this.x - 130, y: 0, w: 430, h: 450 } : { x: this.x - 106, y: -120, w: 384, h: 560 };
  }
  hud(): Hud {
    const n = this.friends.filter((f) => f.with).length;
    return {
      note: this.coughing ? 'ก้มต่ำ กดค้างไว้' : n ? `พามาด้วย ${n} คน` : 'ควันต่ำ กดค้างเพื่อคลาน',
      bar: {
        name: 'อากาศ',
        value: `${Math.max(0, Math.round(this.air))}`,
        fill: this.air / 100,
        color: this.air < 35 ? '#e0563b' : '#6fc3ae',
      },
    };
  }
  teach(): Lesson[] {
    this.dips = [[330, 480]];
    this.doors = [{ kind: 'door', x: 800, hot: false, touched: false, state: 'shut' }];
    this.stops = [];
    this.friends = [];
    return [
      {
        id: 'crawl',
        text: 'ควันต่ำลงแล้ว กดปุ่มค้างไว้เพื่อคลาน จนพ้นควัน',
        anywhere: true,
        when: () => this.x > 290,
        hold: () => this.x > 500,
      },
      {
        id: 'door',
        text: 'ถึงประตู แตะดูก่อนเปิด ถ้าร้อนแปลว่าไฟอยู่อีกฝั่ง',
        when: () => this.x > 660,
      },
      { id: 'door', text: 'ผ่านมาแล้ว ปิดประตู กันควันตามมา', when: () => this.x > 850 },
    ];
  }
  /** The door ahead that can still be touched. */
  private get ahead() {
    return this.doors.find((d) => d.state === 'shut' && !d.touched && d.x - this.x > 0 && d.x - this.x < 270);
  }
  /** The door just passed that can still be closed. */
  private get behind() {
    return this.doors.find((d) => d.state === 'open' && this.x - d.x > 24 && this.x - d.x < 290);
  }
  buttons(): Btn[] {
    const main: Btn = {
      id: 'crawl',
      label: 'กดค้างเพื่อคลาน',
      keys: ['ArrowDown', ' '],
      cls: this.low ? 'bg-[#e5a01f] text-ink' : 'bg-[#f5b22e] text-ink',
    };
    const label = this.ahead ? 'แตะประตูก่อน' : this.behind ? 'ปิดประตู' : '';
    return [
      main,
      {
        id: 'door',
        label: label || 'ประตู',
        keys: ['ArrowRight', 'Enter'],
        cls: label ? 'bg-white text-ink' : 'bg-white/20 text-white/60',
      },
    ];
  }
  press(id: string) {
    if (id === 'crawl') this.held = true;
    if (id !== 'door') return;
    const { ahead, behind } = this;
    if (ahead) {
      ahead.touched = true;
      this.add('แตะประตูก่อนเปิด', 120);
      this.sound('good');
      this.pop(ahead.hot ? 'ร้อน! ไปทางอื่น' : 'ไม่ร้อน เปิดได้', ahead.x - 20, 250, ahead.hot);
    } else if (behind) {
      behind.state = 'closed';
      this.add('ปิดประตูกันควัน', 120);
      this.sound('great');
      this.pop('ปิดประตู ควันตามไม่ทัน', this.x + 60, 250);
      // Less smoke gets through: the next low stretch clears.
      const next = this.dips.findIndex(([from]) => from > this.x - 40);
      if (next >= 0) this.dips.splice(next, 1);
    }
  }
  release(id: string) {
    if (id === 'crawl' || id === 'screen') this.held = false;
  }
  tap() {
    this.held = true;
  }

  /** How low the smoke hangs at `x`. */
  smoke(x: number) {
    let dip = 0;
    for (const [from, to] of this.dips) dip = Math.max(dip, clamp((x - from) / 50 + 0.5) * clamp((to - x) / 50 + 0.5));
    return CLEAR + (LOW - CLEAR) * dip + Math.sin(x / 34 + this.clock * 1.6) * 4;
  }

  protected update(dt: number) {
    this.low = this.held;
    if (this.aside > 0) {
      this.aside -= dt;
      this.x += dt * 130;
      return;
    }
    const head = FLOOR - (this.low ? 84 : 148);
    const inSmoke = this.smoke(this.x + (this.low ? 40 : 0)) > head + 8;
    if (inSmoke && !this.coughing) {
      this.sound('bad');
      this.pop('แค่กๆ ควัน!', this.x, 235, true);
    }
    this.coughing = inSmoke;
    this.air -= dt * (inSmoke ? 20 + this.level * 6 : 0.6);
    const was = this.x;
    this.x += dt * (this.low ? CRAWL : WALK) * (inSmoke ? 0.7 : 1);
    this.step_ += (this.x - was) * (this.low ? 0.1 : 0.055);

    for (const f of this.friends) {
      if (f.with || Math.abs(f.x - this.x) > 26) continue;
      f.with = true;
      this.add('ปลุกเพื่อนบ้านให้ออกมาด้วย', 150);
      this.sound('great');
      this.pop('ไปด้วยกัน +150', f.x, 250);
    }
    for (const d of this.doors) {
      if (d.state !== 'shut' || d.x - this.x > 46) continue;
      if (!d.hot) {
        d.state = 'open';
        if (!d.touched) this.pop('เสี่ยงไป แตะก่อนทุกครั้ง', d.x, 250, true);
      } else if (d.touched) {
        d.state = 'left';
        this.aside = 1.15;
      } else {
        d.state = 'left';
        this.aside = 1.15;
        this.air -= 24;
        this.sound('bad');
        this.pop('ไฟอยู่หลังประตู!', d.x, 250, true);
      }
    }
    const stop = this.stops.find((s) => !s.done && s.x < this.x);
    if (stop) {
      stop.done = true;
      if (stop.kind === 'lift')
        this.question(
          'ข้างหน้ามีลิฟต์กับบันไดหนีไฟ ไปทางไหน',
          'บันไดหนีไฟ',
          'ลิฟต์ เร็วกว่า',
          'ตอนไฟไหม้ไฟฟ้าอาจดับ ลิฟต์จะค้าง และช่องลิฟต์ดูดควันขึ้นมา',
          200,
        );
      else
        this.question(
          'ควันเต็มทางเดินจนมองไม่เห็นพื้น ทำอย่างไร',
          'เข้าห้อง ปิดประตู โทร 199',
          'กลั้นหายใจวิ่งฝ่าไป',
          'ปิดประตู ใช้ผ้าชุบน้ำอุดช่องใต้ประตู แล้วไปให้คนเห็นที่หน้าต่าง ควันทำให้หมดสติได้ในไม่กี่อึดใจ',
          200,
          () => {
            this.air = Math.min(100, this.air + 15);
            this.pop('ควันจางแล้ว ไปต่อ', this.x, 250);
          },
        );
    }
    if (this.air <= 0) {
      this.finish(false, 'อากาศหมดแล้ว', 'ควันลอยขึ้นข้างบน อากาศที่หายใจได้อยู่ใกล้พื้น เห็นควันต่ำเมื่อไรให้ก้มหรือคลานทันที');
      return;
    }
    if (this.x < this.length) return;
    this.add('อากาศที่เหลือ', Math.round(this.air) * 8);
    const spare = Math.round((this.length / 92 - this.t) * 10);
    if (spare > 0) this.add('ออกได้เร็ว', spare);
    this.question(
      'ออกมานอกตึกแล้ว เพิ่งนึกได้ว่าลืมมือถือ',
      'ไม่กลับเข้าไป โทร 199',
      'รีบเข้าไปเอา',
      'ไฟลามเร็วกว่าที่คิดมาก ยืมโทรศัพท์คนอื่นโทร 199 แล้วบอกเจ้าหน้าที่ว่ายังมีใครอยู่ข้างใน',
      200,
      () => this.finish(true, 'ออกมาได้แล้ว', 'คืนนี้ลองเดินหาบันไดหนีไฟที่ใกล้บ้านหรือห้องคุณที่สุด แล้วนับว่าต้องผ่านกี่ประตู'),
    );
  }

  protected paint(p: Pen, v: View) {
    const { clock } = this;
    const right = v.x + v.w;
    p.box(v.x, v.y, v.w, v.h, '#b9501f');
    p.box(v.x, FLOOR - 88, v.w, 88, '#8f3a17');
    p.box(v.x, FLOOR - 91, v.w, 5, '#e08a45');
    p.box(v.x, FLOOR, v.w, v.y + v.h - FLOOR, '#3a160b');
    p.box(v.x, FLOOR - 2, v.w, 5, '#e08a45');

    // Rooms along the corridor, every one with a number.
    for (let i = Math.floor(v.x / 330); i * 330 < right; i++)
      p.at(i * 330 + 90, FLOOR, () => {
        p.box(-52, -226, 104, 226, '#a34318');
        p.box(-44, -218, 88, 218, '#93390f');
        p.box(-30, -104, 60, 82, '#85330d');
        p.dot(32, -108, 6, '#ffd98a');
        p.box(86, -124, 34, 52, '#f1dcc0', 3);
        p.box(95, -112, 16, 28, '#c8321b', 4);
      });

    // The fire behind.
    for (let i = 0; i < 4; i++)
      p.at(
        -210 + i * 34,
        FLOOR,
        () => {
          p.fill('M0 0C-60 -50 -40 -130 6 -210C14 -150 70 -120 60 -46Q50 0 0 0Z', '#f2611f');
          p.fill('M4 0C-28 -28 -18 -76 8 -118C14 -82 42 -66 36 -24Q30 0 4 0Z', '#ffc94d');
        },
        Math.sin(clock * 7 + i) * 0.06,
        0.9 - i * 0.12,
        1 - i * 0.14 + Math.sin(clock * 11 + i * 2) * 0.06,
      );

    for (const s of this.stops) {
      if (s.x < v.x - 300 || s.x > right) continue;
      if (s.kind === 'lift')
        p.at(s.x + 130, FLOOR, () => {
          p.box(-58, -210, 116, 210, '#34404a');
          p.box(-48, -200, 46, 200, '#9aa7b0');
          p.box(2, -200, 46, 200, '#9aa7b0');
          p.box(64, -120, 16, 30, '#f1dcc0', 4);
        });
    }
    const sign = (x: number) =>
      p.at(x, FLOOR - 132, () => {
        p.box(-58, -24, 116, 48, '#0f7a4f', 6);
        p.dot(-30, -12, 4.5, '#fff');
        p.line('M-33 -4L-38 7M-33 -4L-24 1M-33 -4L-43 1M-38 7L-29 11L-32 18M-38 7L-44 14H-50', '#fff', 5);
        p.at(Math.sin(clock * 5) * 4, 0, () => p.line('M-6 0H38M26 -12L39 0L26 12', '#fff', 7));
      });
    for (let x = 470; x < this.length; x += 990) sign(x);

    // The way out.
    p.at(this.length + 120, FLOOR, () => {
      p.box(-70, -250, 150, 250, '#0f7a4f');
      p.box(-56, -236, 122, 236, '#cfeee0');
      p.text('ทางหนีไฟ', 5, -190, 24, '#0a4a30');
    });

    for (const f of this.friends)
      if (!f.with) p.at(f.x, FLOOR, () => person(p, '#8dc1b8', { arms: 'up', stride: 0 }), 0, 0.82);
    for (const d of this.doors) {
      if (d.x < v.x - 100 || d.x > right + 100) continue;
      p.at(d.x, 0, () => {
        p.box(-11, v.y, 22, FLOOR - 236 - v.y, '#3a160b');
        if (d.hot) {
          // Light and heat get through the gaps.
          const glow = d.touched ? 0.9 : 0.3;
          p.alpha(glow * (0.75 + Math.sin(clock * 6) * 0.25), () => {
            p.box(8, FLOOR - 236, 34, 236, '#ff9a2e', 12);
            p.box(-40, FLOOR - 7, 70, 10, '#ffc94d', 5);
          });
        }
        if (d.state === 'open') p.area([-8, FLOOR - 236, 54, FLOOR - 220, 54, FLOOR + 10, -8, FLOOR], '#d9a066');
        else {
          p.box(-11, FLOOR - 236, 22, 236, d.hot && d.touched ? '#c8321b' : '#d9a066', 3);
          p.dot(-12, FLOOR - 108, 7, '#ffd98a');
        }
        if (d === this.ahead) p.at(-6, FLOOR - 108, () => p.ring(0, 0, 22 + Math.sin(clock * 8) * 5, '#fff', 5));
      });
    }

    const fade = this.aside > 0 ? Math.abs(this.aside - 0.57) * 1.7 : 1;
    p.alpha(clamp(fade), () => {
      this.friends
        .filter((f) => f.with)
        .forEach((_, i) => {
          p.at(
            this.x - 74 - i * 52,
            FLOOR,
            () =>
              this.low
                ? crawler(p, '#8dc1b8', this.step_ + i)
                : person(p, '#8dc1b8', { step: this.step_ + i, stride: 0.5 }),
            0,
            0.8,
          );
        });
      p.at(this.x, FLOOR, () =>
        this.low
          ? crawler(p, YELLOW, this.step_)
          : person(p, YELLOW, {
              step: this.step_,
              stride: this.end ? 0 : 0.55,
              arms: this.end?.won ? 'up' : 'swing',
              lean: this.coughing ? 0.2 : 0,
            }),
      );
    });

    for (const [color, lift] of [
      ['rgb(74 42 31 / .72)', 13],
      ['#1c1210', -8],
    ] as const) {
      const pts = [v.x - 10, v.y - 10];
      for (let x = v.x - 10; x <= right + 16; x += 13) {
        const puff = Math.abs(Math.sin((x + clock * (lift > 0 ? 26 : -18)) / 44)) * 15;
        pts.push(x, this.smoke(x) + lift - 8 + puff * 0.8);
      }
      pts.push(right + 16, v.y - 10);
      p.area(pts, color);
    }
    this.plan(p, v);
  }

  /** A plan of the way out, drawn on the smoke. */
  private plan(p: Pen, v: View) {
    const w = Math.min(330, v.w - 40);
    const x = v.x + (v.w - w) / 2;
    const y = this.wide ? 22 : -86;
    const at = (d: number) => x + 14 + clamp(d / this.length) * (w - 62);
    p.box(x, y, w, 76, '#f1dcc0', 8);
    p.box(x + 4, y + 4, w - 8, 68, '#3a2a25', 5);
    p.box(x + 4, y + 4, clamp(at(this.x - 520) - x, 12, w), 68, '#f2611f', 5);
    p.box(x + 4, y + 26, w - 8, 24, '#6b5348');
    p.box(x + w - 46, y + 4, 42, 68, '#0f7a4f', 5);
    p.poly([x + w - 36, y + 38, x + w - 15, y + 38, x + w - 24, y + 29], '#fff', 4);
    p.poly([x + w - 15, y + 38, x + w - 24, y + 47], '#fff', 4);
    for (const d of this.doors) {
      const color = d.state === 'closed' ? '#9fe0d0' : d.touched && d.hot ? '#ff5a3c' : '#f1dcc0';
      p.box(at(d.x) - 2, y + 26, d.state === 'open' ? 0 : 5, 24, color);
    }
    for (const f of this.friends) if (!f.with) p.dot(at(f.x), y + 38, 5, '#8dc1b8');
    p.ring(at(this.x), y + 38, 10 + Math.sin(this.clock * 6) * 2, YELLOW, 3);
    p.dot(at(this.x), y + 38, 7, YELLOW);
  }
}
