import { ITEM_ART, type ItemKind } from './items';
import type { Look } from './look';
import { type FloodSim, GROUND, H, MAT_L, MAT_R, MAT_Y, type Player, W } from './sim';

/**
 * Drawing for the big screen and the little character previews. The characters copy the design's SVG
 * component: the same shapes, in its 120 × 200 box, feet at (60, 142).
 */

const INK = '#1d1b18';
const paths = new Map<string, Path2D>();
const P = (d: string) => {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    paths.set(d, p);
  }
  return p;
};
const RAD = Math.PI / 180;

type C = CanvasRenderingContext2D;

function shape(c: C, fill: string | null, line = 3) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.stroke();
  }
}
function rr(c: C, x: number, y: number, w: number, h: number, r: number, fill: string | null, line = 3) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  shape(c, fill, line);
}
function circle(c: C, x: number, y: number, r: number, fill: string | null, line = 3) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  shape(c, fill, line);
}
function ell(c: C, x: number, y: number, rx: number, ry: number, fill: string, line = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  shape(c, fill, line);
}
function path(c: C, d: string, fill: string | null, line = 3) {
  const p = P(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.stroke(p);
  }
}
/** Runs `fn` turned by `deg` around (x, y). */
function turn(c: C, deg: number, x: number, y: number, fn: () => void) {
  if (!deg) return fn();
  c.save();
  c.translate(x, y);
  c.rotate(deg * RAD);
  c.translate(-x, -y);
  fn();
  c.restore();
}

export type Pose = 'idle' | 'run' | 'jump' | 'hold' | 'carryElder' | 'aim' | 'ragdoll' | 'slip' | 'float' | 'stun';

export interface FigureOpts {
  pose: Pose;
  /** Seconds, for the moving parts. */
  t: number;
  face?: 1 | -1;
  item?: ItemKind | null;
  boost?: boolean;
  shield?: boolean;
  umbrella?: boolean;
  calm?: boolean;
}

