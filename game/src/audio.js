// Every sound in the game, synthesised with WebAudio: no audio files, nothing to
// download, nothing to load. The context is created on the first user gesture, so
// the browser's autoplay rules never block it; M toggles mute.

import { MUTE_KEY } from './config.js';

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function createAudio() {
  let context = null;
  let master = null;
  let muted = readMuted();

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** The first click or keypress wakes the audio; call it from any gesture. */
  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(freq, seconds, type, volume, when, slideTo) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + (when || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + seconds);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume || 0.2, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  function noise(seconds, volume, when, lowpass) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + (when || 0);
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume || 0.25, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock,
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // Storage can be off: the mute then lasts this visit only.
      }
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    /** Two quick descending clucks: the turkey announcing itself. */
    gobble() {
      tone(620, 0.09, 'square', 0.16, 0, 420);
      tone(560, 0.09, 'square', 0.16, 0.1, 380);
      tone(700, 0.12, 'square', 0.14, 0.2, 480);
    },
    jump() {
      tone(280, 0.16, 'sine', 0.2, 0, 620);
    },
    slide() {
      noise(0.14, 0.12, 0, 900);
    },
    pickup() {
      tone(660, 0.08, 'sine', 0.18);
      tone(880, 0.1, 'sine', 0.18, 0.07);
      tone(1320, 0.12, 'sine', 0.14, 0.14);
    },
    shield() {
      tone(392, 0.1, 'triangle', 0.2);
      tone(523, 0.14, 'triangle', 0.2, 0.09);
    },
    dash() {
      noise(0.3, 0.16, 0, 2400);
      tone(440, 0.28, 'sawtooth', 0.1, 0, 990);
    },
    /** A stumble: a thud and a startled squawk. */
    stumble() {
      noise(0.18, 0.3, 0, 500);
      tone(500, 0.14, 'square', 0.16, 0.02, 240);
    },
    knifeThrow() {
      noise(0.22, 0.12, 0, 3200);
    },
    /** The farmer spots the turkey: a two-note alarm sting. */
    alarm() {
      tone(220, 0.16, 'sawtooth', 0.2, 0, 220);
      tone(311, 0.2, 'sawtooth', 0.2, 0.16, 311);
    },
    hide() {
      tone(330, 0.2, 'sine', 0.14, 0, 180);
      noise(0.2, 0.08, 0.05, 700);
    },
    caught() {
      tone(392, 0.18, 'sawtooth', 0.2, 0, 392);
      tone(370, 0.18, 'sawtooth', 0.2, 0.18, 370);
      tone(349, 0.18, 'sawtooth', 0.2, 0.36, 349);
      tone(311, 0.5, 'sawtooth', 0.2, 0.54, 233);
    },
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => tone(freq, 0.22, 'triangle', 0.2, i * 0.13));
      tone(1319, 0.4, 'triangle', 0.18, 0.55);
    },
    click() {
      tone(700, 0.05, 'sine', 0.14);
    },
  };
}
