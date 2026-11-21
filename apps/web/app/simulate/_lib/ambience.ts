/**
 * Rain and thunder made in the browser with Web Audio: no sound files to download. Rain is
 * filtered noise whose loudness and brightness follow the rain; in heavy rain a thunder rumble
 * rolls in every 10–25 s. Starts only after the user turns the sound on (browsers require a tap).
 */
export class Ambience {
  private ctx: AudioContext;
  private rainGain: GainNode;
  private rainFilter: BiquadFilterNode;
  private noise: AudioBuffer;
  private intensity = 0;
  private thunderTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.ctx = new AudioContext();
    const sr = this.ctx.sampleRate;
    // Two seconds of pinkish noise, looped.
    this.noise = this.ctx.createBuffer(1, sr * 2, sr);
    const d = this.noise.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + 0.029591 * w;
      b1 = 0.985 * b1 + 0.032534 * w;
      b2 = 0.95 * b2 + 0.048056 * w;
      d[i] = (b0 + b1 + b2 + w * 0.05) * 0.9;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 1200;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    src.connect(this.rainFilter).connect(this.rainGain).connect(this.ctx.destination);
    src.start();
    this.scheduleThunder();
  }

  /** Rain 0–1. */
  setRain(intensity: number) {
    this.intensity = intensity;
    const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(intensity > 0 ? 0.08 + 0.5 * intensity : 0, t, 0.4);
    this.rainFilter.frequency.setTargetAtTime(900 + 3500 * intensity, t, 0.4);
  }

  private scheduleThunder() {
    this.thunderTimer = setTimeout(
      () => {
        if (this.intensity > 0.55 && this.ctx.state === 'running') this.thunder();
        this.scheduleThunder();
      },
      10000 + Math.random() * 15000,
    );
  }

  private thunder() {
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.35;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 180;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.9 * this.intensity, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.3, t + 1.2);
    g.gain.exponentialRampToValueAtTime(0.001, t + 4.5);
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t, Math.random());
    src.stop(t + 4.6);
  }

  resume() {
    return this.ctx.resume();
  }

  close() {
    if (this.thunderTimer) clearTimeout(this.thunderTimer);
    void this.ctx.close();
  }
}