/** Draws a character with its feet at (x, y), `h` pixels tall (the design's box is 200 units). */
export function figure(c: C, look: Look, x: number, y: number, h: number, o: FigureOpts) {
  const s = h / 200;
  const { pose } = o;
  const t = o.calm ? 0 : o.t;
  const running = pose === 'run' || pose === 'hold' || pose === 'carryElder';
  const swing = running ? Math.sin(t * Math.PI * 2 * (o.boost ? 4.6 : 2.9)) * 34 : 0;
  const bob = running
    ? -Math.abs(Math.sin(t * Math.PI * 2 * (o.boost ? 4.6 : 2.9))) * 4
    : pose === 'idle' || pose === 'float'
      ? -Math.abs(Math.sin(t * 2.4)) * 4
      : 0;
  const fwd = pose === 'hold';
  // Arms reach up further when lifting an elder over the head to throw.
  const arm = pose === 'aim' ? 46 : 32;

  c.save();
  c.translate(x, y);
  c.scale(s * (o.face ?? 1), s);
  c.translate(-60, -142);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (pose !== 'jump' && pose !== 'float') {
    c.globalAlpha = 0.18;
    ell(c, 60, 146, 28, 5, INK);
    c.globalAlpha = 1;
  }
  if (o.boost && running) {
    c.lineWidth = 7;
    c.strokeStyle = INK;
    c.stroke(P('M-6 66 L26 66 M-18 92 L22 92 M-8 118 L24 118'));
    c.lineWidth = 3;
    c.strokeStyle = '#f2c230';
    c.stroke(P('M-6 66 L26 66 M-18 92 L22 92 M-8 118 L24 118'));
  }
  if (pose === 'slip')
    path(
      c,
      'M86 136 C80 140 74 146 70 150 C78 148 83 145 86 142 C89 145 94 148 102 150 C98 146 92 140 86 136 Z',
      '#f2c230',
      2.5,
    );

  const legs: Record<string, [number, number]> = {
    jump: [38, -52],
    slip: [-40, -75],
    ragdoll: [55 + Math.sin(t * 9) * 8, -35],
    aim: [18, -22],
  };
  const arms: Record<string, [number, number]> = {
    jump: [150, -150],
    float: [140 + Math.sin(t * 7) * 12, -165],
    slip: [120, -120],
    ragdoll: [130, -70],
    stun: [30, -30],
    // Piggyback: both hands hook under the elder's legs.
    carryElder: [24, -16],
    // Both hands over the head, like a jump shot.
    aim: [176, -170],
  };
  const [legA, legB] = legs[pose] ?? [swing, -swing];
  const [armA, armB] = arms[pose] ?? (pose === 'run' ? [-swing, swing] : [0, 0]);
  const bodyTurn: Record<string, [number, number, number]> = {
    slip: [-24, 60, 140],
    ragdoll: [-60 + Math.sin(t * 6) * 7, 60, 100],
    aim: [-10, 60, 140],
  };
  const [bt, bx, by] = bodyTurn[pose] ?? [0, 0, 0];

  turn(c, bt, bx, by, () => {
    c.translate(0, bob);
    if (pose === 'carryElder') piggyBack(c);
    turn(c, legA, 53, 102, () => {
      rr(c, 47, 100, 13, 38, 6.5, look.pants);
      rr(c, 45, 132, 21, 10, 5, '#2b2622');
    });
    if (!fwd)
      turn(c, armA, 55, 78, () => {
        rr(c, 50, 74, 11, arm, 5.5, look.shirt);
        circle(c, 55.5, 75 + arm, 6, look.skin);
      });
    if (fwd) {
      rr(c, 58, 76, 36, 11, 5.5, look.shirt);
      circle(c, 94, 81.5, 6, look.skin);
    }
    if (look.hairStyle === 'long') rr(c, 32, 36, 20, 40, 10, look.hair);
    rr(c, 42, 68, 38, 44, 13, look.shirt);
    if (look.vest) {
      rr(c, 44, 72, 34, 34, 9, '#ef7d22');
      c.fillStyle = '#fbf8f2';
      c.fillRect(45, 92, 32, 5);
    }
    turn(c, legB, 66, 102, () => {
      rr(c, 60, 100, 13, 38, 6.5, look.pants);
      rr(c, 58, 132, 21, 10, 5, '#2b2622');
    });
    if (pose === 'carryElder') piggyFront(c);
    circle(c, 56, 48, 5, look.skin);
    circle(c, 62, 44, 26, look.skin);
    if (pose === 'ragdoll' || pose === 'stun') {
      c.lineWidth = 3;
      c.strokeStyle = INK;
      c.stroke(P('M71 39 L79 48 M79 39 L71 48'));
    } else ell(c, 75, 44, 3.2, 4.2, INK);
    c.globalAlpha = 0.55;
    circle(c, 79, 54, 4, '#f08a7a', 0);
    c.globalAlpha = 1;
    c.lineWidth = 2.6;
    c.strokeStyle = INK;
    c.stroke(
      P(
        pose === 'ragdoll' || pose === 'stun'
          ? 'M72 58 q3 -3 5 0 q3 3 6 0'
          : pose === 'slip' || pose === 'float' || pose === 'aim'
            ? 'M73 60 q5 -4 10 0'
            : 'M73 57 q5 4 10 0',
      ),
    );
    circle(c, 57, 48, 4, look.skin, 0);
    if (look.hairStyle === 'spiky')
      path(
        c,
        'M36 48 L33 26 L44 30 L45 13 L56 24 L62 9 L69 23 L79 13 L81 27 L91 25 L87 38 C77 30 65 32 57 28 C52 36 44 38 40 52 Z',
        look.hair,
      );
    else path(c, 'M36 48 C33 20 60 8 82 20 C90 25 90 34 88 38 C78 30 66 32 58 26 C54 34 44 36 40 52 Z', look.hair);
    if (look.hairStyle === 'bun') circle(c, 40, 22, 10, look.hair);
    if (o.shield) {
      path(c, 'M30 30 C30 0 94 0 94 30 Z', '#2f6fae');
      rr(c, 24, 26, 76, 8, 4, '#4b8cc4');
    } else if (look.hat === 'cap') {
      path(c, 'M37 34 C39 13 80 11 87 32 Z', look.hatColor);
      path(c, 'M80 30 L104 34 L102 39 L82 37 Z', look.hatColor);
    } else if (look.hat === 'helmet') {
      path(c, 'M36 37 C36 10 88 10 88 37 Z', '#f2c230');
      rr(c, 30, 34, 66, 7, 3.5, '#f2c230');
      c.stroke(P('M62 14 L62 34'));
    }
    if (pose === 'aim') {
      c.save();
      c.translate(70, 2);
      c.rotate(-12 * RAD);
      c.scale(0.8, 0.8);
      c.translate(-80, -60);
      elderHeld(c);
      c.restore();
    }
    if (fwd) {
      rr(c, 60, 84, 32, 11, 5.5, look.shirt);
      circle(c, 91, 89.5, 6, look.skin);
    }
    if (pose === 'hold' && o.item) item(c, o.item, 96, 82, 46);
    if (!fwd)
      turn(c, armB, 69, 78, () => {
        rr(c, 64, 74, 11, arm, 5.5, look.shirt);
        circle(c, 69.5, 75 + arm, 6, look.skin);
      });
  });

  if (o.umbrella) {
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke(P('M70 74 L70 -20'));
    path(
      c,
      'M20 -16 C20 -60 120 -60 120 -16 C108 -24 96 -24 86 -16 C76 -24 64 -24 54 -16 C44 -24 30 -24 20 -16 Z',
      '#6d4c9a',
    );
  }
  if (pose === 'ragdoll' || pose === 'stun') {
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * Math.PI * 2) / 3;
      c.save();
      c.translate(62 + Math.cos(a) * 30, (pose === 'ragdoll' ? 10 : 6) + Math.sin(a) * 8);
      path(c, 'M0 -8 l2.4 5 5.4 .8 -3.9 3.8 .9 5.4 -4.8 -2.6 -4.8 2.6 .9 -5.4 -3.9 -3.8 5.4 -.8 Z', '#f2c230', 2);
      c.restore();
    }
  }
  if (pose === 'slip') {
    path(c, 'M92 6 q6 8 0 12 q-6 -4 0 -12 Z', '#8dbbe0', 2);
    path(c, 'M104 20 q5 7 0 10 q-5 -3 0 -10 Z', '#8dbbe0', 2);
  }
  if (pose === 'float') {
    c.lineWidth = 11;
    c.strokeStyle = '#e5482e';
    c.beginPath();
    c.arc(61, 104, 25, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#fbf8f2';
    c.setLineDash([13, 26]);
    c.stroke();
    c.setLineDash([]);
  }
  c.restore();
}

