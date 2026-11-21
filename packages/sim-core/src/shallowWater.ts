/**
 * Local-inertial shallow water on a regular grid (Bates, Horritt & Fewtrell 2010, the scheme
 * LISFLOOD-FP uses). Each step updates the discharge across every cell face from the difference
 * in water surface level, keeping the previous discharge (inertia) and slowing it by Manning
 * friction, then moves water between cells by those discharges. Volume is conserved exactly:
 * a cell never gives away more water than it holds.
 *
 * The edges of the grid are closed walls. Callers add and remove water (rain, drains) between steps
 * by writing to `h` directly, and call `setBlocked` when walls change.
 */
export interface ShallowWaterInput {
  width: number;
  height: number;
  /** Cell edge length, metres. */
  cellSize: number;
  /** Ground (bed) level per cell, metres. */
  bed: Float32Array;
  /** Manning roughness per cell, s/m^(1/3). */
  manning: Float32Array;
}

const G = 9.81;
/** Below this flow depth a face carries no water. */
const DRY = 1e-4;

export class ShallowWater {
  readonly width: number;
  readonly height: number;
  readonly dx: number;
  readonly bed: Float32Array;
  /** 1 where water cannot go (buildings, walls). Change it with `setBlocked`. */
  readonly blocked: Uint8Array;
  /** Water depth per cell, metres. */
  readonly h: Float64Array;
  /** Discharge per unit width (m²/s) across the face west of cell (x, y): index y * (width + 1) + x. +x is east. */
  readonly qx: Float64Array;
  /** Discharge per unit width across the face south of cell (x, y): index y * width + x. +y is north. */
  readonly qy: Float64Array;
  /** Cube root of each cell's depth, refreshed every step (Math.cbrt is slow, so faces reuse it). */
  private readonly cbrtH: Float64Array;
  private readonly out: Float64Array;
  /** Per face: g·n² with n averaged over the two cells, or 0 when the face is closed. */
  private readonly gnnX: Float64Array;
  private readonly gnnY: Float64Array;
  private readonly manning: Float32Array;

  constructor(input: ShallowWaterInput) {
    const { width: w, height: ht } = input;
    this.width = w;
    this.height = ht;
    this.dx = input.cellSize;
    this.bed = input.bed;
    this.manning = input.manning;
    const n = w * ht;
    this.blocked = new Uint8Array(n);
    this.h = new Float64Array(n);
    this.cbrtH = new Float64Array(n);
    this.out = new Float64Array(n);
    this.qx = new Float64Array((w + 1) * ht);
    this.qy = new Float64Array(w * (ht + 1));
    this.gnnX = new Float64Array((w + 1) * ht);
    this.gnnY = new Float64Array(w * (ht + 1));
    this.setBlocked(this.blocked);
  }

  /** Replace the walls. Faces touching a blocked cell, and the grid's outer edge, carry no water. */
  setBlocked(mask: Uint8Array): void {
    const { width: w, height: ht, blocked, manning } = this;
    if (mask !== blocked) blocked.set(mask);
    const W1 = w + 1;
    this.gnnX.fill(0);
    this.gnnY.fill(0);
    for (let y = 0; y < ht; y++)
      for (let x = 1; x < w; x++) {
        const c = y * w + x;
        if (blocked[c] || blocked[c - 1]) continue;
        const n = 0.5 * ((manning[c] as number) + (manning[c - 1] as number));
        this.gnnX[y * W1 + x] = G * n * n;
      }
    for (let y = 1; y < ht; y++)
      for (let x = 0; x < w; x++) {
        const c = y * w + x;
        if (blocked[c] || blocked[c - w]) continue;
        const n = 0.5 * ((manning[c] as number) + (manning[c - w] as number));
        this.gnnY[c] = G * n * n;
      }
  }

  reset(): void {
    this.h.fill(0);
    this.qx.fill(0);
    this.qy.fill(0);
  }

  /** Largest stable time step for the current water, seconds (CFL with α = 0.7), capped at `cap`. */
  stableDt(cap = 5, skip?: Uint8Array): number {
    let hmax = 0;
    const h = this.h;
    for (let i = 0; i < h.length; i++) {
      const v = h[i] as number;
      if (v > hmax && !skip?.[i]) hmax = v;
    }
    if (hmax < 1e-3) return cap;
    return Math.min(cap, (0.7 * this.dx) / Math.sqrt(G * hmax));
  }

