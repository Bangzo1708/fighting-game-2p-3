// Sound, synthesised live with WebAudio: no audio files, no network, nothing to load.
// The context is created on the first real gesture (a key or a click), because browsers
// refuse sound before one; until then every call is a silent no-op. Screenshot scenes
// never touch this module, so a staged frame stays silent and deterministic.

export function createAudio() {
  let context = null;
  let master = null;
  let enabled = true;

  /** Call from a key or pointer handler: the one gesture that unlocks sound. */
  function unlock() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
    } catch {
      context = null;
    }
  }

  function tone(freq, dur, type, slideTo, volume) {
    if (context === null || !enabled) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(volume ?? 0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, filterFreq, volume) {
    if (context === null || !enabled) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume ?? 0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock,
    /** Mute or unmute (M key). */
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    get on() {
      return enabled;
    },
    swing() {
      noise(0.09, 2400, 0.16);
    },
    hitLight() {
      tone(190, 0.09, 'square', 70, 0.5);
      noise(0.08, 1400, 0.4);
    },
    hitHeavy() {
      tone(120, 0.16, 'square', 45, 0.65);
      noise(0.14, 900, 0.55);
    },
    hitSpecial() {
      tone(320, 0.22, 'sawtooth', 60, 0.5);
      noise(0.2, 1800, 0.5);
    },
    block() {
      tone(880, 0.06, 'triangle', 660, 0.35);
      noise(0.05, 5200, 0.2);
    },
    jump() {
      tone(300, 0.12, 'sine', 620, 0.2);
    },
    ko() {
      tone(90, 0.5, 'sawtooth', 30, 0.7);
      noise(0.45, 500, 0.6);
    },
    select() {
      tone(660, 0.07, 'triangle', 990, 0.35);
    },
    confirm() {
      tone(520, 0.09, 'triangle', 780, 0.4);
      tone(780, 0.12, 'triangle', 1170, 0.3);
    },
    round() {
      tone(440, 0.1, 'square', 440, 0.3);
      tone(660, 0.16, 'square', 660, 0.3);
    },
  };
}
