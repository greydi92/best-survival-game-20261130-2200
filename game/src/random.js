// EMBERFALL — random.js
// Seeded randomness: a tiny mulberry32 PRNG plus value noise, so the island
// is the same for a given seed and every screenshot state is reproducible.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 974634239) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t) { return t * t * (3 - 2 * t); }

// Value noise in [0, 1): bilinear interpolation of hashed lattice points.
export function valueNoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  const u = smooth(xf), v = smooth(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Fractal brownian motion: several octaves of value noise, still [0, 1).
export function fbm(x, y, seed, octaves) {
  let sum = 0, amp = 0.5, freq = 1, total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + i * 101);
    total += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / total;
}

// Pick a point inside the island (away from the water rim).
export function randomLandPoint(rng, margin) {
  const m = margin ?? 6;
  const x = (m + rng() * (96 - m * 2)) * 32 + 16;
  const y = (m + rng() * (96 - m * 2)) * 32 + 16;
  return { x, y };
}

// Shuffle a copy of an array with the given rng.
export function shuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}

// Weighted pick: entries are [value, weight].
export function weightedPick(rng, entries) {
  let total = 0;
  for (const [, w] of entries) total += w;
  let roll = rng() * total;
  for (const [v, w] of entries) {
    roll -= w;
    if (roll <= 0) return v;
  }
  return entries[entries.length - 1][0];
}

// A short id for save files and log lines.
export function uid(rng) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 8; i++) s += chars[Math.floor(rng() * chars.length)];
  return s;
}

// ---- Extra RNG helpers --------------------------------------------------------

// A random point on a ring around (cx, cy), radius between rMin and rMax.
export function randomRingPoint(rng, cx, cy, rMin, rMax) {
  const a = rng() * Math.PI * 2;
  const r = rMin + rng() * (rMax - rMin);
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}

// Roll a die with `sides` faces, 1-based.
export function dRoll(rng, sides) {
  return 1 + Math.floor(rng() * sides);
}

// Chance check: true with probability p (0..1).
export function chance(rng, p) {
  return rng() < p;
}

// Pick n distinct items from an array (Fisher–Yates prefix).
export function sampleN(rng, arr, n) {
  const copy = arr.slice();
  const out = [];
  const take = Math.min(n, copy.length);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(rng() * (copy.length - i));
    const t = copy[i]; copy[i] = copy[j]; copy[j] = t;
    out.push(copy[i]);
  }
  return out;
}

// Gaussian-ish value in [0, 1): the average of three rolls clusters centrally.
export function bell(rng) {
  return (rng() + rng() + rng()) / 3;
}

// A stable per-day seed: the same day always rolls the same weather dice.
export function daySeed(baseSeed, day) {
  return (baseSeed + day * 7919) >>> 0;
}
