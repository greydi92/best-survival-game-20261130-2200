// EMBERFALL — main.js
// The game loop and state machine: title → playing → crafting → paused →
// game over / victory. Owns the day/night clock, weather, spawning,
// gathering, combat resolution, saving and the deterministic shot states.

import {
  VIEW_W, VIEW_H, DAY_LENGTH_S, NIGHT_START, NIGHT_END, WIN_DAY,
  MAX_HP, clamp, lerp, dist2,
} from './config.js';
import { createWorld } from './world.js';
import {
  createPlayer, updatePlayer, playerStartRoll, playerAttackDamage,
  playerAttackRange, createRabbit, updateRabbit, createEnemy,
  updateEnemy, meleeSwing, applyHit, spawnNightWave, spawnDayWolves, packAlert,
} from './entities.js';
import {
  createInventory, invAdd, invCount, invRemove, useItem, drinkWaterskin,
  refillWaterskin, craftRecipe, recipeList, serializeInventory, restoreInventory,
} from './crafting.js';
import { createInput, updateMouseWorld, endFrame, numberKeySlot, wasPressed } from './input.js';
import {
  drawWorld, drawPlayer, drawRabbit, drawEnemy, drawParticles, drawFloaters,
  drawLighting, drawWeather, drawHUD, drawStartScreen, drawPauseScreen,
  drawEndScreen, drawCraftPanel, drawSleepPrompt, circle, text, textOutline,
} from './render.js';
import { createAudio, audioInit, audioResume, audioSetMuted, playSfx, updateMusic, updateAmbience } from './audio.js';
import { createWeather, initWeather, updateWeatherState, weatherCold, drawWeatherFx, weatherLabel } from './weather.js';
import { createQuestState, checkMilestones, makeDaySummary, journalLines, milestoneCount, createExpeditionState, checkExpeditions } from './quests.js';
import { createDialogue, updateDialogue, dayIntro } from './dialogue.js';
import { applyShotState, isShotMode, shotQuery } from './shots.js';
import { mulberry32 } from './random.js';

const SAVE_KEY = 'emberfall-save-v1';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const input = createInput(canvas);
const audio = createAudio();
const rng = mulberry32(20261130);

const g = {
  state: 'title', // title | playing | crafting | paused | over
  time: 0, day: 1, timeOfDay: 0.12, isNight: false, wasNight: false,
  world: null, player: null, inventory: createInventory(),
  enemies: [], rabbits: [], particles: [], floaters: [], drops: [],
  score: 0, camera: { x: 0, y: 0, scale: 1 },
  weather: 'clear', weatherT: 45, rainDrops: [],
  weatherSys: createWeather(),
  quests: createQuestState(),
  expeditions: createExpeditionState(),
  dialogue: createDialogue(),
  stats: { fishCaught: 0, rabbitsHunted: 0, wolvesSlain: 0, wraithsSlain: 0, mealsEaten: 0, nightsByFire: 0 },
  nightKills: 0, nightGathered: 0,
  toast: '', toastT: 0, prompt: '',
  bossBanner: '', bossBannerT: 0,
  flags: { builtFire: false, builtShelter: false, beatStalker: false, beatBear: false, slept: false },
  craftHover: -1, craftRects: [],
  hasSave: false, won: false, deathCause: '',
  shake: 0, shakeT: 0, gatherCd: 0, fishCd: 0, saveT: 0, tipIndex: 0, tipT: 0,
  shotMode: isShotMode(), seed: 20261130,
};

function newRun(seed) {
  g.world = createWorld(seed);
  g.player = createPlayer(g.world.spawn.x, g.world.spawn.y);
  g.inventory = createInventory();
  g.enemies = [];
  g.rabbits = [];
  g.particles = [];
  g.floaters = [];
  g.day = 1; g.timeOfDay = 0.12; g.isNight = false; g.wasNight = false;
  g.score = 0;
  g.weather = 'clear'; g.weatherT = 45;
  initWeather(g.weatherSys, rng);
  g.quests = createQuestState();
  g.expeditions = createExpeditionState();
  g.dialogue = createDialogue();
  g.stats = { fishCaught: 0, rabbitsHunted: 0, wolvesSlain: 0, wraithsSlain: 0, mealsEaten: 0, nightsByFire: 0 };
  g.nightKills = 0; g.nightGathered = 0;
  g.flags = { builtFire: false, builtShelter: false, beatStalker: false, beatBear: false, slept: false };
  g.won = false; g.deathCause = '';
  g.state = 'playing';
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2, d = 120 + rng() * 500;
    g.rabbits.push(createRabbit(g.world.spawn.x + Math.cos(a) * d, g.world.spawn.y + Math.sin(a) * d, rng));
  }
  spawnDayWolves(1, g.world, rng, g.enemies, g.player.x, g.player.y);
  // Starter kit so the first minutes are fun, not a grind.
  invAdd(g.inventory, 'berry', 3);
  toast('Welcome to Emberfall — gather wood, build a fire, survive!');
  saveGame();
}

