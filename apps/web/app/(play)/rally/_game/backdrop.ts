import * as THREE from 'three';
import { skyDome } from './models3d';
import { rng } from './track';

/**
 * The made-up land round a land course, painted on canvases: a sun low in the smoke, far mountains,
 * burning hills with smoke columns, a near line of rubber trees, and a band of haze between each.
 * It is drawn first, in its own scene at 1/20 scale round the middle of the course, with a camera
 * that copies the race camera, so near layers really slide past far ones as you drive.
 */

const SCALE = 0.05;

type Paint = (g: CanvasRenderingContext2D, w: number, h: number, ridge: (x: number) => number, r: () => number) => void;

function mix(a: string, b: string, k: number) {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
}

/** A canvas a ridge is painted on; the ridge tiles left to right (whole waves across the width). */
function canvasLayer(w: number, h: number, seed: number, rough: number, paint: Paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const r = rng(seed);
  const waves = [1, 2, 3, 5, 8, 13, 21].map((k, i) => ({ k, a: rough / (1 + i * 0.9), p: r() * 6.3 }));
  const ridge = (x: number) =>
    h * (0.45 + waves.reduce((s, v) => s + v.a * Math.sin((x / w) * v.k * 2 * Math.PI + v.p), 0));
  paint(g, w, h, ridge, r);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** Fills under the ridge, from `top` at the crest to the haze at the bottom. */
function hill(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  ridge: (x: number) => number,
  top: string,
  fog: string,
) {
  const grad = g.createLinearGradient(0, h * 0.1, 0, h);
  grad.addColorStop(0, top);
  grad.addColorStop(0.75, fog);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) g.lineTo(x, ridge(x));
  g.lineTo(w, h);
  g.fill();
}

