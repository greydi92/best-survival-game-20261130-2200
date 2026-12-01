// EMBERFALL — entities.js
// Living things: the player, rabbits (prey), wolves, wraiths and the two
// bosses. Movement, simple steering AI, combat hits and drops live here.

import {
  PLAYER_SPEED, PLAYER_RUN_MULT, ROLL_SPEED, ROLL_TIME, ROLL_COOLDOWN,
  MAX_HP, MAX_HUNGER, MAX_THIRST, MAX_STAMINA, MAX_WARMTH,
  HUNGER_DRAIN_PER_S, THIRST_DRAIN_PER_S, STAMINA_REGEN_PER_S,
  STAMINA_RUN_DRAIN_PER_S, STAMINA_ROLL_COST, STARVING_HP_DRAIN_PER_S,
  DEHYDRATED_HP_DRAIN_PER_S, COLD_HP_DRAIN_PER_S, ATTACK_RANGE, ATTACK_ARC,
  ATTACK_COOLDOWN, SPEAR_RANGE, ENEMIES, RABBIT, clamp, dist2, randRange,
} from './config.js';
import { mulberry32, randomLandPoint } from './random.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, r: 16, facing: 1, aimX: 1, aimY: 0,
    hp: MAX_HP, hunger: MAX_HUNGER, thirst: MAX_THIRST, stamina: MAX_STAMINA,
    warmth: MAX_WARMTH, temp: 18,
    walkPhase: 0, moving: false, running: false,
    rollT: 0, rollCd: 0, rollDx: 0, rollDy: 0, invulnT: 0,
    attackT: 0, attackCd: 0, attackKind: 'fist',
    hasAxe: false, hasSpear: false, hasTorch: false, hasCloak: false,
    torchFuel: 0, waterskin: 0, waterskinMax: 0,
    dead: false, hurtFlash: 0, healFlash: 0,
    steps: 0, kills: 0, gathered: 0, crafted: 0, daysSurvived: 0,
  };
}

// --- Player per-frame update -------------------------------------------------
export function updatePlayer(p, input, world, dt, env) {
  if (p.dead) return;
  const { keys, mouse } = input;
  p.hurtFlash = Math.max(0, p.hurtFlash - dt * 3);
  p.healFlash = Math.max(0, p.healFlash - dt * 3);
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.rollCd = Math.max(0, p.rollCd - dt);

  // Aim: mouse in world space.
  const dx = mouse.wx - p.x, dy = mouse.wy - p.y;
  const dl = Math.hypot(dx, dy) || 1;
  p.aimX = dx / dl; p.aimY = dy / dl;
  p.facing = dx >= 0 ? 1 : -1;

  // Movement input.
  let mx = 0, my = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  const ml = Math.hypot(mx, my);
  if (ml > 0) { mx /= ml; my /= ml; }
  p.moving = ml > 0;
  const wantRun = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && p.stamina > 1 && p.moving;
  p.running = wantRun && p.rollT <= 0;

  let speed = PLAYER_SPEED * (p.running ? PLAYER_RUN_MULT : 1);
  if (p.attackT > 0) speed *= 0.55;

  if (p.rollT > 0) {
    // Dodge roll: fast, invulnerable, fixed direction.
    p.rollT -= dt;
    p.x += p.rollDx * ROLL_SPEED * dt;
    p.y += p.rollDy * ROLL_SPEED * dt;
  } else {
    p.vx = mx * speed; p.vy = my * speed;
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
    if (world.isWalkablePx(nx, p.y)) p.x = nx;
    if (world.isWalkablePx(p.x, ny)) p.y = ny;
    // Soft-clamp to the island.
    p.x = clamp(p.x, 40, 96 * 32 - 40);
    p.y = clamp(p.y, 40, 96 * 32 - 40);
  }
  if (p.moving) {
    p.walkPhase += dt * (p.running ? 13 : 9);
    p.steps += dt * (p.running ? 2.2 : 1.4);
  }

  // Stamina.
  if (p.running) p.stamina = Math.max(0, p.stamina - STAMINA_RUN_DRAIN_PER_S * dt);
  else p.stamina = Math.min(MAX_STAMINA, p.stamina + STAMINA_REGEN_PER_S * dt);

  // Survival drains.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_S * dt);
  p.thirst = Math.max(0, p.thirst - THIRST_DRAIN_PER_S * dt);
  if (p.hunger <= 0) p.hp -= STARVING_HP_DRAIN_PER_S * dt;
  if (p.thirst <= 0) p.hp -= DEHYDRATED_HP_DRAIN_PER_S * dt;

  // Temperature: cold at night, worse away from fire, cloak halves it.
  // R1 fix: the night term was *16, so a clear night settled at exactly
  // 18-16=2 and temp<2 never fired — cold never bit without rain. Now a
  // clear night away from fire/shelter drops below freezing, as designed.
  const nearFire = world.nearestStructure(p.x, p.y, 240, 'campfire');
  const fireLit = nearFire && nearFire.lit;
  const sheltered = world.nearestStructure(p.x, p.y, 60, 'shelter');
  const nightCold = env.isNight ? 1 : 0;
  let tempTarget = 18 - nightCold * 20 + (fireLit ? 14 : 0) + (sheltered ? 8 : 0) + (p.hasTorch ? 3 : 0);
  if (env.weather === 'rain') tempTarget -= 4;
  p.temp += (tempTarget - p.temp) * dt * 0.25;
  if (p.temp < 2) {
    const drain = COLD_HP_DRAIN_PER_S * (p.hasCloak ? 0.5 : 1) * (1 - p.temp / 6);
    p.hp -= Math.max(0, drain) * dt;
    p.warmth = Math.max(0, p.warmth - dt * 6);
  } else {
    p.warmth = Math.min(MAX_WARMTH, p.warmth + dt * 4);
  }

  // Torch fuel burns down.
  if (p.hasTorch && p.torchFuel > 0) { p.torchFuel -= dt; if (p.torchFuel <= 0) p.hasTorch = false; }

  // Attack swing timer.
  if (p.attackT > 0) p.attackT -= dt;

  if (p.hp <= 0) { p.hp = 0; p.dead = true; }
}

