import type { Verdict } from './door';

let audio: AudioContext | undefined;
/** Phones only play sound after a tap, so the first button calls this. */
export function wakeSound() {
  audio ??= new AudioContext();
  void audio.resume();
}

// Every result has its own melody: [frequency, start, length] in seconds.
const tunes: Record<Verdict['result'], { wave: OscillatorType; notes: [number, number, number][]; buzz: number[] }> = {
  welcome: { wave: 'triangle', notes: [[660, 0, 0.09], [990, 0.09, 0.16]], buzz: [70] },
  already: { wave: 'square', notes: [[440, 0, 0.12], [440, 0.18, 0.12]], buzz: [90, 70, 90] },
  wrong: { wave: 'sawtooth', notes: [[220, 0, 0.18], [147, 0.18, 0.34]], buzz: [400] },
  unknown: { wave: 'square', notes: [[196, 0, 0.09], [196, 0.14, 0.09], [196, 0.28, 0.09]], buzz: [90, 60, 90, 60, 90] }
};

/** The sound and the vibration of a result. */
export function signal(result: Verdict['result'], sound: boolean) {
  const { wave, notes, buzz } = tunes[result];
  navigator.vibrate?.(buzz);
  if (!sound || audio?.state !== 'running') return;
  for (const [frequency, start, length] of notes) {
    const from = audio.currentTime + start;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = wave;
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, from);
    volume.gain.exponentialRampToValueAtTime(wave === 'triangle' ? 0.5 : 0.16, from + 0.012);
    volume.gain.exponentialRampToValueAtTime(0.0001, from + length);
    tone.connect(volume).connect(audio.destination);
    tone.start(from);
    tone.stop(from + length + 0.02);
  }
}