function toast(msg, dur) {
  g.toast = msg; g.toastT = dur || 3.2;
}

function addScore(n) { g.score += n; }

function spawnParticles(x, y, color, n, glyph) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 90;
    g.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.5 + Math.random() * 0.5, maxLife: 1, size: 2 + Math.random() * 3,
      color, glyph: glyph || null,
    });
  }
}

function floater(x, y, textStr, color, size) {
  g.floaters.push({ x, y, text: textStr, color: color || '#fff', size: size || 15, life: 1.2, maxLife: 1.2 });
}

function shake(amount, dur) {
  g.shake = Math.max(g.shake, amount);
  g.shakeT = Math.max(g.shakeT, dur || 0.25);
}

// ---- Gathering ----------------------------------------------------------------
function tryGather() {
  const p = g.player;
  if (g.gatherCd > 0 || p.dead) return;
  // 1. Nearest harvestable node.
  const node = g.world.nearestNode(p.x, p.y, 78, ['tree', 'rock', 'bush', 'grass']);
  if (node) {
    g.gatherCd = 0.38;
    node.wobbleT = 0.4;
    const chop = node.kind === 'tree' || node.kind === 'grass';
    playSfx(audio, chop ? 'chop' : 'mine');
    spawnParticles(node.x, node.y - 10, node.kind === 'tree' ? '#8a5a2b' : node.kind === 'rock' ? '#9a9aa2' : node.kind === 'bush' ? '#b04a7a' : '#a8d468', 6);
    node.hp -= p.hasAxe ? 2 : 1;
    if (node.hp <= 0) {
      const yields = node.yield;
      for (const [id, n] of Object.entries(yields)) {
        const left = invAdd(g.inventory, id, n);
        if (left > 0) toast('Inventory full!');
        else floater(node.x, node.y - 24, `+${n} ${(id === 'wood' ? '🪵' : id === 'stone' ? '🪨' : id === 'berry' ? '🫐' : '🌿')} `, '#ffd94d');
      }
      p.gathered++;
      if (g.isNight) g.nightGathered++;
      addScore(5);
      playSfx(audio, 'pickup');
      if (node.kind === 'bush' || node.kind === 'grass') node.regrow = 0;
    }
    return;
  }
  // 2. Fishing at a fish spot.
  const spot = g.world.nearestFishSpot(p.x, p.y, 90);
  if (spot && g.fishCd <= 0) {
    g.fishCd = 0.8;
    playSfx(audio, 'splash');
    spawnParticles(spot.x, spot.y, '#5aa3c2', 10, '💧');
    if (Math.random() < 0.55) {
      spot.fish--;
      g.stats.fishCaught++;
      invAdd(g.inventory, 'fish', 1);
      p.gathered++;
      if (g.isNight) g.nightGathered++;
      addScore(8);
      floater(spot.x, spot.y - 20, '+1 🐟 Fish!', '#5aa3c2');
      playSfx(audio, 'pickup');
    } else {
      floater(spot.x, spot.y - 20, '…no bite', '#cfd8c9', 12);
    }
    return;
  }
  // 3. Drink from the water's edge.
  if (g.world.isWaterPx(p.x + p.aimX * 44, p.y + p.aimY * 44)) {
    p.thirst = clamp(p.thirst + 30, 0, 100);
    playSfx(audio, 'splash');
    floater(p.x, p.y - 28, '+30 💧', '#6db8ff');
    g.gatherCd = 0.6;
    return;
  }
  // 4. Refuel a campfire with wood.
  const fire = g.world.nearestStructure(p.x, p.y, 90, 'campfire');
  if (fire && !fire.lit && invCount(g.inventory, 'wood') >= 2) {
    invRemove(g.inventory, 'wood', 2);
    fire.lit = true; fire.fuel = 100;
    playSfx(audio, 'fire');
    toast('Campfire relit! 🔥');
    return;
  }
  if (fire && fire.lit && invCount(g.inventory, 'wood') >= 1) {
    invRemove(g.inventory, 'wood', 1);
    fire.fuel = Math.min(100, fire.fuel + 35);
    playSfx(audio, 'fire');
    floater(fire.x, fire.y - 30, '+fuel 🔥', '#ff7a1a');
    g.gatherCd = 0.4;
    return;
  }
}