export function playerStartRoll(p) {
  if (p.rollCd > 0 || p.rollT > 0 || p.stamina < STAMINA_ROLL_COST || p.dead) return false;
  p.stamina -= STAMINA_ROLL_COST;
  p.rollT = ROLL_TIME;
  p.rollCd = ROLL_COOLDOWN;
  p.invulnT = Math.max(p.invulnT, ROLL_TIME + 0.08);
  const mag = Math.hypot(p.vx, p.vy);
  if (mag > 1) { p.rollDx = p.vx / mag; p.rollDy = p.vy / mag; }
  else { p.rollDx = p.aimX; p.rollDy = p.aimY; }
  return true;
}

export function playerAttackDamage(p) {
  if (p.hasSpear) return 34;
  if (p.hasAxe) return 22;
  return 8;
}

export function playerAttackRange(p) {
  return p.hasSpear ? SPEAR_RANGE : ATTACK_RANGE;
}

// --- Rabbits (prey) -----------------------------------------------------------
export function createRabbit(x, y, rng) {
  return {
    kind: 'rabbit', x, y, r: 10, hp: RABBIT.hp, speed: RABBIT.speed,
    state: 'graze', stateT: randRange(rng, 1, 4), dx: 0, dy: 0,
    fleeX: 0, fleeY: 0, phase: rng() * 6.28, dead: false, flash: 0,
  };
}

export function updateRabbit(rb, player, world, dt, rng) {
  if (rb.dead) return;
  rb.flash = Math.max(0, rb.flash - dt * 4);
  rb.phase += dt * 6;
  rb.stateT -= dt;
  const pd = Math.hypot(player.x - rb.x, player.y - rb.y);
  if (pd < 110 && rb.state !== 'flee') { rb.state = 'flee'; rb.stateT = 1.2; }
  if (rb.state === 'flee') {
    const dx = rb.x - player.x, dy = rb.y - player.y, l = Math.hypot(dx, dy) || 1;
    rb.x += (dx / l) * rb.speed * dt;
    rb.y += (dy / l) * rb.speed * dt;
    if (rb.stateT <= 0) { rb.state = 'graze'; rb.stateT = randRange(rng, 2, 5); }
  } else if (rb.state === 'graze') {
    if (rb.stateT <= 0) {
      if (rng() < 0.5) { rb.state = 'hop'; rb.stateT = randRange(rng, 0.4, 0.9); const a = rng() * 6.28; rb.dx = Math.cos(a); rb.dy = Math.sin(a); }
      else rb.stateT = randRange(rng, 1, 3);
    }
  } else if (rb.state === 'hop') {
    const nx = rb.x + rb.dx * 70 * dt, ny = rb.y + rb.dy * 70 * dt;
    if (world.isWalkablePx(nx, rb.y)) rb.x = nx;
    if (world.isWalkablePx(rb.x, ny)) rb.y = ny;
    if (rb.stateT <= 0) { rb.state = 'graze'; rb.stateT = randRange(rng, 1, 4); }
  }
  rb.x = clamp(rb.x, 40, 96 * 32 - 40);
  rb.y = clamp(rb.y, 40, 96 * 32 - 40);
}