const GRAN = { blouse: '#b5537a', skin: '#f1c9a5', hair: '#e9e4dc', pants: '#3a4a6b', shoe: '#8a6a3d' };

/** The part of a piggybacked elder behind the carrier: body and head over the shoulder. */
function piggyBack(c: C) {
  turn(c, -10, 30, 90, () => rr(c, 12, 34, 32, 58, 13, GRAN.blouse));
  circle(c, 30, 18, 15, GRAN.skin);
  path(c, 'M15 20 C11 -4 44 -8 47 12 C38 6 26 8 20 24 Z', GRAN.hair);
  circle(c, 17, 4, 7.5, GRAN.hair);
  circle(c, 39, 19, 4.5, null, 2);
  c.lineWidth = 2;
  c.stroke(P('M34 28 q4 3 8 0'));
}

/** The part of a piggybacked elder in front of the carrier: a leg round the hip and an arm over the shoulder. */
function piggyFront(c: C) {
  rr(c, 28, 88, 40, 12, 6, GRAN.pants);
  turn(c, -8, 64, 94, () => {
    rr(c, 58, 92, 12, 24, 6, GRAN.pants);
    rr(c, 56, 112, 17, 8, 4, GRAN.shoe);
  });
  turn(c, 32, 36, 52, () => {
    rr(c, 32, 46, 40, 11, 5.5, GRAN.blouse);
    circle(c, 73, 51.5, 5.5, GRAN.skin);
  });
}

function elderHeld(c: C) {
  rr(c, 48, 72, 10, 22, 5, '#3a4a6b');
  rr(c, 43, 90, 14, 7, 3, '#8a6a3d');
  rr(c, 50, 62, 18, 13, 6, '#3a4a6b');
  rr(c, 62, 54, 38, 23, 10, '#b5537a');
  c.fillStyle = '#f2c96b';
  for (const [x, y] of [
    [72, 62],
    [84, 68],
    [92, 60],
  ] as const) {
    c.beginPath();
    c.arc(x, y, 2.5, 0, Math.PI * 2);
    c.fill();
  }
  turn(c, -20, 86, 54, () => rr(c, 82, 34, 8, 22, 4, '#b5537a'));
  circle(c, 80, 34, 5, '#f1c9a5');
  circle(c, 108, 54, 14, '#f1c9a5');
  path(c, 'M94 58 C90 38 118 34 122 50 C114 44 104 46 98 60 Z', '#e9e4dc');
  circle(c, 98, 40, 6, '#e9e4dc');
  circle(c, 114, 55, 4.5, null, 2);
  c.lineWidth = 2;
  c.stroke(P('M108 63 q4 3 8 0'));
}

