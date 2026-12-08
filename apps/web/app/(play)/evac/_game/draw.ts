import { figure, type Pose } from '../../flood/_game/draw';
import {
  BAG_LIFE,
  BLINK,
  type Cat,
  type EvacSim,
  type Evacuee,
  type Guide,
  H,
  LOOSE_LIFE,
  type Loose,
  mirrorX,
  PLUG_T,
  type Player,
  SHELF_X,
  type Station,
  shelfX,
  W,
  WATER_T,
} from './sim';
import { drawSupply, type Kind, TEAM_COLORS } from './supplies';

/**
 * The room on the big screen. The hall, the shelf and the tables are pictures drawn by
 * scripts/evac-assets.py; everything that moves or changes is drawn here on top.
 */

type C = CanvasRenderingContext2D;
const INK = '#1d1b18';
const CREAM = '#fbf8f2';
const FONT = "'IBM Plex Sans Thai Looped', sans-serif";
const HEAD = 'Anuphan, sans-serif';

export interface Pop {
  x: number;
  y: number;
  text: string;
  tone: 'good' | 'bad' | 'info';
  age: number;
}

// ——— the pictures ———

const ART = '/games/evac/';
/** How far each table's picture reaches past its rectangle: side, top, bottom. Same as the script's SPRITE. */
const SPRITE: Record<Station['kind'], [number, number, number]> = {
  water: [10, 70, 14],
  plug: [10, 60, 14],
  pack: [10, 20, 16],
};
/** Where shelf.webp sits, and the glass of the two windows the rain runs down. Same as the script. */
const SHELF_BOX = [SHELF_X - 6, 84, 422, 142] as const;
const WINDOWS = [
  [60, 30, 180, 100],
  [1360, 30, 180, 100],
] as const;
export const ART_FILES = [
  'room',
  'shelf',
  'shelf-front',
  'water-0',
  'water-1',
  'plug-0',
  'plug-1',
  'pack-0',
  'pack-1',
] as const;
const images = new Map<string, HTMLImageElement>();
/** The picture, once it has loaded; until then the room is drawn plainly. */
function art(name: (typeof ART_FILES)[number]) {
  let im = images.get(name);
  if (!im) {
    im = new Image();
    im.decoding = 'async';
    im.src = `${ART}${name}.webp`;
    images.set(name, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
/** Starts loading every picture, so they are ready before the round. */
export function loadArt() {
  for (const n of ART_FILES) art(n);
}

/** Short names for the labels on the shelf's boxes. */
const SHORT: Partial<Record<Kind, string>> = {
  noodle: 'อาหารแห้ง',
  medicine: 'ยา',
  bottle: 'ขวดเปล่า',
  milk: 'นมผง',
  powerbankLow: 'แบตหมด',
};

function box(c: C, x: number, y: number, w: number, h: number, r: number, fill: string, line = 4) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.stroke();
  }
}
function pill(c: C, text: string, x: number, y: number, bg: string, fg: string, size = 15) {
  c.font = `600 ${size}px ${FONT}`;
  const w = c.measureText(text).width + 20;
  box(c, x - w / 2, y - size * 0.85, w, size * 1.7, 8, bg, 0);
  c.fillStyle = fg;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y);
}
function ring(c: C, x: number, y: number, r: number, f: number, color: string) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = 'rgba(29,27,24,.6)';
  c.fill();
  c.beginPath();
  c.moveTo(x, y);
  c.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, f));
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function room(c: C, now: number, calm: boolean) {
  const bg = art('room');
  if (bg) c.drawImage(bg, 0, 0, W, H);
  else {
    c.fillStyle = '#e0b47a';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#d8c8a8';
    c.fillRect(0, 0, W, 214);
  }
  // Rain down the windows.
  for (const [wx, wy, ww, wh] of WINDOWS) {
    c.save();
    c.beginPath();
    c.rect(wx + 3, wy + 3, ww - 6, wh - 6);
    c.clip();
    c.strokeStyle = 'rgba(220,235,255,.35)';
    c.lineWidth = 2;
    const off = calm ? 0 : (now * 260) % 34;
    for (let i = -4; i < 10; i++) {
      const x0 = wx + i * 26 - off * 0.3;
      c.beginPath();
      c.moveTo(x0 + 34, wy - 34 + off);
      c.lineTo(x0, wy + wh + off);
      c.stroke();
    }
    c.restore();
  }
}