// --- Enemies ------------------------------------------------------------------
export function createEnemy(type, x, y, rng) {
  const def = ENEMIES[type];
  return {
    kind: type, def, x, y, r: type === 'stalker' || type === 'emberbear' ? 26 : 15,
    hp: def.hp, maxHp: def.hp, speed: def.speed, damage: def.damage,
    state: 'wander', stateT: randRange(rng, 1, 3), dx: 0, dy: 0,
    attackCd: 0, hitT: 0, flash: 0, phase: rng() * 6.28,
    burnT: 0, dead: false, roarT: 0, homeX: x, homeY: y,
  };
}

export function updateEnemy(e, player, world, dt, rng, env) {
  if (e.dead) return;
  e.flash = Math.max(0, e.flash - dt * 4);
  e.attackCd = Math.max(0, e.attackCd - dt);
  e.hitT = Math.max(0, e.hitT - dt);
  e.phase += dt * 5;
  // Fire burns wraiths.
  if (e.kind === 'wraith') {
    const fire = world.nearestStructure(e.x, e.y, 200, 'campfire');
    if (fire && fire.lit) { e.burnT += dt; e.hp -= 6 * dt; if (e.hp <= 0) { e.dead = true; return; } }
    else e.burnT = Math.max(0, e.burnT - dt);
  }
  const pd = Math.hypot(player.x - e.x, player.y - e.y);
  const aggro = e.def.aggro * (env.isNight ? 1.25 : 1);
  // Wolf pack howl: a wolf that spots you howls, and every wolf within
  // 500px joins the chase. The howl is the warning — run or fight.
  if (e.kind === 'wolf' && !player.dead && pd < aggro && e.state !== 'chase') {
    e.howlT = 0.9;
    e.packAlerted = true;
    if (env.onHowl) env.onHowl(e);
  }
  if (e.howlT > 0) e.howlT -= dt;
  if (!player.dead && pd < aggro) e.state = 'chase';
  else if (e.state === 'chase' && pd > aggro * 1.6) e.state = 'wander';

  // --- Boss patterns -------------------------------------------------------
  // Direction to the player, shared by both boss patterns. (R1 fix: the bear
  // charge used dx/dy/l here before they were declared below, throwing a
  // ReferenceError that froze the whole game the first time the bear charged.)
  const bdx = player.x - e.x, bdy = player.y - e.y, bl = Math.hypot(bdx, bdy) || 1;
  // Ember Bear: telegraphs a charge, then rushes in a straight line.
  if (e.kind === 'emberbear') {
    if (e.state === 'chase' && pd > 130 && pd < 420 && e.attackCd <= 0 && !e.charging) {
      e.charging = true; e.chargeT = 0.7; e.chargeDx = bdx / bl; e.chargeDy = bdy / bl;
      e.telegraph = true;
    }
    if (e.charging) {
      e.chargeT -= dt;
      if (e.chargeT <= 0) {
        e.charging = false; e.telegraph = false;
        e.rushT = 0.55; e.attackCd = 2.2;
      }
      return null;
    }
    if (e.rushT > 0) {
      e.rushT -= dt;
      const rx = e.x + e.chargeDx * e.speed * 2.6 * dt;
      const ry = e.y + e.chargeDy * e.speed * 2.6 * dt;
      if (world.isWalkablePx(rx, e.y)) e.x = rx;
      if (world.isWalkablePx(e.x, ry)) e.y = ry;
      if (pd < e.def.range + 20 && player.invulnT <= 0) {
        e.rushT = 0;
        return { hitPlayer: e.damage };
      }
      return null;
    }
  }
  // Night Stalker: blinks behind the player when far away, then strikes.
  if (e.kind === 'stalker') {
    e.blinkCd = (e.blinkCd || 0) - dt;
    if (e.state === 'chase' && pd > 260 && e.blinkCd <= 0) {
      e.blinkCd = 5 + Math.random() * 3;
      const a = Math.atan2(player.y - e.y, player.x - e.x) + Math.PI;
      const bx = player.x + Math.cos(a) * 70;
      const by = player.y + Math.sin(a) * 70;
      if (world.isWalkablePx(bx, by)) { e.x = bx; e.y = by; e.blinkFlash = 0.4; }
    }
    if (e.blinkFlash > 0) e.blinkFlash -= dt;
  }

  if (e.state === 'chase' && !player.dead) {
    const dx = player.x - e.x, dy = player.y - e.y, l = Math.hypot(dx, dy) || 1;
    const sp = e.speed * (e.kind === 'wolf' && pd > 160 ? 1.25 : 1);
    const nx = e.x + (dx / l) * sp * dt, ny = e.y + (dy / l) * sp * dt;
    if (world.isWalkablePx(nx, e.y)) e.x = nx;
    if (world.isWalkablePx(e.x, ny)) e.y = ny;
    // Melee hit.
    if (pd < e.def.range + 14 && e.attackCd <= 0 && player.invulnT <= 0) {
      e.attackCd = 1.1;
      e.hitT = 0.35;
      return { hitPlayer: e.damage };
    }
  } else {
    e.stateT -= dt;
    if (e.stateT <= 0) {
      e.stateT = randRange(rng, 1.5, 4);
      const a = rng() * 6.28;
      e.dx = Math.cos(a); e.dy = Math.sin(a);
      // Drift back home when far away.
      const hd = Math.hypot(e.homeX - e.x, e.homeY - e.y);
      if (hd > 420) { const a2 = Math.atan2(e.homeY - e.y, e.homeX - e.x); e.dx = Math.cos(a2); e.dy = Math.sin(a2); }
    }
    const nx = e.x + e.dx * e.speed * 0.45 * dt, ny = e.y + e.dy * e.speed * 0.45 * dt;
    if (world.isWalkablePx(nx, e.y)) e.x = nx;
    if (world.isWalkablePx(e.x, ny)) e.y = ny;
  }
  e.x = clamp(e.x, 40, 96 * 32 - 40);
  e.y = clamp(e.y, 40, 96 * 32 - 40);
  return null;
}