/** An elder standing and waving, feet at (x, y), `h` tall. */
export function elder(c: C, x: number, y: number, h: number, t: number) {
  const s = h / 140;
  c.save();
  c.translate(x - 50 * s, y - 136 * s);
  c.scale(s, s);
  rr(c, 34, 96, 12, 38, 6, '#3a4a6b');
  rr(c, 50, 96, 12, 38, 6, '#3a4a6b');
  rr(c, 28, 56, 42, 48, 14, '#b5537a');
  turn(c, 20 + Math.sin(t * 8) * 14, 67, 60, () => {
    rr(c, 62, 20, 10, 44, 5, '#b5537a');
    circle(c, 67, 18, 6, '#f1c9a5');
  });
  c.lineWidth = 6;
  c.strokeStyle = '#6b4a2f';
  c.stroke(P('M22 70 L12 134'));
  circle(c, 48, 34, 20, '#f1c9a5');
  path(c, 'M28 36 C24 10 64 6 70 28 C60 20 44 22 34 40 Z', '#e9e4dc');
  circle(c, 54, 36, 5, null, 2);
  c.lineWidth = 2;
  c.stroke(P('M50 46 q5 -3 9 0'));
  c.restore();
}

/** An elder in the air, curled up, centred on (x, y). */
function elderFlying(c: C, x: number, y: number, spin: number) {
  c.save();
  c.translate(x, y);
  c.rotate(spin);
  c.translate(-80, -60);
  elderHeld(c);
  c.restore();
}

/** An item picture centred on (x, y), `size` across. */
export function item(c: C, kind: ItemKind, x: number, y: number, size: number) {
  const s = size / 64;
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(s, s);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const [d, fill] of ITEM_ART[kind]) path(c, d, fill || null, fill ? 3 : 3.5);
  c.restore();
}

// ——— the scene ———

const SKYLINE =
  'M0 320 L0 170 L70 170 L70 110 L150 110 L150 190 L210 190 L210 60 L290 60 L290 150 L380 150 L380 90 L430 90 L430 30 L500 30 L500 140 L590 140 L590 100 L680 100 L680 180 L760 180 L760 50 L840 50 L840 120 L930 120 L930 160 L1010 160 L1010 70 L1080 70 L1080 130 L1180 130 L1180 40 L1260 40 L1260 150 L1340 150 L1340 100 L1430 100 L1430 170 L1500 170 L1500 80 L1600 80 L1600 320 Z';
const HOUSES: [number, number, string, number][] = [
  [210, 190, '#b98a5e', 0],
  [260, 150, '#9aa6b2', 1],
  [200, 210, '#c9b37a', 2],
  [240, 170, '#8fa58a', 3],
  [230, 200, '#b98a5e', 4],
];
const HOUSE_ROW = HOUSES.reduce((s, h) => s + h[0] + 18, 0);

function houses(c: C, cam: number) {
  let x = -((cam * 0.75) % HOUSE_ROW);
  while (x < W) {
    for (const [w, h, color, k] of HOUSES) {
      const top = GROUND - h - 2;
      if (x + w > 0 && x < W) {
        rr(c, x, top, w, h + 4, 0, color, 4);
        if (k === 1) {
          for (let i = 0; i < w; i += 30) {
            c.fillStyle = (i / 30) % 2 ? '#fbf8f2' : '#c8432b';
            c.fillRect(x + i + 2, top + 2, Math.min(30, w - i - 4), 28);
          }
          c.fillStyle = INK;
          c.fillRect(x, top + 30, w, 3);
        } else if (k === 3) rr(c, x + 40, top + 40, w - 80, 46, 0, '#4a5564');
        else if (k === 4) rr(c, x + 70, top + h - 96, 60, 100, 0, '#6b4a2f');
        else {
          rr(c, x + 30, top + 36, 48, 52, 0, '#fbe7a8');
          rr(c, x + w - 78, top + 36, 48, 52, 0, '#4a5564');
        }
      }
      x += w + 18;
    }
  }
}

