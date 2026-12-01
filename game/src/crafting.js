// EMBERFALL — crafting.js
// Inventory (12 slots, stacked counts) and the 12-recipe crafting system:
// costs, availability rules (workbench / campfire), crafting and eating.

import { RECIPES, RECIPE_BY_ID, RESOURCES, INVENTORY_SLOTS, MAX_STACK, clamp } from './config.js';

export function createInventory() {
  return { slots: [], selected: 0 };
}

// Add items; returns the amount that did NOT fit (0 = all fit).
export function invAdd(inv, id, amount) {
  let left = amount;
  for (const s of inv.slots) {
    if (s.id === id && s.count < MAX_STACK) {
      const room = MAX_STACK - s.count;
      const take = Math.min(room, left);
      s.count += take; left -= take;
      if (left <= 0) return 0;
    }
  }
  while (left > 0 && inv.slots.length < INVENTORY_SLOTS) {
    const take = Math.min(MAX_STACK, left);
    inv.slots.push({ id, count: take });
    left -= take;
  }
  return left;
}

export function invCount(inv, id) {
  let n = 0;
  for (const s of inv.slots) if (s.id === id) n += s.count;
  return n;
}

export function invRemove(inv, id, amount) {
  let left = amount;
  for (let i = inv.slots.length - 1; i >= 0 && left > 0; i--) {
    const s = inv.slots[i];
    if (s.id !== id) continue;
    const take = Math.min(s.count, left);
    s.count -= take; left -= take;
    if (s.count <= 0) inv.slots.splice(i, 1);
  }
  return left === 0;
}

export function invHas(inv, cost) {
  for (const [id, n] of Object.entries(cost)) if (invCount(inv, id) < n) return false;
  return true;
}

export function invFull(inv) { return inv.slots.length >= INVENTORY_SLOTS; }

// What blocks this recipe right now? null = craftable.
export function recipeBlockReason(recipe, inv, ctx) {
  if (!invHas(inv, recipe.cost)) return 'Not enough resources';
  if (recipe.workbench && !ctx.nearWorkbench) return 'Needs a workbench nearby';
  if (recipe.needsFire && !ctx.nearFire) return 'Needs a lit campfire nearby';
  return null;
}

export function recipeList(inv, ctx) {
  return RECIPES.map(r => ({ recipe: r, blocked: recipeBlockReason(r, inv, ctx) }));
}

// Craft a recipe. Returns {ok, message} and mutates inventory / world.
export function craftRecipe(recipeId, inv, player, world, ctx) {
  const recipe = RECIPE_BY_ID[recipeId];
  if (!recipe) return { ok: false, message: 'Unknown recipe' };
  const blocked = recipeBlockReason(recipe, inv, ctx);
  if (blocked) return { ok: false, message: blocked };
  for (const [id, n] of Object.entries(recipe.cost)) invRemove(inv, id, n);
  player.crafted++;

  if (recipe.build === 'campfire' || recipe.build === 'workbench' || recipe.build === 'shelter') {
    // Place in front of the player, nudged to a walkable spot.
    const px = player.x + player.aimX * 56, py = player.y + player.aimY * 56;
    const s = world.addStructure(recipe.build, px, py);
    if (recipe.build === 'campfire') s.fuel = 100;
    return { ok: true, message: `${recipe.name} built!`, built: s };
  }
  if (recipe.build === 'trap') {
    const px = player.x + player.aimX * 56, py = player.y + player.aimY * 56;
    const s = world.addStructure('trap', px, py);
    s.armed = true; s.damage = 30;
    return { ok: true, message: 'Spike trap placed!', built: s };
  }
  switch (recipeId) {
    case 'torch': player.hasTorch = true; player.torchFuel = 120; break;
    case 'stone_axe': player.hasAxe = true; break;
    case 'spear': player.hasSpear = true; break;
    case 'bandage': invAdd(inv, 'bandage', 1); break;
    case 'cooked_berry': invAdd(inv, 'stew', 1); break;
    case 'cooked_fish': invAdd(inv, 'grilled_fish', 1); break;
    case 'waterskin': player.waterskinMax = 3; player.waterskin = 3; break;
    case 'hide_cloak': player.hasCloak = true; break;
    default: break;
  }
  return { ok: true, message: `${recipe.name} crafted!` };
}

// Eating / drinking. Returns a message for the toast line.
export function useItem(inv, slotIndex, player) {
  const slot = inv.slots[slotIndex];
  if (!slot) return null;
  const id = slot.id;
  const eat = (n) => { invRemove(inv, id, 1); return n; };
  if (id === 'berry') {
    eat(1); player.hunger = clamp(player.hunger + 12, 0, 100); player.thirst = clamp(player.thirst + 4, 0, 100);
    return 'Ate berries (+12 food)';
  }
  if (id === 'stew') {
    eat(1); player.hunger = clamp(player.hunger + 30, 0, 100); player.hp = clamp(player.hp + 5, 0, 100);
    return 'Ate berry stew (+30 food)';
  }
  if (id === 'grilled_fish') {
    eat(1); player.hunger = clamp(player.hunger + 45, 0, 100); player.hp = clamp(player.hp + 10, 0, 100);
    return 'Ate grilled fish (+45 food, +10 HP)';
  }
  if (id === 'fish') {
    eat(1); player.hunger = clamp(player.hunger + 10, 0, 100);
    return 'Ate raw fish (+10 food) — cook it next time!';
  }
  if (id === 'bandage') {
    eat(1); player.hp = clamp(player.hp + 35, 0, 100); player.healFlash = 1;
    return 'Bandaged up (+35 HP)';
  }
  return null; // wood, stone, fiber, hide are not edible
}

