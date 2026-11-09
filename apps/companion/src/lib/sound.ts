import type { TimerSound } from "./companion";

const TONES: Record<TimerSound, number[]> = {
  bell: [880],
  double: [880, 660],
  low: [330, 262],
};

/** Plays one of the app's own sounds. `volume` is 0 to 100. */
export function playSound(
  context: AudioContext,
  sound: TimerSound,
  volume = 80,
) {
  const gain = context.createGain();
  gain.gain.value = Math.max(0, Math.min(1, volume / 100)) * 0.4;
  gain.connect(context.destination);
  TONES[sound].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    const start = context.currentTime + index * 0.25;
    oscillator.start(start);
    oscillator.stop(start + 0.2);
  });
}
