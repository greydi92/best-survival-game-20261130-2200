// EMBERFALL — audio.js
// All sound is synthesized with WebAudio: no audio files, no network.
// Chop thunks, pickup plinks, hurt thuds, wolf howls, fire crackle and a
// slow original music loop built from a pentatonic walk.

import { MUSIC_NOTES, MUSIC_ROOT } from './config.js';

export function createAudio() {
  const a = {
    ctx: null, master: null, musicGain: null, sfxGain: null,
    enabled: true, musicOn: true, musicTimer: 0, noteIndex: 0,
    crackleTimer: 0, started: false, muted: false,
  };
  return a;
}

export function audioInit(a) {
  if (a.started) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    a.ctx = new AC();
    a.master = a.ctx.createGain();
    a.master.gain.value = 0.5;
    a.master.connect(a.ctx.destination);
    a.musicGain = a.ctx.createGain();
    a.musicGain.gain.value = 0.16;
    a.musicGain.connect(a.master);
    a.sfxGain = a.ctx.createGain();
    a.sfxGain.gain.value = 0.9;
    a.sfxGain.connect(a.master);
    a.started = true;
  } catch (e) { /* audio unavailable: game still plays silently */ }
}

export function audioResume(a) {
  if (a.ctx && a.ctx.state === 'suspended') a.ctx.resume().catch(() => {});
}

export function audioSetMuted(a, muted) {
  a.muted = muted;
  if (a.master) a.master.gain.value = muted ? 0 : 0.5;
}

function tone(a, freq, dur, type, vol, when, slideTo) {
  if (!a.ctx || !a.sfxGain || a.muted) return;
  const t0 = a.ctx.currentTime + (when || 0);
  const osc = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(a.sfxGain);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(a, dur, vol, filterFreq, when) {
  if (!a.ctx || !a.sfxGain || a.muted) return;
  const t0 = a.ctx.currentTime + (when || 0);
  const len = Math.max(1, Math.floor(a.ctx.sampleRate * dur));
  const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  const filter = a.ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = filterFreq || 1200;
  const g = a.ctx.createGain();
  g.gain.value = vol || 0.25;
  src.connect(filter); filter.connect(g); g.connect(a.sfxGain);
  src.start(t0);
}

export const SFX = {
  chop(a) { noiseBurst(a, 0.09, 0.5, 900); tone(a, 140, 0.08, 'triangle', 0.25, 0, 70); },
  mine(a) { tone(a, 320, 0.07, 'square', 0.12, 0, 180); noiseBurst(a, 0.06, 0.3, 2400); },
  pickup(a) { tone(a, 660, 0.09, 'sine', 0.25); tone(a, 990, 0.12, 'sine', 0.2, 0.07); },
  eat(a) { tone(a, 300, 0.1, 'sine', 0.25, 0, 180); tone(a, 380, 0.1, 'sine', 0.2, 0.1, 240); },
  craft(a) { tone(a, 523, 0.12, 'triangle', 0.25); tone(a, 659, 0.12, 'triangle', 0.25, 0.09); tone(a, 784, 0.18, 'triangle', 0.25, 0.18); },
  build(a) { noiseBurst(a, 0.25, 0.4, 700); tone(a, 180, 0.2, 'triangle', 0.3, 0.05, 90); },
  hurt(a) { tone(a, 110, 0.25, 'sawtooth', 0.35, 0, 55); noiseBurst(a, 0.15, 0.3, 500); },
  swing(a) { noiseBurst(a, 0.12, 0.2, 1800); },
  hit(a) { tone(a, 220, 0.1, 'square', 0.2, 0, 90); noiseBurst(a, 0.08, 0.35, 1500); },
  enemyDie(a) { tone(a, 330, 0.3, 'sawtooth', 0.25, 0, 60); tone(a, 165, 0.4, 'triangle', 0.2, 0.1, 50); },
  howl(a) { tone(a, 520, 0.9, 'sine', 0.16, 0, 880); tone(a, 660, 0.7, 'sine', 0.1, 0.15, 990); },
  roar(a) { tone(a, 90, 0.8, 'sawtooth', 0.4, 0, 45); noiseBurst(a, 0.7, 0.35, 300); },
  fire(a) { noiseBurst(a, 0.3, 0.12, 500); },
  splash(a) { noiseBurst(a, 0.25, 0.3, 900); tone(a, 400, 0.15, 'sine', 0.15, 0, 150); },
  click(a) { tone(a, 800, 0.05, 'square', 0.12); },
  error(a) { tone(a, 160, 0.15, 'square', 0.18, 0, 110); },
  day(a) { tone(a, 523, 0.2, 'sine', 0.22); tone(a, 659, 0.2, 'sine', 0.22, 0.12); tone(a, 784, 0.3, 'sine', 0.22, 0.24); },
  night(a) { tone(a, 392, 0.3, 'sine', 0.2); tone(a, 311, 0.4, 'sine', 0.2, 0.2); },
  win(a) { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(a, f, 0.35, 'triangle', 0.25, i * 0.14)); },
  lose(a) { [392, 330, 262, 196].forEach((f, i) => tone(a, f, 0.4, 'triangle', 0.22, i * 0.18)); },
  sleep(a) { tone(a, 440, 0.4, 'sine', 0.18); tone(a, 330, 0.5, 'sine', 0.18, 0.3); },
  trap(a) { noiseBurst(a, 0.15, 0.45, 3000); tone(a, 200, 0.12, 'square', 0.25, 0, 80); },
  step(a) { noiseBurst(a, 0.05, 0.10, 600); },
  stepGrass(a) { noiseBurst(a, 0.07, 0.08, 1400); },
  chirp(a) { tone(a, 2200 + Math.random() * 800, 0.09, 'sine', 0.08, 0, 2800); tone(a, 2600 + Math.random() * 600, 0.07, 'sine', 0.06, 0.1, 3200); },
  owl(a) { tone(a, 380, 0.25, 'sine', 0.14, 0, 320); tone(a, 340, 0.3, 'sine', 0.12, 0.35, 300); },
  thunder(a) { noiseBurst(a, 0.9, 0.4, 220); tone(a, 60, 0.8, 'sine', 0.3, 0, 40); },
  milestone(a) { tone(a, 784, 0.15, 'triangle', 0.25); tone(a, 1047, 0.25, 'triangle', 0.25, 0.12); },
};

