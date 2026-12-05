import type { Pen } from './pen';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The part of the game's world on screen. `s`: screen pixels per world unit. */
export interface View extends Rect {
  s: number;
  wide: boolean;
  /** The player asked their device for less motion. */
  calm: boolean;
}
export interface Row {
  text: string;
  pts: number;
  n: number;
}
export interface Reply {
  right: boolean;
  why: string;
}
export interface Ask {
  q: string;
  options: [string, string];
  pick: (i: number) => Reply;
  after?: () => void;
}
export interface End {
  won: boolean;
  title: string;
  tip: string;
}
export interface Btn {
  id: string;
  label: string;
  /** `KeyboardEvent.key` values. */
  keys: string[];
  /** Tailwind colours. */
  cls: string;
}
export interface Hud {
  note: string;
  bar: { name: string; value: string; fill: number; color: string };
}
/** A thing that can be tapped in the scene, also offered as a button to keyboards and screen readers. */
export interface Spot {
  id: string;
  label: string;
}
/** One thing to do in the practice round. */
export interface Lesson {
  text: string;
  /** The button or spot to press. Empty: there is only something to read. */
  id: string;
  /** Where that spot is, in world units. */
  at?: () => [number, number];
  /** A tap anywhere in the scene counts too. */
  anywhere?: boolean;
  when: () => boolean;
  /** The button must be held until this is true. */
  hold?: () => boolean;
}
export type Sound = 'good' | 'great' | 'bad' | 'tap' | 'beat' | 'win' | 'lose';

interface Pop {
  text: string;
  x: number;
  y: number;
  age: number;
  bad: boolean;
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

/**
 * One round of a game: its rules and its picture. It knows nothing about the page: `Arcade` calls `step` and
 * `draw` on every frame and passes on taps and buttons, so a round can also be played by a script.
 */
export abstract class Sim {
  /** Seconds played. Stops during questions. */
  t = 0;
  /** Seconds since the scene opened, for things that always move. */
  clock = 0;
  rows: Row[] = [];
  pops: Pop[] = [];
  ask: Ask | null = null;
  end: End | null = null;
  /** Set when the screen is wider than tall. */
  wide = false;
  /** The practice round waits for the player. */
  wait = false;
  sound: (s: Sound) => void = () => {};

  constructor(
    /** 0, 1 or 2. */
    readonly level: number,
    readonly random: () => number = Math.random,
  ) {}

  /** The part of the world that must stay in view. */
  abstract safe(): Rect;
  abstract hud(): Hud;
  /** Sets the scene for the practice round and returns what to learn, in order. */
  abstract teach(): Lesson[];
  protected abstract update(dt: number): void;
  protected abstract paint(p: Pen, v: View): void;
  buttons(): Btn[] {
    return [];
  }
  spots(): Spot[] {
    return [];
  }
  press(_id: string): void {}
  release(_id: string): void {}
  /** A tap in the scene, in world units. */
  tap(_x: number, _y: number): void {}

  get score() {
    return this.rows.reduce((sum, r) => sum + r.pts, 0);
  }

  /** Adds to the score. Rows of the same name are counted together on the result page. */
  add(text: string, pts: number) {
    const row = this.rows.find((r) => r.text === text);
    if (row) {
      row.pts += pts;
      row.n++;
    } else this.rows.push({ text, pts, n: 1 });
  }

  pop(text: string, x: number, y: number, bad = false) {
    // A newer message takes the place of one it would cover.
    this.pops = this.pops.filter((o) => Math.abs(o.x - x) > 170 || Math.abs(o.y - o.age * 22 - y) > 36);
    this.pops.push({ text, x, y, age: 0, bad });
  }

  finish(won: boolean, title: string, tip: string) {
    if (this.end) return;
    this.end = { won, title, tip };
    this.sound(won ? 'win' : 'lose');
  }

  /** A question with two answers; the first is the right one and they are shuffled. */
  question(q: string, right: string, wrong: string, why: string, pts: number, after?: () => void) {
    const flip = this.random() < 0.5;
    this.ask = {
      q,
      options: flip ? [wrong, right] : [right, wrong],
      pick: (i) => {
        const ok = (i === 0) !== flip;
        if (ok) this.add('ตอบคำถามถูก', pts);
        this.sound(ok ? 'great' : 'bad');
        return { right: ok, why };
      },
      after,
    };
  }

  step(dt: number) {
    this.clock += dt;
    for (const p of this.pops) p.age += dt;
    this.pops = this.pops.filter((p) => p.age < 1.5);
    if (this.ask || this.end || this.wait) return;
    this.t += dt;
    this.update(dt);
  }

  draw(p: Pen, v: View) {
    this.paint(p, v);
    const size = Math.min(19, Math.max(15, v.w * v.s * 0.045)) / v.s;
    for (const o of this.pops) {
      const a = Math.min(1, o.age * 8, (1.5 - o.age) * 3);
      const half = p.width(o.text, size) / 2 + size * 0.6;
      const x = clamp(o.x, v.x + half + 4, v.x + v.w - half - 4);
      const y = o.y - o.age * 22;
      p.alpha(a, () => {
        p.box(x - half, y - size * 1.05, half * 2, size * 1.75, o.bad ? '#a82a12' : '#0a403b', size * 0.4);
        p.text(o.text, x, y + size * 0.2, size, '#fff');
      });
    }
  }
}
