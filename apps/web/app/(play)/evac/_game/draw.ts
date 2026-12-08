import { figure, type Pose } from '../../flood/_game/draw';
import {
  BENCH_T,
  benchRecipe,
  type Cat,
  type EvacSim,
  type Evacuee,
  FLOOR_Y,
  H,
  type Loose,
  mirrorX,
  PLUG_T,
  type Player,
  SHELF_W,
  SHELF_X,
  type Station,
  W,
  WATER_T,
} from './sim';
import { drawSupply, TEAM_COLORS } from './supplies';

/** The room on the big screen, drawn from the design: a hall seen from above at an angle. */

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
  c.fillStyle = 'rgba(29,27,24,.55)';
  c.fill();
  c.beginPath();
  c.moveTo(x, y);
  c.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, f));
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function room(c: C, now: number, calm: boolean) {
  c.fillStyle = '#efe6d4';
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(29,27,24,.07)';
  for (let x = 0; x < W; x += 76) c.fillRect(x, FLOOR_Y, 2, H - FLOOR_Y);
  for (let y = FLOOR_Y; y < H; y += 76) c.fillRect(0, y, W, 2);
  // The line down the middle.
  c.globalAlpha = 0.55;
  for (let y = FLOOR_Y; y < H; y += 48) {
    c.fillStyle = '#f2c230';
    c.fillRect(797, y, 6, 24);
    c.fillStyle = INK;
    c.fillRect(797, y + 24, 6, 24);
  }
  c.globalAlpha = 1;
  c.fillStyle = '#d8c8a8';
  c.fillRect(0, 0, W, 200);
  c.fillStyle = '#8a6a3d';
  c.fillRect(0, 196, W, 18);
  c.fillStyle = INK;
  c.fillRect(0, 196, W, 4);
  c.fillRect(0, 210, W, 4);
  // Windows with the rain outside.
  for (const wx of [380, 1030]) {
    c.save();
    box(c, wx, 34, 190, 120, 8, '#435367');
    c.beginPath();
    c.roundRect(wx + 2, 36, 186, 116, 6);
    c.clip();
    c.strokeStyle = 'rgba(255,255,255,.25)';
    c.lineWidth = 2;
    const off = calm ? 0 : (now * 240) % 30;
    for (let i = -6; i < 12; i++) {
      const x0 = wx + i * 30 - off * 0.27;
      c.beginPath();
      c.moveTo(x0 + 40, 36 + off - 30);
      c.lineTo(x0, 200 + off - 30);
      c.stroke();
    }
    c.restore();
  }
  // The counters where the people queue.
  box(c, 250, 240, 32, 620, 8, TEAM_COLORS[0]);
  box(c, 1318, 240, 32, 620, 8, TEAM_COLORS[1]);
}

function shelf(c: C, sim: EvacSim) {
  const cell = (SHELF_W - 20 - 30) / 6;
  box(c, SHELF_X, 92, SHELF_W, 20 + cell * 2 + 6, 10, '#8a6a3d');
  sim.shelf.forEach((k, i) => {
    const x = SHELF_X + 10 + (i % 6) * (cell + 6);
    const y = 102 + Math.floor(i / 6) * (cell + 6);
    box(c, x, y, cell, cell, 6, '#efe2c6', 2);
    drawSupply(c, k, x + cell / 2, y + cell / 2, cell - 6);
  });
  pill(c, 'ชั้นของบริจาค · ใช้ร่วมกัน', 800, 238, INK, CREAM);
}

const LOOKS: Record<Station['kind'], [string, string, string]> = {
  water: ['#8dbbe0', '#4b8cc4', 'ตู้กรอกน้ำ'],
  plug: ['#b9b2a6', '#857e73', 'ปลั๊กชาร์จ'],
  bench: ['#f2c230', '#c49a1f', 'โต๊ะประกอบ'],
  pack: ['#e9d9b8', '#b89a6a', 'โต๊ะแพ็ก'],
};

