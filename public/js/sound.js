let audioCtx = null;
let enabled = true;

function getContext() {
  if (!enabled) return null;
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundEnabled(value) {
  enabled = Boolean(value);
}

export function isSoundEnabled() {
  return enabled;
}

function playTone({ freq, endFreq = null, duration = 0.08, volume = 0.12, type = 'sine', delay = 0 }) {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playWoodTap() {
  playTone({ freq: 290, endFreq: 165, duration: 0.065, volume: 0.14, type: 'triangle' });
}

export function playSoftClick() {
  playTone({ freq: 420, endFreq: 320, duration: 0.045, volume: 0.08, type: 'sine' });
}

export function playHintChime() {
  playTone({ freq: 523.25, duration: 0.16, volume: 0.09, type: 'sine', delay: 0 });
  playTone({ freq: 659.25, duration: 0.22, volume: 0.08, type: 'sine', delay: 0.08 });
}

export function playMarimbaWin() {
  const notes = [392.0, 493.88, 587.33, 783.99];
  notes.forEach((freq, idx) => {
    playTone({
      freq,
      duration: 0.28,
      volume: 0.1,
      type: 'triangle',
      delay: idx * 0.09
    });
  });
}

export function playGentleFinish() {
  playTone({ freq: 392.0, duration: 0.18, volume: 0.08, type: 'sine', delay: 0 });
  playTone({ freq: 349.23, duration: 0.24, volume: 0.07, type: 'sine', delay: 0.11 });
}
