import type { Pen } from './pen';
import { kneeler, person, YELLOW } from './people';
import { clamp, type Hud, type Lesson, type Rect, Sim, type View } from './sim';

/** 0 duck, 1 cover, 2 hold on, 3 a wrong idea to let pass. */
type Kind = 0 | 1 | 2 | 3;
interface Note {
  t: number;
  kind: Kind;
  /** How long to hold. */
  len: number;
  text: string;
  state: 'open' | 'held' | 'hit' | 'missed';
}

const WORDS = ['หมอบ', 'ป้อง', 'เกาะ'] as const;
const IDS = ['duck', 'cover', 'hold'] as const;
const WRONG = ['วิ่งออก', 'ขึ้นลิฟต์', 'ยืนริมกระจก'];
const COLORS = [
  ['#9fe0d0', '#1d1b18'],
  ['#f08a4b', '#1d1b18'],
  ['#f5b22e', '#1d1b18'],
] as const;
/** Seconds per beat, rounds, and how far off the beat still counts. */
const LEVELS = [
  { beat: 0.86, rounds: 7, near: 0.28 },
  { beat: 0.7, rounds: 9, near: 0.24 },
  { beat: 0.58, rounds: 11, near: 0.21 },
];
const PERFECT = 0.1;
const FLOOR = 330;
const LANE = 366;
const HIT = -118;

function chart(level: number) {
  const { beat, rounds } = LEVELS[level] as (typeof LEVELS)[0];
  const notes: Note[] = [];
  let at = 3.4;
  const put = (
    kind: Kind,
    beats: number,
    len = 0,
    text: string = kind === 2 ? 'เกาะ กดค้าง' : (WORDS[kind as 0] ?? ''),
  ) => {
    notes.push({ t: at, kind, len: len * beat, text, state: 'open' });
    at += beats * beat;
  };
  for (let r = 0; r < rounds; r++) {
    put(0, 1);
    put(1, 1);
    // From the second level on, things keep falling, and wrong ideas come between the shakes.
    if (level > 0 && r % 2) put(1, 1);
    if (r % 3 === 2) {
      put(2, 2.2, 1.4);
      put(1, 1);
      put(2, 3, 2);
    } else put(2, level ? 3.2 : 3.6, 2.2);
    if (level > 0 && r % 2 === 0 && r < rounds - 1) put(3, 1.6, 0, WRONG[(r / 2) % 3]);
  }
  return { notes, end: at };
}

export class Beat extends Sim {
  song = chart(this.level);
  safety = 100;
  combo = 0;
  best = 0;
  down = false;
  cover = 0;
  pushed = [0, 0, 0];
  dust: { x: number; y: number; v: number; r: number }[] = [];
  beats = 0;

  safe(): Rect {
    // Upright, the wall above gets taller, so the notes are near the thumbs.
    return this.wide ? { x: -225, y: 0, w: 450, h: 480 } : { x: -225, y: -120, w: 450, h: 600 };
  }
  hud(): Hud {
    return {
      note: this.combo > 1 ? `ตรงจังหวะติดกัน ×${this.combo}` : 'กดให้ตรงกรอบแดง',
      bar: { name: 'ความปลอดภัย', value: `${Math.round(this.safety)}`, fill: this.safety / 100, color: '#7fc9a4' },
    };
  }
  teach(): Lesson[] {
    // One round of the three.
    this.song.notes.splice(3);
    const [duck, cover, hold] = this.song.notes as [Note, Note, Note];
    this.t = duck.t - 2;
    this.beats = Math.floor(this.t / this.rule.beat);
    return [
      { id: 'duck', text: 'ป้ายหมอบถึงกรอบแดงแล้ว กดหมอบ', when: () => this.t >= duck.t },
      { id: 'cover', text: 'ต่อไปกดป้อง กันของหล่นใส่หัว', when: () => this.t >= cover.t },
      {
        id: 'hold',
        text: 'กดเกาะค้างไว้ จนแถบยาววิ่งผ่านไปหมด',
        when: () => this.t >= hold.t,
        hold: () => hold.state !== 'held',
      },
    ];
  }
  buttons() {
    return WORDS.map((label, i) => ({
      id: IDS[i] as string,
      label,
      keys: [
        ['1', 'ArrowLeft'],
        ['2', 'ArrowDown'],
        ['3', 'ArrowRight'],
      ][i] as string[],
      cls: ['bg-[#9fe0d0] text-ink', 'bg-[#f08a4b] text-ink', 'bg-[#f5b22e] text-ink'][i] as string,
    }));
  }
  get rule() {
    return LEVELS[this.level] as (typeof LEVELS)[0];
  }
  /** How hard the room shakes, 0 to 1. */
  get quake() {
    const n = this.song.notes.find((x) => x.t + x.len + 0.5 > this.t);
    return n && n.kind < 3 ? clamp(1.2 - Math.abs(n.t - this.t) * 0.7, 0.15, 1) : 0.12;
  }