// Melee swing: returns list of {target, damage} for anything in the arc.
export function meleeSwing(player, targets, damage, range) {
  const hits = [];
  for (const t of targets) {
    if (t.dead || t.hp <= 0) continue;
    const dx = t.x - player.x, dy = t.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > range + t.r) continue;
    const ang = Math.atan2(dy, dx);
    const aim = Math.atan2(player.aimY, player.aimX);
    let diff = ang - aim;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > ATTACK_ARC) continue;
    hits.push({ target: t, damage });
  }
  return hits;
}

export function applyHit(target, damage) {
  target.hp -= damage;
  target.flash = 1;
  if (target.hp <= 0) { target.hp = 0; target.dead = true; }
  return target.dead;
}

// A wolf's howl pulls its pack in: every wolf within 500px starts chasing.
export function packAlert(allEnemies, howler, player) {
  for (const other of allEnemies) {
    if (other === howler || other.dead || other.kind !== 'wolf') continue;
    const d = Math.hypot(other.x - howler.x, other.y - howler.y);
    if (d < 500) other.state = 'chase';
  }
  void player;
}
// R1: enemies must never spawn on top of the player — a wolf used to be
// able to land a hit within the first second of a run. Re-roll the point
// until it is at least minD px from (px, py); best effort after 12 tries.
function landPointAwayFrom(rng, px, py, minD) {
  let p = randomLandPoint(rng, 5);
  for (let i = 0; i < 12; i++) {
    if (Math.hypot(p.x - px, p.y - py) >= minD) return p;
    p = randomLandPoint(rng, 5);
  }
  return p;
}

export function spawnNightWave(day, world, rng, list, px, py) {
  const count = 2 + Math.min(4, day);
  for (let i = 0; i < count; i++) {
    const p = landPointAwayFrom(rng, px, py, 460);
    // Spawn at a distance from the player so they approach visibly.
    list.push(createEnemy('wraith', p.x, p.y, rng));
  }
  if (day === 3) {
    const p = landPointAwayFrom(rng, px, py, 460);
    const boss = createEnemy('stalker', p.x, p.y, rng);
    boss.roarT = 2;
    list.push(boss);
  }
  if (day === 5) {
    const p = landPointAwayFrom(rng, px, py, 460);
    const boss = createEnemy('emberbear', p.x, p.y, rng);
    boss.roarT = 2;
    list.push(boss);
  }
  if (day === 7) {
    const p = landPointAwayFrom(rng, px, py, 460);
    list.push(createEnemy('stalker', p.x, p.y, rng));
    const p2 = landPointAwayFrom(rng, px, py, 460);
    list.push(createEnemy('emberbear', p2.x, p2.y, rng));
  }
}

export function spawnDayWolves(day, world, rng, list, px, py) {
  const count = 1 + Math.min(3, Math.floor(day / 2));
  for (let i = 0; i < count; i++) {
    const p = landPointAwayFrom(rng, px, py, 480);
    list.push(createEnemy('wolf', p.x, p.y, rng));
  }
}

export function makeRng(seed) { return mulberry32(seed); }