function road(c: C, cam: number) {
  // The raised road the rescue truck drives on.
  c.fillStyle = '#7a7f85';
  const off = -((cam * 0.75) % 500);
  for (let x = off + 140; x < W; x += 500) {
    c.fillRect(x, 504, 34, 130);
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.strokeRect(x, 504, 34, 130);
  }
  c.fillStyle = '#6f747a';
  c.fillRect(0, 446, W, 4);
  for (let x = -((cam * 0.75) % 40); x < W; x += 40) c.fillRect(x, 446, 6, 24);
  rr(c, -4, 470, W + 8, 34, 0, '#8b8f94', 4);
}

function truck(c: C, sx: number, t: number, aboard: number) {
  c.save();
  c.translate(sx, 322);
  c.lineJoin = 'round';
  rr(c, 6, 70, 252, 52, 6, '#fbf8f2', 4);
  c.fillStyle = '#ef7d22';
  c.fillRect(8, 96, 248, 10);
  c.lineWidth = 4;
  c.strokeStyle = INK;
  c.stroke(P('M6 70 L6 40 M258 70 L258 40 M6 46 L258 46'));
  rr(c, MAT_L, 50, MAT_R - MAT_L, 22, 9, '#8dbbe0', 4);
  c.strokeStyle = '#5d8fbf';
  c.lineWidth = 3;
  c.stroke(P('M58 53 L58 69 M98 53 L98 69 M138 53 L138 69 M178 53 L178 69 M218 53 L218 69'));
  for (let i = 0; i < Math.min(aboard, 4); i++) {
    circle(c, 46 + i * 52, 46, 11, '#f1c9a5', 3);
    path(c, `M${36 + i * 52} 44 C${36 + i * 52} 30 ${56 + i * 52} 30 ${57 + i * 52} 42 Z`, '#e9e4dc', 3);
  }
  path(c, 'M258 122 L258 40 L318 40 L352 78 L370 84 L370 122 Z', '#fbf8f2', 4);
  path(c, 'M268 50 L312 50 L338 78 L268 78 Z', '#9cc6e4', 4);
  c.fillStyle = '#ef7d22';
  c.fillRect(260, 96, 108, 10);
  const on = Math.floor(t * 4) % 2 === 0;
  rr(c, 268, 26, 24, 14, 4, on ? '#ff5a4a' : '#8a2a20', 4);
  rr(c, 292, 26, 24, 14, 4, on ? '#1f4f86' : '#5aa8ff', 4);
  for (const wx of [62, 200, 320]) {
    c.save();
    c.translate(wx, 128);
    c.rotate(t * 6);
    circle(c, 0, 0, 20, '#2b2622', 4);
    circle(c, 0, 0, 7, '#8b8f94', 3);
    c.fillStyle = '#8b8f94';
    c.fillRect(-2, -18, 4, 8);
    c.restore();
  }
  c.font = '700 15px Anuphan, sans-serif';
  c.textAlign = 'center';
  c.fillStyle = '#d6332b';
  c.fillText('กู้ภัย', 314, 120);
  c.restore();
}

function obstacle(c: C, kind: string, x: number, w: number, h: number) {
  const top = GROUND - h;
  if (kind === 'crate') {
    rr(c, x, top, w, h, 3, '#b98a5e', 4);
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(x + 4, top + 4);
    c.lineTo(x + w - 4, top + h - 4);
    c.moveTo(x + w - 4, top + 4);
    c.lineTo(x + 4, top + h - 4);
    c.stroke();
  } else if (kind === 'sandbag') {
    for (let i = 0; i < 3; i++) rr(c, x + i * 36, top + 22, 40, 22, 10, '#c9b37a', 3);
    for (let i = 0; i < 2; i++) rr(c, x + 18 + i * 36, top, 40, 22, 10, '#d6c38f', 3);
  } else if (kind === 'car') {
    rr(c, x, top + 30, w, h - 44, 12, '#c8432b', 4);
    path(c, `M${x + 34} ${top + 32} L${x + 54} ${top} L${x + 124} ${top} L${x + 148} ${top + 32} Z`, '#c8432b', 4);
    path(
      c,
      `M${x + 46} ${top + 30} L${x + 60} ${top + 8} L${x + 86} ${top + 8} L${x + 86} ${top + 30} Z`,
      '#9cc6e4',
      3,
    );
    path(
      c,
      `M${x + 94} ${top + 30} L${x + 94} ${top + 8} L${x + 118} ${top + 8} L${x + 136} ${top + 30} Z`,
      '#9cc6e4',
      3,
    );
    circle(c, x + 40, GROUND - 14, 15, '#2b2622', 4);
    circle(c, x + w - 40, GROUND - 14, 15, '#2b2622', 4);
  } else {
    item(c, 'chair', x + w / 2, top + h / 2 - 2, Math.max(w, h) + 8);
  }
}

