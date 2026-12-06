/**
 * A small QR code maker (ISO/IEC 18004), byte mode, error correction level M, versions 1–9.
 * Enough for a join link of up to 180 bytes. Written here so the site needs no extra package.
 * Returns the module grid, `true` = dark, without the quiet zone.
 */

/** Error correction codewords per block and number of blocks, level M, versions 1–9. */
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22] as const;
const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5] as const;
const MAX_VERSION = 9;

/** Read from an array the type system cannot prove long enough; every caller stays in range. */
const at = (a: ArrayLike<number>, i: number) => a[i] ?? 0;

export function makeQr(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 1;
  for (; ver <= MAX_VERSION; ver++) if (dataCapacity(ver) * 8 >= 4 + 8 + bytes.length * 8) break;
  if (ver > MAX_VERSION) throw new Error('QR text too long');

  // Data bits: mode 0100 (byte), 8-bit length, the bytes, terminator, padding.
  const bits: number[] = [];
  const put = (v: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1);
  };
  put(4, 4);
  put(bytes.length, 8);
  for (const b of bytes) put(b, 8);
  const capBits = dataCapacity(ver) * 8;
  put(0, Math.min(4, capBits - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capBits; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  const q = new Grid(ver);
  q.drawFunctions();
  q.drawCodewords(withEcc(data, ver));

  let best = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let m = 0; m < 8; m++) {
    q.applyMask(m);
    q.drawFormat(m);
    const s = q.penalty();
    if (s < bestScore) {
      best = m;
      bestScore = s;
    }
    q.applyMask(m); // XOR again undoes it
  }
  q.applyMask(best);
  q.drawFormat(best);
  return q.rows();
}

function rawCodewords(ver: number): number {
  let r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const n = Math.floor(ver / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (ver >= 7) r -= 36;
  }
  return Math.floor(r / 8);
}

function dataCapacity(ver: number): number {
  return rawCodewords(ver) - at(ECC_PER_BLOCK, ver) * at(BLOCKS, ver);
}

/** Split the data into blocks, add Reed–Solomon codewords to each, then interleave. */
function withEcc(data: number[], ver: number): number[] {
  const nBlocks = at(BLOCKS, ver);
  const eccLen = at(ECC_PER_BLOCK, ver);
  const raw = rawCodewords(ver);
  const nShort = nBlocks - (raw % nBlocks);
  const shortData = Math.floor(raw / nBlocks) - eccLen;
  const div = rsDivisor(eccLen);
  const blocks: number[][] = [];
  const eccs: number[][] = [];
  for (let i = 0, k = 0; i < nBlocks; i++) {
    const len = shortData + (i < nShort ? 0 : 1);
    const d = data.slice(k, k + len);
    k += len;
    blocks.push(d);
    eccs.push(rsRemainder(d, div));
  }
  const out: number[] = [];
  for (let i = 0; i <= shortData; i++) for (const b of blocks) if (i < b.length) out.push(at(b, i));
  for (let i = 0; i < eccLen; i++) for (const e of eccs) out.push(at(e, i));
  return out;
}

function gfMul(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function rsDivisor(degree: number): number[] {
  const r = new Array<number>(degree).fill(0);
  r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < r.length; j++) {
      r[j] = gfMul(at(r, j), root) ^ (j + 1 < r.length ? at(r, j + 1) : 0);
    }
    root = gfMul(root, 0x02);
  }
  return r;
}

