type AudioConstructor = typeof AudioContext;
const rulerTickDuration = .006;

// Recreated from Bencho Wake Slider's public demo: Notch, position pitch, 28ms gap.
// https://bencho.dev/?c=wake-slider&theme=light
export function createWakeSound(Audio: AudioConstructor | undefined = globalThis.AudioContext
  ?? (globalThis as typeof globalThis & { webkitAudioContext?: AudioConstructor }).webkitAudioContext) {
  let context: AudioContext | undefined;
  let rulerNoise: AudioBuffer | undefined;
  let last = -Infinity;

  const unlock = () => {
    try {
      if (!Audio) return;
      if (!context || context.state === "closed") {
        context = new Audio();
        rulerNoise = undefined;
        last = -Infinity;
      }
      // A blocked resume can stay pending. Retry from the next real user gesture.
      if (context.state !== "running") return context.resume().catch(() => {});
    } catch { /* Audio support must not affect navigation or dragging. */ }
  };
  const play = (position = .5) => {
    try {
      if (!context || context.state !== "running" || context.currentTime - last < .028) return false;
      const now = context.currentTime;
      const pitch = .75 + Math.min(1, Math.max(0, position)) * .75;
      const tone = context.createOscillator(), filter = context.createBiquadFilter(), gain = context.createGain();
      tone.type = "sine"; tone.frequency.setValueAtTime(230 * pitch, now);
      filter.type = "lowpass"; filter.frequency.value = 820;
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(.048, now + .006);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .049);
      tone.connect(filter).connect(gain).connect(context.destination);
      tone.onended = () => { tone.disconnect(); filter.disconnect(); gain.disconnect(); };
      tone.start(now); tone.stop(now + .069); last = now;
      return true;
    } catch { return false; }
  };
  const playRulerTick = () => {
    try {
      if (!context || context.state !== "running" || context.currentTime - last < rulerTickDuration) return false;
      const now = context.currentTime;
      if (!rulerNoise) {
        rulerNoise = context.createBuffer(1, Math.max(1, Math.round(context.sampleRate * rulerTickDuration)), context.sampleRate);
        const samples = rulerNoise.getChannelData(0);
        for (let index = 0; index < samples.length; index++) {
          samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length) ** 2;
        }
      }
      const tick = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
      tick.buffer = rulerNoise;
      filter.type = "bandpass";
      filter.frequency.value = 2200;
      filter.Q.value = .85;
      gain.gain.value = .2;
      tick.connect(filter).connect(gain).connect(context.destination);
      tick.onended = () => { tick.disconnect(); filter.disconnect(); gain.disconnect(); };
      tick.start(now);
      last = now;
      return true;
    } catch { return false; }
  };

  return { unlock, play, playRulerTick };
}

export const wakeSound = createWakeSound();