// ---- Combat -------------------------------------------------------------------
function tryAttack() {
  const p = g.player;
  if (p.attackCd > 0 || p.dead || g.state !== 'playing') return;
  p.attackCd = 0.42;
  p.attackT = 0.18;
  playSfx(audio, 'swing');
  const targets = [...g.enemies, ...g.rabbits];
  const dmg = playerAttackDamage(p);
  const range = playerAttackRange(p);
  const hits = meleeSwing(p, targets, dmg, range);
  for (const h of hits) {
    const killed = applyHit(h.target, h.damage);
    spawnParticles(h.target.x, h.target.y, '#ff5a5a', 8);
    floater(h.target.x, h.target.y - 20, `-${h.damage}`, '#ff8a8a', 16);
    playSfx(audio, 'hit');
    shake(3, 0.15);
    if (killed) {
      p.kills++;
      if (g.isNight) g.nightKills++;
      if (h.target.kind === 'rabbit') g.stats.rabbitsHunted++;
      if (h.target.kind === 'wolf') g.stats.wolvesSlain++;
      if (h.target.kind === 'wraith') g.stats.wraithsSlain++;
      addScore(h.target.def ? h.target.def.score : 10);
      playSfx(audio, 'enemyDie');
      spawnParticles(h.target.x, h.target.y, '#ffd94d', 16, '⭐');
      // Loot.
      const loot = h.target.def ? h.target.def.loot : { hide: 1 };
      for (const [id, n] of Object.entries(loot)) invAdd(g.inventory, id, n);
      if (h.target.kind === 'rabbit') floater(h.target.x, h.target.y - 34, '+1 🦌 Hide', '#c98f4e');
      if (h.target.kind === 'stalker') { g.flags.beatStalker = true; g.bossBanner = '👑 NIGHT STALKER DEFEATED!'; g.bossBannerT = 4; toast('The Ember Crown is yours — +300 score'); }
      if (h.target.kind === 'emberbear') { g.flags.beatBear = true; g.bossBanner = '🐻 EMBER BEAR DEFEATED!'; g.bossBannerT = 4; toast('The island bows to you — +500 score'); }
      if (h.target.kind === 'wolf') floater(h.target.x, h.target.y - 34, '+1 🦌 Hide', '#c98f4e');
    }
  }
  // Chop while attacking? No — gathering is E. But an axe swing also chips a node.
  const node = g.world.nearestNode(p.x + p.aimX * 40, p.y + p.aimY * 40, 60, ['tree', 'rock']);
  if (node && hits.length === 0) {
    node.hp -= 1;
    node.wobbleT = 0.3;
    if (node.hp <= 0) {
      for (const [id, n] of Object.entries(node.yield)) invAdd(g.inventory, id, n);
      p.gathered++;
      addScore(5);
      floater(node.x, node.y - 24, `+${Object.values(node.yield)[0]}`, '#ffd94d');
    }
  }
}

// ---- Sleeping -----------------------------------------------------------------
function trySleep() {
  const shelter = g.world.nearestStructure(g.player.x, g.player.y, 90, 'shelter');
  if (!shelter) { toast('No shelter nearby — build one first (C)'); playSfx(audio, 'error'); return; }
  if (!g.isNight) { toast('You can only sleep at night'); playSfx(audio, 'error'); return; }
  playSfx(audio, 'sleep');
  g.timeOfDay = 0.96;
  g.player.hp = clamp(g.player.hp + 25, 0, 100);
  g.player.hunger = clamp(g.player.hunger - 15, 0, 100);
  g.flags.slept = true;
  toast('You slept through the night. +25 HP, dawn breaks…');
}

// ---- Day / night ---------------------------------------------------------------
function advanceTime(dt) {
  const prevDay = g.day;
  g.timeOfDay += dt / DAY_LENGTH_S;
  if (g.timeOfDay >= 1) {
    g.timeOfDay -= 1;
    g.day++;
    addScore(100);
    g.quests.daySummary = makeDaySummary(g, g.nightKills, g.nightGathered);
    g.quests.daySummaryT = 6;
    const dawnFire = g.world.nearestStructure(g.player.x, g.player.y, 300, 'campfire');
    if (dawnFire && dawnFire.lit) g.stats.nightsByFire++;
    const intro = dayIntro(g.day);
    g.dayBanner = `Day ${g.day} — ${intro.name}`;
    g.dayBannerSub = intro.text;
    g.dayBannerT = 4.5;
    g.nightKills = 0; g.nightGathered = 0;
    toast(`☀️ Day ${g.day} — you survived the night! +100`);
    playSfx(audio, 'day');
    spawnDayWolves(g.day, g.world, rng, g.enemies, g.player.x, g.player.y);
  }
  const night = g.timeOfDay >= NIGHT_START && g.timeOfDay < NIGHT_END;
  if (night && !g.wasNight) {
    // Dusk: spawn the night wave.
    playSfx(audio, 'night');
    if (g.day === 3) { g.bossBanner = '👁 THE NIGHT STALKER RISES…'; g.bossBannerT = 4; playSfx(audio, 'roar'); }
    if (g.day === 5) { g.bossBanner = '🐻 THE EMBER BEAR AWAKENS…'; g.bossBannerT = 4; playSfx(audio, 'roar'); }
    spawnNightWave(g.day, g.world, rng, g.enemies, g.player.x, g.player.y);
    toast('🌙 Night falls — wraiths stir in the dark…');
  }
  g.wasNight = night;
  g.isNight = night;
  if (g.day > WIN_DAY || (g.day === WIN_DAY && g.timeOfDay >= NIGHT_END)) {
    endGame(true, '');
  }
  void prevDay;
}

