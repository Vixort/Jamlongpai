import type { Pen } from './pen';

export const YELLOW = '#f5b22e';
const SLEEVE = '#e5a01f';
const SKIN = '#d9976a';
const INK = '#1d1b18';

export interface Pose {
  /** How far along the stride, in radians. */
  step?: number;
  /** How wide the stride is: 0 stands still, about 0.45 walks, 0.8 runs. */
  stride?: number;
  arms?: 'swing' | 'carry' | 'up';
  lean?: number;
  gray?: boolean;
}

/** Someone seen from the side, facing right, about 153 tall, with their feet at the origin. */
export function person(p: Pen, shirt: string, { step = 0, stride = 0, arms = 'swing', lean = 0, gray }: Pose = {}) {
  const leg = (phase: number, color: string) =>
    p.at(
      0,
      -58,
      () => {
        p.line('M0 0V25', color, 15);
        p.at(
          0,
          25,
          () => {
            p.line('M0 0V23', color, 13);
            p.line('M0 28H9', '#fbf8f2', 10);
          },
          Math.max(0, -Math.cos(phase)) * stride * 1.4 + stride * 0.15,
        );
      },
      Math.sin(phase) * stride,
    );
  const arm = (phase: number, dark: boolean) =>
    p.at(
      1,
      -98,
      () => {
        const d = stride > 0.6 ? 'M0 0L-3 22L18 32' : 'M0 0L-1 22L5 42';
        p.line(d, shirt, 12);
        p.line(d, `rgb(0 0 0 / ${dark ? 0.26 : 0.1})`, 12);
        if (stride > 0.6) p.dot(21, 32, 7, SKIN);
        else p.dot(6, 45, 7, SKIN);
      },
      Math.sin(phase) * stride * 1.1,
    );
  p.at(
    0,
    -Math.abs(Math.cos(step)) * stride * 7,
    () => {
      if (arms === 'swing') arm(step, true);
      leg(step + Math.PI, '#162b3d');
      leg(step, '#24435c');
      p.fill('M-19 -54Q-22 -106 1 -112Q24 -106 20 -54Z', shirt);
      p.dot(4, -130, 20, SKIN);
      p.fill(
        'M-17 -125Q-23 -155 5 -154Q27 -152 24 -136Q11 -141 3 -136Q-3 -131 -4 -119Q-12 -115 -17 -125Z',
        gray ? '#e9e4da' : INK,
      );
      if (gray) p.dot(-17, -144, 8, '#e9e4da');
      p.dot(15, -129, 2.4, INK);
      if (arms === 'swing') arm(step + Math.PI, false);
      if (arms === 'carry') {
        p.line('M2 -98Q10 -76 30 -78', shirt === YELLOW ? SLEEVE : shirt, 13);
        p.dot(34, -78, 7, SKIN);
      }
      if (arms === 'up') {
        p.line('M-10 -98L-26 -132M12 -98L28 -132', shirt === YELLOW ? SLEEVE : shirt, 12);
        p.dot(-28, -137, 7, SKIN);
        p.dot(30, -137, 7, SKIN);
      }
    },
    lean,
  );
}

/** Crawling to the right, about 88 tall. The origin is on the floor under the belly. */
export function crawler(p: Pen, shirt: string, step = 0) {
  const a = Math.sin(step) * 0.34;
  const arm = (turn: number, color: string, skin: string) =>
    p.at(
      32,
      -52,
      () => {
        p.line('M0 0L6 44', color, 14);
        p.dot(8, 46, 7, skin);
      },
      turn,
    );
  const leg = (turn: number, color: string) => p.at(-34, -45, () => p.line('M0 0L6 35H-38', color, 17), turn);
  leg(-a, '#1b2c3a');
  arm(a, '#b87710', '#b87851');
  p.line('M-32 -50L32 -54', shirt, 38);
  p.dot(66, -62, 21, SKIN);
  p.fill('M45 -56Q40 -86 68 -86Q90 -84 87 -67Q74 -73 66 -66Q60 -60 58 -49Q49 -46 45 -56Z', INK);
  p.dot(78, -60, 2.6, INK);
  leg(a, '#2f526e');
  arm(-a, SLEEVE, SKIN);
}

/** Kneeling to the right under something. `cover`: an arm over the head. `hold`: a hand out, 94 ahead. */
export function kneeler(p: Pen, shirt: string, cover: boolean, hold: boolean) {
  p.line('M-32 -38L4 -12', '#24435c', 22);
  p.line('M4 -10H-48', '#24435c', 17);
  p.line('M-50 -9V-16', '#fbf8f2', 13);
  p.line('M-30 -46L18 -66', shirt, 42);
  const reach = hold ? 'M22 -56Q54 -30 92 -50' : 'M22 -56Q36 -30 44 -10';
  p.line(reach, '#d58f14', 13);
  if (hold) p.dot(94, -52, 9, SKIN);
  else p.dot(46, -10, 8, SKIN);
  p.dot(50, -58, 22, SKIN);
  p.fill('M28 -50Q22 -84 52 -84Q76 -82 73 -64Q58 -70 50 -62Q44 -56 42 -44Q32 -40 28 -50Z', INK);
  p.line('M60 -56q4 4 8 0', INK, 3);
  if (cover) {
    p.line('M14 -78Q22 -104 46 -88', SLEEVE, 14);
    p.dot(52, -84, 9, SKIN);
  }
}

/** The grandmother, sitting on the edge of something at the origin. */
export function granny(p: Pen) {
  p.line('M0 -9H24V22', '#6d4c9a', 18);
  p.fill('M-18 0Q-20 -42 2 -48Q22 -42 18 0Z', '#e58f86');
  p.line('M4 -34L26 -16', '#c96f66', 11);
  p.dot(29, -14, 6, SKIN);
  p.dot(-16, -72, 9, '#e9e4da');
  p.dot(4, -64, 17, SKIN);
  p.fill('M-14 -62Q-16 -84 5 -84Q21 -83 21 -71Q9 -74 2 -68Q-3 -62 -5 -54Z', '#e9e4da');
  p.dot(13, -63, 2.2, INK);
}

/** A black cat, sitting, with its paws at the origin. */
export function cat(p: Pen, clock: number) {
  p.at(16, -8, () => p.line('M0 0Q24 -4 20 -30', INK, 8), Math.sin(clock * 3) * 0.25);
  p.fill('M-18 0Q-20 -34 0 -36Q20 -34 20 0Z', INK);
  p.fill('M-18 -34L-17 -60L-6 -52H4L15 -60L16 -34Q0 -22 -18 -34Z', INK);
  p.dot(-7, -42, 3.4, YELLOW);
  p.dot(6, -42, 3.4, YELLOW);
  p.fill('M-8 0Q-8 -18 0 -18Q8 -18 8 0Z', '#fbf8f2');
}
