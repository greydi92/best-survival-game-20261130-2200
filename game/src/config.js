// EMBERFALL — config.js
// Every tunable number, recipe, enemy and biome definition for the game.
// One clear job: the single source of truth for balance and content data.

export const GAME_TITLE = 'EMBERFALL';
export const GAME_SUBTITLE = 'Survive 7 Nights';
export const GAME_TAGLINE = '6 resources · 12 recipes · 3 biomes · 4 threats · 2 bosses';

export const TILE = 32;
export const WORLD_W = 96;
export const WORLD_H = 96;
export const WORLD_PX = WORLD_W * TILE;

export const DAY_LENGTH_S = 150; // one full day/night cycle in seconds
export const NIGHT_START = 0.55; // fraction of the day when dusk begins
export const NIGHT_END = 0.95; // fraction when dawn breaks
export const WIN_DAY = 7; // survive 7 nights to win

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const PLAYER_SPEED = 175;
export const PLAYER_RUN_MULT = 1.55;
export const ROLL_SPEED = 420;
export const ROLL_TIME = 0.32;
export const ROLL_COOLDOWN = 0.9;

export const MAX_HP = 100;
export const MAX_HUNGER = 100;
export const MAX_THIRST = 100;
export const MAX_STAMINA = 100;
export const MAX_WARMTH = 100;

export const HUNGER_DRAIN_PER_S = 0.11;
export const THIRST_DRAIN_PER_S = 0.16;
export const STAMINA_REGEN_PER_S = 14;
export const STAMINA_RUN_DRAIN_PER_S = 16;
export const STAMINA_ROLL_COST = 22;
export const STARVING_HP_DRAIN_PER_S = 1.6;
export const DEHYDRATED_HP_DRAIN_PER_S = 2.2;
export const COLD_HP_DRAIN_PER_S = 2.6;

export const AXE_DAMAGE = 22;
export const SPEAR_DAMAGE = 34;
export const FIST_DAMAGE = 8;
export const ATTACK_RANGE = 64;
export const ATTACK_ARC = 1.5;
export const ATTACK_COOLDOWN = 0.42;
export const SPEAR_RANGE = 92;

export const INVENTORY_SLOTS = 12;
export const MAX_STACK = 99;

// ---- Resources -------------------------------------------------------------
export const RESOURCES = {
  wood:  { name: 'Wood',   icon: '🪵', color: '#8a5a2b', desc: 'Chopped from pine trees. Fuel and building.' },
  stone: { name: 'Stone',  icon: '🪨', color: '#9a9aa2', desc: 'Mined from grey boulders. Tools and walls.' },
  fiber: { name: 'Fiber',  icon: '🌿', color: '#7fae4e', desc: 'Pulled from tall grass. Rope, bandages, torches.' },
  berry: { name: 'Berry',  icon: '🫐', color: '#b04a7a', desc: 'Sweet meadow berries. Eat raw or cook.' },
  fish:  { name: 'Fish',   icon: '🐟', color: '#5aa3c2', desc: 'Caught at the shore. Cook it for a big meal.' },
  hide:  { name: 'Hide',   icon: '🦌', color: '#c98f4e', desc: 'From hunted rabbits. Warm clothes and shelter.' },
};

// ---- Crafting recipes: 12 of them ------------------------------------------
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', icon: '🔥', cost: { wood: 5, stone: 3 },
    desc: 'Light and warmth. Cooks food, keeps wraiths back.',
    build: 'campfire', workbench: false },
  { id: 'workbench', name: 'Workbench', icon: '🛠', cost: { wood: 8, stone: 2 },
    desc: 'Unlocks axe, spear, shelter, torch and more.', build: 'workbench', workbench: false },
  { id: 'shelter', name: 'Shelter', icon: '⛺', cost: { wood: 12, fiber: 6, hide: 2 },
    desc: 'A hide tent. Sleep to skip the night and heal.', build: 'shelter', workbench: true },
  { id: 'torch', name: 'Torch', icon: '🏮', cost: { wood: 1, fiber: 2 },
    desc: 'Carry light into the dark. Scares wraiths.', build: null, workbench: false },
  { id: 'stone_axe', name: 'Stone Axe', icon: '🪓', cost: { wood: 2, stone: 3 },
    desc: 'Chop twice as fast, hit twice as hard.', build: null, workbench: true },
  { id: 'spear', name: 'Spear', icon: '🔱', cost: { wood: 3, stone: 2, fiber: 1 },
    desc: 'Long reach, heavy damage. Needs a workbench.', build: null, workbench: true },
  { id: 'bandage', name: 'Bandage', icon: '🩹', cost: { fiber: 3 },
    desc: 'Heal 35 HP instantly. Craft anywhere.', build: null, workbench: false },
  { id: 'cooked_berry', name: 'Berry Stew', icon: '🍲', cost: { berry: 4 },
    desc: 'Restores 30 hunger. Cooked at a campfire.', build: null, workbench: false, needsFire: true },
  { id: 'cooked_fish', name: 'Grilled Fish', icon: '🍢', cost: { fish: 2 },
    desc: 'Restores 45 hunger and 10 HP. Cooked at a campfire.', build: null, workbench: false, needsFire: true },
  { id: 'waterskin', name: 'Waterskin', icon: '💧', cost: { hide: 1, fiber: 2 },
    desc: 'Carry water. Drink to restore 40 thirst.', build: null, workbench: false },
  { id: 'spike_trap', name: 'Spike Trap', icon: '🪤', cost: { wood: 4, stone: 2 },
    desc: 'Place it: hurts anything that steps on it.', build: 'trap', workbench: true },
  { id: 'hide_cloak', name: 'Hide Cloak', icon: '🧥', cost: { hide: 3, fiber: 4 },
    desc: 'Warmth at night: cold drains half as fast.', build: null, workbench: true },
];