  private miss(n: Note, text: string) {
    n.state = 'missed';
    this.combo = 0;
    this.safety -= this.level ? 11 : 9;
    this.sound('bad');
    this.pop(text, 20, 180, true);
  }
  private hit(points: number, text: string) {
    this.combo++;
    this.best = Math.max(this.best, this.combo);
    this.safety = Math.min(100, this.safety + 3);
    this.add(text, points + Math.min(this.combo, 10) * 3);
    this.pop(text, 40, 170);
  }

  press(id: string) {
    const kind = IDS.indexOf(id as (typeof IDS)[number]);
    if (kind < 0) return;
    this.pushed[kind] = this.clock;
    const near = this.song.notes.filter((n) => n.state === 'open' && Math.abs(n.t - this.t) < this.rule.near);
    const n = near.find((x) => x.kind === kind) ?? near[0];
    if (!n) {
      this.sound('tap');
      return;
    }
    if (n.kind === 3) return this.miss(n, `อย่าเพิ่ง${n.text}`);
    if (n.kind !== kind) return this.miss(n, `ต้อง${n.text}`);
    const great = Math.abs(n.t - this.t) < PERFECT;
    this.down = true;
    if (kind === 1) this.cover = this.t + 0.7;
    this.sound(great ? 'great' : 'good');
    this.hit(great ? 60 : 40, great ? 'ตรงเป๊ะ' : 'ตรงจังหวะ');
    n.state = kind === 2 ? 'held' : 'hit';
  }
  release(id: string) {
    if (id !== 'hold') return;
    const n = this.song.notes.find((x) => x.state === 'held');
    if (!n) return;
    if (this.t < n.t + n.len - 0.3) this.miss(n, 'ปล่อยเร็วไป ยังไหวอยู่');
    else this.held(n);
  }
  private held(n: Note) {
    n.state = 'hit';
    this.add('เกาะไว้จนหยุดไหว', 60);
    this.pop('เกาะแน่น +60', 40, 170);
    this.sound('good');
  }

