// Tiny sound effects, synthesised with WebAudio — no audio files, no network.
// Every call is guarded: with no user gesture yet, or no AudioContext, it does nothing.
let context = null;
let unlocked = false;

export function unlockAudio() {
  if (unlocked) return;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    context = new Ctor();
    unlocked = true;
  } catch {
    context = null;
  }
}

function blip(freqFrom, freqTo, seconds, type, gain) {
  if (!context || context.state !== 'running') return;
  try {
    const now = context.currentTime;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), now + seconds);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(amp).connect(context.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export const sfx = {
  chop() { blip(190, 90, 0.09, 'triangle', 0.12); },
  pickup() { blip(620, 880, 0.1, 'sine', 0.1); },
  build() { blip(140, 70, 0.18, 'square', 0.1); },
  eat() { blip(420, 640, 0.12, 'sine', 0.1); },
  hurt() { blip(220, 60, 0.25, 'sawtooth', 0.14); },
  wolf() { blip(520, 180, 0.7, 'sawtooth', 0.05); },
  win() { blip(392, 784, 0.5, 'sine', 0.12); },
  dawn() { blip(330, 660, 0.35, 'sine', 0.07); },
};