export function playSfx(a, name) {
  if (!a || !a.started || a.muted) return;
  const fn = SFX[name];
  if (fn) { try { fn(a); } catch (e) { /* ignore */ } }
}

// Music: a slow pentatonic walk, one note per beat, drifting root by day/night.
export function updateMusic(a, dt, isNight) {
  if (!a.ctx || !a.musicGain || a.muted) return;
  a.musicTimer -= dt;
  if (a.musicTimer > 0) return;
  a.musicTimer = isNight ? 0.62 : 0.5;
  const scale = MUSIC_NOTES;
  a.noteIndex = (a.noteIndex + (Math.random() < 0.3 ? 2 : 1)) % scale.length;
  const semis = scale[a.noteIndex];
  const root = MUSIC_ROOT * (isNight ? 0.89 : 1);
  const freq = root * Math.pow(2, semis / 12);
  const t0 = a.ctx.currentTime;
  const osc = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
  osc.connect(g); g.connect(a.musicGain);
  osc.start(t0); osc.stop(t0 + 1.5);
  // A soft fifth underneath, every fourth note.
  if (a.noteIndex % 4 === 0) {
    const osc2 = a.ctx.createOscillator();
    const g2 = a.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq / 2, t0);
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.exponentialRampToValueAtTime(0.3, t0 + 0.1);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
    osc2.connect(g2); g2.connect(a.musicGain);
    osc2.start(t0); osc2.stop(t0 + 2.3);
  }
}

// Fire crackle near a lit campfire: random tiny pops.
export function updateAmbience(a, dt, nearFire, isNight, weather) {
  if (!a.ctx || a.muted) return;
  if (nearFire) {
    a.crackleTimer -= dt;
    if (a.crackleTimer <= 0) {
      a.crackleTimer = 0.15 + Math.random() * 0.5;
      noiseBurst(a, 0.05, 0.08 + Math.random() * 0.1, 2000 + Math.random() * 2000);
    }
  }
  // Daytime birdsong, nighttime owl — rare, quiet, alive.
  a.birdTimer = (a.birdTimer || 8) - dt;
  if (a.birdTimer <= 0) {
    a.birdTimer = 9 + Math.random() * 14;
    if (!isNight && Math.random() < 0.7) playSfx(a, 'chirp');
    else if (isNight && Math.random() < 0.5) playSfx(a, 'owl');
  }
  // Thunder rolls when a storm flashes.
  if (weather === 'storm' && Math.random() < dt * 0.08) playSfx(a, 'thunder');
}

// Footsteps: call from the player update when the walk phase crosses a beat.
export function playFootstep(a, biome) {
  if (!a || !a.started || a.muted) return;
  playSfx(a, biome === 'shore' ? 'step' : 'stepGrass');
}

// Rain loop: a soft filtered-noise bed that fades with the weather.
// Started lazily on first rain so the title screen stays quiet.
export function updateRainLoop(a, weather, intensity) {
  if (!a.ctx || a.muted) return;
  const want = (weather === 'rain' || weather === 'storm') ? 0.05 + intensity * 0.06 : 0;
  if (want <= 0) {
    if (a.rainNode) { try { a.rainNode.stop(); } catch (e) {} a.rainNode = null; a.rainGain = null; }
    return;
  }
  if (!a.rainNode) {
    const len = a.ctx.sampleRate * 2;
    const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish low rumble
      data[i] = last * 3.2;
    }
    const src = a.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.6;
    const g = a.ctx.createGain();
    g.gain.value = 0;
    src.connect(filter); filter.connect(g); g.connect(a.master);
    src.start();
    a.rainNode = src; a.rainGain = g;
  }
  if (a.rainGain) a.rainGain.gain.setTargetAtTime(want, a.ctx.currentTime, 0.8);
}

// Wind loop: a slow-breathing noise bed for windy weather.
export function updateWindLoop(a, weather, intensity) {
  if (!a.ctx || a.muted) return;
  const want = weather === 'wind' ? 0.04 * intensity : 0;
  if (want <= 0) {
    if (a.windNode) { try { a.windNode.stop(); } catch (e) {} a.windNode = null; a.windGain = null; }
    return;
  }
  if (!a.windNode) {
    const len = a.ctx.sampleRate * 3;
    const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
    const src = a.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 400;
    const g = a.ctx.createGain();
    g.gain.value = 0;
    src.connect(filter); filter.connect(g); g.connect(a.master);
    src.start();
    a.windNode = src; a.windGain = g;
  }
  if (a.windGain) a.windGain.gain.setTargetAtTime(want, a.ctx.currentTime, 1.2);
}
