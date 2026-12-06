import { FloodSim, GROUND, type Input, MAT_L, MAT_R, type Player, PW } from './sim';

/**
 * A computer player. It fills empty places on the big screen, so one person can try the game, and it
 * lets a script play whole rounds to check the rules. `skill` 0..1: how well it aims and how often it
 * notices things ahead.
 */
export class Bot {
  private aimFor = -1;
  private think = 0;
  private wander = 0;

  constructor(
    readonly id: string,
    private readonly skill = 0.6,
    private readonly rand: () => number = Math.random,
  ) {}

  input(sim: FloodSim, dt: number): Input {
    const p = sim.players.find((x) => x.id === this.id) as Player;
    const out: Input = { l: false, r: true, j: false, u: false, d: false };
    if (!p || p.state === 'float') return out;
    this.think -= dt;
    this.wander -= dt;

    // Keep a little ahead of the water, but not always flat out.
    const safe = p.x - sim.wave;
    if (safe > 900 && this.wander <= 0 && this.rand() < 0.02) this.wander = 0.6;
    if (this.wander > 0) out.r = false;

    // Jump what is ahead.
    for (const o of sim.obstacles) {
      const ahead = o.x - (p.x + PW / 2);
      if (ahead > 0 && ahead < 70 + this.rand() * 30 && GROUND - o.h < p.y - 4) out.j = true;
    }

    if (p.carry) {
      const k = sim.truck;
      if (sim.truckHere && k.phase === 'wait') {
        const mid = k.sx + (MAT_L + MAT_R) / 2;
        // Stand somewhere a throw can reach, then hold the button and let go at the right swing.
        if (!p.aiming) {
          if (this.aimFor < 0) this.aimFor = this.bestPower(sim, p, mid);
          if (this.aimFor >= 0) out.u = true;
          else out.r = p.x - sim.camX < mid - 300;
        } else {
          out.r = false;
          const now = FloodSim.power(p.aimT);
          const miss = (1 - this.skill) * 0.12 * (this.rand() - 0.5);
          out.u = !(Math.abs(now - (this.aimFor + miss)) < 0.04 && p.aimT < 1) && p.aimT < 1.9;
          if (!out.u) this.aimFor = -1;
        }
      } else this.aimFor = -1;
      return out;
    }

    if (p.held && this.think <= 0) {
      this.think = 0.3 + this.rand() * (1.2 - this.skill);
      const ahead = sim.players.some((v) => v !== p && v.x > p.x && v.x - p.x < 520 && v.state !== 'float');
      const behind = sim.players.some((v) => v !== p && v.x < p.x && p.x - v.x < 340 && v.state !== 'float');
      const k = p.held;
      const go =
        k === 'trash' || k === 'durian' || k === 'fish'
          ? ahead
          : k === 'horn' || k === 'peel' || k === 'soap' || k === 'plara' || k === 'chair'
            ? behind
            : true;
      if (go || this.rand() < 0.15) out.u = true;
    }
    return out;
  }

  private bestPower(sim: FloodSim, p: Player, mid: number) {
    let best = -1;
    let gap = 60;
    for (let k = 0; k <= 1; k += 0.02) {
      const x = sim.landing(p, k);
      if (x !== null && Math.abs(x - mid) < gap) {
        gap = Math.abs(x - mid);
        best = k;
      }
    }
    return best;
  }
}
