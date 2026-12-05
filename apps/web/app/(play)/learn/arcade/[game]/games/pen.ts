const paths = new Map<string, Path2D>();
function path(d: string) {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    paths.set(d, p);
  }
  return p;
}

/** Short words for drawing on a canvas. Colours are CSS colours; `d` is SVG path data and must be a constant. */
export class Pen {
  constructor(
    readonly c: CanvasRenderingContext2D,
    private readonly font: string,
  ) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
  }

  fill(d: string, color: string) {
    this.c.fillStyle = color;
    this.c.fill(path(d));
  }
  line(d: string, color: string, width: number) {
    this.c.strokeStyle = color;
    this.c.lineWidth = width;
    this.c.stroke(path(d));
  }
  /** A line through points that change: x, y, x, y, ... */
  poly(pts: number[], color: string, width: number, dash: number[] = []) {
    const { c } = this;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i] as number, pts[i + 1] as number);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
  }
  /** A filled shape through points that change. */
  area(pts: number[], color: string) {
    const { c } = this;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i] as number, pts[i + 1] as number);
    c.fillStyle = color;
    c.fill();
  }
  dot(x: number, y: number, r: number, color: string) {
    this.c.beginPath();
    this.c.arc(x, y, Math.max(0, r), 0, 7);
    this.c.fillStyle = color;
    this.c.fill();
  }
  ring(x: number, y: number, r: number, color: string, width: number, part = 1) {
    this.c.beginPath();
    this.c.arc(x, y, Math.max(0, r), -Math.PI / 2, -Math.PI / 2 + part * 2 * Math.PI);
    this.c.strokeStyle = color;
    this.c.lineWidth = width;
    this.c.stroke();
  }
  box(x: number, y: number, w: number, h: number, color: string, r = 0) {
    this.c.fillStyle = color;
    if (!r) {
      this.c.fillRect(x, y, w, h);
      return;
    }
    this.c.beginPath();
    this.c.roundRect(x, y, w, h, r);
    this.c.fill();
  }
  /** Draws with the origin moved to (x, y), then turned and scaled. */
  at(x: number, y: number, fn: () => void, turn = 0, sx = 1, sy = sx) {
    const { c } = this;
    c.save();
    c.translate(x, y);
    if (turn) c.rotate(turn);
    if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    fn();
    c.restore();
  }
  alpha(a: number, fn: () => void) {
    const was = this.c.globalAlpha;
    this.c.globalAlpha = was * Math.max(0, a);
    fn();
    this.c.globalAlpha = was;
  }
  private type(size: number) {
    this.c.font = `700 ${size}px ${this.font}`;
  }
  width(s: string, size: number) {
    this.type(size);
    return this.c.measureText(s).width;
  }
  text(s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center') {
    this.type(size);
    this.c.textAlign = align;
    this.c.fillStyle = color;
    this.c.fillText(s, x, y);
  }
}