function rsRemainder(data: number[], div: number[]): number[] {
  const r = new Array<number>(div.length).fill(0);
  for (const b of data) {
    const f = b ^ (r.shift() ?? 0);
    r.push(0);
    for (let i = 0; i < r.length; i++) r[i] = at(r, i) ^ gfMul(at(div, i), f);
  }
  return r;
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** The module grid, kept flat: index y * size + x. */
class Grid {
  readonly size: number;
  private readonly m: Uint8Array;
  private readonly fn: Uint8Array;

  constructor(readonly ver: number) {
    this.size = ver * 4 + 17;
    this.m = new Uint8Array(this.size * this.size);
    this.fn = new Uint8Array(this.size * this.size);
  }

  private dark(x: number, y: number) {
    return at(this.m, y * this.size + x) === 1;
  }

  private set(x: number, y: number, dark: boolean) {
    this.m[y * this.size + x] = dark ? 1 : 0;
    this.fn[y * this.size + x] = 1;
  }

  rows(): boolean[][] {
    return Array.from({ length: this.size }, (_, y) => Array.from({ length: this.size }, (_, x) => this.dark(x, y)));
  }

  drawFunctions() {
    const s = this.size;
    for (let i = 0; i < s; i++) {
      this.set(6, i, i % 2 === 0);
      this.set(i, 6, i % 2 === 0);
    }
    this.finder(3, 3);
    this.finder(s - 4, 3);
    this.finder(3, s - 4);
    const pos = this.alignPositions();
    const n = pos.length;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++)
            this.set(at(pos, i) + dx, at(pos, j) + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    this.drawFormat(0); // reserves the format area; redrawn per mask
    if (this.ver >= 7) {
      let rem = this.ver;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const bits = (this.ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = ((bits >>> i) & 1) === 1;
        const a = s - 11 + (i % 3);
        const b = Math.floor(i / 3);
        this.set(a, b, bit);
        this.set(b, a, bit);
      }
    }
  }

  private finder(x: number, y: number) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && xx < this.size && yy >= 0 && yy < this.size) this.set(xx, yy, d !== 2 && d !== 4);
      }
  }

  private alignPositions(): number[] {
    if (this.ver === 1) return [];
    const n = Math.floor(this.ver / 7) + 2;
    const step = Math.ceil((this.ver * 4 + 4) / (n * 2 - 2)) * 2;
    const r = [6];
    for (let p = this.size - 7; r.length < n; p -= step) r.splice(1, 0, p);
    return r;
  }

  drawFormat(mask: number) {
    const data = mask; // level M = 00 in the top two bits
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    const bit = (i: number) => ((bits >>> i) & 1) === 1;
    const s = this.size;
    for (let i = 0; i <= 5; i++) this.set(8, i, bit(i));
    this.set(8, 7, bit(6));
    this.set(8, 8, bit(7));
    this.set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) this.set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) this.set(s - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) this.set(8, s - 15 + i, bit(i));
    this.set(8, s - 8, true);
  }

  drawCodewords(cw: number[]) {
    const s = this.size;
    let i = 0;
    for (let right = s - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const up = ((right + 1) & 2) === 0;
      for (let v = 0; v < s; v++)
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const y = up ? s - 1 - v : v;
          const k = y * s + x;
          if (!at(this.fn, k) && i < cw.length * 8) {
            this.m[k] = (at(cw, i >>> 3) >>> (7 - (i & 7))) & 1;
            i++;
          }
        }
    }
  }

  applyMask(mask: number) {
    const f = MASKS[mask] ?? (() => false);
    const s = this.size;
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = y * s + x;
        if (!at(this.fn, k) && f(x, y)) this.m[k] = at(this.m, k) ^ 1;
      }
  }

  /** The standard's four penalty rules, used only to pick the easiest mask to scan. */
  penalty(): number {
    const s = this.size;
    let p = 0;
    const lines: string[] = [];
    for (let y = 0; y < s; y++) lines.push(Array.from({ length: s }, (_, x) => (this.dark(x, y) ? '1' : '0')).join(''));
    for (let x = 0; x < s; x++) lines.push(Array.from({ length: s }, (_, y) => (this.dark(x, y) ? '1' : '0')).join(''));
    for (const line of lines) {
      for (const run of line.match(/0+|1+/g) ?? []) if (run.length >= 5) p += run.length - 2;
      const padded = `0000${line}0000`;
      for (const pat of ['10111010000', '00001011101'])
        for (let i = padded.indexOf(pat); i !== -1; i = padded.indexOf(pat, i + 1)) p += 40;
    }
    let dark = 0;
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const c = this.dark(x, y);
        if (c) dark++;
        if (
          x < s - 1 &&
          y < s - 1 &&
          c === this.dark(x + 1, y) &&
          c === this.dark(x, y + 1) &&
          c === this.dark(x + 1, y + 1)
        )
          p += 3;
      }
    const total = s * s;
    p += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
    return p;
  }
}