export const RECIPE_BY_ID = {};
for (const r of RECIPES) RECIPE_BY_ID[r.id] = r;

// ---- Biomes ----------------------------------------------------------------
export const BIOMES = {
  meadow: { name: 'Meadow', ground: '#6da24a', ground2: '#7fb35a', grass: '#8cc464',
    desc: 'Berries and rabbits. Safe by day.' },
  forest: { name: 'Pine Forest', ground: '#3f6b34', ground2: '#4a7a3c', grass: '#5d8f47',
    desc: 'Wood and fiber. Wolves den here.' },
  shore:  { name: 'Rocky Shore', ground: '#b0a284', ground2: '#c0b294', grass: '#9c8f74',
    desc: 'Stone and fish. Cold wind at night.' },
  water:  { name: 'Deep Water', ground: '#2e6f9e', ground2: '#357eae', grass: '#2e6f9e',
    desc: 'Too deep to cross.' },
};

// ---- Enemies ---------------------------------------------------------------
export const ENEMIES = {
  wolf: { name: 'Grey Wolf', hp: 45, speed: 132, damage: 9, range: 46, aggro: 260,
    color: '#7a7a82', score: 25, loot: { hide: 1 }, dayOnly: true,
    desc: 'Hunts in the pine forest by day.' },
  wraith: { name: 'Shadow Wraith', hp: 60, speed: 108, damage: 14, range: 50, aggro: 340,
    color: '#5b4a8a', score: 40, loot: {}, nightOnly: true,
    desc: 'Born from the dark. Firelight burns it.' },
  stalker: { name: 'Night Stalker', hp: 320, speed: 118, damage: 20, range: 62, aggro: 520,
    color: '#2b1a3a', score: 300, loot: {}, nightOnly: true, boss: true,
    desc: 'BOSS — rises on night 3. Kill it to earn the Ember Crown.' },
  emberbear: { name: 'Ember Bear', hp: 480, speed: 92, damage: 26, range: 70, aggro: 460,
    color: '#7a2e18', score: 500, loot: { hide: 4 }, nightOnly: true, boss: true,
    desc: 'BOSS — rises on night 5. The final trial of the island.' },
};

export const RABBIT = { name: 'Rabbit', hp: 12, speed: 150, loot: { hide: 1 }, score: 10 };

// ---- World generation counts ----------------------------------------------
export const GEN = {
  trees: 150,
  rocks: 90,
  bushes: 70,
  grassTufts: 900,
  flowers: 140,
  rabbits: 9,
  fishSpots: 12,
  wolves: 7,
};

// ---- Weather ---------------------------------------------------------------
export const WEATHER_TYPES = ['clear', 'rain', 'fog', 'wind'];
export const WEATHER_DURATION = [40, 90];

// ---- Audio -----------------------------------------------------------------
export const MUSIC_NOTES = [0, 3, 5, 7, 10, 12, 10, 7, 5, 3];
export const MUSIC_ROOT = 220;

// ---- HUD -------------------------------------------------------------------
export const OBJECTIVES = [
  'Gather 10 wood',
  'Build a campfire',
  'Craft a stone axe',
  'Survive night 1',
  'Build a shelter',
  'Defeat the Night Stalker (night 3)',
  'Defeat the Ember Bear (night 5)',
  'Survive 7 nights — win!',
];

export const TIPS = [
  'Chop trees with E — wood is life.',
  'Berries feed you, fish feed you better — cook them.',
  'Night is cold. Stay near fire or wear a hide cloak.',
  'Wolves hunt by day, wraiths by night.',
  'A shelter lets you sleep through the night.',
  'Spike traps guard your camp while you sleep.',
  'Drink at the shore — thirst kills faster than hunger.',
  'The Night Stalker comes on night 3. Be ready.',
];

// ---- Story: the survivor's journal ------------------------------------------
export const DAY_NAMES = [
  'Landfall', 'First Light', 'The Stalker Wakes', 'Ember Rising',
  'The Bear Stirs', 'Long Dark', 'The Last Night',
];