  /** Total water on the grid, m³. `skip` leaves out cells (e.g. canals that are counted elsewhere). */
  volume(skip?: Uint8Array): number {
    let v = 0;
    for (let i = 0; i < this.h.length; i++) if (!skip?.[i]) v += this.h[i] as number;
    return v * this.dx * this.dx;
  }

  step(dt: number): void {
    const { width: w, height: ht, h, cbrtH, bed, qx, qy, out, gnnX, gnnY, dx } = this;
    const W1 = w + 1;
    const n = h.length;
    for (let c = 0; c < n; c++) {
      const v = h[c] as number;
      cbrtH[c] = v > DRY ? Math.cbrt(v) : 0;
    }
    out.fill(0);
    const gdt = G * dt;
    const invDx = 1 / dx;

    // 1. Discharge on each cell's east and north face, adding up what leaves each cell as we go.
    for (let y = 0; y < ht; y++) {
      const row = y * w;
      const frow = y * W1;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        const hi = h[i] as number;
        const zi = bed[i] as number;
        for (let side = 0; side < 2; side++) {
          let f: number;
          let k: number;
          let j: number;
          if (side === 0) {
            if (x === w - 1) continue;
            f = frow + x + 1;
            k = gnnX[f] as number;
            j = i + 1;
          } else {
            if (y === ht - 1) continue;
            f = i + w;
            k = gnnY[f] as number;
            j = f;
          }
          const q0 = side === 0 ? (qx[f] as number) : (qy[f] as number);
          if (k === 0) continue;
          const hj = h[j] as number;
          if (hi <= DRY && hj <= DRY && q0 === 0) continue;
          const zj = bed[j] as number;
          const ei = zi + hi;
          const ej = zj + hj;
          const hf = Math.max(ei, ej) - Math.max(zi, zj);
          let q = 0;
          if (hf > DRY) {
            // hf^(1/3) from the deeper side's cube root, refined by one Newton step when close.
            let r = (ei > ej ? cbrtH[i] : cbrtH[j]) as number;
            const r3 = r * r * r;
            r = r > 0 && r3 < hf * 1.3 && r3 > hf * 0.7 ? r - (r3 - hf) / (3 * r * r) : Math.cbrt(hf);
            q = (q0 - gdt * hf * (ej - ei) * invDx) / (1 + (k * dt * (q0 < 0 ? -q0 : q0)) / (hf * hf * r));
            // Keep the flow subcritical; the scheme is not built for supercritical flow over dry steps.
            const cap2 = G * hf * hf * hf;
            if (q * q > cap2) q = q > 0 ? Math.sqrt(cap2) : -Math.sqrt(cap2);
            if (q > 0) out[i] = (out[i] as number) + q;
            else out[j] = (out[j] as number) - q;
          }
          if (side === 0) qx[f] = q;
          else qy[f] = q;
        }
      }
    }

    // 2. Never let a cell give away more than it holds: scale its outgoing faces down if needed.
    const k = dt * invDx;
    for (let c = 0; c < n; c++) {
      const leave = (out[c] as number) * k;
      const have = h[c] as number;
      if (leave <= have) continue;
      const s = have / leave;
      const x = c % w;
      const fw = ((c - x) / w) * W1 + x;
      if ((qx[fw] as number) < 0) qx[fw] = (qx[fw] as number) * s;
      if ((qx[fw + 1] as number) > 0) qx[fw + 1] = (qx[fw + 1] as number) * s;
      if ((qy[c] as number) < 0) qy[c] = (qy[c] as number) * s;
      if ((qy[c + w] as number) > 0) qy[c + w] = (qy[c + w] as number) * s;
    }

    // 3. Move the water.
    for (let y = 0; y < ht; y++) {
      const row = y * w;
      const frow = y * W1;
      for (let x = 0; x < w; x++) {
        const c = row + x;
        const v =
          (h[c] as number) +
          ((qx[frow + x] as number) - (qx[frow + x + 1] as number) + (qy[c] as number) - (qy[c + w] as number)) * k;
        h[c] = Math.max(v, 0);
      }
    }
  }
}