// ---- Weather -------------------------------------------------------------------
function updateWeather(dt) {
  updateWeatherState(g.weatherSys, dt, g.isNight, rng);
  g.weather = g.weatherSys.type;
  // Cold from the weather feeds into the player's temperature target via env.
  g.weatherCold = weatherCold(g.weatherSys);
  g.weatherLabel = weatherLabel(g.weatherSys);
}

// ---- Traps ----------------------------------------------------------------------
function updateTraps(dt) {
  for (const s of g.world.structures) {
    if (s.type !== 'trap' || !s.armed) continue;
    for (const e of g.enemies) {
      if (e.dead) continue;
      if (dist2(e.x, e.y, s.x, s.y) < 26 * 26) {
        applyHit(e, s.damage);
        s.armed = false;
        playSfx(audio, 'trap');
        spawnParticles(e.x, e.y, '#ff5a5a', 10);
        floater(e.x, e.y - 20, `Trap! -${s.damage}`, '#ff8a8a');
        if (e.dead) {
          g.player.kills++;
          addScore(e.def.score);
          if (e.kind === 'wolf') g.stats.wolvesSlain++;
          if (e.kind === 'wraith') g.stats.wraithsSlain++;
          // R1 fix: a trap-killed boss never set the flags, so the "Beat
          // Night Stalker / Ember Bear" milestone stayed open forever.
          if (e.kind === 'stalker') { g.flags.beatStalker = true; g.bossBanner = '👑 NIGHT STALKER DEFEATED!'; g.bossBannerT = 4; }
          if (e.kind === 'emberbear') { g.flags.beatBear = true; g.bossBanner = '🐻 EMBER BEAR DEFEATED!'; g.bossBannerT = 4; }
        }
      }
    }
    const p = g.player;
    if (!p.dead && dist2(p.x, p.y, s.x, s.y) < 22 * 22) {
      // Own trap: no damage, just a nudge warning.
    }
  }
  void dt;
}

// ---- Save / load ------------------------------------------------------------------
function saveGame() {
  if (g.state === 'title') return;
  try {
    const data = {
      v: 1, day: g.day, timeOfDay: g.timeOfDay, score: g.score,
      player: { x: g.player.x, y: g.player.y, hp: g.player.hp, hunger: g.player.hunger, thirst: g.player.thirst,
        stamina: g.player.stamina, hasAxe: g.player.hasAxe, hasSpear: g.player.hasSpear,
        hasTorch: g.player.hasTorch, torchFuel: g.player.torchFuel, hasCloak: g.player.hasCloak,
        waterskin: g.player.waterskin, waterskinMax: g.player.waterskinMax,
        kills: g.player.kills, gathered: g.player.gathered, crafted: g.player.crafted },
      inventory: serializeInventory(g.inventory),
      flags: g.flags,
      world: g.world.serialize(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    g.hasSave = true;
  } catch (e) { /* storage unavailable */ }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1) return false;
    g.world = createWorld(g.seed);
    g.world.restore(data.world);
    g.player = createPlayer(data.player.x, data.player.y);
    Object.assign(g.player, data.player);
    g.inventory = restoreInventory(data.inventory);
    g.flags = data.flags;
    g.day = data.day; g.timeOfDay = data.timeOfDay; g.score = data.score;
    g.enemies = []; g.rabbits = [];
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2, d = 120 + rng() * 500;
      g.rabbits.push(createRabbit(g.player.x + Math.cos(a) * d, g.player.y + Math.sin(a) * d, rng));
    }
    g.isNight = g.timeOfDay >= NIGHT_START && g.timeOfDay < NIGHT_END;
    g.wasNight = g.isNight;
    g.state = 'playing';
    toast('Welcome back — your run continues!');
    return true;
  } catch (e) { return false; }
}

function endGame(won, cause) {
  if (g.state === 'over') return;
  g.state = 'over';
  g.won = won;
  g.deathCause = cause;
  if (won) { playSfx(audio, 'win'); addScore(1000); }
  else playSfx(audio, 'lose');
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  g.hasSave = false;
}