function shelf(c: C, sim: EvacSim) {
  const back = art('shelf');
  const front = art('shelf-front');
  const [bx, by, bw, bh] = SHELF_BOX;
  if (back) c.drawImage(back, bx, by, bw, bh);
  else box(c, bx, by, bw, bh - 20, 8, '#8fa3b8');
  sim.shelf.forEach((k, i) => {
    drawSupply(c, k, shelfX(i), 134, 52);
  });
  if (front) c.drawImage(front, bx, by, bw, bh);
  c.font = `700 12px ${FONT}`;
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  sim.shelf.forEach((k, i) => {
    c.fillText(SHORT[k] ?? '', shelfX(i), 180);
  });
  pill(c, 'ชั้นของบริจาค ใช้ร่วมกัน กดหยิบ/วางใต้ช่อง', 800, 240, INK, CREAM, 14);
}

function station(c: C, sim: EvacSim, s: Station) {
  const im = art(`${s.kind}-${s.team}` as (typeof ART_FILES)[number]);
  const [side, top, bottom] = SPRITE[s.kind];
  if (im) c.drawImage(im, s.x - side, s.y - top, s.w + side * 2, s.h + top + bottom);
  else box(c, s.x, s.y, s.w, s.h, 10, s.kind === 'pack' ? '#e9d9b8' : '#b9c8d6');
  const cx = s.x + s.w / 2;
  if (s.kind === 'water' || s.kind === 'plug') {
    const k = s.items[0];
    const y = s.kind === 'water' ? s.y + 50 : s.y + 50;
    if (k) {
      drawSupply(c, k, cx, y, s.kind === 'water' ? 44 : 40);
      const busy = k === 'bottle' || k === 'powerbankLow';
      ring(
        c,
        s.x + s.w - 6,
        s.y + 36,
        15,
        busy ? s.t / (s.kind === 'water' ? WATER_T : PLUG_T) : 1,
        busy ? '#3ecf8e' : '#f2c230',
      );
      if (!busy) pill(c, 'พร้อมแล้ว!', cx, s.y - (s.kind === 'water' ? 0 : 6), '#3ecf8e', INK, 13);
    }
    if (s.kind === 'plug' && sim.dark && k === 'powerbankLow')
      pill(c, 'ไฟดับ หยุดชาร์จ', cx, s.y + 6, '#b3261e', CREAM, 13);
  }
  if (s.kind === 'pack') {
    const cy = s.y + 38;
    if (s.bag) {
      drawSupply(c, 'bag', cx - 40, cy, 62, TEAM_COLORS[s.team]);
      s.bag.forEach((k, i) => {
        drawSupply(c, k, cx + 4 + (i % 2) * 34, cy - 16 + Math.floor(i / 2) * 32, 30);
      });
      if (!s.bag.length) {
        c.font = `600 12px ${FONT}`;
        c.fillStyle = '#5a534a';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('ถุงว่าง', cx + 22, cy);
      }
    } else {
      c.font = `600 13px ${FONT}`;
      c.fillStyle = '#5a534a';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('ถุงใหม่กำลังมา…', cx, cy);
    }
  }
}