function station(c: C, sim: EvacSim, s: Station, now: number) {
  const [top, front, name] = LOOKS[s.kind];
  const fh = Math.min(34, s.h * 0.34);
  box(c, s.x, s.y, s.w, s.h, 10, front);
  box(c, s.x, s.y, s.w, s.h - fh, 10, top);
  c.fillStyle = TEAM_COLORS[s.team];
  c.fillRect(s.x + 8, s.y + s.h - fh + 6, 10, fh - 12);
  c.font = `600 14px ${FONT}`;
  c.fillStyle = s.kind === 'plug' || s.kind === 'water' ? CREAM : INK;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(name, s.x + s.w / 2 + 6, s.y + s.h - fh / 2);
  const cx = s.x + s.w / 2;
  const cy = s.y + (s.h - fh) / 2;
  if (s.kind === 'water' || s.kind === 'plug') {
    const k = s.items[0];
    if (k) {
      drawSupply(c, k, cx, cy, 46);
      const busy = (s.kind === 'water' && k === 'bottle') || (s.kind === 'plug' && k === 'powerbankLow');
      if (busy) ring(c, s.x + s.w - 16, s.y + 16, 14, s.t / (s.kind === 'water' ? WATER_T : PLUG_T), '#3ecf8e');
      else ring(c, s.x + s.w - 16, s.y + 16, 14, 1, '#f2c230');
    }
    if (s.kind === 'plug' && sim.dark && k === 'powerbankLow') pill(c, 'ไฟดับ', cx, s.y - 12, '#b3261e', CREAM, 13);
  }
  if (s.kind === 'bench') {
    s.items.forEach((k, i) => {
      drawSupply(c, k, cx + (s.items.length === 1 ? 0 : i === 0 ? -30 : 30), cy, 42);
    });
    if (benchRecipe(s)) ring(c, s.x + s.w - 16, s.y + 16, 14, s.t / BENCH_T, '#3ecf8e');
  }
  if (s.kind === 'pack') {
    if (s.bag) {
      drawSupply(c, 'bag', cx - 34, cy, 58, TEAM_COLORS[s.team]);
      s.bag.forEach((k, i) => {
        drawSupply(c, k, cx + 4 + (i % 2) * 34, cy - 16 + Math.floor(i / 2) * 32, 30);
      });
    } else {
      c.font = `500 13px ${FONT}`;
      c.fillStyle = '#5a534a';
      c.fillText('ถุงใหม่กำลังมา…', cx, cy);
    }
  }
  void now;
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
    const bw = 156;
    const bx = e.team === 0 ? 86 : 1360;
    const n = e.wants.length;
    const size = n > 3 ? 30 : 34;
    const bh = size + 30;
    const by = y - 76;
    const low = e.patience / e.max < 0.3;
    box(c, bx, by, bw, bh, 12, CREAM, 3);
    if (low) {
      c.lineWidth = 3;
      c.strokeStyle = '#b3261e';
      c.stroke();
    }
    e.wants.forEach((k, i) => {
      drawSupply(c, k, bx + 8 + size / 2 + i * (size + 2), by + 6 + size / 2, size);
    });
    const f = Math.max(0, e.patience / e.max);
    box(c, bx + 8, by + bh - 16, bw - 16, 9, 4, '#e9e4dc', 2);
    box(c, bx + 8, by + bh - 16, (bw - 16) * f, 9, 4, f < 0.3 ? '#e5482e' : f < 0.6 ? '#f2c230' : '#3ecf8e', 2);
    if (e.double) pill(c, `${e.who.name} ×2`, bx + bw / 2, by - 12, '#e5482e', CREAM, 13);
  }
  c.restore();
}

function poseOf(p: Player): Pose {
  if (p.down > 0) return 'ragdoll';
  if (p.stun > 0) return 'stun';
  if (p.hold) return p.moving ? 'hold' : 'hold';
  if (p.working) return 'hold';
  return p.moving ? 'run' : 'idle';
}

function player(c: C, sim: EvacSim, p: Player, now: number, calm: boolean) {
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
  if (p.working) ring(c, p.x, ty - 30, 12, (now * 2) % 1, '#f2c230');
  void sim;
}

function loose(c: C, l: Loose, now: number, calm: boolean) {
  const bob = l.fly || calm ? 0 : Math.sin(now * 3 + l.id) * 2;
  c.save();
  c.globalAlpha = 0.2;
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
  d.fillStyle = 'rgba(8,10,18,.9)';
  d.fillRect(0, 0, W / 2, H / 2);
  d.globalCompositeOperation = 'destination-out';
  for (const p of sim.players) {
    const lit = p.hold === 'flashlightOn';
    const r = lit ? 150 : 70;
    const x = (lit ? p.x + p.dx * 60 : p.x) / 2;
    const y = (p.y - 60 + (lit ? p.dy * 60 : 0)) / 2;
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
  for (const s of sim.stations) station(c, sim, s, now);
  for (const e of sim.queue) evacuee(c, e, now, calm);

  // Everything standing on the floor, back to front.
  const things: { y: number; draw: () => void }[] = [];
  for (const l of sim.loose) things.push({ y: l.y, draw: () => loose(c, l, now, calm) });
  for (const p of sim.players) if (!p.gone) things.push({ y: p.y, draw: () => player(c, sim, p, now, calm) });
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
