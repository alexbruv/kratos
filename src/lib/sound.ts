let context: AudioContext | null = null;

/** Browsers only allow sound that starts from a tap, so call this in the click that opens the timer. */
export function unlockSound(): void {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch {
    // No audio available: the timer is still fully usable by sight.
  }
}

export function beep(hz = 660, seconds = 0.14): void {
  if (!context) return;
  const start = context.currentTime;
  const tone = context.createOscillator();
  const gain = context.createGain();
  tone.frequency.value = hz;
  gain.gain.setValueAtTime(0.25, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  tone.connect(gain).connect(context.destination);
  tone.start(start);
  tone.stop(start + seconds);
}
