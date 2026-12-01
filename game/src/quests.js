// EMBERFALL — quests.js
// Objectives, milestones and the day summary: the game's sense of progress.
// Each milestone has a check against the live game state, a reward in score
// and a toast line. The journal (J) lists them; the day summary appears at
// every dawn.

import { OBJECTIVES } from './config.js';

export const MILESTONES = [
  { id: 'first_wood', label: 'First Timber', desc: 'Gather 5 wood', score: 20,
    check: (g) => invTotal(g, 'wood') + g.player.gathered >= 5 && g.player.gathered > 0 },
  { id: 'gather10', label: 'Provider', desc: 'Gather 10 resources', score: 30,
    check: (g) => g.player.gathered >= 10 },
  { id: 'gather50', label: 'Master Gatherer', desc: 'Gather 50 resources', score: 80,
    check: (g) => g.player.gathered >= 50 },
  { id: 'first_fire', label: 'Let There Be Light', desc: 'Build a campfire', score: 40,
    check: (g) => g.flags.builtFire },
  { id: 'first_bench', label: 'Workshop', desc: 'Build a workbench', score: 40,
    check: (g) => g.world.structures.some(s => s.type === 'workbench') },
  { id: 'first_axe', label: 'Toolmaker', desc: 'Craft a stone axe', score: 30,
    check: (g) => g.player.hasAxe },
  { id: 'first_spear', label: 'Spear Fisher', desc: 'Craft a spear', score: 30,
    check: (g) => g.player.hasSpear },
  { id: 'first_shelter', label: 'Home Sweet Home', desc: 'Build a shelter', score: 50,
    check: (g) => g.flags.builtShelter },
  { id: 'first_cloak', label: 'Winter Ready', desc: 'Craft a hide cloak', score: 40,
    check: (g) => g.player.hasCloak },
  { id: 'first_trap', label: 'Trapper', desc: 'Place a spike trap', score: 30,
    check: (g) => g.world.structures.some(s => s.type === 'trap') },
  { id: 'first_fish', label: 'Angler', desc: 'Catch 3 fish', score: 30,
    check: (g) => g.stats.fishCaught >= 3 },
  { id: 'first_rabbit', label: 'Hunter', desc: 'Hunt a rabbit', score: 25,
    check: (g) => g.stats.rabbitsHunted >= 1 },
  { id: 'first_wolf', label: 'Wolf Slayer', desc: 'Defeat a wolf', score: 40,
    check: (g) => g.stats.wolvesSlain >= 1 },
  { id: 'first_wraith', label: 'Ghost Buster', desc: 'Defeat a wraith', score: 50,
    check: (g) => g.stats.wraithsSlain >= 1 },
  { id: 'night1', label: 'Night One', desc: 'Survive the first night', score: 60,
    check: (g) => g.day >= 2 },
  { id: 'night3', label: 'Halfway There', desc: 'Reach day 4', score: 80,
    check: (g) => g.day >= 4 },
  { id: 'night5', label: 'Almost Dawn', desc: 'Reach day 6', score: 100,
    check: (g) => g.day >= 6 },
  { id: 'stalker', label: 'Stalker Slayer', desc: 'Defeat the Night Stalker', score: 150,
    check: (g) => g.flags.beatStalker },
  { id: 'bear', label: 'Bear Bane', desc: 'Defeat the Ember Bear', score: 200,
    check: (g) => g.flags.beatBear },
  { id: 'crafter', label: 'Master Crafter', desc: 'Craft 10 items', score: 80,
    check: (g) => g.player.crafted >= 10 },
  { id: 'rich', label: 'Stockpiled', desc: 'Hold 40 wood at once', score: 50,
    check: (g) => invTotal(g, 'wood') >= 40 },
  { id: 'full_belly', label: 'Well Fed', desc: 'Eat 5 cooked meals', score: 40,
    check: (g) => g.stats.mealsEaten >= 5 },
];

function invTotal(g, id) {
  let n = 0;
  for (const s of g.inventory.slots) if (s.id === id) n += s.count;
  return n;
}

export function createQuestState() {
  return {
    done: {}, // milestone id -> true
    pendingToasts: [],
    journalOpen: false,
    daySummary: null, // {day, lines[]} shown at dawn
    daySummaryT: 0,
  };
}

// Check every milestone; returns the newly completed ones.
export function checkMilestones(g) {
  const fresh = [];
  for (const m of MILESTONES) {
    if (g.quests.done[m.id]) continue;
    let ok = false;
    try { ok = m.check(g); } catch (e) { ok = false; }
    if (ok) {
      g.quests.done[m.id] = true;
      g.score += m.score;
      fresh.push(m);
    }
  }
  return fresh;
}

export function milestoneCount(g) {
  return Object.keys(g.quests.done).length;
}

// The objective list shown in the HUD: the first 5 of the static list plus
// the two boss objectives, with live done-states.
export function hudObjectives(g) {
  const has = (id, n) => invTotal(g, id) >= n;
  return [
    { label: 'Gather 10 wood', done: has('wood', 10) || g.player.crafted > 0 },
    { label: 'Build a campfire', done: g.flags.builtFire },
    { label: 'Craft a stone axe', done: g.player.hasAxe },
    { label: 'Survive night 1', done: g.day > 1 },
    { label: 'Build a shelter', done: g.flags.builtShelter },
    { label: 'Beat Night Stalker (night 3)', done: g.flags.beatStalker },
    { label: 'Beat Ember Bear (night 5)', done: g.flags.beatBear },
  ];
}