export class Backdrop {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 400);
  private readonly centre: THREE.Vector3;
  private readonly puffs: { s: THREE.Sprite; x: number; y: number; z: number; ph: number }[] = [];

  constructor(cx: number, cz: number, sky: string, fog: string, phone: boolean) {
    this.centre = new THREE.Vector3(cx, 0, cz);
    const W = phone ? 1024 : 2048;
    const r = rng(91);
    const dome = new THREE.Mesh(
      skyDome(300, sky, fog, r, false),
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.scene.add(dome);
    this.dome = dome;

    // A big hazy sun low in the smoke.
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#fff4d0', '#ffb070'), depthWrite: false }));
    sun.scale.setScalar(70);
    sun.position.set(-150, 55, 210);
    this.scene.add(sun);
    this.sunSprite = sun;

    const fires: number[] = [];
    const layers: [number, number, THREE.CanvasTexture][] = [
      // radius (m), height (m), painting
      [
        2600,
        560,
        canvasLayer(W, 256, 3, 0.16, (g, w, h, ridge) => {
          hill(g, w, h, ridge, mix(fog, '#7a5f7e', 0.45), fog);
          // A pale rim where the light catches the crests.
          g.strokeStyle = mix(fog, '#fff0dc', 0.5);
          g.lineWidth = 2;
          g.beginPath();
          for (let x = 0; x <= w; x += 4) g.lineTo(x, ridge(x) + 1);
          g.stroke();
        }),
      ],
      [
        1900,
        300,
        canvasLayer(W, 256, 8, 0.12, (g, w, h, ridge, rr) => {
          // Fires along the crest: a glow behind, the hill, flames on top, smoke painted rising.
          const spots = Array.from({ length: 6 }, (_, i) => ((i + 0.2 + rr() * 0.6) / 6) * w);
          for (const x of spots) {
            const y = ridge(x);
            const gl = g.createRadialGradient(x, y, 2, x, y, h * 0.45);
            gl.addColorStop(0, 'rgba(255,150,60,0.75)');
            gl.addColorStop(1, 'rgba(255,120,60,0)');
            g.fillStyle = gl;
            g.fillRect(x - h * 0.5, y - h * 0.5, h, h);
            fires.push(x / w);
          }
          hill(g, w, h, ridge, mix(fog, '#4f3b36', 0.65), fog);
          for (const x of spots) {
            const y = ridge(x);
            for (let k = 0; k < 7; k++) {
              const fx = x + (rr() - 0.5) * 40;
              const fy = ridge(fx) + 2;
              const fh = 6 + rr() * 12;
              g.fillStyle = ['#ffd36b', '#ff8a2b', '#ff5a3c'][k % 3]!;
              g.beginPath();
              g.moveTo(fx - 4, fy);
              g.lineTo(fx, fy - fh);
              g.lineTo(fx + 4, fy);
              g.fill();
            }
            for (let k = 0; k < 6; k++) {
              g.fillStyle = `rgba(70,58,52,${0.28 - k * 0.035})`;
              g.beginPath();
              g.arc(x + k * 9, y - 12 - k * 22, 12 + k * 6, 0, Math.PI * 2);
              g.fill();
            }
          }
        }),
      ],
      [
        1350,
        130,
        canvasLayer(W, 256, 21, 0.06, (g, w, h, ridge, rr) => {
          hill(g, w, h, ridge, mix(fog, '#3f4e33', 0.6), fog);
          // A line of rubber trees on the crest, some burnt, a few still burning.
          for (let x = 0; x < w; x += 7 + rr() * 6) {
            const y = ridge(x) + 6;
            const th = 22 + rr() * 16;
            const burnt = rr() < 0.25;
            g.strokeStyle = mix(fog, burnt ? '#2a221d' : '#5a5348', 0.55);
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x, y - th);
            g.stroke();
            if (!burnt) {
              g.fillStyle = mix(fog, ['#35602f', '#40703a', '#2f5429'][Math.floor(rr() * 3)]!, 0.55);
              g.beginPath();
              g.ellipse(x, y - th, 9 + rr() * 5, 7 + rr() * 3, 0, 0, Math.PI * 2);
              g.fill();
            } else if (rr() < 0.4) {
              g.fillStyle = '#ff9a3c';
              g.beginPath();
              g.moveTo(x - 3, y - th + 4);
              g.lineTo(x, y - th - 8);
              g.lineTo(x + 3, y - th + 4);
              g.fill();
            }
          }
        }),
      ],
    ];
    const reps = 3;
    const haze = hazeTex(fog);
    layers.forEach(([R, H, tex], i) => {
      tex.repeat.x = reps;
      const y0 = -70;
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(R * SCALE, R * SCALE, H * SCALE, 64, 1, true),
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
          side: THREE.BackSide,
          fog: false,
        }),
      );
      ring.position.y = (y0 + H / 2) * SCALE;
      ring.renderOrder = i * 2 + 1;
      this.scene.add(ring);
      // A band of haze just in front: the layers behind fade into it.
      const hz = new THREE.Mesh(
        new THREE.CylinderGeometry(R * 0.93 * SCALE, R * 0.93 * SCALE, H * 0.6 * SCALE, 64, 1, true),
        new THREE.MeshBasicMaterial({
          map: haze,
          transparent: true,
          depthWrite: false,
          side: THREE.BackSide,
          fog: false,
        }),
      );
      hz.position.y = (y0 + H * 0.3) * SCALE;
      hz.renderOrder = i * 2 + 2;
      this.scene.add(hz);
      if (i !== 1) return;
      // Smoke rising from the painted fires: puffs that climb, swell and fade, over and over.
      const puff = new THREE.SpriteMaterial({
        map: glowTex('rgba(80,66,58,1)', 'rgba(80,66,58,0)'),
        depthWrite: false,
      });
      for (const f of fires)
        for (let k = 0; k < reps; k++) {
          const a = ((f + k) / reps) * Math.PI * 2;
          const rr = R * 0.97 * SCALE;
          for (let j = 0; j < (phone ? 3 : 5); j++) {
            const s = new THREE.Sprite(puff.clone());
            s.renderOrder = 4;
            this.scene.add(s);
            this.puffs.push({
              s,
              x: Math.sin(a) * rr,
              y: (y0 + H * 0.5) * SCALE,
              z: Math.cos(a) * rr,
              ph: j / 5 + r() * 0.1,
            });
          }
        }
    });
  }

  private dome: THREE.Mesh;
  private sunSprite: THREE.Sprite;

  /** Follow the race camera (turned the same way, moved 1/20 as far) and let the smoke rise. */
  update(main: THREE.PerspectiveCamera, time: number) {
    const c = this.camera;
    c.position.copy(main.position).sub(this.centre).multiplyScalar(SCALE);
    c.quaternion.copy(main.quaternion);
    if (c.fov !== main.fov || c.aspect !== main.aspect) {
      c.fov = main.fov;
      c.aspect = main.aspect;
      c.updateProjectionMatrix();
    }
    this.dome.position.copy(c.position);
    this.sunSprite.position.set(c.position.x - 150, 55, c.position.z + 210);
    for (const p of this.puffs) {
      const k = (time * 0.05 + p.ph) % 1;
      p.s.position.set(p.x + k * 6, p.y + k * 18, p.z);
      p.s.scale.setScalar(4 + k * 14);
      (p.s.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * k) * 0.42;
    }
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mt = m.material as THREE.MeshBasicMaterial | undefined;
      mt?.map?.dispose();
      mt?.dispose();
    });
  }
}

/** A soft round blob, `inner` in the middle fading to `outer`. */
function glowTex(inner: string, outer: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.45, inner.startsWith('#') ? `${inner}cc` : inner);
  gr.addColorStop(1, outer.startsWith('#') ? `${outer}00` : outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Fog colour, solid at the bottom, clear at the top. */
function hazeTex(fog: string) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d')!;
  const col = new THREE.Color(fog);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, `rgba(${rgb},0)`);
  gr.addColorStop(1, `rgba(${rgb},0.85)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