  protected update(dt: number) {
    const { t } = this;
    const beat = Math.floor(t / this.rule.beat);
    if (beat > this.beats) {
      this.beats = beat;
      this.sound('beat');
    }
    for (const n of this.song.notes) {
      if (n.state === 'held' && t > n.t + n.len) this.held(n);
      if (n.state !== 'open' || t < n.t + this.rule.near) continue;
      if (n.kind === 3) {
        n.state = 'hit';
        this.add('ไม่หลงทำตามทางเสี่ยง', 50);
        this.pop(`ไม่${n.text} ดีแล้ว +50`, 20, 180);
      } else this.miss(n, ['หมอบไม่ทัน', 'ของหล่นใส่', 'เกาะไม่ทัน'][n.kind] as string);
    }
    // Stand up again in the lull before the next round.
    const next = this.song.notes.find((n) => n.state === 'open');
    if (next?.kind === 0 && next.t - t > 0.5 && !this.song.notes.some((n) => n.state === 'held')) this.down = false;
    if (Math.random() < dt * 9 * this.quake)
      this.dust.push({ x: Math.random() * 900 - 450, y: -20, v: 90, r: 2 + Math.random() * 5 });
    for (const d of this.dust) {
      d.v += 420 * dt;
      d.y += d.v * dt;
    }
    this.dust = this.dust.filter((d) => d.y < FLOOR);

    if (this.safety <= 0) {
      this.finish(
        false,
        'เจ็บตัวซะแล้ว',
        'ตอนไหวอย่าวิ่ง คนส่วนใหญ่เจ็บเพราะล้มและของหล่นใส่ หมอบลงตรงนั้น ป้องหัวและคอ แล้วเกาะที่กำบังไว้',
      );
      return;
    }
    if (t < this.song.end + 0.4) return;
    this.add('ความปลอดภัยที่เหลือ', Math.round(this.safety) * 4);
    this.question(
      'หยุดไหวแล้ว จะออกจากตึกทางไหน',
      'บันได',
      'ลิฟต์',
      'ไฟอาจดับหรือมีอาฟเตอร์ช็อก ลิฟต์อาจค้างโดยมีคุณอยู่ข้างใน ใส่รองเท้ากันกระจกบาด แล้วเดินลงบันได',
      300,
      () => this.finish(true, 'ปลอดภัย หยุดไหวแล้ว', 'หมอบ ป้อง เกาะ ใช้ได้ทุกที่ ถ้าไม่มีโต๊ะ ให้หมอบชิดผนังด้านในแล้วใช้แขนป้องหัวและคอ'),
    );
  }