function evacuee(c: C, e: Evacuee, now: number, calm: boolean) {
  const leaving = e.state !== 'wait';
  const fx = mirrorX(e.team, 46);
  const y = leaving ? e.y + e.t * 260 : e.y;
  c.save();
  if (leaving) c.globalAlpha = Math.max(0, 1 - e.t / 1.4);
  figure(c, e.who.look, fx, y + 34, 118, {
    pose: leaving ? (e.state === 'glad' ? 'jump' : 'stun') : 'idle',
    t: now + e.id,
    face: e.team === 0 ? 1 : -1,
    calm,
  });
  if (!leaving) {
    // The speech bubble: what they want, and how long they will wait.
    const bw = 158;
    const bx = e.team === 0 ? 86 : 1356;
    const n = e.wants.length;
    const size = n > 3 ? 32 : 40;
    const bh = size + 32;
    const by = y - 78;
    const low = e.patience / e.max < 0.3;
    box(c, bx, by, bw, bh, 12, CREAM, 3);
    if (low) {
      c.lineWidth = 4;
      c.strokeStyle = '#e5482e';
      c.stroke();
    }
    const gap = (bw - 16 - n * size) / Math.max(1, n - 1);
    e.wants.forEach((k, i) => {
      drawSupply(c, k, bx + 8 + size / 2 + i * (size + Math.min(gap, 10)), by + 6 + size / 2, size);
    });
    const f = Math.max(0, e.patience / e.max);
    box(c, bx + 8, by + bh - 17, bw - 16, 10, 4, '#e9e4dc', 2);
    box(c, bx + 8, by + bh - 17, (bw - 16) * f, 10, 4, f < 0.3 ? '#e5482e' : f < 0.6 ? '#f2c230' : '#3ecf8e', 2);
    if (e.double) pill(c, `${e.who.name} ×2`, bx + bw / 2, by - 12, '#e5482e', CREAM, 13);
  }
  c.restore();
}

function poseOf(p: Player): Pose {
  if (p.down > 0) return 'ragdoll';
  if (p.stun > 0) return 'stun';
  if (p.hold) return 'hold';
  return p.moving ? 'run' : 'idle';
}

function player(c: C, p: Player, now: number, calm: boolean) {
  const h = 130;
  const pose = poseOf(p);
  if (p.dash > 0 && !calm) {
    c.save();
    c.globalAlpha = 0.25;
    figure(c, p.look, p.x - p.dx * 26, p.y - p.dy * 26, h, { pose: 'run', t: now, face: p.face, calm });
    c.restore();
  }
  figure(c, p.look, p.x, p.y, h, { pose, t: now * (pose === 'hold' && !p.moving ? 0 : 1), face: p.face, calm });
  const s = h / 200;
  if (p.hold) {
    const hx = p.x + 36 * s * p.face;
    const hy = p.y - 60 * s;
    if (p.hold === 'bag') {
      drawSupply(c, 'bag', hx, hy, 46, TEAM_COLORS[p.bagTeam]);
      p.bag.forEach((k, i) => {
        drawSupply(c, k, hx - (p.bag.length - 1) * 10 + i * 20, hy - 34, 20);
      });
    } else drawSupply(c, p.hold, hx, hy, 40);
  }
  // Name tag in the team's colour.
  const ty = p.y - h - 14;
  c.font = `700 17px ${HEAD}`;
  const w = c.measureText(p.name).width + 18;
  box(c, p.x - w / 2, ty - 13, w, 26, 8, TEAM_COLORS[p.team], 3);
  c.fillStyle = p.team === 0 ? INK : '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(p.name, p.x, ty + 1);
  if (p.gone) pill(c, 'หลุด', p.x, ty - 26, '#b3261e', CREAM, 13);
  if (p.charge > 0 && p.hold) {
    const f = Math.min(1, p.charge / 0.8);
    box(c, p.x - 30, ty - 30, 60, 10, 5, '#34404f', 2);
    box(c, p.x - 30, ty - 30, 60 * f, 10, 5, '#3ecf8e', 2);
    // Where it will land.
    const d = 150 + f * 300;
    c.setLineDash([8, 8]);
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(29,27,24,.5)';
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(p.x + p.dx * d, p.y + p.dy * d);
    c.stroke();
    c.setLineDash([]);
  }
}

