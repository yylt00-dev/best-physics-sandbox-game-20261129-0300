// audio.js — all sounds are synthesized with WebAudio oscillators, so the
// game ships no audio files and makes no network request. Audio starts only
// after the player's first interaction (browser autoplay rules).

export function makeAudio() {
  let ctx = null;
  let enabled = true;
  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (!enabled) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  function noise(dur, gain, lowpass) {
    if (!enabled) return;
    const c = ensure();
    if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start();
  }
  return {
    unlock() {
      ensure();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    get enabled() {
      return enabled;
    },
    pop() {
      tone(520, 0.09, 'sine', 0.12, 760);
    },
    thud(strength) {
      const v = Math.min(1, strength / 900);
      if (v < 0.12) return;
      tone(120, 0.12, 'triangle', 0.1 * v, 55);
      noise(0.08, 0.08 * v, 900);
    },
    boom() {
      noise(0.5, 0.5, 700);
      tone(90, 0.45, 'sine', 0.35, 32);
    },
    win() {
      tone(523, 0.16, 'sine', 0.16);
      setTimeout(() => tone(659, 0.16, 'sine', 0.16), 140);
      setTimeout(() => tone(784, 0.3, 'sine', 0.18), 280);
    },
    click() {
      tone(700, 0.05, 'square', 0.05);
    },
  };
}
