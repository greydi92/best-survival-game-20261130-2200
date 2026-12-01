// EMBERFALL — shots.js
// Deterministic screenshot states (?shot=start|day|night|craft&seed=N).
// Each state builds the same run, then forces day/time, stats, inventory,
// nearby structures and a visible threat, so screenshots are reproducible
// real renders of the game's own code — never edited or composited.

import { SHOT_STATES } from './config.js';
import { invAdd } from './crafting.js';
import { createEnemy, createRabbit } from './entities.js';
import { mulberry32 } from './random.js';

export function shotQuery() {
  const q = new URLSearchParams(window.location.search);
  return q.get('shot') || 'day';
}

export function isShotMode() {
  const q = new URLSearchParams(window.location.search);
  return q.has('shot');
}

// Place a campfire + workbench + shelter near the player for the shot.
function buildShotCamp(g) {
  const p = g.player;
  const fire = g.world.addStructure('campfire', p.x + 120, p.y + 40);
  fire.lit = true; fire.fuel = 100;
  g.world.addStructure('workbench', p.x + 170, p.y + 90);
  g.world.addStructure('shelter', p.x - 150, p.y + 60);
  g.flags.builtFire = true;
  g.flags.builtShelter = true;
}

function seedEnemies(g, kind, count, dist) {
  const rng = mulberry32(77);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.6;
    const e = createEnemy(kind, g.player.x + Math.cos(a) * dist, g.player.y + Math.sin(a) * dist, rng);
    g.enemies.push(e);
  }
}

export function applyShotState(g, shot) {
  const st = SHOT_STATES[shot] || SHOT_STATES.day;
  const p = g.player;
  g.day = st.day;
  g.timeOfDay = st.time;
  g.isNight = st.time >= 0.55 && st.time < 0.95;
  g.wasNight = g.isNight;
  p.hp = st.hp; p.hunger = st.hunger; p.thirst = st.thirst;
  p.stamina = 82; p.warmth = 90;
  p.x = g.world.spawn.x; p.y = g.world.spawn.y;
  // Inventory for the shot.
  g.inventory.slots = [];
  invAdd(g.inventory, 'wood', st.wood);
  invAdd(g.inventory, 'stone', st.stone);
  invAdd(g.inventory, 'fiber', st.fiber);
  invAdd(g.inventory, 'berry', st.berry);
  invAdd(g.inventory, 'fish', st.fish);
  invAdd(g.inventory, 'hide', st.hide);
  if (st.day >= 2) { p.hasAxe = true; p.hasTorch = true; p.torchFuel = 90; }
  if (st.day >= 4) { p.hasSpear = true; p.hasCloak = true; }
  g.score = 120 + st.day * 180;
  p.kills = 2 + st.day;
  p.gathered = 10 + st.day * 8;
  p.crafted = 2 + st.day;

  // Camera centred on the player.
  g.camera.x = Math.max(0, Math.min(96 * 32 - 1280, p.x - 640));
  g.camera.y = Math.max(0, Math.min(96 * 32 - 720, p.y - 360));

  if (shot === 'start') {
    g.state = 'title';
    return;
  }
  // A camp + a threat in frame for day/night/craft shots.
  buildShotCamp(g);
  if (shot === 'day') {
    seedEnemies(g, 'wolf', 2, 260);
    // A rabbit grazing nearby shows the prey.
    const rng = mulberry32(9);
    g.rabbits.push(createRabbit(g.player.x - 180, g.player.y + 120, rng));
    g.toast = 'Day 2 — chop, craft, cook. The forest feeds you.';
    g.toastT = 99;
  }
  if (shot === 'night') {
    seedEnemies(g, 'wraith', 3, 280);
    seedEnemies(g, 'stalker', 1, 300); // R1: was 380 — the boss sat at the dark edge of the frame, barely visible.
    g.bossBanner = '👁 THE NIGHT STALKER RISES…';
    g.bossBannerT = 99;
    g.toast = 'Night 3 — stay in the firelight. Wraiths fear flame.';
    g.toastT = 99;
  }
  if (shot === 'craft') {
    seedEnemies(g, 'wolf', 1, 320);
    g.state = 'crafting';
    g.craftRects = [];
    g.toast = '';
  }
}

// ---- Shot validation ----------------------------------------------------------
// The screenshot harness calls applyShotState with a ?shot= value from
// shots.json. Validate it here so a typo never silently renders the day
// state when the maker asked for the night state.

export const VALID_SHOTS = ['start', 'day', 'night', 'craft'];

export function isValidShot(shot) {
  return VALID_SHOTS.includes(shot);
}

// Describe what each shot must show, for the BUILD-REPORT checklist.
export const SHOT_REQUIREMENTS = {
  start: 'Title screen: EMBERFALL logo, 7-nights tagline, controls, start prompt.',
  day: 'Day play: character, sun, HP/hunger/thirst bars, inventory, campfire + workbench, a wolf threat, a rabbit.',
  night: 'Night play: darkness + firelight, wraiths, the Night Stalker boss, low HP, campfire glow.',
  craft: 'Crafting panel open over the world: all 12 recipes with costs.',
};

export function describeShot(shot) {
  return SHOT_REQUIREMENTS[shot] || SHOT_REQUIREMENTS.day;
}
