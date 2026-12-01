// EMBERFALL — weather.js
// The sky: a weather state machine (clear, rain, fog, wind, storm), rain
// drops, drifting clouds, lightning flashes and wind gusts that bend the
// grass. Weather changes what the night feels like and how cold it gets.

import { VIEW_W, VIEW_H, clamp } from './config.js';

export function createWeather() {
  return {
    type: 'clear',
    timer: 50,
    intensity: 0, // 0..1, eases in/out on change
    targetIntensity: 0,
    rainDrops: [],
    clouds: [],
    lightningT: 0,
    lightningFlash: 0,
    windGust: 0,
    windDir: 1,
    fogDrift: 0,
  };
}

function makeClouds(rng) {
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    clouds.push({
      x: rng() * VIEW_W, y: 20 + rng() * 160,
      w: 120 + rng() * 180, h: 26 + rng() * 26,
      speed: 6 + rng() * 14, alpha: 0.10 + rng() * 0.12,
    });
  }
  return clouds;
}

export function initWeather(w, rng) {
  w.clouds = makeClouds(rng);
  w.rainDrops = [];
  for (let i = 0; i < 110; i++) {
    w.rainDrops.push({
      x: rng() * (VIEW_W + 120), y: rng() * VIEW_H,
      v: 520 + rng() * 320, len: 12 + rng() * 8,
    });
  }
}

const WEATHER_TABLE = [
  ['clear', 0.52],
  ['rain', 0.20],
  ['fog', 0.14],
  ['wind', 0.09],
  ['storm', 0.05],
];

export function pickWeather(rng) {
  let roll = rng();
  for (const [type, weight] of WEATHER_TABLE) {
    roll -= weight;
    if (roll <= 0) return type;
  }
  return 'clear';
}

export function updateWeatherState(w, dt, isNight, rng) {
  w.timer -= dt;
  if (w.timer <= 0) {
    const next = pickWeather(rng);
    w.type = next;
    w.timer = 45 + rng() * 55;
    w.targetIntensity = next === 'clear' ? 0 : next === 'storm' ? 1 : 0.7;
    if (next === 'storm') w.lightningT = 2 + rng() * 4;
    if (next === 'wind') { w.windGust = 1; w.windDir = rng() < 0.5 ? -1 : 1; }
  }
  // Ease intensity toward its target.
  const rate = dt * 0.5;
  if (w.intensity < w.targetIntensity) w.intensity = Math.min(w.targetIntensity, w.intensity + rate);
  else if (w.intensity > w.targetIntensity) w.intensity = Math.max(w.targetIntensity, w.intensity - rate);

  // Rain falls.
  if (w.type === 'rain' || w.type === 'storm') {
    const speed = w.type === 'storm' ? 1.5 : 1;
    for (const d of w.rainDrops) {
      d.y += d.v * speed * dt;
      d.x -= (40 + w.windGust * 120) * dt;
      if (d.y > VIEW_H) { d.y = -20; d.x = Math.random() * (VIEW_W + 140); }
      if (d.x < -20) d.x = VIEW_W + 20;
    }
  }
  // Clouds drift, faster in wind.
  const cloudSpeed = w.type === 'wind' ? 2.6 : w.type === 'storm' ? 2.0 : 1;
  for (const c of w.clouds) {
    c.x += c.speed * cloudSpeed * dt * w.windDir;
    if (c.x - c.w > VIEW_W) c.x = -c.w;
    if (c.x + c.w < 0) c.x = VIEW_W + c.w;
  }
  // Lightning.
  if (w.type === 'storm') {
    w.lightningT -= dt;
    if (w.lightningT <= 0) {
      w.lightningFlash = 0.28;
      w.lightningT = 3 + Math.random() * 7;
    }
  }
  w.lightningFlash = Math.max(0, w.lightningFlash - dt);
  // Wind gusts come and go.
  if (w.type === 'wind') {
    w.windGust = 0.5 + Math.sin(w.timer * 0.7) * 0.5;
  } else {
    w.windGust = Math.max(0, w.windGust - dt * 0.4);
  }
  w.fogDrift += dt * 0.05;
  void isNight;
}

// Cold penalty of the current weather, in degrees of temperature target.
export function weatherCold(w) {
  if (w.type === 'rain') return -4;
  if (w.type === 'storm') return -7;
  if (w.type === 'fog') return -2;
  if (w.type === 'wind') return -3;
  return 0;
}

// How much the weather dims the light (storm clouds darken the day).
export function weatherDarkness(w) {
  if (w.type === 'storm') return 0.25 * w.intensity;
  if (w.type === 'rain') return 0.15 * w.intensity;
  if (w.type === 'fog') return 0.08 * w.intensity;
  return 0;
}

export function weatherLabel(w) {
  if (w.type === 'clear') return '☀️ Clear';
  if (w.type === 'rain') return '🌧️ Rain';
  if (w.type === 'fog') return '🌫️ Fog';
  if (w.type === 'wind') return '💨 Windy';
  if (w.type === 'storm') return '⛈️ Storm';
  return w.type;
}

// Screen-space weather drawing: clouds, rain, fog banks, lightning flash.
export function drawWeatherFx(ctx, w, time) {
  // Clouds (soft white blobs drifting over the world).
  for (const c of w.clouds) {
    const alpha = c.alpha * (0.5 + w.intensity * 0.8) * (w.type === 'storm' ? 1.6 : 1);
    ctx.fillStyle = w.type === 'storm' ? `rgba(40,40,60,${Math.min(0.5, alpha + 0.2)})` : `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.w / 2, c.h / 2, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + c.w * 0.25, c.y + 6, c.w / 3, c.h / 2.4, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - c.w * 0.25, c.y + 8, c.w / 3.2, c.h / 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rain.
  if ((w.type === 'rain' || w.type === 'storm') && w.intensity > 0.05) {
    ctx.strokeStyle = `rgba(180,200,255,${0.45 * w.intensity})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of w.rainDrops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 3 - w.windGust * 6, d.y + d.len);
    }
    ctx.stroke();
    // Rain darkens the ground a touch.
    ctx.fillStyle = `rgba(20,30,60,${0.06 * w.intensity})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Fog banks.
  if (w.type === 'fog' && w.intensity > 0.05) {
    for (let i = 0; i < 3; i++) {
      const fx = ((Math.sin(time * 0.07 + i * 2.1) * 0.5 + 0.5) * (VIEW_W + 400)) - 200;
      const fy = VIEW_H * (0.25 + i * 0.25);
      ctx.fillStyle = `rgba(200,210,220,${0.09 * w.intensity})`;
      ctx.beginPath(); ctx.ellipse(fx, fy, 420, 110, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Wind: streaking leaves.
  if (w.type === 'wind' && w.intensity > 0.1) {
    ctx.fillStyle = `rgba(140,180,90,${0.5 * w.intensity})`;
    for (let i = 0; i < 12; i++) {
      const lx = ((i * 173.3 + time * 260 * w.windDir) % (VIEW_W + 80) + VIEW_W + 80) % (VIEW_W + 80) - 40;
      const ly = (i * 97.7) % VIEW_H + Math.sin(time * 3 + i) * 12;
      ctx.beginPath(); ctx.ellipse(lx, ly, 5, 2, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Lightning flash.
  if (w.lightningFlash > 0) {
    ctx.fillStyle = `rgba(220,230,255,${w.lightningFlash * 1.4})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  void clamp;
}