// A dawn summary: what happened last night, in plain lines.
export function makeDaySummary(g, nightKills, nightGathered) {
  const lines = [
    `☀️ Dawn of day ${g.day} — you survived the night!`,
    `⚔️ Kills last night: ${nightKills}`,
    `🌲 Gathered last night: ${nightGathered}`,
    `⭐ Score: ${g.score}  ·  🏆 Milestones: ${milestoneCount(g)}/${MILESTONES.length}`,
  ];
  if (g.day === 3) lines.push('👁 Tonight the Night Stalker rises. Sharpen your spear.');
  if (g.day === 5) lines.push('🐻 Tonight the Ember Bear awakens. Trap the camp.');
  if (g.day === 7) lines.push('🏆 Tonight is the last night. Hold the fire until dawn!');
  if (g.player.hp < 40) lines.push('❤️ You are hurt — eat, bandage, rest by the fire.');
  if (g.player.hunger < 30) lines.push('🍖 You are hungry — cook fish or stew at the fire.');
  return { day: g.day, lines, t: 6 };
}

// Journal text lines for the J overlay.
export function journalLines(g) {
  const lines = [];
  lines.push('📖 EMBERFALL JOURNAL');
  lines.push('');
  lines.push(`Day ${g.day} of 7 · Score ${g.score} · Kills ${g.player.kills}`);
  lines.push('');
  lines.push('— Objectives —');
  for (const o of OBJECTIVES) lines.push(`  ${o}`);
  lines.push('');
  lines.push(`— Milestones ${milestoneCount(g)}/${MILESTONES.length} —`);
  for (const m of MILESTONES) {
    lines.push(`  ${g.quests.done[m.id] ? '✅' : '⬜'} ${m.label} — ${m.desc} (+${m.score})`);
  }
  lines.push('');
  lines.push('— Field notes —');
  lines.push('  Wolves hunt by day in the pines. Wraiths rise at night.');
  lines.push('  Fire burns wraiths and warms the cold. Shelters skip the night.');
  lines.push('  The Night Stalker comes on night 3; the Ember Bear on night 5.');
  return lines;
}

// ---- Expeditions: repeatable multi-step goals ---------------------------------
// Longer arcs than milestones: each expedition has stages that complete in
// order, paying score at every stage and a bonus at the end.

export const EXPEDITIONS = [
  {
    id: 'ember_path', name: 'The Ember Path', desc: 'Master fire: build, feed and cook.',
    stages: [
      { label: 'Build a campfire', check: (g) => g.flags.builtFire, score: 20 },
      { label: 'Cook 3 meals at the fire', check: (g) => g.stats.mealsEaten >= 3, score: 30 },
      { label: 'Keep a fire lit through a whole night', check: (g) => g.stats.nightsByFire >= 1, score: 60 },
    ],
  },
  {
    id: 'hunter_path', name: 'The Hunter\'s Path', desc: 'Live off the island\'s creatures.',
    stages: [
      { label: 'Hunt 3 rabbits', check: (g) => g.stats.rabbitsHunted >= 3, score: 25 },
      { label: 'Catch 5 fish', check: (g) => g.stats.fishCaught >= 5, score: 30 },
      { label: 'Slay 3 wolves', check: (g) => g.stats.wolvesSlain >= 3, score: 60 },
    ],
  },
  {
    id: 'builder_path', name: 'The Builder\'s Path', desc: 'Raise a camp that can hold the night.',
    stages: [
      { label: 'Build a workbench', check: (g) => g.world.structures.some(s => s.type === 'workbench'), score: 20 },
      { label: 'Build a shelter', check: (g) => g.flags.builtShelter, score: 40 },
      { label: 'Place 2 spike traps', check: (g) => g.world.structures.filter(s => s.type === 'trap').length >= 2, score: 50 },
    ],
  },
];

export function createExpeditionState() {
  const state = {};
  for (const e of EXPEDITIONS) state[e.id] = { stage: 0, done: false };
  return state;
}

// Advance every expedition by one stage at most per call; returns completions.
export function checkExpeditions(g) {
  const done = [];
  for (const e of EXPEDITIONS) {
    const st = g.expeditions[e.id];
    if (!st || st.done) continue;
    const stage = e.stages[st.stage];
    if (!stage) { st.done = true; continue; }
    let ok = false;
    try { ok = stage.check(g); } catch (err) { ok = false; }
    if (ok) {
      g.score += stage.score;
      done.push({ expedition: e, stage, score: stage.score });
      st.stage++;
      if (st.stage >= e.stages.length) {
        st.done = true;
        g.score += 100;
        done.push({ expedition: e, stage: { label: `${e.name} complete!`, score: 100 }, score: 100, complete: true });
      }
    }
  }
  return done;
}

export function expeditionProgress(g) {
  return EXPEDITIONS.map(e => {
    const st = g.expeditions[e.id] || { stage: 0, done: false };
    return { name: e.name, stage: st.stage, total: e.stages.length, done: st.done,
      next: st.done ? null : e.stages[st.stage].label };
  });
}