// ---- Context prompt ---------------------------------------------------------------
function computePrompt() {
  const p = g.player;
  const fire = g.world.nearestStructure(p.x, p.y, 90, 'campfire');
  const shelter = g.world.nearestStructure(p.x, p.y, 90, 'shelter');
  const node = g.world.nearestNode(p.x, p.y, 78, ['tree', 'rock', 'bush', 'grass']);
  const spot = g.world.nearestFishSpot(p.x, p.y, 90);
  if (fire && !fire.lit) return '[E] Relight campfire (2 wood)';
  if (fire && fire.lit) return '[F] Add wood to fire';
  if (shelter && g.isNight) return '[B] Sleep until dawn';
  if (node) {
    const verb = node.kind === 'tree' ? 'Chop tree' : node.kind === 'rock' ? 'Mine rock' : node.kind === 'bush' ? 'Pick berries' : 'Gather fiber';
    return `[E] ${verb}${p.hasAxe ? ' (axe ×2)' : ''}`;
  }
  if (spot) return '[E] Fish at the shore';
  if (g.world.isWaterPx(p.x + p.aimX * 44, p.y + p.aimY * 44)) return '[E] Drink water';
  return '';
}

// ---- Update -----------------------------------------------------------------------
function update(dt) {
  g.time += dt;
  // Screenshot mode: freeze all gameplay so the staged state never changes
  // (no enemy attacks, no drains) while the frame is captured.
  if (g.frozen) return;
  g.gatherCd = Math.max(0, g.gatherCd - dt);
  g.fishCd = Math.max(0, g.fishCd - dt);
  g.toastT = Math.max(0, g.toastT - dt);
  g.bossBannerT = Math.max(0, g.bossBannerT - dt);
  g.shakeT = Math.max(0, g.shakeT - dt);
  if (g.shakeT <= 0) g.shake = 0;

  if (g.state === 'title') {
    if (input.anyKey || input.mouse.clicked) {
      audioInit(audio); audioResume(audio);
      playSfx(audio, 'click');
      if (g.hasSave && loadGame()) { /* loaded */ }
      else newRun(g.seed);
    }
    return;
  }
  if (g.state === 'over') {
    if (wasPressed(input, 'Enter') || wasPressed(input, 'NumpadEnter') || input.mouse.clicked) {
      playSfx(audio, 'click');
      newRun(g.seed);
    }
    return;
  }
  if (g.state === 'paused') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) { g.state = 'playing'; playSfx(audio, 'click'); }
    if (wasPressed(input, 'KeyR')) { playSfx(audio, 'click'); newRun(g.seed); }
    if (wasPressed(input, 'KeyM')) audioSetMuted(audio, !audio.muted);
    return;
  }

  // Journal overlay: world frozen, J or Esc closes.
  if (g.state === 'journal') {
    if (wasPressed(input, 'KeyJ') || wasPressed(input, 'Escape') || input.mouse.clicked) { g.state = 'playing'; playSfx(audio, 'click'); }
    return;
  }
  // Help overlay: world frozen, H or Esc closes.
  if (g.state === 'help') {
    if (wasPressed(input, 'KeyH') || wasPressed(input, 'Escape') || input.mouse.clicked) { g.state = 'playing'; playSfx(audio, 'click'); }
    return;
  }

  // Crafting panel open: world is frozen, mouse picks recipes.
  if (g.state === 'crafting') {
    const mx = input.mouse.x, my = input.mouse.y;
    g.craftHover = -1;
    for (let i = 0; i < g.craftRects.length; i++) {
      const r = g.craftRects[i];
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) g.craftHover = i;
    }
    if (input.mouse.clicked && g.craftHover >= 0) {
      const r = g.craftRects[g.craftHover];
      if (!r.blocked) {
        const ctxNear = {
          nearWorkbench: !!g.world.nearestStructure(g.player.x, g.player.y, 130, 'workbench'),
          nearFire: (() => { const f = g.world.nearestStructure(g.player.x, g.player.y, 130, 'campfire'); return !!(f && f.lit); })(),
        };
        const res = craftRecipe(r.id, g.inventory, g.player, g.world, ctxNear);
        toast(res.message);
        if (res.ok) {
          playSfx(audio, res.built ? 'build' : 'craft');
          if (res.built) {
            if (r.id === 'campfire') g.flags.builtFire = true;
            if (r.id === 'shelter') g.flags.builtShelter = true;
            addScore(30);
          } else addScore(15);
          spawnParticles(g.player.x, g.player.y - 10, '#ffd94d', 10, '✨');
        } else playSfx(audio, 'error');
        saveGame();
      } else playSfx(audio, 'error');
    }
    if (wasPressed(input, 'KeyC') || wasPressed(input, 'Escape')) { g.state = 'playing'; playSfx(audio, 'click'); }
    return;
  }

  // --- Playing ---
  if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) { g.state = 'paused'; playSfx(audio, 'click'); return; }
  if (wasPressed(input, 'KeyM')) { audioSetMuted(audio, !audio.muted); toast(audio.muted ? 'Sound muted' : 'Sound on'); }
  if (wasPressed(input, 'KeyC')) { g.state = 'crafting'; g.craftRects = []; playSfx(audio, 'click'); return; }
  if (wasPressed(input, 'KeyJ')) { g.state = 'journal'; playSfx(audio, 'click'); return; }
  if (wasPressed(input, 'KeyH')) { g.state = 'help'; playSfx(audio, 'click'); return; }
  if (wasPressed(input, 'KeyB')) trySleep();
  if (wasPressed(input, 'KeyE') || wasPressed(input, 'KeyF')) tryGather();
  // Holding E keeps gathering: chop, mine and pick without re-tapping.
  if (input.keys.has('KeyE') && g.gatherCd <= 0) tryGather();
  if (wasPressed(input, 'Space')) { if (playerStartRoll(g.player)) playSfx(audio, 'swing'); }
  if (wasPressed(input, 'KeyQ')) { toast(drinkWaterskin(g.player)); playSfx(audio, 'eat'); }
  const slot = numberKeySlot(input);
  if (slot >= 0) {
    if (slot < g.inventory.slots.length) {
      const msg = useItem(g.inventory, slot, g.player);
      if (msg) { toast(msg); playSfx(audio, 'eat'); if (msg.startsWith('Ate')) g.stats.mealsEaten++; }
    }
    g.inventory.selected = slot;
  }
  if (input.mouse.clicked || input.mouse.down) tryAttack();
  if (wasPressed(input, 'KeyR')) { /* R is reserved on pause screen only */ }

  advanceTime(dt);
  updateWeather(dt);
  const env = { isNight: g.isNight, weather: g.weather,
    onHowl: (e) => { packAlert(g.enemies, e, g.player); playSfx(audio, 'howl'); toast('🐺 A wolf howls — the pack is coming!'); } };
  updatePlayer(g.player, input, g.world, dt, env);
  g.world.update(dt, g.isNight, g.timeOfDay);

  // Rabbits.
  for (const rb of g.rabbits) updateRabbit(rb, g.player, g.world, dt, rng);
  g.rabbits = g.rabbits.filter(r => !r.dead);
  // Keep the rabbit population up.
  if (g.rabbits.length < 6 && Math.random() < dt * 0.05) {
    const a = Math.random() * Math.PI * 2, d = 300 + Math.random() * 400;
    g.rabbits.push(createRabbit(g.player.x + Math.cos(a) * d, g.player.y + Math.sin(a) * d, rng));
  }

  // Enemies.
  for (const e of g.enemies) {
    const res = updateEnemy(e, g.player, g.world, dt, rng, env);
    if (res && res.hitPlayer) {
      g.player.hp -= res.hitPlayer;
      g.player.hurtFlash = 1;
      playSfx(audio, 'hurt');
      shake(6, 0.3);
      floater(g.player.x, g.player.y - 30, `-${res.hitPlayer} HP`, '#ff6a6a', 16);
      if (g.player.hp <= 0) {
        g.player.hp = 0;
        endGame(false, e.def.boss ? `The ${e.def.name} tore you apart on night ${g.day}.` : `A ${e.def.name} got you on day ${g.day}.`);
      }
    }
    if (e.roarT > 0) e.roarT -= dt;
  }
  g.enemies = g.enemies.filter(e => !e.dead);
  // Daytime wolves that linger after dawn wander off (despawn far ones at day).
  if (!g.isNight) {
    g.enemies = g.enemies.filter(e => {
      if (e.kind === 'wraith') return false; // wraiths burn away at dawn
      return true;
    });
  }

  updateTraps(dt);

  // Milestones + expeditions + day summary timer.
  const fresh = checkMilestones(g);
  for (const m of fresh) toast(`🏆 Milestone: ${m.label} (+${m.score})`);
  const expDone = checkExpeditions(g);
  for (const e of expDone) toast(`🗺️ ${e.expedition.name}: ${e.stage.label} (+${e.score})`);
  if (g.quests.daySummaryT > 0) g.quests.daySummaryT -= dt;
  if (g.dayBannerT > 0) g.dayBannerT -= dt;
  // The survivor talks to himself now and then.
  const bark = updateDialogue(g.dialogue, dt, true);
  if (bark && !g.toast) toast(`💬 “${bark}”`, 4);

  // Particles + floaters.
  for (const pt of g.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
  }
  g.particles = g.particles.filter(p => p.life > 0);
  for (const f of g.floaters) { f.life -= dt; f.y -= 28 * dt; }
  g.floaters = g.floaters.filter(f => f.life > 0);

  // Death by exposure.
  if (g.player.dead && g.state === 'playing') {
    let cause = `You fell on day ${g.day}.`;
    if (g.player.hunger <= 0) cause = 'Starvation took you — keep food in your pack.';
    else if (g.player.thirst <= 0) cause = 'Thirst took you — drink at the shore.';
    else if (g.player.temp < 4) cause = 'The cold night took you — stay by the fire.';
    endGame(false, cause);
  }

  // Camera follows the player.
  const cam = g.camera;
  const targetX = clamp(g.player.x - VIEW_W / 2, 0, 96 * 32 - VIEW_W);
  const targetY = clamp(g.player.y - VIEW_H / 2, 0, 96 * 32 - VIEW_H);
  cam.x = lerp(cam.x, targetX, Math.min(1, dt * 6));
  cam.y = lerp(cam.y, targetY, Math.min(1, dt * 6));
  cam.scale = 1;

  // Ambient audio + music.
  const nearFire = g.world.nearestStructure(g.player.x, g.player.y, 260, 'campfire');
  updateAmbience(audio, dt, !!(nearFire && nearFire.lit), g.isNight, g.weather);
  if (audio.musicOn) updateMusic(audio, dt, g.isNight);

  g.prompt = computePrompt();

  // Autosave every 10 s.
  g.saveT += dt;
  if (g.saveT > 10) { g.saveT = 0; saveGame(); }

  // Rotating tips on the title of the toast line.
  g.tipT += dt;
  if (g.tipT > 24) {
    g.tipT = 0;
    g.tipIndex = (g.tipIndex + 1) % 8;
  }
}

