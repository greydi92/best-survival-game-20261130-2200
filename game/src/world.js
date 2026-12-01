// EMBERFALL — world.js
// The island: procedural tile map with 3 biomes, resource nodes (trees, rocks,
// berry bushes, grass, fish spots), player-built structures, traps and the
// campfire light sources. Also owns tile queries (walkable, biome at point).

import { TILE, WORLD_W, WORLD_H, BIOMES, GEN, clamp } from './config.js';
import { fbm, mulberry32, randomLandPoint } from './random.js';

export const TILE_WATER = 0;
export const TILE_MEADOW = 1;
export const TILE_FOREST = 2;
export const TILE_SHORE = 3;

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const decor = []; // grass tufts, flowers, pebbles, shells (visual only)
  const nodes = []; // harvestable resource nodes
  const structures = []; // campfires, workbenches, shelters, traps
  const fishSpots = [];
  const spawn = { x: WORLD_W * TILE / 2, y: WORLD_H * TILE / 2 };

  // --- Biome field: fbm decides forest vs meadow, distance decides shore/water.
  const cx = WORLD_W / 2, cy = WORLD_H / 2;
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const dx = (x - cx) / cx, dy = (y - cy) / cy;
      const r = Math.sqrt(dx * dx + dy * dy); // 0 centre .. ~1.41 corner
      const n = fbm(x * 0.09, y * 0.09, seed, 4);
      const n2 = fbm(x * 0.22 + 40, y * 0.22 + 40, seed + 7, 3);
      let t;
      if (r > 0.97) t = TILE_WATER;
      else if (r > 0.86) t = TILE_SHORE;
      else if (n > 0.56) t = TILE_FOREST;
      else t = TILE_MEADOW;
      // Forest clearings: small meadow pockets inside the forest.
      if (t === TILE_FOREST && n2 > 0.72) t = TILE_MEADOW;
      tiles[y * WORLD_W + x] = t;
    }
  }

  // --- A clearing around spawn so the player never spawns inside a tree.
  const sx = Math.floor(spawn.x / TILE), sy = Math.floor(spawn.y / TILE);
  for (let y = sy - 3; y <= sy + 3; y++) {
    for (let x = sx - 3; x <= sx + 3; x++) {
      if (x >= 0 && y >= 0 && x < WORLD_W && y < WORLD_H) tiles[y * WORLD_W + x] = TILE_MEADOW;
    }
  }

  const tileAt = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return TILE_WATER;
    return tiles[ty * WORLD_W + tx];
  };
  const biomeAtPx = (px, py) => {
    const t = tileAt(Math.floor(px / TILE), Math.floor(py / TILE));
    return t === TILE_WATER ? 'water' : t === TILE_FOREST ? 'forest' : t === TILE_SHORE ? 'shore' : 'meadow';
  };
  const isWaterPx = (px, py) => tileAt(Math.floor(px / TILE), Math.floor(py / TILE)) === TILE_WATER;
  const isWalkablePx = (px, py) => {
    if (isWaterPx(px, py)) return false;
    // Structures block movement except traps (walk over them) and campfires (small).
    for (const s of structures) {
      if (s.type === 'trap') continue;
      const dx = px - s.x, dy = py - s.y;
      if (dx * dx + dy * dy < 26 * 26) return false;
    }
    return true;
  };

  // --- Decor: deterministic scatter, seeded so screenshots are stable.
  const decorRng = mulberry32(seed + 500);
  for (let i = 0; i < GEN.grassTufts; i++) {
    const p = randomLandPoint(decorRng, 4);
    const b = biomeAtPx(p.x, p.y);
    if (b === 'water') continue;
    decor.push({ kind: 'grass', x: p.x, y: p.y, s: 0.7 + decorRng() * 0.7, hue: decorRng() });
  }
  for (let i = 0; i < GEN.flowers; i++) {
    const p = randomLandPoint(decorRng, 4);
    if (biomeAtPx(p.x, p.y) !== 'meadow') continue;
    decor.push({ kind: 'flower', x: p.x, y: p.y, s: 0.8 + decorRng() * 0.5, hue: decorRng() });
  }
  for (let i = 0; i < 160; i++) {
    const p = randomLandPoint(decorRng, 3);
    if (biomeAtPx(p.x, p.y) !== 'shore') continue;
    decor.push({ kind: 'shell', x: p.x, y: p.y, s: 0.7 + decorRng() * 0.6, hue: decorRng() });
  }
  for (let i = 0; i < 120; i++) {
    const p = randomLandPoint(decorRng, 3);
    if (biomeAtPx(p.x, p.y) === 'water') continue;
    decor.push({ kind: 'pebble', x: p.x, y: p.y, s: 0.6 + decorRng() * 0.8, hue: decorRng() });
  }
  // Mushrooms cluster in the damp forest; stumps mark old logging; bones
  // near the shore tell the island's older stories.
  for (let i = 0; i < 60; i++) {
    const p = randomLandPoint(decorRng, 4);
    if (biomeAtPx(p.x, p.y) !== 'forest') continue;
    decor.push({ kind: 'mushroom', x: p.x, y: p.y, s: 0.7 + decorRng() * 0.7, hue: decorRng() });
  }
  for (let i = 0; i < 40; i++) {
    const p = randomLandPoint(decorRng, 4);
    const b = biomeAtPx(p.x, p.y);
    if (b === 'water') continue;
    decor.push({ kind: 'stump', x: p.x, y: p.y, s: 0.8 + decorRng() * 0.5, hue: decorRng() });
  }
  for (let i = 0; i < 24; i++) {
    const p = randomLandPoint(decorRng, 3);
    if (biomeAtPx(p.x, p.y) !== 'shore') continue;
    decor.push({ kind: 'bones', x: p.x, y: p.y, s: 0.8 + decorRng() * 0.5, hue: decorRng() });
  }

  // --- Resource nodes: trees in forest, rocks on shore, bushes in meadow.
  function placeNode(kind, wantBiome, count, minDistFromSpawn) {
    let placed = 0, tries = 0;
    while (placed < count && tries < count * 40) {
      tries++;
      const p = randomLandPoint(rng, 3);
      if (biomeAtPx(p.x, p.y) !== wantBiome) continue;
      const ds = (p.x - spawn.x) ** 2 + (p.y - spawn.y) ** 2;
      if (ds < minDistFromSpawn * minDistFromSpawn) continue;
      if (nodes.some(n => (n.x - p.x) ** 2 + (n.y - p.y) ** 2 < 46 * 46)) continue;
      nodes.push(makeNode(kind, p.x, p.y, rng));
      placed++;
    }
    return placed;
  }

  function makeNode(kind, x, y, r) {
    const base = { kind, x, y, hp: 3, maxHp: 3, wobble: 0, wobbleT: 0, seed: r() * 10 };
    if (kind === 'tree') { base.hp = 4; base.maxHp = 4; base.yield = { wood: 3 }; base.size = 0.9 + r() * 0.35; }
    if (kind === 'rock') { base.hp = 4; base.maxHp = 4; base.yield = { stone: 3 }; base.size = 0.85 + r() * 0.4; }
    if (kind === 'bush') { base.hp = 2; base.maxHp = 2; base.yield = { berry: 4 }; base.size = 0.9 + r() * 0.3; base.regrow = 0; }
    if (kind === 'grass') { base.hp = 1; base.maxHp = 1; base.yield = { fiber: 2 }; base.size = 0.8 + r() * 0.4; base.regrow = 0; }
    return base;
  }

  placeNode('tree', 'forest', GEN.trees, 120);
  placeNode('rock', 'shore', GEN.rocks, 100);
  placeNode('bush', 'meadow', GEN.bushes, 90);
  // Grass tufts are harvestable fiber: scatter across meadow + forest edge.
  let grassPlaced = 0, gt = 0;
  while (grassPlaced < 110 && gt < 4000) {
    gt++;
    const p = randomLandPoint(rng, 3);
    const b = biomeAtPx(p.x, p.y);
    if (b !== 'meadow' && b !== 'forest') continue;
    if ((p.x - spawn.x) ** 2 + (p.y - spawn.y) ** 2 < 90 * 90) continue;
    if (nodes.some(n => (n.x - p.x) ** 2 + (n.y - p.y) ** 2 < 40 * 40)) continue;
    nodes.push(makeNode('grass', p.x, p.y, rng));
    grassPlaced++;
  }
  // A few rocks also inland so stone is never shore-locked.
  placeNode('rock', 'meadow', 18, 200);

  // --- Fish spots: on the water edge, visible as ripples.
  let fishPlaced = 0, ft = 0;
  while (fishPlaced < GEN.fishSpots && ft < 3000) {
    ft++;
    const p = randomLandPoint(rng, 2);
    const t = tileAt(Math.floor(p.x / TILE), Math.floor(p.y / TILE));
    if (t !== TILE_SHORE && t !== TILE_WATER) continue;
    // Must be adjacent to land so the player can stand next to it.
    let nearLand = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const tt = tileAt(Math.floor(p.x / TILE) + dx, Math.floor(p.y / TILE) + dy);
      if (tt === TILE_MEADOW || tt === TILE_FOREST) nearLand = true;
    }
    if (!nearLand) continue;
    fishSpots.push({ x: p.x, y: p.y, fish: 3, maxFish: 3, ripple: rng() * 6.28, regrow: 0 });
    fishPlaced++;
  }

  // --- Structures ------------------------------------------------------------
  function addStructure(type, x, y) {
    const s = { type, x, y, hp: 100, lit: type === 'campfire', fuel: type === 'campfire' ? 100 : 0,
      radius: type === 'campfire' ? 210 : type === 'torch' ? 90 : 0, born: 0 };
    structures.push(s);
    return s;
  }

  // --- World update: regrow bushes/grass, fish respawn, campfire fuel burn.
  function update(dt, isNight, timeOfDay) {
    for (const n of nodes) {
      if (n.regrow !== undefined && n.hp <= 0) {
        n.regrow += dt;
        if (n.regrow > 45) { n.hp = n.maxHp; n.regrow = 0; }
      }
      if (n.wobbleT > 0) { n.wobbleT -= dt; n.wobble = Math.sin(n.wobbleT * 22) * n.wobbleT * 0.14; }
    }
    for (const f of fishSpots) {
      f.ripple += dt * 2;
      if (f.fish < f.maxFish) { f.regrow += dt; if (f.regrow > 30) { f.fish++; f.regrow = 0; } }
    }
    for (const s of structures) {
      if (s.type === 'campfire' && s.lit) {
        s.fuel -= dt * 0.35;
        if (s.fuel <= 0) { s.lit = false; s.fuel = 0; }
      }
    }
    void isNight; void timeOfDay;
  }

  function nearestNode(x, y, maxDist, kinds) {
    let best = null, bestD = maxDist * maxDist;
    for (const n of nodes) {
      if (n.hp <= 0) continue;
      if (kinds && !kinds.includes(n.kind)) continue;
      const d = (n.x - x) ** 2 + (n.y - y) ** 2;
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  function nearestFishSpot(x, y, maxDist) {
    let best = null, bestD = maxDist * maxDist;
    for (const f of fishSpots) {
      if (f.fish <= 0) continue;
      const d = (f.x - x) ** 2 + (f.y - y) ** 2;
      if (d < bestD) { bestD = d; best = f; }
    }
    return best;
  }

  function nearestStructure(x, y, maxDist, type) {
    let best = null, bestD = maxDist * maxDist;
    for (const s of structures) {
      if (type && s.type !== type) continue;
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  function nodeCount(kind) {
    return nodes.filter(n => n.kind === kind && n.hp > 0).length;
  }

  function serialize() {
    return {
      seed,
      nodes: nodes.map(n => ({ kind: n.kind, x: n.x, y: n.y, hp: n.hp, size: n.size })),
      structures: structures.map(s => ({ type: s.type, x: s.x, y: s.y, hp: s.hp, lit: s.lit, fuel: s.fuel })),
      fishSpots: fishSpots.map(f => ({ x: f.x, y: f.y, fish: f.fish })),
    };
  }

  function restore(data) {
    nodes.length = 0;
    for (const n of data.nodes) {
      const node = makeNode(n.kind, n.x, n.y, mulberry32(1));
      node.hp = n.hp; node.size = n.size;
      nodes.push(node);
    }
    structures.length = 0;
    for (const s of data.structures) structures.push({ ...s, radius: s.type === 'campfire' ? 210 : 0, born: 0 });
    fishSpots.length = 0;
    for (const f of data.fishSpots) fishSpots.push({ ...f, maxFish: 3, ripple: 0, regrow: 0 });
  }

  return {
    seed, tiles, decor, nodes, structures, fishSpots, spawn,
    tileAt, biomeAtPx, isWaterPx, isWalkablePx,
    update, addStructure, nearestNode, nearestFishSpot, nearestStructure,
    nodeCount, serialize, restore,
  };
}

// Biome colour for a tile, with a little per-tile variation.
export function tileColor(world, tx, ty) {
  const t = world.tileAt(tx, ty);
  const v = fbm(tx * 0.31, ty * 0.31, world.seed + 99, 2);
  const biome = t === TILE_WATER ? BIOMES.water : t === TILE_FOREST ? BIOMES.forest
    : t === TILE_SHORE ? BIOMES.shore : BIOMES.meadow;
  const base = v > 0.5 ? biome.ground : biome.ground2;
  return shade(base, (v - 0.5) * 14);
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = clamp(Math.round(r), 0, 255); g = clamp(Math.round(g), 0, 255); b = clamp(Math.round(b), 0, 255);
  return `rgb(${r},${g},${b})`;
}
