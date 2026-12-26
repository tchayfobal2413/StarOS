// The short sounds of the alerts.

let audio = null;
// Safari only plays sound after a tap: the first tap anywhere unlocks it.
document.addEventListener('pointerdown', () => {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* no Web Audio */ }
}, { once: false, passive: true });

/** `tones`: frequencies played one after the other, each `length` seconds long. */
export function play(tones, { length = 0.26, gap = 0.06, volume = 0.25, type = 'square' } = {}) {
  if (!audio) return;
  const t0 = audio.currentTime + 0.05;
  tones.forEach((frequency, i) => {
    const osc = audio.createOscillator(), gain = audio.createGain(), at = t0 + i * (length + gap);
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.02, length / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  });
}

export const beep = (times = 3) => play(Array.from({ length: times }, (_, i) => (i % 2 ? 660 : 880)));