// ---- Render ---------------------------------------------------------------------
function render() {
  const vw = window.innerWidth, vh = window.innerHeight;
  ctx.clearRect(0, 0, vw, vh);
  // Letterbox the 1280x720 game view.
  const scale = Math.min(vw / VIEW_W, vh / VIEW_H);
  const ox = (vw - VIEW_W * scale) / 2;
  const oy = (vh - VIEW_H * scale) / 2;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  // Clip to the game view.
  ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H); ctx.clip();

  if (g.state === 'title') {
    drawStartScreen(ctx, g);
  } else if (g.state === 'over') {
    // Draw the frozen world behind the end screen.
    drawGameWorld(ctx);
    drawEndScreen(ctx, g);
  } else {
    drawGameWorld(ctx);
    if (g.state === 'paused') drawPauseScreen(ctx, g);
    if (g.state === 'crafting') drawCraftPanel(ctx, g);
    if (g.state === 'journal') drawJournal(ctx, g);
    if (g.state === 'help') drawHelp(ctx, g);
    if (g.dayBannerT > 0 && g.dayBanner && g.state === 'playing') {
      ctx.save();
      ctx.globalAlpha = clamp(g.dayBannerT, 0, 1);
      textOutline(ctx, g.dayBanner, VIEW_W / 2, 150, 30, '#ffd94d', 'center');
      textOutline(ctx, g.dayBannerSub || '', VIEW_W / 2, 182, 15, '#fff', 'center');
      ctx.restore();
    }
    if (g.quests.daySummaryT > 0 && g.quests.daySummary && g.state === 'playing') {
      ctx.save();
      ctx.globalAlpha = clamp(g.quests.daySummaryT, 0, 1);
      ctx.fillStyle = 'rgba(10,20,10,0.72)';
      const lines = g.quests.daySummary.lines;
      const bh = 40 + lines.length * 26;
      ctx.beginPath();
      ctx.roundRect(VIEW_W / 2 - 320, 150, 640, bh, 12);
      ctx.fill();
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 320, 150, 640, bh, 12); ctx.stroke();
      lines.forEach((l, i) => text(ctx, l, VIEW_W / 2, 178 + i * 26, i === 0 ? 17 : 14, i === 0 ? '#ffd94d' : '#e8e8e8', 'center'));
      ctx.restore();
    }
    const shelter = g.state === 'playing' && g.world.nearestStructure(g.player.x, g.player.y, 90, 'shelter') && g.isNight;
    if (shelter) drawSleepPrompt(ctx, g);
  }
  ctx.restore();
  // Outside the letterbox: dark surround.
  ctx.fillStyle = '#0a0d0a';
  if (ox > 0) { ctx.fillRect(0, 0, ox, vh); ctx.fillRect(vw - ox, 0, ox, vh); }
  if (oy > 0) { ctx.fillRect(0, 0, vw, oy); ctx.fillRect(0, vh - oy, vw, oy); }
}