function loose(c: C, l: Loose, now: number, calm: boolean) {
  // About to be tidied away: it blinks.
  const life = l.kind === 'bag' ? BAG_LIFE : LOOSE_LIFE;
  const fading = l.kind !== 'bucket' && !l.fly && l.age > life - BLINK;
  if (fading && !calm && Math.floor(now * 7) % 2) return;
  const bob = l.fly || calm ? 0 : Math.sin(now * 3 + l.id) * 2;
  c.save();
  if (fading && calm) c.globalAlpha = 0.5;
  c.save();
  c.globalAlpha *= 0.2;
  c.beginPath();
  c.ellipse(l.x, l.y, 18, 6, 0, 0, Math.PI * 2);
  c.fillStyle = INK;
  c.fill();
  c.restore();
  const size = l.kind === 'bag' ? 46 : l.kind === 'bucket' ? 48 : 38;
  const y = l.y - size / 2 - l.z + bob;
  if (l.fly && !calm) {
    c.save();
    c.translate(l.x, y);
    c.rotate(now * 10);
    drawSupply(c, l.kind, 0, 0, size, TEAM_COLORS[l.tint ?? 0]);
    c.restore();
  } else drawSupply(c, l.kind, l.x, y, size, TEAM_COLORS[l.tint ?? 0]);
  if (l.kind === 'bag' && l.bag?.length)
    l.bag.forEach((k, i) => {
      drawSupply(c, k, l.x - (l.bag?.length ?? 1) * 9 + 9 + i * 18, y - 30, 18);
    });
  c.restore();
}

/** An arrow in the player's colour from the player toward where its thing should go, and a marker there. */
function guide(c: C, p: Player, g: Guide, now: number, calm: boolean) {
  const col = TEAM_COLORS[p.team];
  c.save();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.fillStyle = col;
  // The marker, bobbing over the place.
  const bob = calm ? 0 : Math.sin(now * 6 + p.x) * 6;
  const mx = g.x;
  const my = g.y - 42 + bob;
  c.beginPath();
  c.moveTo(mx - 9, my - 30);
  c.lineTo(mx + 9, my - 30);
  c.lineTo(mx + 9, my - 12);
  c.lineTo(mx + 21, my - 12);
  c.lineTo(mx, my + 10);
  c.lineTo(mx - 21, my - 12);
  c.lineTo(mx - 9, my - 12);
  c.closePath();
  c.fill();
  c.stroke();
  // The arrow beside the player, unless it is already there.
  const dx = g.x - p.x;
  const dy = g.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 80) {
    const ux = dx / d;
    const uy = dy / d;
    const cx = p.x + ux * 62;
    const cy = p.y - 34 + uy * 46;
    c.translate(cx, cy);
    c.rotate(Math.atan2(uy, ux));
    c.beginPath();
    c.moveTo(22, 0);
    c.lineTo(-8, -17);
    c.lineTo(-2, 0);
    c.lineTo(-8, 17);
    c.closePath();
    c.fill();
    c.stroke();
  }
  c.restore();
}