const WAVE_BODY =
  'M0 686 L0 128 L34 112 C96 58 196 30 274 42 C346 54 398 104 400 162 C402 200 378 220 352 212 C334 206 334 184 352 184 C334 160 296 144 262 156 C220 172 214 236 240 306 C274 394 336 466 410 548 L470 686 Z';
const WAVE_CREST =
  'M34 112 C96 58 196 30 274 42 C346 54 398 104 400 162 C402 200 378 220 352 212 C334 206 334 184 352 184';
const WAVE_FRONT =
  'M-60 686 L-60 520 C-10 498 32 540 92 520 C142 500 182 540 232 524 C282 508 322 544 372 536 C410 532 446 546 480 560 L480 686 Z';

function wave(c: C, x: number, t: number) {
  // The design's wave picture, with its front edge at screen x.
  const bob = Math.sin(t * 4.8) * 6;
  c.save();
  c.translate(x - 430 + Math.sin(t * 4.8) * 6, 214 + bob);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  ell(c, 318, 236, 64, 62, '#143559', 5);
  const g = c.createLinearGradient(0, 0, 200, 686);
  g.addColorStop(0, '#3f86c8');
  g.addColorStop(0.55, '#2a63a3');
  g.addColorStop(1, '#1c4778');
  c.fillStyle = g;
  c.fill(P(WAVE_BODY));
  c.fillRect(-600, 100, 602, 600);
  c.lineWidth = 5;
  c.strokeStyle = INK;
  c.stroke(P(WAVE_BODY));
  c.globalAlpha = 0.55;
  c.lineWidth = 12;
  c.strokeStyle = '#7fb6e3';
  c.stroke(P('M66 206 C120 146 196 116 252 124'));
  c.globalAlpha = 0.45;
  c.lineWidth = 8;
  c.strokeStyle = '#dcebf7';
  c.stroke(P('M250 340 C280 410 330 470 390 536'));
  c.globalAlpha = 1;
  c.lineWidth = 11;
  c.strokeStyle = '#f4f9fd';
  c.stroke(P('M120 74 L112 116 M172 54 L166 100 M224 44 L226 92 M282 48 L292 90'));
  c.lineWidth = 32;
  c.strokeStyle = INK;
  c.stroke(P(WAVE_CREST));
  c.lineWidth = 22;
  c.strokeStyle = '#f4f9fd';
  c.stroke(P(WAVE_CREST));
  const f = c.createLinearGradient(0, 520, 0, 686);
  f.addColorStop(0, '#5fa0d6');
  f.addColorStop(1, '#2f6fae');
  c.fillStyle = f;
  c.fill(P(WAVE_FRONT));
  c.lineWidth = 5;
  c.strokeStyle = INK;
  c.stroke(P(WAVE_FRONT));
  for (let i = 0; i < 4; i++) {
    const k = (t * 1.4 + i / 4) % 1;
    c.globalAlpha = 1 - k;
    circle(c, 410 + k * 40 + i * 6, 120 - k * 40 + i * 30, 5 - i * 0.6, '#dcebf7', 2.5);
  }
  c.globalAlpha = 1;
  c.restore();
}

function flood(c: C, waveX: number, t: number) {
  const top = GROUND + 18;
  const g = c.createLinearGradient(waveX, 0, W, 0);
  g.addColorStop(0, 'rgba(59,127,191,0.95)');
  g.addColorStop(0.35, 'rgba(59,127,191,0.7)');
  g.addColorStop(1, 'rgba(59,127,191,0.3)');
  c.beginPath();
  c.moveTo(0, H);
  const off = (t * 40) % 80;
  for (let x = -off; x <= W + 80; x += 8) c.lineTo(x, top + Math.sin(((x + off) / 80) * Math.PI * 2) * 6);
  c.lineTo(W, H);
  c.closePath();
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = 'rgba(29,27,24,0.6)';
  c.stroke();
}