function drawGameWorld(ctx) {
  const cam = g.camera;
  ctx.save();
  // Screen shake.
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  // World space: translate so the camera's top-left is at 0,0.
  ctx.translate(-cam.x, -cam.y);
  drawWorld(ctx, g.world, cam, g.time, g.weather, g.isNight);
  for (const rb of g.rabbits) drawRabbit(ctx, rb, g.time);
  for (const e of g.enemies) drawEnemy(ctx, e, g.time);
  drawPlayer(ctx, g.player, g.time);
  drawParticles(ctx, g.particles);
  drawFloaters(ctx, g.floaters);
  drawLighting(ctx, cam, g.world, g.player, g.time, g.timeOfDay, g.isNight, g.enemies);
  ctx.restore();
  // Weather + HUD are in screen space.
  drawWeatherFx(ctx, g.weatherSys, g.time);
  drawVignette(ctx);
  drawHUD(ctx, g);
}

// A soft dark vignette around the screen edges: focuses the eye on the
// player and sells the day/night mood without hiding the HUD.
export function drawVignette(ctx) {
  const vg = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95,
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// Journal overlay: objectives, milestones and field notes.
function drawJournal(ctx, g) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const lines = journalLines(g);
  const pw = 640, ph = Math.min(620, 60 + lines.length * 20);
  const px = (VIEW_W - pw) / 2, py = (VIEW_H - ph) / 2;
  ctx.fillStyle = '#141c12';
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.stroke();
  lines.forEach((l, i) => {
    const size = i === 0 ? 20 : 13;
    const color = i === 0 ? '#ffd94d' : l.startsWith('—') ? '#8aff9a' : '#e8e8e8';
    text(ctx, l, px + 24, py + 34 + i * 20, size, color, 'left');
  });
  text(ctx, 'J / Esc / click — close', px + pw / 2, py + ph - 18, 12, '#cfd8c9', 'center');
}

