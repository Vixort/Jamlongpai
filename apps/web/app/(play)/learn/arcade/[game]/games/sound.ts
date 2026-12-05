import type { Sound } from './sim';

/** Each sound is a few notes: [frequency in Hz, start, length in seconds]. */
const NOTES: Record<Sound, [number, number, number][]> = {
  tap: [[420, 0, 0.06]],
  beat: [[110, 0, 0.09]],
  good: [[660, 0, 0.1]],
  great: [
    [660, 0, 0.09],
    [990, 0.08, 0.14],
  ],
  bad: [
    [220, 0, 0.12],
    [165, 0.1, 0.18],
  ],
  win: [
    [523, 0, 0.14],
    [659, 0.13, 0.14],
    [784, 0.26, 0.14],
    [1047, 0.39, 0.32],
  ],
  lose: [
    [392, 0, 0.2],
    [330, 0.2, 0.2],
    [262, 0.4, 0.34],
  ],
};

let audio: AudioContext | undefined;

/** Must first be called from a tap or key press, or the browser keeps it silent. */
export function play(sound: Sound) {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    for (const [hz, start, length] of NOTES[sound]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const from = audio.currentTime + start;
      osc.type = 'triangle';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.16, from);
      gain.gain.exponentialRampToValueAtTime(0.001, from + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(from);
      osc.stop(from + length);
    }
  } catch {
    // No sound on this device: the game plays on.
  }
}