export const DAY_INTROS = [
  'You wash ashore with nothing but a torn cloak and a stubborn ember.',
  'The island feeds those who work. Chop, gather, build before dusk.',
  'Something tall watches from the treeline tonight. Keep the fire high.',
  'Halfway through. The ember burns brighter — and so does the dark.',
  'A roar shakes the pines. The Ember Bear has smelled your fire.',
  'One more night after this. Do not let the cold take you now.',
  'The last night. Hold the fire until dawn and the island is yours.',
];

export const BOSS_INTROS = {
  stalker: '👁 THE NIGHT STALKER RISES — a tall shadow with too many eyes. Its touch chills the blood. Fire and spear are your friends.',
  emberbear: '🐻 THE EMBER BEAR AWAKENS — a mountain of fur and ember. It charges in straight lines: roll aside, then strike.',
};

export const DEATH_MESSAGES = {
  wolf: 'A wolf got you. The pines keep their own.',
  wraith: 'A wraith drank your warmth. The dark is patient.',
  stalker: 'The Night Stalker folded you into the dark.',
  emberbear: 'The Ember Bear ended your story — this time.',
  hunger: 'Starvation took you. The island is generous only to the busy.',
  thirst: 'Thirst took you. The shore was never far.',
  cold: 'The cold night took you. Fire is life.',
  generic: 'The island claims another survivor.',
};

export const VICTORY_LINES = [
  'Seven nights. Two bosses. One ember that never went out.',
  'The island bows to you, survivor. Dawn is yours.',
  'You came with nothing. You leave with everything the island taught you.',
];

export const SURVIVOR_BARKS = [
  'That ember… it has kept me alive since the wreck.',
  'Wood, stone, fiber. The island provides — if I work for it.',
  'I hear wolves in the pines. Good. Hide makes a warm cloak.',
  'The fire is my only friend out here. I will not let it die.',
  'Night three… something tall is watching me. I can feel it.',
  'Berries for now, fish for later. Cook everything. Waste nothing.',
  'A shelter means I can close my eyes without fear. Almost.',
  'The bear\'s roar shook the trees. Let it come. I am ready.',
  'Seven nights. I have counted every one.',
  'If I survive this, I am going home. With stories.',
];

export const EXTENDED_TIPS = [
  { title: 'Fire', body: 'A campfire cooks food, warms you, burns wraiths and scares the dark. Feed it wood with F.' },
  { title: 'Water', body: 'Thirst drains faster than hunger. Drink at the shore with E, or carry a waterskin (Q to drink).' },
  { title: 'Wolves', body: 'Wolves chase in a straight line. Dodge-roll (Space) sideways and strike while they recover.' },
  { title: 'Wraiths', body: 'Wraiths only come at night and burn near firelight. Fight inside your fire\'s glow.' },
  { title: 'Bosses', body: 'The Night Stalker (night 3) is fast and hits hard. The Ember Bear (night 5) charges — roll aside.' },
  { title: 'Crafting', body: 'Open C anywhere. A workbench unlocks the axe, spear, shelter, trap and cloak.' },
  { title: 'Sleep', body: 'A shelter lets you sleep through the night (B) and heal 25 HP — but you wake hungry.' },
  { title: 'Traps', body: 'Spike traps hurt anything that steps on them — even bosses. Ring your camp with them.' },
];

// ---- Item flavour text (shown in tooltips / journal) ------------------------
export const ITEM_INFO = {
  wood: 'Pine wood. Warm, light, and the backbone of every build.',
  stone: 'Cold grey stone. Tools, walls, and the ring around a fire.',
  fiber: 'Tough island grass. Rope, bandages, torch wicks.',
  berry: 'Sweet and safe. The meadow\'s small mercy.',
  fish: 'Silver and slippery. Best grilled over a fire.',
  hide: 'Rabbit hide. Soft, warm, and worth a cloak.',
  stew: 'Berry stew. Simmered over embers until it sings.',
  grilled_fish: 'Grilled fish. Crisp skin, warm belly, full heart.',
  bandage: 'Clean fiber bandage. Stops bleeding, starts healing.',
};

// ---- Screenshot states ------------------------------------------------------
export const SHOT_STATES = {
  start: { day: 1, time: 0.12, hp: 100, hunger: 92, thirst: 88, wood: 6, stone: 4, fiber: 3, berry: 5, fish: 0, hide: 1 },
  day:   { day: 2, time: 0.30, hp: 88, hunger: 64, thirst: 58, wood: 14, stone: 9, fiber: 8, berry: 6, fish: 3, hide: 2 },
  night: { day: 3, time: 0.72, hp: 62, hunger: 48, thirst: 41, wood: 22, stone: 14, fiber: 10, berry: 4, fish: 2, hide: 3 },
  craft: { day: 4, time: 0.42, hp: 95, hunger: 71, thirst: 66, wood: 18, stone: 12, fiber: 11, berry: 9, fish: 4, hide: 4 },
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
export function randRange(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
