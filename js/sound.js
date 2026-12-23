// Small synthesised sounds, so there are no audio files to download.
let ctx = null;
let enabled = true;

export const setSound = (on) => { enabled = on; };

// iPad Safari only allows audio after a touch, so this runs on every first tap.
export function unlockSound() {
  if (!enabled) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  ctx ??= new AudioContext();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

function note(freq, at, length, { type = 'sine', volume = 0.18, slide = 1 } = {}) {
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(freq * slide, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

const TUNES = {
  pick: () => note(520, 0, 0.08, { slide: 1.25, volume: 0.1 }),
  move: () => note(300, 0, 0.12, { slide: 1.6 }),
  catch: () => { note(420, 0, 0.09, { type: 'triangle' }); note(660, 0.08, 0.14, { type: 'triangle', slide: 1.2 }); },
  check: () => { note(740, 0, 0.1, { type: 'triangle' }); note(740, 0.14, 0.16, { type: 'triangle' }); },
  oops: () => note(260, 0, 0.16, { slide: 0.75, volume: 0.12 }),
  hint: () => { note(880, 0, 0.12, { volume: 0.1 }); note(1175, 0.1, 0.2, { volume: 0.1 }); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * 0.13, i === 5 ? 0.5 : 0.16, { type: 'triangle' })),
  end: () => [523, 440, 392, 523].forEach((f, i) => note(f, i * 0.18, 0.26, { volume: 0.12 })),
};

export function playSound(name) {
  if (enabled && ctx?.state === 'running') TUNES[name]();
}