  protected paint(p: Pen, v: View) {
    const { clock, t } = this;
    const q = this.end || this.ask ? 0 : this.quake;
    const a = v.calm ? 0 : q * 5;
    const right = v.x + v.w;
    p.box(v.x, v.y, v.w, v.h, '#7d60ab');
    p.at(Math.sin(clock * 41) * a, Math.cos(clock * 33) * a * 0.5, () => {
      p.box(v.x - 10, FLOOR - 44, v.w + 20, v.y + v.h - FLOOR + 60, '#432a66');
      p.box(v.x - 10, FLOOR - 52, v.w + 20, 10, '#5c4189');
      // The far ends of the room, on wide screens.
      for (const side of [-1, 1]) {
        p.at(side * 410, FLOOR - 44, () => {
          p.box(-75, -220, 150, 220, '#2c1a46');
          for (let i = 0; i < 3; i++) {
            p.box(-66, -212 + i * 72, 132, 62, '#5c4189');
            for (let j = 0; j < 6; j++)
              p.at(
                -56 + j * 21,
                -150 + i * 72,
                () =>
                  p.box(
                    0,
                    -52 + ((j * 7) % 13),
                    16,
                    52 - ((j * 7) % 13),
                    ['#fbf8f2', '#f08a4b', '#8dc1b8', '#f5b22e'][(i + j) % 4] as string,
                  ),
                Math.sin(clock * 12 + j) * q * 0.06,
              );
          }
        });
      }
      p.at(150, 24, () => {
        p.box(0, 0, 130, 124, '#432a66');
        p.box(7, 7, 116, 110, '#f8c99b');
        p.at(
          65,
          117,
          () => p.fill('M-52 0V-46H-30V0Z M-24 0V-74H2V0Z M8 0V-40H30V0Z M36 0V-60H54V0Z', '#c07a86'),
          Math.sin(clock * 5) * q * 0.04,
        );
        p.box(61, 0, 8, 124, '#432a66');
      });
      p.at(
        -170,
        40,
        () => {
          p.line('M0 0L-24 20M0 0L24 20', '#432a66', 3);
          p.box(-42, 20, 84, 62, '#fbf8f2');
          p.fill('M-34 74L-10 42L6 62L18 50L34 74Z', '#0f5c55');
        },
        Math.sin(clock * 6) * q * 0.1,
      );
      p.at(
        0,
        v.y,
        () => {
          const y = 46 - v.y;
          p.poly([0, 0, 0, y], '#2c1a46', 5);
          p.at(0, y, () => {
            p.fill('M-38 30Q-32 2 0 0Q32 2 38 30Z', '#f08a4b');
            p.fill('M-18 30A18 13 0 0 0 18 30Z', '#ffe7b0');
          });
        },
        v.calm ? 0 : Math.sin(clock * 4.4) * (0.04 + q * 0.16),
      );

      p.box(-124, 208, 16, FLOOR - 208, '#b4552a');
      p.box(88, 208, 16, FLOOR - 208, '#b4552a');
      const holding = this.song.notes.some((n) => n.state === 'held');
      if (this.down) p.at(-10, FLOOR - 2, () => kneeler(p, YELLOW, t < this.cover || holding, holding), 0, 1.04);
      else
        p.at(-172, FLOOR + 4, () =>
          person(p, YELLOW, { arms: this.end?.won ? 'up' : 'swing', step: Math.sin(clock * 9) * q, stride: 0.2 }),
        );
      p.box(-146, 190, 272, 22, '#f08a4b', 4);
      p.box(-146, 206, 272, 7, '#b4552a', 3);
      p.box(-70, 124, 92, 58, '#2c1a46', 4);
      p.box(-63, 131, 78, 44, '#8dc1b8');
      p.box(-84, 183, 120, 7, '#fbf8f2');

      // Something falls on the table for every "cover".
      for (const n of this.song.notes) {
        if (n.kind !== 1) continue;
        const d = t - n.t + 0.42;
        if (d < 0 || d > 1.1) continue;
        const fall = d / 0.42;
        const y = d < 0.42 ? -60 + 240 * fall * fall : 180 + (d - 0.42) ** 2 * 900 - (d - 0.42) * 300;
        p.at(
          60 + (d > 0.42 ? (d - 0.42) * 190 : 0),
          y,
          () => p.box(-13, -17, 26, 34, n.t % 2 > 1 ? '#8dc1b8' : '#f5b22e', 3),
          d * 7,
        );
      }
      for (const d of this.dust) p.dot(d.x, d.y, d.r, '#c9b3e6');
    });

    // The seismograph: the line that brings the notes.
    const speed = 190;
    p.box(v.x, LANE - 8, v.w, 118, '#2c1a46');
    p.box(v.x, LANE, v.w, 100, '#fbf8f2');
    const wave: number[] = [];
    for (let x = v.x; x <= right + 6; x += 6) {
      const time = t + (x - HIT) / speed;
      const strong = this.song.notes.some((n) => n.kind < 3 && time > n.t - 0.25 && time < n.t + n.len + 0.25);
      const i = Math.round(time * 32);
      wave.push(x, LANE + 50 + Math.sin(i * 2.4) * Math.cos(i * 0.7) * (strong ? 44 : 5));
    }
    p.poly(wave, '#b9a5d8', 3);
    for (const n of this.song.notes) {
      const x = HIT + (n.t - t) * speed;
      const w = Math.max(82, n.len * speed + 40);
      if (x > right + 60 || x + w < v.x - 60 || n.state === 'hit') continue;
      const [bg, fg] = COLORS[n.kind as 0] ?? ['#d8d2c8', '#5a534a'];
      const wide = n.kind === 3 ? 128 : w;
      p.alpha(n.state === 'missed' ? 0.25 : 1, () => {
        p.box(x - 41, LANE + 18, wide, 64, bg, 14);
        if (n.state === 'held') p.box(x - 41, LANE + 18, clamp(t - n.t, 0, n.len) * speed + 41, 64, '#fff3cf', 14);
        p.text(
          n.text,
          x - 41 + (n.kind === 2 ? 18 + p.width(n.text, 25) / 2 : wide / 2),
          LANE + 58,
          n.kind === 3 ? 20 : 25,
          fg,
        );
        if (n.kind === 3) p.poly([x - 30, LANE + 74, x + 76, LANE + 26], '#c8321b', 5);
      });
    }
    const beat = 1 - ((t / this.rule.beat) % 1);
    const grow = 48 + beat * 5;
    p.c.strokeStyle = '#c8321b';
    p.c.lineWidth = 6;
    p.c.beginPath();
    p.c.roundRect(HIT - grow, LANE + 50 - grow * 0.86, grow * 2, grow * 1.72, 18);
    p.c.stroke();

    if (t < 3 && !this.end && t > 0) p.text(`${Math.ceil(3 - t)}`, 0, 160, 90, '#fff');
  }
}