// Help overlay: controls + survival guide, from the EXTENDED_TIPS table.
function drawHelp(ctx, g) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pw = 720, ph = 560;
  const px = (VIEW_W - pw) / 2, py = (VIEW_H - ph) / 2;
  ctx.fillStyle = '#141c12';
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 14); ctx.stroke();
  textOutline(ctx, '❓ HOW TO SURVIVE', px + pw / 2, py + 34, 22, '#ffd94d', 'center');
  const controls = [
    ['WASD / Arrows', 'Move'],
    ['Shift', 'Run (stamina)'],
    ['Space', 'Dodge roll — invulnerable'],
    ['Mouse click', 'Attack'],
    ['E', 'Gather / chop / mine / fish / drink'],
    ['F', 'Feed the campfire with wood'],
    ['C', 'Crafting — 12 recipes'],
    ['1–9', 'Use item (eat, bandage)'],
    ['Q', 'Drink waterskin'],
    ['B', 'Sleep in a shelter (night)'],
    ['J', 'Journal — objectives & milestones'],
    ['P / Esc', 'Pause · M — mute'],
  ];
  controls.forEach(([k, v], i) => {
    const y = py + 72 + i * 24;
    text(ctx, k, px + 30, y, 14, '#ffd94d', 'left');
    text(ctx, v, px + 200, y, 14, '#e8e8e8', 'left');
  });
  const tips = [
    '🔥 Fire cooks food, warms you and burns wraiths. Keep it fed.',
    '💧 Thirst drains faster than hunger — drink at the shore.',
    '🐺 Wolves charge straight: roll sideways, then strike.',
    '👁 Night Stalker comes on night 3. Ember Bear on night 5.',
    '🏆 Survive all 7 nights to win.',
  ];
  tips.forEach((t, i) => text(ctx, t, px + pw / 2, py + 380 + i * 24, 14, '#cfd8c9', 'center'));
  const intro = dayIntro(g.day);
  text(ctx, `Day ${g.day} — ${intro.name}: ${intro.text}`, px + pw / 2, py + ph - 24, 13, '#8aff9a', 'center');
  void g;
}

// ---- Boot -------------------------------------------------------------------------
function boot() {
  try { g.hasSave = !!localStorage.getItem(SAVE_KEY); } catch (e) { g.hasSave = false; }
  if (g.shotMode) {
    // Deterministic screenshot states: build a run, then force the shot state.
    audioInit(audio);
    newRun(g.seed);
    applyShotState(g, shotQuery());
    // Day/night shots play live; craft keeps the panel open, start keeps
    // the title screen — applyShotState already set those states.
    if (shotQuery() === 'day' || shotQuery() === 'night') g.state = 'playing';
    g.frozen = true;
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    updateMouseWorld(input, g.camera, window.innerWidth, window.innerHeight);
    // Fix mouse world mapping: our render letterboxes 1280x720, so recompute here.
    const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    const ox = (window.innerWidth - VIEW_W * scale) / 2;
    const oy = (window.innerHeight - VIEW_H * scale) / 2;
    input.mouse.wx = g.camera.x + (input.mouse.x - ox) / scale;
    input.mouse.wy = g.camera.y + (input.mouse.y - oy) / scale;
    update(dt);
    render();
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();

// Debug hook for automated smoke tests (harmless in play).
window.__emberfall = g;