export interface Pop {
  x: number;
  y: number;
  text: string;
  tone: 'good' | 'bad' | 'info';
  age: number;
}

/** Everything on the big screen apart from the words around the edge, which are HTML. */
export function scene(c: C, sim: FloodSim, now: number, pops: Pop[], calm: boolean) {
  const cam = sim.camX;
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#36434f');
  sky.addColorStop(0.7, '#5d7a93');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);

  c.save();
  c.translate(-((cam * 0.2) % W), 180);
  c.fillStyle = '#34404f';
  c.fill(P(SKYLINE));
  c.translate(W, 0);
  c.fill(P(SKYLINE));
  c.restore();

  road(c, cam);
  if (sim.truck.phase !== 'none') truck(c, sim.truck.sx, now, sim.truck.aboard);
  houses(c, cam);
  c.fillStyle = '#5b544c';
  c.fillRect(0, GROUND, W, H - GROUND);
  c.fillStyle = INK;
  c.fillRect(0, GROUND - 2, W, 4);

  c.save();
  c.translate(-cam, 0);
  for (const z of sim.zones) zone(c, z.kind, z.x, z.w, now);
  for (const o of sim.obstacles) obstacle(c, o.kind, o.x, o.w, o.h);
  for (const it of sim.items) {
    c.globalAlpha = 0.5;
    ell(c, it.x, GROUND - 3, 30, 7, '#f2c230');
    c.globalAlpha = 1;
    item(c, it.kind, it.x, GROUND - 30 + (calm ? 0 : Math.sin(now * 4 + it.id) * 4), 50);
  }
  for (const e of sim.elders) if (e.state === 'wait') elder(c, e.x, e.y, 120, now + e.id);
  for (const p of sim.players) if (!p.gone) player(c, sim, p, now, calm);
  for (const ch of sim.chickens) {
    c.save();
    c.translate(ch.x, ch.y - 24);
    c.scale(-ch.face, 1);
    item(c, 'chicken', 0, 0, 52);
    c.restore();
  }
  for (const s of sim.shots) {
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.spin);
    item(c, s.kind, 0, 0, s.kind === 'slipper' ? 42 : 54);
    c.restore();
  }
  c.restore();

  // Aiming lines and flying elders are worked out on the screen, beside the truck.
  for (const p of sim.players) {
    if (!p.aiming) continue;
    const pts = sim.arc(p);
    c.setLineDash([4, 16]);
    c.lineDashOffset = -now * 40;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i] as number, pts[i + 1] as number);
    c.lineWidth = 9;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = p.color;
    c.stroke();
    c.setLineDash([]);
    const n = pts.length;
    if (n >= 2) circle(c, pts[n - 2] as number, pts[n - 1] as number, 11, p.color, 3);
  }
  if (sim.truck.phase === 'wait' || sim.truck.phase === 'in') {
    const mid = sim.truck.sx + (MAT_L + MAT_R) / 2;
    c.globalAlpha = 0.35;
    ell(c, mid, MAT_Y + 8, 58, 14, '#3ecf8e');
    c.globalAlpha = 1;
    c.lineWidth = 4;
    c.strokeStyle = '#3ecf8e';
    c.beginPath();
    c.ellipse(mid, MAT_Y + 8, 58, 14, 0, 0, Math.PI * 2);
    c.stroke();
    ell(c, mid, MAT_Y + 8, 18, 5, '#3ecf8e');
  }
  for (const e of sim.elders) if (e.state === 'fly' && e.fly) elderFlying(c, e.x - cam, e.y, e.fly.t * 7);

  wave(c, sim.wave - cam, calm ? 0 : now);
  flood(c, sim.wave - cam, calm ? 0 : now);

  if (!calm) {
    c.strokeStyle = 'rgba(220,235,247,0.16)';
    c.lineWidth = 2;
    c.beginPath();
    const off = (now * 600) % 60;
    for (let x = -200; x < W; x += 24) {
      for (let y = -60 + off; y < H; y += 60) {
        c.moveTo(x + (y % 120) * 0.1, y);
        c.lineTo(x + (y % 120) * 0.1 - 8, y + 26);
      }
    }
    c.stroke();
  }

  for (const p of pops) {
    const k = p.age / 1.2;
    c.globalAlpha = Math.max(0, 1 - k * k);
    const y = p.y - k * 50;
    const x = p.x - cam;
    c.font = '700 26px Anuphan, sans-serif';
    const w = c.measureText(p.text).width + 22;
    rr(c, x - w / 2, y - 22, w, 34, 10, p.tone === 'good' ? '#3ecf8e' : p.tone === 'bad' ? '#f6c9bf' : '#fbf8f2', 3);
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.fillText(p.text, x, y + 4);
  }
  c.globalAlpha = 1;
}

