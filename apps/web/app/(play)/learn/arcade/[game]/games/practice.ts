import type { Pen } from './pen';
import type { Lesson, Sim } from './sim';

/** How long the scene runs on after the last lesson. */
const REST = 2;

/**
 * A round that teaches. The scene stops when there is something to do and waits for the player to do it, so nobody
 * can lose. It takes the same steps, taps and buttons as the game it runs.
 */
export class Practice {
  /** What the scene waits for. */
  now: Lesson | null = null;
  private lessons: Lesson[];
  private holding = false;
  private rest = REST;

  constructor(
    readonly sim: Sim,
    /** The level to play afterwards. */
    readonly level: number,
  ) {
    this.lessons = sim.teach();
  }
  get done() {
    return this.rest <= 0;
  }

  step(dt: number) {
    const { now, sim } = this;
    sim.wait = !!now && !this.holding;
    sim.step(dt);
    if (now) {
      if (!this.holding || !now.hold?.()) return;
      this.holding = false;
      this.now = null;
    } else if (this.lessons[0]?.when()) this.now = this.lessons.shift() ?? null;
    else if (!this.lessons.length) this.rest -= dt;
  }
  press(id: string) {
    const { now } = this;
    if (!now || id !== now.id) return;
    this.sim.press(id);
    if (now.hold) this.holding = true;
    else this.now = null;
  }
  release(id: string) {
    // Letting go too early stops the scene until the player holds on again.
    if (this.now?.hold) this.holding = false;
    else this.sim.release(id);
  }
  tap(x: number, y: number) {
    const { now } = this;
    const at = now?.at?.();
    if (now && (now.anywhere || (at && Math.hypot(at[0] - x, at[1] - y) < 80))) this.press(now.id);
  }
  /** Leaves light only on the thing to tap. */
  draw(p: Pen) {
    const at = this.now?.at?.();
    if (!at) return;
    p.ring(at[0], at[1], 2062, 'rgb(15 13 10 / .6)', 4000);
    p.ring(at[0], at[1], 64 + Math.sin(this.sim.clock * 5) * 4, '#ffb547', 6);
  }
}
