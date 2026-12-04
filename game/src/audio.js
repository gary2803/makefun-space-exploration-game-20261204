// Tiny synthesized sound: no audio files, everything is an oscillator.
// Silent until the first user gesture, M toggles mute.
let actx = null;
let muted = false;

export function ensureAudio() {
  if (!actx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC();
    } catch (e) {
      actx = null;
    }
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

export function setMuted(m) {
  muted = m;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!actx || muted) return;
  try {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, actx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, actx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.06, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(g);
    g.connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + dur);
  } catch (e) {
    // Audio is decoration; never let it break the game.
  }
}

export const sfx = {
  ping() { tone(880, 0.5, 'sine', 0.06, 180); },
  scan() { tone(660, 0.12, 'square', 0.035); },
  done() {
    tone(520, 0.1, 'sine', 0.06);
    setTimeout(() => tone(780, 0.16, 'sine', 0.06), 90);
  },
  pickup() { tone(980, 0.08, 'triangle', 0.05); },
  hit() { tone(140, 0.25, 'sawtooth', 0.09, 60); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.06), i * 130));
  },
};