function zone(c: C, kind: string, x: number, w: number, now: number) {
  if (kind === 'peel') {
    item(c, 'peel', x + w / 2, GROUND - 14, 34);
    return;
  }
  if (kind === 'soap') {
    for (let i = 0; i < 7; i++) {
      const bx = x + ((i * 37) % w);
      circle(c, bx, GROUND - 6 - ((i * 13) % 14), 8 + (i % 3) * 3, '#dcebf7', 2);
    }
    return;
  }
  // Smells: a wobbling green haze.
  c.globalAlpha = 0.55;
  for (let i = 0; i < 3; i++) {
    const wob = Math.sin(now * 3 + i) * 8;
    c.lineWidth = 6;
    c.strokeStyle = kind === 'plara' ? '#8a9a3a' : '#9aa83a';
    c.beginPath();
    const bx = x + w * (0.25 + i * 0.25);
    c.moveTo(bx, GROUND - 10);
    c.bezierCurveTo(bx + 16 + wob, GROUND - 40, bx - 16 - wob, GROUND - 70, bx + wob, GROUND - 100);
    c.stroke();
  }
  c.globalAlpha = 1;
  if (kind === 'plara') item(c, 'plara', x + w / 2, GROUND - 22, 40);
}

export function poseOf(p: Player): Pose {
  if (p.state === 'float') return 'float';
  if (p.state === 'ragdoll') return 'ragdoll';
  if (p.state === 'slip' || p.state === 'slide') return 'slip';
  if (p.state === 'stun') return 'stun';
  if (p.aiming) return 'aim';
  if (p.carry) return 'carryElder';
  if (!p.ground) return 'jump';
  if (p.held) return 'hold';
  return p.moving ? 'run' : 'idle';
}

function player(c: C, sim: FloodSim, p: Player, now: number, calm: boolean) {
  const pose = poseOf(p);
  const h = 170;
  const y = pose === 'float' ? GROUND + 14 + Math.sin(now * 3) * 5 : p.y;
  // A ring of the player's colour on the ground under them, so each one is easy to find.
  if (pose !== 'float') {
    const lift = Math.min(1, Math.max(0, (GROUND - p.y) / 300));
    c.globalAlpha = 0.85 - lift * 0.5;
    c.lineWidth = 5;
    c.strokeStyle = p.color;
    c.beginPath();
    c.ellipse(p.x, GROUND + 2, 40 - lift * 12, 10 - lift * 3, 0, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 1;
  }
  figure(c, p.look, p.x, y, h, {
    pose,
    t: pose === 'run' || pose === 'hold' || pose === 'carryElder' ? p.anim : now,
    face: pose === 'aim' ? ((sim.truck.sx + (MAT_L + MAT_R) / 2 >= p.x - sim.camX ? 1 : -1) as 1 | -1) : p.face,
    item: p.held,
    boost: p.boostT > 0,
    shield: p.shield,
    umbrella: p.umbrellaT > 0 && !p.ground,
    calm,
  });
  c.font = '700 18px Anuphan, sans-serif';
  const w = c.measureText(p.name).width + 22;
  const top = y - h - 6;
  path(c, `M${p.x - 9} ${top + 1} L${p.x + 9} ${top + 1} L${p.x} ${top + 12} Z`, p.color, 3);
  rr(c, p.x - w / 2, top - 26, w, 28, 9, p.color, 3);
  c.fillStyle = light(p.color) ? INK : '#ffffff';
  c.textAlign = 'center';
  c.fillText(p.name, p.x, top - 6);
  if (p.held && pose !== 'hold') item(c, p.held, p.x + w / 2 + 16, top - 12, 28);
}

/** Whether a colour is light enough for ink text on it. */
export function light(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = n >> 16;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return r * 0.299 + g * 0.587 + b * 0.114 > 165;
}