function cat(c: C, k: Cat, now: number, calm: boolean) {
  const t = calm ? 0 : now;
  c.save();
  c.translate(k.x, k.y);
  c.scale(k.face, 1);
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.fillStyle = '#e89b2d';
  const leg = Math.sin(t * 18) * 5;
  c.beginPath();
  c.moveTo(-24, -26);
  c.quadraticCurveTo(-46, -40, -40, -62 + leg);
  c.stroke();
  c.beginPath();
  c.ellipse(0, -22, 26, 14, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  for (const lx of [-14, 12]) {
    c.beginPath();
    c.moveTo(lx, -10);
    c.lineTo(lx + leg * (lx > 0 ? 1 : -1), 0);
    c.stroke();
  }
  c.beginPath();
  c.arc(24, -36, 13, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(16, -46);
  c.lineTo(18, -58);
  c.lineTo(26, -48);
  c.moveTo(28, -48);
  c.lineTo(36, -56);
  c.lineTo(36, -42);
  c.fill();
  c.stroke();
  c.fillStyle = INK;
  c.fillRect(27, -39, 3, 3);
  c.restore();
  if (k.item) drawSupply(c, k.item, k.x + 38 * k.face, k.y - 30, 28);
}

let dark: HTMLCanvasElement | null = null;
function blackout(c: C, sim: EvacSim) {
  if (!dark) {
    dark = document.createElement('canvas');
    dark.width = W / 2;
    dark.height = H / 2;
  }
  const d = dark.getContext('2d');
  if (!d) return;
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, W / 2, H / 2);
  d.fillStyle = 'rgba(8,10,18,.88)';
  d.fillRect(0, 0, W / 2, H / 2);
  d.globalCompositeOperation = 'destination-out';
  for (const p of sim.players) {
    const r = 80;
    const x = p.x / 2;
    const y = (p.y - 60) / 2;
    const g = d.createRadialGradient(x, y, r * 0.4, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g;
    d.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.drawImage(dark, 0, 0, W, H);
}

export function scene(c: C, sim: EvacSim, now: number, pops: Pop[], calm: boolean) {
  room(c, now, calm);
  shelf(c, sim);
  for (const d of sim.puddles) {
    c.beginPath();
    c.ellipse(d.x, d.y, d.r, d.r * 0.45, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(141,187,224,.9)';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#4b8cc4';
    c.stroke();
  }
  for (const s of sim.stations) if (s.kind !== 'pack') station(c, sim, s);
  for (const e of sim.queue) evacuee(c, e, now, calm);

  // Everything standing on the floor, back to front; a pack table hides the legs of whoever is behind it.
  const things: { y: number; draw: () => void }[] = [];
  for (const s of sim.stations) if (s.kind === 'pack') things.push({ y: s.y + s.h, draw: () => station(c, sim, s) });
  for (const l of sim.loose) things.push({ y: l.y, draw: () => loose(c, l, now, calm) });
  for (const p of sim.players) things.push({ y: p.y, draw: () => player(c, p, now, calm) });
  const k = sim.cat;
  if (k) things.push({ y: k.y, draw: () => cat(c, k, now, calm) });
  things.sort((a, b) => a.y - b.y);
  for (const t of things) t.draw();

  // Drips falling into the puddles.
  if (!calm)
    for (const d of sim.puddles) {
      if (!d.drip) continue;
      const f = (now * 1.6 + d.x) % 1;
      c.beginPath();
      c.ellipse(d.x, d.y - 240 * (1 - f), 5, 8, 0, 0, Math.PI * 2);
      c.fillStyle = '#4b8cc4';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
    }
  if (sim.wet) {
    c.fillStyle = 'rgba(75,140,196,.5)';
    c.fillRect(0, 620, W, H - 620);
    c.fillStyle = '#2f6fae';
    c.fillRect(0, 620, W, 5);
  }
  if (sim.dark) blackout(c, sim);

  // People's arrows, over the dark too: computer players find their own way.
  if (sim.t >= 0 && !sim.over)
    for (const p of sim.players) {
      if (p.bot || p.gone || p.down > 0) continue;
      const g = sim.guide(p);
      if (g) guide(c, p, g, now, calm);
    }

  for (const p of pops) {
    const f = p.age / 1.2;
    c.save();
    c.globalAlpha = Math.max(0, 1 - Math.max(0, f - 0.6) / 0.4);
    c.font = `700 24px ${HEAD}`;
    const w = c.measureText(p.text).width + 28;
    const y = p.y - f * 40;
    box(c, p.x - w / 2, y - 18, w, 36, 12, p.tone === 'good' ? '#3ecf8e' : p.tone === 'bad' ? '#e5482e' : '#f2c230', 3);
    c.fillStyle = p.tone === 'bad' ? CREAM : INK;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(p.text, p.x, y + 1);
    c.restore();
  }
}
