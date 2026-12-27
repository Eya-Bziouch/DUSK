/** Three soft bell notes. Rising when it is time to rest or stop, falling when it is time to study again. */
export function chime(rising: boolean): void {
  const audio = new AudioContext();
  const notes = [523.25, 659.25, 783.99];
  if (!rising) notes.reverse();
  notes.forEach((frequency, i) => {
    const at = audio.currentTime + 0.05 + i * 0.22;
    for (const [ratio, level] of [[1, 0.16], [2.01, 0.035]] as const) {
      const tone = new OscillatorNode(audio, { frequency: frequency * ratio });
      const gain = new GainNode(audio, { gain: 0 });
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
      tone.connect(gain).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 1.45);
    }
  });
  setTimeout(() => void audio.close(), 2500);
}
