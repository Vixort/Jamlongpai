import type { Sfx } from './sim';

/** Each sound is a few notes: [frequency in Hz, start, length in seconds, wave]. */
const NOTES: Record<
  Sfx | 'win' | 'tick' | 'go' | 'whoosh' | 'boom' | 'aura' | 'glass' | 'chain',
  [number, number, number, OscillatorType][]
> = {
  // For the Play of the Game scenes.
  whoosh: [
    [160, 0, 0.22, 'sawtooth'],
    [110, 0.08, 0.3, 'sawtooth'],
  ],
  boom: [
    [80, 0, 0.45, 'square'],
    [52, 0.04, 0.6, 'square'],
  ],
  aura: [
    [220, 0, 0.5, 'sawtooth'],
    [330, 0.18, 0.5, 'sawtooth'],
    [440, 0.36, 0.7, 'sawtooth'],
  ],
  glass: [
    [2300, 0, 0.06, 'square'],
    [3100, 0.04, 0.05, 'square'],
    [1800, 0.08, 0.08, 'square'],
    [2700, 0.13, 0.12, 'square'],
  ],
  chain: [
    [1250, 0, 0.05, 'square'],
    [900, 0.07, 0.05, 'square'],
    [1350, 0.14, 0.07, 'square'],
  ],
  hit: [
    [180, 0, 0.08, 'square'],
    [90, 0.05, 0.14, 'square'],
  ],
  boing: [
    [300, 0, 0.08, 'triangle'],
    [600, 0.06, 0.12, 'triangle'],
  ],
  slip: [
    [700, 0, 0.06, 'sawtooth'],
    [350, 0.05, 0.1, 'sawtooth'],
    [175, 0.12, 0.14, 'sawtooth'],
  ],
  throw: [[520, 0, 0.08, 'triangle']],
  save: [
    [660, 0, 0.09, 'triangle'],
    [880, 0.08, 0.09, 'triangle'],
    [1175, 0.16, 0.18, 'triangle'],
  ],
  honk: [
    [330, 0, 0.18, 'square'],
    [330, 0.24, 0.18, 'square'],
  ],
  cluck: [
    [900, 0, 0.04, 'square'],
    [700, 0.06, 0.05, 'square'],
  ],
  splash: [
    [220, 0, 0.12, 'sawtooth'],
    [140, 0.1, 0.2, 'sawtooth'],
  ],
  pick: [[760, 0, 0.06, 'triangle']],
  miss: [
    [260, 0, 0.12, 'triangle'],
    [200, 0.1, 0.16, 'triangle'],
  ],
  eat: [
    [500, 0, 0.05, 'square'],
    [620, 0.07, 0.05, 'square'],
  ],
  tick: [[440, 0, 0.08, 'triangle']],
  go: [[880, 0, 0.25, 'triangle']],
  win: [
    [523, 0, 0.14, 'triangle'],
    [659, 0.13, 0.14, 'triangle'],
    [784, 0.26, 0.14, 'triangle'],
    [1047, 0.39, 0.4, 'triangle'],
  ],
};

let audio: AudioContext | undefined;
const lastAt = new Map<string, number>();

/** Must first be called after a click or key press, or the browser keeps it silent. */
export function sound(name: keyof typeof NOTES) {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    const now = audio.currentTime;
    // Six players can make the same noise at once: play it once.
    if (now - (lastAt.get(name) ?? -1) < 0.08) return;
    lastAt.set(name, now);
    for (const [hz, start, length, type] of NOTES[name]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const from = now + start;
      osc.type = type;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(type === 'triangle' ? 0.16 : 0.06, from);
      gain.gain.exponentialRampToValueAtTime(0.001, from + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(from);
      osc.stop(from + length);
    }
  } catch {
    // No sound on this device: the game plays on.
  }
}