export function drinkWaterskin(player) {
  if (player.waterskin <= 0) return 'Waterskin is empty — refill at the shore';
  player.waterskin--;
  player.thirst = clamp(player.thirst + 40, 0, 100);
  return 'Drank water (+40 thirst)';
}

export function refillWaterskin(player, world) {
  if (player.waterskinMax <= 0) return false;
  const nearWater = world.isWaterPx(player.x + player.aimX * 40, player.y + player.aimY * 40)
    || world.nearestFishSpot(player.x, player.y, 90);
  if (!nearWater) return false;
  player.waterskin = player.waterskinMax;
  return true;
}

export function resourceLabel(id) {
  if (id === 'stew') return { name: 'Berry Stew', icon: '🍲', color: '#c96a3a' };
  if (id === 'grilled_fish') return { name: 'Grilled Fish', icon: '🍢', color: '#e0a050' };
  if (id === 'bandage') return { name: 'Bandage', icon: '🩹', color: '#e8e0d0' };
  const r = RESOURCES[id];
  return r ? { name: r.name, icon: r.icon, color: r.color } : { name: id, icon: '📦', color: '#888' };
}

export function serializeInventory(inv) {
  return { slots: inv.slots.map(s => ({ ...s })), selected: inv.selected };
}

export function restoreInventory(data) {
  return { slots: (data.slots || []).map(s => ({ ...s })), selected: data.selected || 0 };
}

// ---- Crafting helpers ---------------------------------------------------------
// Cost text for tooltips, craftable counts for the HUD, and inventory tools.

// "🪵 5  🪨 3" style cost line, with a ✗ on any resource you lack.
export function recipeCostText(recipe, inv) {
  return Object.entries(recipe.cost).map(([id, n]) => {
    const have = invCount(inv, id);
    const icon = (RESOURCES[id] || { icon: '📦' }).icon;
    return `${icon} ${have}/${n}${have < n ? '✗' : '✓'}`;
  }).join('  ');
}

// How many recipes can you craft right now (ignoring station requirements)?
export function craftableCount(inv, ctx) {
  let n = 0;
  for (const r of RECIPES) if (!recipeBlockReason(r, inv, ctx)) n++;
  return n;
}

// The best next recipe to suggest: the cheapest craftable one you don't own.
export function suggestRecipe(inv, player, ctx) {
  const owned = new Set();
  if (player.hasAxe) owned.add('stone_axe');
  if (player.hasSpear) owned.add('spear');
  if (player.hasTorch) owned.add('torch');
  if (player.hasCloak) owned.add('hide_cloak');
  for (const r of RECIPES) {
    if (owned.has(r.id)) continue;
    if (!recipeBlockReason(r, inv, ctx)) return r;
  }
  return null;
}

// Total item value of the pack, in "survival points" (for the day summary).
export function inventoryValue(inv) {
  const values = { wood: 1, stone: 1, fiber: 1, berry: 2, fish: 3, hide: 4, stew: 6, grilled_fish: 8, bandage: 5 };
  let total = 0;
  for (const s of inv.slots) total += (values[s.id] || 1) * s.count;
  return total;
}

// Sort the pack: food first, then materials, then tools — keeps the bar tidy.
export function sortInventory(inv) {
  const order = { berry: 0, stew: 1, grilled_fish: 2, fish: 3, bandage: 4, wood: 5, stone: 6, fiber: 7, hide: 8 };
  inv.slots.sort((a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9) || a.id.localeCompare(b.id));
  if (inv.selected >= inv.slots.length) inv.selected = Math.max(0, inv.slots.length - 1);
}

// Find the first slot holding this item, or -1.
export function findSlot(inv, id) {
  for (let i = 0; i < inv.slots.length; i++) if (inv.slots[i].id === id) return i;
  return -1;
}

// Do you have a full stack of anything? (Milestone flavour.)
export function hasFullStack(inv) {
  return inv.slots.some(s => s.count >= MAX_STACK);
}

// Compact the pack: merge duplicate stacks after a big harvest.
export function compactInventory(inv) {
  const merged = new Map();
  for (const s of inv.slots) merged.set(s.id, (merged.get(s.id) || 0) + s.count);
  inv.slots = [];
  for (const [id, count] of merged) {
    let left = count;
    while (left > 0) {
      const take = Math.min(MAX_STACK, left);
      inv.slots.push({ id, count: take });
      left -= take;
    }
  }
}
