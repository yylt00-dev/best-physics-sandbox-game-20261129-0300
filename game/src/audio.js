// Tiny synthesized sound effects: no audio files, just WebAudio oscillators and
// filtered noise, created on the first user gesture. Silent until then (and in
// screenshot mode, where there is no gesture at all).

let ctx = null;
let lastThud = 0;

export function ensureAudio() {
  if (ctx) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, gainValue, slideTo) {
  if (!ctx || ctx.state === 'suspended') return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

function noiseBurst(dur, gainValue, cutoff) {
  if (!ctx || ctx.state === 'suspended') return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
}

/** A soft thud for a hard impact; throttled so a pile settling stays quiet. */
export function playThud(speed) {
  if (!ctx) return;
  const now = performance.now();
  if (now - lastThud < 90) return;
  lastThud = now;
  const volume = Math.min(0.25, 0.05 + speed / 4000);
  tone(90 + Math.min(60, speed / 20), 0.12, 'sine', volume, 55);
}

/** A bright two-note pop when a star is collected. */
export function playStar() {
  tone(880, 0.12, 'triangle', 0.18);
  setTimeout(() => tone(1318, 0.18, 'triangle', 0.18), 70);
}

/** A low boom with a noise burst. */
export function playBoom() {
  noiseBurst(0.5, 0.4, 900);
  tone(70, 0.4, 'sine', 0.3, 35);
}
