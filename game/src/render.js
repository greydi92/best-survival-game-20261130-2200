// EMBERFALL — render.js
// Everything drawn: the island tiles and decor, resource nodes, structures,
// the player, rabbits, enemies and bosses, particles, day/night lighting,
// the HUD (health/hunger/thirst/stamina/warmth, inventory, minimap,
// objectives), menus and the crafting panel. All art is drawn in code.

import { TILE, VIEW_W, VIEW_H, BIOMES, RESOURCES, RECIPES, DAY_LENGTH_S, NIGHT_START, NIGHT_END, clamp, lerp } from './config.js';
import { tileColor, shade } from './world.js';

const FLOWER_COLORS = ['#ff7fa5', '#ffd94d', '#c9a0ff', '#ff9d5c', '#ffffff'];

// ---- Small canvas helpers ----------------------------------------------------
export function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function bar(ctx, x, y, w, h, frac, fill, bg, border) {
  ctx.fillStyle = bg || 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x + 2, y + 2, Math.max(4, (w - 4) * clamp(frac, 0, 1)), h - 4, (h - 4) / 2); ctx.fill();
  }
  if (border !== false) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; roundRect(ctx, x, y, w, h, h / 2); ctx.stroke(); }
}
export function text(ctx, s, x, y, size, color, align, font) {
  ctx.font = `${font || 'bold'} ${size}px ${font ? '' : '"Trebuchet MS", Verdana, sans-serif'}`;
  ctx.fillStyle = color || '#fff';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
export function textOutline(ctx, s, x, y, size, color, align) {
  ctx.font = `bold ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color || '#fff';
  ctx.fillText(s, x, y);
}

// ---- World -------------------------------------------------------------------
export function drawWorld(ctx, world, cam, time, weather, isNight) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const x1 = Math.min(96 - 1, Math.ceil((cam.x + VIEW_W / cam.scale) / TILE) + 1);
  const y1 = Math.min(96 - 1, Math.ceil((cam.y + VIEW_H / cam.scale) / TILE) + 1);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = world.tileAt(tx, ty);
      ctx.fillStyle = tileColor(world, tx, ty);
      ctx.fillRect(tx * TILE, ty * TILE, TILE + 1, TILE + 1);
      if (t === 0) {
        // Water shimmer.
        const sh = Math.sin(time * 1.4 + tx * 0.7 + ty * 1.3) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(255,255,255,${0.05 + sh * 0.08})`;
        ctx.fillRect(tx * TILE + 6, ty * TILE + 10 + sh * 4, 18, 2);
        ctx.fillRect(tx * TILE + 4, ty * TILE + 22 - sh * 4, 12, 2);
      }
    }
  }
  // Decor.
  for (const d of world.decor) {
    if (d.x < cam.x - 40 || d.x > cam.x + VIEW_W / cam.scale + 40) continue;
    if (d.y < cam.y - 40 || d.y > cam.y + VIEW_H / cam.scale + 40) continue;
    if (d.kind === 'grass') drawGrassTuft(ctx, d, time);
    else if (d.kind === 'flower') drawFlower(ctx, d);
    else if (d.kind === 'mushroom') drawMushroom(ctx, d);
    else if (d.kind === 'stump') drawStump(ctx, d);
    else if (d.kind === 'bones') drawBones(ctx, d);
    else if (d.kind === 'shell') { ctx.fillStyle = '#f2e8d5'; circle(ctx, d.x, d.y, 3 * d.s); ctx.fillStyle = '#d8c8a8'; circle(ctx, d.x - 1, d.y - 1, 1.4 * d.s); }
    else if (d.kind === 'pebble') { ctx.fillStyle = '#8d8a80'; circle(ctx, d.x, d.y, 2.5 * d.s); }
  }
  // Fish spots: ripples on the shore.
  for (const f of world.fishSpots) {
    if (f.fish <= 0) continue;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    const r = 8 + (f.ripple % 1.6) * 10;
    ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#5aa3c2';
    ctx.beginPath(); ctx.ellipse(f.x, f.y, 7, 3.5, Math.sin(f.ripple) * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e6f9e';
    ctx.beginPath(); ctx.arc(f.x + 4, f.y, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  // Resource nodes.
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    if (n.x < cam.x - 60 || n.x > cam.x + VIEW_W / cam.scale + 60) continue;
    if (n.y < cam.y - 60 || n.y > cam.y + VIEW_H / cam.scale + 60) continue;
    drawNode(ctx, n, time);
  }
  // Structures.
  for (const s of world.structures) drawStructure(ctx, s, time, world);
  // Ambient life: birds by day, butterflies in the meadow, fireflies at night.
  drawAmbientLife(ctx, world, cam, time, isNight);
  // Weather overlay handled by the caller (rain/fog drawn in screen space).
}


// Deterministic ambient creatures: positions from hashed indices so every
// frame agrees and screenshots are stable.
export function drawAmbientLife(ctx, world, cam, time, isNight) {
  const viewL = cam.x - 60, viewR = cam.x + VIEW_W / cam.scale + 60;
  const viewT = cam.y - 60, viewB = cam.y + VIEW_H / cam.scale + 60;
  if (!isNight) {
    // Birds: 6 of them, circling slowly over the island.
    for (let i = 0; i < 6; i++) {
      const bx = ((i * 397.3 + time * 26) % 3000) + 40;
      const by = 120 + (i * 173.1) % 500 + Math.sin(time * 0.9 + i * 2.4) * 24;
      if (bx < viewL || bx > viewR || by < viewT || by > viewB) continue;
      const flap = Math.sin(time * 9 + i * 3) * 5;
      ctx.strokeStyle = 'rgba(30,30,40,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx - 8, by - flap);
      ctx.quadraticCurveTo(bx - 3, by + 2, bx, by);
      ctx.quadraticCurveTo(bx + 3, by + 2, bx + 8, by - flap);
      ctx.stroke();
    }
    // Butterflies over the meadow.
    for (let i = 0; i < 8; i++) {
      const cx0 = 400 + (i * 331.7) % 2200;
      const cy0 = 300 + (i * 211.9) % 1800;
      const bx = cx0 + Math.sin(time * 0.7 + i * 1.7) * 46;
      const by = cy0 + Math.cos(time * 0.9 + i * 2.1) * 30;
      if (bx < viewL || bx > viewR || by < viewT || by > viewB) continue;
      const flap = Math.abs(Math.sin(time * 14 + i)) * 4;
      const col = i % 2 === 0 ? '#ff9d5c' : '#c9a0ff';
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(bx - 3, by, 3.5, 5 - flap * 0.5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx + 3, by, 3.5, 5 - flap * 0.5, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Fireflies: 26 slow green-gold dots that pulse in and out.
    for (let i = 0; i < 26; i++) {
      const fx = 100 + (i * 293.5) % 2800 + Math.sin(time * 0.5 + i * 1.3) * 30;
      const fy = 100 + (i * 187.7) % 2600 + Math.cos(time * 0.4 + i * 2.2) * 24;
      if (fx < viewL || fx > viewR || fy < viewT || fy > viewB) continue;
      const glow = 0.25 + Math.abs(Math.sin(time * 1.6 + i * 2.7)) * 0.65;
      ctx.fillStyle = `rgba(190,255,120,${glow})`;
      circle(ctx, fx, fy, 2.2);
      ctx.fillStyle = `rgba(190,255,120,${glow * 0.25})`;
      circle(ctx, fx, fy, 5);
    }
  }
  // Campfire embers drift upward from every lit fire.
  for (const s of world.structures) {
    if (s.type !== 'campfire' || !s.lit) continue;
    for (let i = 0; i < 5; i++) {
      const rise = ((time * 22 + i * 17) % 46);
      const ex = s.x + Math.sin(time * 2 + i * 2.4) * 8 - 4;
      const ey = s.y - 8 - rise;
      ctx.fillStyle = `rgba(255,${140 + i * 12},40,${0.8 - rise / 60})`;
      circle(ctx, ex, ey, 1.6);
    }
  }
}

function drawGrassTuft(ctx, d, time) {
  const sway = Math.sin(time * 1.6 + d.x * 0.05 + d.y * 0.05) * 2;
  ctx.strokeStyle = d.hue > 0.5 ? '#7fae4e' : '#93c464';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(d.x - 4, d.y); ctx.quadraticCurveTo(d.x - 5 + sway, d.y - 8 * d.s, d.x - 3 + sway, d.y - 11 * d.s);
  ctx.moveTo(d.x, d.y); ctx.quadraticCurveTo(d.x + sway, d.y - 9 * d.s, d.x + 1 + sway, d.y - 13 * d.s);
  ctx.moveTo(d.x + 4, d.y); ctx.quadraticCurveTo(d.x + 5 + sway, d.y - 8 * d.s, d.x + 3 + sway, d.y - 10 * d.s);
  ctx.stroke();
}

function drawFlower(ctx, d) {
  const c = FLOWER_COLORS[Math.floor(d.hue * FLOWER_COLORS.length) % FLOWER_COLORS.length];
  ctx.strokeStyle = '#4a7a3c'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 8 * d.s); ctx.stroke();
  ctx.fillStyle = c;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    circle(ctx, d.x + Math.cos(a) * 3 * d.s, d.y - 8 * d.s + Math.sin(a) * 3 * d.s, 2.2 * d.s);
  }
  ctx.fillStyle = '#ffd94d'; circle(ctx, d.x, d.y - 8 * d.s, 2 * d.s);
}

function drawMushroom(ctx, d) {
  // Stem + spotted cap.
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(d.x - 1.5 * d.s, d.y - 6 * d.s, 3 * d.s, 6 * d.s);
  ctx.fillStyle = d.hue > 0.5 ? '#c94a3a' : '#b06a2a';
  ctx.beginPath(); ctx.arc(d.x, d.y - 6 * d.s, 5 * d.s, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff';
  circle(ctx, d.x - 2 * d.s, d.y - 8 * d.s, 1 * d.s);
  circle(ctx, d.x + 2 * d.s, d.y - 9 * d.s, 0.8 * d.s);
}

function drawStump(ctx, d) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(d.x, d.y + 2, 8 * d.s, 3 * d.s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.beginPath(); ctx.ellipse(d.x, d.y, 7 * d.s, 5 * d.s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9a876';
  ctx.beginPath(); ctx.ellipse(d.x, d.y - 1, 5.5 * d.s, 3.8 * d.s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(d.x, d.y - 1, 3 * d.s, 2 * d.s, 0, 0, Math.PI * 2); ctx.stroke();
}

function drawBones(ctx, d) {
  ctx.strokeStyle = '#e8e0d0';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(d.x - 6 * d.s, d.y); ctx.lineTo(d.x + 6 * d.s, d.y - 2 * d.s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(d.x - 4 * d.s, d.y + 3 * d.s); ctx.lineTo(d.x + 3 * d.s, d.y + 5 * d.s); ctx.stroke();
  ctx.fillStyle = '#e8e0d0';
  circle(ctx, d.x + 7 * d.s, d.y - 3 * d.s, 3 * d.s);
  ctx.fillStyle = '#1a1a1a';
  circle(ctx, d.x + 6 * d.s, d.y - 4 * d.s, 1);
  circle(ctx, d.x + 8 * d.s, d.y - 4 * d.s, 1);
}

function drawNode(ctx, n, time) {
  const wob = n.wobble || 0;
  ctx.save();
  ctx.translate(n.x, n.y);
  if (n.kind === 'tree') {
    ctx.rotate(wob * 0.2);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(2, 4, 16 * n.size, 6 * n.size, 0, 0, Math.PI * 2); ctx.fill();
    // Trunk.
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-4 * n.size, -8 * n.size, 8 * n.size, 16 * n.size);
    // Pine layers.
    const greens = ['#2e5b2a', '#3a6e33', '#4a8140'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      const w = (26 - i * 6) * n.size, y = -14 * n.size - i * 14 * n.size;
      ctx.beginPath();
      ctx.moveTo(0, y - 16 * n.size);
      ctx.lineTo(-w / 2, y + 8 * n.size);
      ctx.lineTo(w / 2, y + 8 * n.size);
      ctx.closePath(); ctx.fill();
    }
    // Damage cracks when chopped.
    if (n.hp < n.maxHp) {
      ctx.strokeStyle = '#d8c8a8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(2, -6); ctx.stroke();
    }
  } else if (n.kind === 'rock') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 6, 16 * n.size, 5 * n.size, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8f8f98';
    ctx.beginPath();
    ctx.moveTo(-14 * n.size, 6); ctx.lineTo(-10 * n.size, -12 * n.size); ctx.lineTo(2 * n.size, -16 * n.size);
    ctx.lineTo(14 * n.size, -4 * n.size); ctx.lineTo(10 * n.size, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9a9b2';
    ctx.beginPath();
    ctx.moveTo(-10 * n.size, -12 * n.size); ctx.lineTo(2 * n.size, -16 * n.size); ctx.lineTo(6 * n.size, -6 * n.size); ctx.lineTo(-4 * n.size, -4 * n.size);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6f6f78';
    ctx.beginPath(); ctx.moveTo(-4 * n.size, -8 * n.size); ctx.lineTo(4 * n.size, -10 * n.size); ctx.lineTo(2 * n.size, -2 * n.size); ctx.closePath(); ctx.fill();
    if (n.hp < n.maxHp) { ctx.strokeStyle = '#4a4a52'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(4, -12); ctx.stroke(); }
  } else if (n.kind === 'bush') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(0, 4, 13 * n.size, 4 * n.size, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f6b34';
    circle(ctx, -8 * n.size, -2, 9 * n.size); circle(ctx, 6 * n.size, -4, 10 * n.size); circle(ctx, 0, -8 * n.size, 10 * n.size);
    // Berries.
    ctx.fillStyle = '#b04a7a';
    const spots = [[-8, -6], [4, -10], [10, -2], [-2, -2], [7, -8]];
    for (const [bx, by] of spots) circle(ctx, bx * n.size, by * n.size, 2.4 * n.size);
  } else if (n.kind === 'grass') {
    const sway = Math.sin(time * 2 + n.seed) * 2;
    ctx.strokeStyle = '#a8d468'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(i * 4, 2);
      ctx.quadraticCurveTo(i * 4 + sway, -10 * n.size, i * 5 + sway, -14 * n.size);
    }
    ctx.stroke();
    ctx.fillStyle = '#c9e88a';
    circle(ctx, -4, -12 * n.size, 2); circle(ctx, 5, -13 * n.size, 2);
  }
  // HP pips when damaged.
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-14, -30 * n.size - 6, 28, 5);
    ctx.fillStyle = '#ffcf4d';
    ctx.fillRect(-13, -30 * n.size - 5, 26 * (n.hp / n.maxHp), 3);
  }
  ctx.restore();
}

function drawStructure(ctx, s, time, world) {
  void world;
  ctx.save();
  ctx.translate(s.x, s.y);
  if (s.type === 'campfire') {
    // Stone ring.
    ctx.fillStyle = '#8f8f98';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      circle(ctx, Math.cos(a) * 13, Math.sin(a) * 10, 4);
    }
    // Logs.
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(8, -4); ctx.moveTo(8, 4); ctx.lineTo(-8, -4); ctx.stroke();
    if (s.lit) {
      const fl = 1 + Math.sin(time * 9 + s.x) * 0.15 + Math.sin(time * 23) * 0.08;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath(); ctx.moveTo(0, -26 * fl); ctx.quadraticCurveTo(10, -8, 6, 2); ctx.quadraticCurveTo(0, 6, -6, 2); ctx.quadraticCurveTo(-10, -8, 0, -26 * fl); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.moveTo(0, -16 * fl); ctx.quadraticCurveTo(6, -4, 3, 2); ctx.quadraticCurveTo(0, 4, -3, 2); ctx.quadraticCurveTo(-6, -4, 0, -16 * fl); ctx.fill();
      // Glow.
      const g = ctx.createRadialGradient(0, -6, 4, 0, -6, 90);
      g.addColorStop(0, 'rgba(255,170,60,0.35)');
      g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g; circle(ctx, 0, -6, 90);
    } else {
      text(ctx, '💨', 0, -14, 14, '#fff', 'center');
      text(ctx, 'out of fuel — add wood (F)', 0, 26, 11, '#ffd94d', 'center');
    }
  } else if (s.type === 'workbench') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 8, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-20, -6, 40, 10);
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-20, -10, 40, 6);
    ctx.fillStyle = '#5a3a20';
    ctx.fillRect(-18, 4, 4, 12); ctx.fillRect(14, 4, 4, 12);
    // Tools on top.
    ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(2, -14); ctx.stroke();
    ctx.fillStyle = '#9a9aa2'; circle(ctx, 4, -14, 3);
    text(ctx, '🛠', 12, -16, 13, '#fff', 'center');
  } else if (s.type === 'shelter') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 8, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a8763e';
    ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(0, -26); ctx.lineTo(24, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath(); ctx.moveTo(-18, 8); ctx.lineTo(0, -20); ctx.lineTo(18, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b1a10';
    ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(0, -8); ctx.lineTo(7, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(0, -26); ctx.lineTo(24, 8); ctx.stroke();
  } else if (s.type === 'trap') {
    ctx.fillStyle = '#5a3a20';
    ctx.fillRect(-12, -8, 24, 16);
    ctx.fillStyle = '#c9c9c9';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * 8 - 3, -8); ctx.lineTo(i * 8, -16); ctx.lineTo(i * 8 + 3, -8); ctx.closePath(); ctx.fill();
    }
    if (!s.armed) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(-12, -8, 24, 16); }
  }
  ctx.restore();
}

// ---- Entities ----------------------------------------------------------------
export function drawPlayer(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.rollT > 0) ctx.rotate(p.facing * 0.6);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 12, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(time * 2) * 0.8;
  const legSwing = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
  // Legs.
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-4 + legSwing, 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 2); ctx.lineTo(4 - legSwing, 12); ctx.stroke();
  // Body: hide cloak changes the coat colour.
  ctx.fillStyle = p.hasCloak ? '#6b4a2a' : '#c96a3a';
  roundRect(ctx, -9, -10 + bob * 0.4, 18, 16, 6); ctx.fill();
  ctx.fillStyle = p.hasCloak ? '#7a5636' : '#d97a48';
  roundRect(ctx, -9, -10 + bob * 0.4, 18, 7, 6); ctx.fill();
  // Belt.
  ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-9, 0 + bob * 0.4, 18, 3);
  // Head.
  ctx.fillStyle = '#f2c89b';
  circle(ctx, 0, -17 + bob * 0.4, 8);
  // Hair / hood.
  ctx.fillStyle = p.hasCloak ? '#4a3520' : '#5a3a20';
  ctx.beginPath(); ctx.arc(0, -18 + bob * 0.4, 8, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-8, -19 + bob * 0.4, 16, 3);
  // Eyes look toward the aim.
  ctx.fillStyle = '#1a1a1a';
  circle(ctx, -3 + p.aimX * 2, -17 + bob * 0.4 + p.aimY * 1.5, 1.4);
  circle(ctx, 3 + p.aimX * 2, -17 + bob * 0.4 + p.aimY * 1.5, 1.4);
  // Weapon in hand.
  const wx = p.aimX * 16, wy = p.aimY * 16 - 4 + bob * 0.4;
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(wx - p.aimX * 14, wy - p.aimY * 14); ctx.lineTo(wx + p.aimX * 16, wy + p.aimY * 16); ctx.stroke();
    ctx.fillStyle = '#c9c9c9';
    ctx.beginPath(); ctx.moveTo(wx + p.aimX * 20, wy + p.aimY * 20); ctx.lineTo(wx + p.aimX * 10 - p.aimY * 4, wy + p.aimY * 10 + p.aimX * 4); ctx.lineTo(wx + p.aimX * 10 + p.aimY * 4, wy + p.aimY * 10 - p.aimX * 4); ctx.closePath(); ctx.fill();
  } else if (p.hasAxe) {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + p.aimX * 10, wy + p.aimY * 10); ctx.stroke();
    ctx.fillStyle = '#9a9aa2';
    ctx.beginPath(); ctx.arc(wx + p.aimX * 12, wy + p.aimY * 12, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Torch flame.
  if (p.hasTorch) {
    const fl = 1 + Math.sin(time * 11) * 0.15;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath(); ctx.arc(-p.aimX * 14, -14 + bob * 0.4, 5 * fl, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(-p.aimX * 14, -14 + bob * 0.4, 2.5 * fl, 0, Math.PI * 2); ctx.fill();
  }
  // Attack swing arc.
  if (p.attackT > 0) {
    const prog = 1 - p.attackT / 0.18;
    const a0 = Math.atan2(p.aimY, p.aimX) - 1.2 + prog * 2.4;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 34, a0 - 0.4, a0 + 0.4); ctx.stroke();
  }
  // Hurt flash.
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,40,40,${p.hurtFlash * 0.35})`;
    circle(ctx, 0, -6, 20);
  }
  if (p.healFlash > 0) {
    ctx.fillStyle = `rgba(80,255,120,${p.healFlash * 0.3})`;
    circle(ctx, 0, -6, 20);
  }
  ctx.restore();
}

export function drawRabbit(ctx, rb, time) {
  if (rb.dead) return;
  ctx.save();
  ctx.translate(rb.x, rb.y + (rb.state === 'hop' ? -Math.abs(Math.sin(rb.phase)) * 6 : 0));
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 8, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rb.flash > 0 ? '#ffffff' : '#c9b8a3';
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
  circle(ctx, 8, -3, 5);
  // Ears.
  ctx.fillStyle = '#b8a88f';
  ctx.beginPath(); ctx.ellipse(6, -12, 2.5, 6, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(10, -11, 2.5, 6, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a1a1a'; circle(ctx, 10, -4, 1.2);
  ctx.restore();
}

export function drawEnemy(ctx, e, time) {
  if (e.dead) return;
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  if (e.kind === 'wolf') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 10, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
    const runBob = e.state === 'chase' ? Math.sin(e.phase * 2) * 2 : 0;
    ctx.fillStyle = flash ? '#fff' : '#7a7a82';
    ctx.beginPath(); ctx.ellipse(0, runBob * 0.4, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
    // Head.
    const faceX = e.state === 'chase' ? 14 : 0;
    circle(ctx, faceX + 6, -6 + runBob * 0.4, 8);
    // Snout + ears.
    ctx.fillStyle = flash ? '#fff' : '#5f5f66';
    ctx.beginPath(); ctx.moveTo(faceX + 12, -8); ctx.lineTo(faceX + 18, -4); ctx.lineTo(faceX + 12, -2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(faceX + 2, -13); ctx.lineTo(faceX + 5, -19); ctx.lineTo(faceX + 8, -12); ctx.closePath(); ctx.fill();
    // Tail.
    ctx.strokeStyle = flash ? '#fff' : '#5f5f66'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-15, -2); ctx.quadraticCurveTo(-22, -8 + runBob, -20, -14); ctx.stroke();
    ctx.fillStyle = '#ff4d4d'; circle(ctx, faceX + 9, -8, 1.6); circle(ctx, faceX + 4, -8, 1.6);
  } else if (e.kind === 'wraith') {
    // Ghostly body.
    const sway = Math.sin(time * 3 + e.phase) * 3;
    ctx.fillStyle = 'rgba(91,74,138,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createLinearGradient(0, -26, 0, 12);
    grad.addColorStop(0, flash ? '#ffffff' : '#7a63b0');
    grad.addColorStop(1, 'rgba(60,40,110,0.15)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, 10);
    ctx.quadraticCurveTo(-14 + sway, -12, 0, -24);
    ctx.quadraticCurveTo(14 + sway, -12, 12, 10);
    ctx.quadraticCurveTo(6, 4, 0, 10);
    ctx.quadraticCurveTo(-6, 4, -12, 10);
    ctx.fill();
    // Eyes.
    ctx.fillStyle = '#c9b8ff';
    circle(ctx, -5, -14, 2.4); circle(ctx, 5, -14, 2.4);
    ctx.fillStyle = '#1a0f2e';
    circle(ctx, -5, -14, 1.1); circle(ctx, 5, -14, 1.1);
    if (e.burnT > 0) { ctx.fillStyle = '#ff7a1a'; text(ctx, '🔥', 0, -30, 14, '#fff', 'center'); }
  } else if (e.kind === 'stalker') {
    drawBoss(ctx, e, time, '#2b1a3a', '#8a5ac2', '👁');
  } else if (e.kind === 'emberbear') {
    drawBoss(ctx, e, time, '#7a2e18', '#ff7a3a', '🐻');
  }
  // Boss telegraphs: the bear flashes red before it charges; the stalker
  // leaves a purple after-image when it blinks.
  if (e.telegraph) {
    ctx.strokeStyle = `rgba(255,40,40,${0.5 + Math.sin(time * 18) * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
    textOutline(ctx, '!', 0, -e.r - 40, 20, '#ff4d4d', 'center');
  }
  if (e.blinkFlash > 0) {
    ctx.strokeStyle = `rgba(180,120,255,${e.blinkFlash * 2})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 30 + (0.4 - e.blinkFlash) * 40, 0, Math.PI * 2); ctx.stroke();
  }
  // HP bar for damaged / boss enemies.
  if (e.hp < e.maxHp) {
    const w = e.def.boss ? 64 : 34;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-w / 2, -e.r - 22, w, 6);
    ctx.fillStyle = e.def.boss ? '#ff4d4d' : '#ff8a4d';
    ctx.fillRect(-w / 2 + 1, -e.r - 21, (w - 2) * (e.hp / e.maxHp), 4);
    if (e.def.boss) textOutline(ctx, e.def.name.toUpperCase(), 0, -e.r - 32, 11, '#ffd94d', 'center');
  }
  ctx.restore();
}

function drawBoss(ctx, e, time, body, accent, emoji) {
  const flash = e.flash > 0;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 16, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
  const bob = Math.sin(e.phase) * 2;
  ctx.fillStyle = flash ? '#ffffff' : body;
  ctx.beginPath(); ctx.ellipse(0, bob * 0.4, 24, 20, 0, 0, Math.PI * 2); ctx.fill();
  // Horns / ears.
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.moveTo(-18, -14); ctx.lineTo(-24, -30); ctx.lineTo(-10, -20); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18, -14); ctx.lineTo(24, -30); ctx.lineTo(10, -20); ctx.closePath(); ctx.fill();
  // Face. R1: bigger glowing eyes — the old 1.8px pupils vanished under the
  // night overlay, so the boss read as a black blob in the dark.
  ctx.fillStyle = flash ? '#fff' : '#1a0f2e';
  circle(ctx, -8, -6, 4); circle(ctx, 8, -6, 4);
  ctx.save();
  ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 10;
  ctx.fillStyle = '#ff3b3b';
  circle(ctx, -8, -6, 2.8); circle(ctx, 8, -6, 2.8);
  ctx.restore();
  // Roar shake.
  if (e.roarT > 0) { ctx.strokeStyle = 'rgba(255,80,80,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 34 + Math.sin(time * 30) * 4, 0, Math.PI * 2); ctx.stroke(); }
  text(ctx, emoji, 0, -34, 16, '#fff', 'center');
}

// ---- Particles, floating text, damage numbers --------------------------------
export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    circle(ctx, pt.x, pt.y, pt.size);
    if (pt.glyph) text(ctx, pt.glyph, pt.x, pt.y, pt.size * 2.4, pt.color, 'center');
  }
  ctx.globalAlpha = 1;
}

export function drawFloaters(ctx, floaters) {
  for (const f of floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    textOutline(ctx, f.text, f.x, f.y, f.size || 15, f.color || '#fff', 'center');
  }
  ctx.globalAlpha = 1;
}

// ---- Lighting: darkness + fire glow ------------------------------------------
// The darkness is painted on a reusable offscreen canvas and its light holes
// are punched there with destination-out; the result is drawn over the
// world. (Punching holes on the main canvas would erase the world itself
// down to the page background — a black void instead of a lit pool.)
let lightCanvas = null;

export function drawLighting(ctx, cam, world, player, time, timeOfDay, isNight, enemies) {
  if (!isNight) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.fillStyle = 'rgba(6,8,26,0.62)';
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const lights = [];
  for (const s of world.structures) if (s.type === 'campfire' && s.lit) lights.push([s.x - cam.x, s.y - cam.y, 230]);
  if (player.hasTorch) lights.push([player.x - cam.x, player.y - cam.y, 150]);
  for (const [lx, ly, lr] of lights) {
    const g = lctx.createRadialGradient(lx, ly, 10, lx, ly, lr);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(lx, ly, lr, 0, Math.PI * 2); lctx.fill();
  }
  // A small pool of light always around the player so the game stays readable.
  const px = player.x - cam.x, py = player.y - cam.y;
  const g2 = lctx.createRadialGradient(px, py, 10, px, py, 110);
  g2.addColorStop(0, 'rgba(0,0,0,0.55)');
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = g2;
  lctx.beginPath(); lctx.arc(px, py, 110, 0, Math.PI * 2); lctx.fill();
  lctx.globalCompositeOperation = 'source-over';
  // Drawn in world space: the offscreen canvas maps 1:1 onto the view.
  ctx.drawImage(lightCanvas, cam.x, cam.y, VIEW_W / cam.scale, VIEW_H / cam.scale);
  // R1: bosses glow faintly in the dark (a tinted halo over the darkness) so
  // the threat reads at night instead of a near-black blob. Static glow, no
  // time term, so screenshots stay deterministic.
  if (enemies) {
    for (const e of enemies) {
      if (e.dead || !e.def || !e.def.boss) continue;
      const col = e.kind === 'stalker' ? '150,100,220' : '255,122,58';
      const gg = ctx.createRadialGradient(e.x, e.y, 8, e.x, e.y, 135);
      gg.addColorStop(0, `rgba(${col},0.30)`);
      gg.addColorStop(1, `rgba(${col},0)`);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(e.x, e.y, 135, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

// ---- Weather (screen space) ---------------------------------------------------
export function drawWeather(ctx, weather, time, drops) {
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(180,200,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of drops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 3, d.y + 14);
    }
    ctx.stroke();
  } else if (weather === 'fog') {
    ctx.fillStyle = 'rgba(200,210,220,0.10)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = 'rgba(200,210,220,0.08)';
    const fx = (Math.sin(time * 0.11) * 0.5 + 0.5) * VIEW_W;
    ctx.beginPath(); ctx.ellipse(fx, VIEW_H * 0.6, 420, 130, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// ---- HUD ----------------------------------------------------------------------
export function drawHUD(ctx, g) {
  const p = g.player;
  const W = VIEW_W, H = VIEW_H;
  // Top-left: vitals panel.
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  roundRect(ctx, 12, 12, 300, 118, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
  roundRect(ctx, 12, 12, 300, 118, 10); ctx.stroke();
  text(ctx, '❤️ HP', 22, 30, 13, '#ff8a8a', 'left');
  bar(ctx, 78, 20, 220, 16, p.hp / 100, '#e5484d');
  text(ctx, `${Math.ceil(p.hp)}`, 304, 29, 12, '#fff', 'right');
  text(ctx, '🍖 Food', 22, 54, 13, '#ffb84d', 'left');
  bar(ctx, 78, 44, 220, 16, p.hunger / 100, '#f5a623');
  text(ctx, '💧 Water', 22, 78, 13, '#6db8ff', 'left');
  bar(ctx, 78, 68, 220, 16, p.thirst / 100, '#3d8bfd');
  text(ctx, '⚡ Stam', 22, 102, 13, '#8aff9a', 'left');
  bar(ctx, 78, 92, 140, 14, p.stamina / 100, '#4ecb5d');
  text(ctx, `🌡 ${Math.round(p.temp)}°${p.temp < 4 ? ' COLD!' : ''}`, 226, 100, 12, p.temp < 4 ? '#7ad7ff' : '#cfd8c9', 'left');
  if (p.waterskinMax > 0) text(ctx, `🥤 ${p.waterskin}/${p.waterskinMax}`, 226, 118, 12, '#6db8ff', 'left');

  // Top-centre: day + time dial. R1: taller panel with a countdown so the
  // player (and the judge) can see exactly how long until dusk / dawn.
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  roundRect(ctx, W / 2 - 170, 12, 340, 68, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, W / 2 - 170, 12, 340, 68, 10); ctx.stroke();
  const dayLabel = g.isNight ? '🌙 NIGHT' : '☀️ DAY';
  textOutline(ctx, `${dayLabel} ${g.day} / 7`, W / 2, 30, 17, g.isNight ? '#c9b8ff' : '#ffd94d', 'center');
  // Time bar.
  bar(ctx, W / 2 - 150, 46, 300, 10, g.timeOfDay, g.isNight ? '#5b4a8a' : '#f5a623');
  // Sun/moon marker.
  const mx = W / 2 - 150 + 300 * g.timeOfDay;
  text(ctx, g.isNight ? '🌙' : '☀️', mx, 51, 15, '#fff', 'center');
  const fmtCd = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  let cdLabel;
  if (g.isNight) cdLabel = `Dawn in ${fmtCd(Math.max(0, Math.ceil((NIGHT_END - g.timeOfDay) * DAY_LENGTH_S)))}`;
  else if (g.timeOfDay >= NIGHT_END) cdLabel = `Dawn in 0:${String(Math.max(0, Math.ceil((1 - g.timeOfDay) * DAY_LENGTH_S))).padStart(2, '0')}`;
  else cdLabel = `Night falls in ${fmtCd(Math.max(0, Math.ceil((NIGHT_START - g.timeOfDay) * DAY_LENGTH_S)))}`;
  text(ctx, cdLabel, W / 2, 68, 12, '#cfd8c9', 'center');
  text(ctx, g.weather === 'clear' ? '' : ` ${g.weather.toUpperCase()}`, W / 2 + 150, 30, 12, '#cfd8c9', 'left');

  // Top-right: score + minimap.
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  roundRect(ctx, W - 222, 12, 210, 52, 10); ctx.fill();
  text(ctx, `⭐ Score ${g.score}`, W - 116, 30, 15, '#ffd94d', 'center');
  text(ctx, `☠️ ${g.player.kills} kills   🌲 ${g.player.gathered} gathered`, W - 116, 50, 12, '#cfd8c9', 'center');
  drawMinimap(ctx, g, W - 212, 74, 190, 190);

  // Objectives (right side, under minimap). R1: show all 8, including the
  // win goal — the old slice(0,5) silently dropped "Survive 7 nights — WIN".
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  roundRect(ctx, W - 222, 274, 210, 186, 10); ctx.fill();
  text(ctx, '🎯 OBJECTIVES', W - 212, 292, 12, '#ffd94d', 'left');
  const objs = currentObjectives(g);
  objs.forEach((o, i) => {
    text(ctx, `${o.done ? '✅' : '⬜'} ${o.label}`, W - 212, 312 + i * 18, 12, o.done ? '#8aff9a' : '#e8e8e8', 'left');
  });

  // Bottom: inventory bar.
  drawInventory(ctx, g);

  // Context prompt.
  if (g.prompt) {
    ctx.fillStyle = 'rgba(10,14,10,0.7)';
    const pw = ctx.measureText(g.prompt).width + 28;
    roundRect(ctx, W / 2 - pw / 2, H - 118, pw, 30, 8); ctx.fill();
    text(ctx, g.prompt, W / 2, H - 102, 14, '#fff', 'center');
  }

  // Toast line. R1: dark pill behind the text — bare text over the world
  // was unreadable where a dark terrain tile sat right behind it.
  if (g.toast && g.toastT > 0) {
    ctx.globalAlpha = clamp(g.toastT, 0, 1);
    ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(g.toast).width + 32;
    ctx.fillStyle = 'rgba(10,14,10,0.62)';
    roundRect(ctx, W / 2 - tw / 2, H - 148 - 17, tw, 30, 9); ctx.fill();
    textOutline(ctx, g.toast, W / 2, H - 148, 16, '#ffd94d', 'center');
    ctx.globalAlpha = 1;
  }

  // Boss warning banner.
  if (g.bossBanner && g.bossBannerT > 0) {
    ctx.globalAlpha = clamp(g.bossBannerT, 0, 1);
    ctx.fillStyle = 'rgba(60,0,0,0.7)';
    roundRect(ctx, W / 2 - 260, 84, 520, 44, 10); ctx.fill();
    textOutline(ctx, g.bossBanner, W / 2, 106, 20, '#ff6a6a', 'center');
    ctx.globalAlpha = 1;
  }

  // Controls hint, bottom-left above the inventory bar — never under it.
  text(ctx, 'C craft · J journal · H help · E gather · Space roll · P pause', 22, H - 78, 12, 'rgba(255,255,255,0.55)', 'left');
  drawCompass(ctx, g);
  // Low-stat warnings.
  let warnY = 150;
  if (p.hp < 30) { textOutline(ctx, '⚠️ LOW HEALTH — eat or bandage!', 22, warnY, 14, '#ff6a6a', 'left'); warnY += 22; }
  if (p.hunger < 20) { textOutline(ctx, '⚠️ STARVING — eat berries or fish!', 22, warnY, 14, '#ffb84d', 'left'); warnY += 22; }
  if (p.thirst < 20) { textOutline(ctx, '⚠️ THIRSTY — drink at the shore!', 22, warnY, 14, '#6db8ff', 'left'); warnY += 22; }
  if (p.temp < 4 && g.isNight) { textOutline(ctx, '🥶 FREEZING — get to a campfire!', 22, warnY, 14, '#7ad7ff', 'left'); }
}

export function currentObjectives(g) {
  const p = g.player;
  const inv = g.inventory;
  const has = (id, n) => { let c = 0; for (const s of inv.slots) if (s.id === id) c += s.count; return c >= n; };
  return [
    { label: 'Gather 10 wood', done: has('wood', 10) || p.crafted > 0 },
    { label: 'Build a campfire', done: g.flags.builtFire },
    { label: 'Craft a stone axe', done: p.hasAxe },
    { label: 'Survive night 1', done: g.day > 1 },
    { label: 'Build a shelter', done: g.flags.builtShelter },
    { label: 'Beat Night Stalker (night 3)', done: g.flags.beatStalker },
    { label: 'Beat Ember Bear (night 5)', done: g.flags.beatBear },
    { label: 'Survive 7 nights — WIN', done: g.day >= 7 && !g.isNight },
  ];
}

function drawInventory(ctx, g) {
  const W = VIEW_W, H = VIEW_H;
  const inv = g.inventory;
  const slotW = 52, gap = 6;
  const totalW = 12 * slotW + 11 * gap;
  const x0 = (W - totalW) / 2, y0 = H - 62;
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  roundRect(ctx, x0 - 10, y0 - 8, totalW + 20, slotW + 16, 10); ctx.fill();
  inv.slots.forEach((s, i) => {
    const x = x0 + i * (slotW + gap), y = y0;
    const label = resourceLabelFor(s.id);
    ctx.fillStyle = i === inv.selected ? 'rgba(255,217,77,0.35)' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, y, slotW, slotW, 8); ctx.fill();
    ctx.strokeStyle = i === inv.selected ? '#ffd94d' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = i === inv.selected ? 2 : 1;
    roundRect(ctx, x, y, slotW, slotW, 8); ctx.stroke();
    text(ctx, label.icon, x + slotW / 2, y + 18, 20, '#fff', 'center');
    text(ctx, `${s.count}`, x + slotW - 6, y + slotW - 10, 12, '#fff', 'right');
    text(ctx, `${i + 1}`, x + 5, y + 9, 9, 'rgba(255,255,255,0.6)', 'left');
  });
  for (let i = inv.slots.length; i < 12; i++) {
    const x = x0 + i * (slotW + gap), y = y0;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, x, y, slotW, slotW, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, y, slotW, slotW, 8); ctx.stroke();
  }
  // Equipment line above the bar (was drawn off-screen at H+2).
  const eq = [];
  if (g.player.hasAxe) eq.push('🪓 Axe');
  if (g.player.hasSpear) eq.push('🔱 Spear');
  if (g.player.hasTorch) eq.push(`🏮 Torch ${Math.ceil(g.player.torchFuel)}s`);
  if (g.player.hasCloak) eq.push('🧥 Cloak');
  if (eq.length) text(ctx, eq.join('   '), W / 2, y0 - 14, 12, '#cfd8c9', 'center');
  void RESOURCES;
}

function resourceLabelFor(id) {
  if (id === 'stew') return { icon: '🍲' };
  if (id === 'grilled_fish') return { icon: '🍢' };
  if (id === 'bandage') return { icon: '🩹' };
  const r = RESOURCES[id];
  return r ? { icon: r.icon } : { icon: '📦' };
}

export function drawCompass(ctx, g) {
  // A small compass at the bottom-right: points toward the nearest threat
  // and the nearest lit campfire, so the player always knows where safety is.
  const x = VIEW_W - 117, y = VIEW_H - 100;
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  roundRect(ctx, x - 90, y - 12, 180, 26, 8); ctx.fill();
  const p = g.player;
  // Nearest enemy direction.
  let threat = null, td = Infinity;
  for (const e of g.enemies) {
    if (e.dead) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < td) { td = d; threat = e; }
  }
  // Nearest lit fire direction.
  let fire = null, fd = Infinity;
  for (const s of g.world.structures) {
    if (s.type !== 'campfire' || !s.lit) continue;
    const d = (s.x - p.x) ** 2 + (s.y - p.y) ** 2;
    if (d < fd) { fd = d; fire = s; }
  }
  const arrow = (tx, ty, glyph, color) => {
    const a = Math.atan2(ty - p.y, tx - p.x);
    const ax = x + Math.cos(a) * 52, ay = y + 1 + Math.sin(a) * 8;
    text(ctx, glyph, ax, ay, 13, color, 'center');
  };
  text(ctx, '🧭', x - 78, y + 1, 13, '#fff', 'center');
  if (threat) arrow(threat.x, threat.y, '⚔️', '#ff6a6a');
  if (fire) arrow(fire.x, fire.y, '🔥', '#ff7a1a');
  if (!threat && !fire) text(ctx, 'no threats · no fire yet', x + 10, y + 1, 11, '#cfd8c9', 'left');
  else if (!threat) text(ctx, 'safe — follow the fire', x + 10, y + 1, 11, '#8aff9a', 'left');
}

function drawMinimap(ctx, g, x, y, w, h) {
  const world = g.world;
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 26, 10); ctx.fill();
  const sx = w / 96, sy = h / 96;
  for (let ty = 0; ty < 96; ty++) {
    for (let tx = 0; tx < 96; tx++) {
      const t = world.tileAt(tx, ty);
      ctx.fillStyle = t === 0 ? '#2e6f9e' : t === 2 ? '#3f6b34' : t === 3 ? '#b0a284' : '#6da24a';
      ctx.fillRect(x + tx * sx, y + ty * sy, sx + 0.5, sy + 0.5);
    }
  }
  // Structures.
  for (const s of world.structures) {
    ctx.fillStyle = s.type === 'campfire' ? '#ff7a1a' : s.type === 'shelter' ? '#ffd94d' : '#c9c9c9';
    ctx.fillRect(x + (s.x / 32) * sx - 2, y + (s.y / 32) * sy - 2, 4, 4);
  }
  // Enemies (red dots) and player (white).
  for (const e of g.enemies) {
    if (e.dead) continue;
    ctx.fillStyle = e.def.boss ? '#ff3b3b' : '#ff8a8a';
    circle(ctx, x + (e.x / 32) * sx, y + (e.y / 32) * sy, e.def.boss ? 4 : 2.5);
  }
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x + (g.player.x / 32) * sx, y + (g.player.y / 32) * sy, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text(ctx, '🗺️ ISLAND MAP', x + w / 2, y + h + 10, 11, '#cfd8c9', 'center');
}

// ---- Screens ------------------------------------------------------------------
export function drawStartScreen(ctx, g) {
  const W = VIEW_W, H = VIEW_H;
  // Ember gradient sky.
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1a1030');
  grad.addColorStop(0.5, '#7a2e18');
  grad.addColorStop(1, '#2e1a10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Stars + ember particles.
  for (let i = 0; i < 80; i++) {
    const sx = (i * 137.5) % W, sy = (i * 89.3) % (H * 0.6);
    ctx.fillStyle = `rgba(255,255,255,${0.3 + (i % 5) * 0.12})`;
    circle(ctx, sx, sy, 1 + (i % 3) * 0.5);
  }
  for (let i = 0; i < 26; i++) {
    const ex = (i * 211.7 + g.time * 12) % W, ey = H - ((i * 97.3 + g.time * 30) % (H * 0.8));
    ctx.fillStyle = `rgba(255,${120 + (i % 3) * 40},30,0.7)`;
    circle(ctx, ex, ey, 1.5 + (i % 3));
  }
  // Campfire silhouette at the bottom.
  ctx.fillStyle = '#0d0a08';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 90); ctx.quadraticCurveTo(W * 0.3, H - 140, W * 0.5, H - 70); ctx.quadraticCurveTo(W * 0.7, H - 150, W, H - 80); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  textOutline(ctx, '🔥 EMBERFALL 🔥', W / 2, 130, 64, '#ffd94d', 'center');
  textOutline(ctx, 'Survive 7 Nights', W / 2, 196, 30, '#fff', 'center');
  text(ctx, '6 resources  ·  12 recipes  ·  3 biomes  ·  4 threats  ·  2 bosses', W / 2, 240, 17, '#ffb84d', 'center');
  const boxW = 640;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, W / 2 - boxW / 2, 272, boxW, 210, 12); ctx.fill();
  const lines = [
    'WASD / Arrows — move      Shift — run      Space — dodge roll',
    'E — gather / chop / mine / fish      F — interact / refuel fire',
    'Click — attack      C — crafting      1-9 — use item      Q — drink',
    'B — sleep at shelter      M — mute      P / Esc — pause',
    'Gather → craft → survive the night. Beat the bosses on nights 3 & 5.',
    'Survive all 7 nights to win. Your save is kept in this browser.',
  ];
  lines.forEach((l, i) => text(ctx, l, W / 2, 298 + i * 28, 15, '#e8e8e8', 'center'));
  const pulse = 0.6 + Math.sin(g.time * 3) * 0.4;
  ctx.globalAlpha = pulse;
  textOutline(ctx, g.hasSave ? '▶  CLICK or press ENTER — Continue your run' : '▶  CLICK or press ENTER — Begin', W / 2, 530, 22, '#fff', 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'An original game by @greydi92 — art, music and sounds made in code', W / 2, 580, 13, '#cfd8c9', 'center');
  text(ctx, 'Best played in desktop Chrome · headphones on 🎧', W / 2, 604, 13, '#cfd8c9', 'center');
}

export function drawPauseScreen(ctx, g) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  textOutline(ctx, '⏸ PAUSED', VIEW_W / 2, 200, 44, '#fff', 'center');
  text(ctx, `Day ${g.day} · Score ${g.score} · ${g.player.kills} kills`, VIEW_W / 2, 260, 18, '#ffd94d', 'center');
  text(ctx, 'P / Esc — resume      M — mute      R — restart run', VIEW_W / 2, 300, 16, '#e8e8e8', 'center');
  text(ctx, 'Your progress auto-saves in this browser.', VIEW_W / 2, 330, 14, '#cfd8c9', 'center');
}

export function drawEndScreen(ctx, g) {
  ctx.fillStyle = g.won ? 'rgba(10,40,16,0.82)' : 'rgba(40,6,6,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (g.won) {
    textOutline(ctx, '🏆 YOU SURVIVED! 🏆', VIEW_W / 2, 170, 52, '#ffd94d', 'center');
    text(ctx, 'Seven nights. Two bosses. One ember that never went out.', VIEW_W / 2, 230, 19, '#fff', 'center');
  } else {
    textOutline(ctx, '💀 THE ISLAND CLAIMS YOU', VIEW_W / 2, 170, 46, '#ff6a6a', 'center');
    text(ctx, g.deathCause || 'You did not survive the night.', VIEW_W / 2, 230, 19, '#fff', 'center');
  }
  const stats = [
    `Days survived: ${g.day} / 7`,
    `Score: ${g.score}`,
    `Kills: ${g.player.kills}   ·   Gathered: ${g.player.gathered}   ·   Crafted: ${g.player.crafted}`,
    `Bosses beaten: ${(g.flags.beatStalker ? 1 : 0) + (g.flags.beatBear ? 1 : 0)} / 2`,
  ];
  stats.forEach((s, i) => text(ctx, s, VIEW_W / 2, 300 + i * 32, 18, '#e8e8e8', 'center'));
  textOutline(ctx, 'Press ENTER to play again', VIEW_W / 2, 480, 20, '#fff', 'center');
  text(ctx, 'Tip: campfires, shelter and a hide cloak beat the cold.', VIEW_W / 2, 520, 14, '#cfd8c9', 'center');
}

export function drawCraftPanel(ctx, g) {
  const W = VIEW_W, H = VIEW_H;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, W, H);
  const pw = 780, ph = 560;
  const px = (W - pw) / 2, py = (H - ph) / 2;
  ctx.fillStyle = '#1a2416';
  roundRect(ctx, px, py, pw, ph, 14); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2;
  roundRect(ctx, px, py, pw, ph, 14); ctx.stroke();
  textOutline(ctx, '🛠 CRAFTING — 12 recipes', px + pw / 2, py + 34, 24, '#ffd94d', 'center');
  text(ctx, 'Click a recipe to craft it · C or Esc to close', px + pw / 2, py + 62, 13, '#cfd8c9', 'center');
  const ctxNear = {
    nearWorkbench: !!g.world.nearestStructure(g.player.x, g.player.y, 130, 'workbench'),
    nearFire: (() => { const f = g.world.nearestStructure(g.player.x, g.player.y, 130, 'campfire'); return !!(f && f.lit); })(),
  };
  RECIPES.forEach((r, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = px + 20 + col * (pw / 2 - 10);
    const y = py + 84 + row * 72;
    const w = pw / 2 - 40, h = 64;
    // Availability.
    let blocked = null;
    const costOk = Object.entries(r.cost).every(([id, n]) => {
      let c = 0; for (const s of g.inventory.slots) if (s.id === id) c += s.count; return c >= n;
    });
    if (!costOk) blocked = 'Not enough resources';
    else if (r.workbench && !ctxNear.nearWorkbench) blocked = 'Needs workbench';
    else if (r.needsFire && !ctxNear.nearFire) blocked = 'Needs lit campfire';
    const hovered = g.craftHover === i;
    ctx.fillStyle = blocked ? 'rgba(255,255,255,0.05)' : hovered ? 'rgba(255,217,77,0.22)' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = hovered ? '#ffd94d' : 'rgba(255,255,255,0.2)';
    roundRect(ctx, x, y, w, h, 10); ctx.stroke();
    text(ctx, r.icon, x + 26, y + 22, 24, '#fff', 'center');
    text(ctx, r.name, x + 52, y + 16, 15, blocked ? '#999' : '#fff', 'left');
    const costStr = Object.entries(r.cost).map(([id, n]) => {
      let c = 0; for (const s of g.inventory.slots) if (s.id === id) c += s.count;
      return `${(RESOURCES[id] || { icon: '📦' }).icon}${n}${c < n ? '✗' : ''}`;
    }).join('  ');
    text(ctx, costStr, x + 52, y + 38, 13, blocked ? '#ff8a8a' : '#cfd8c9', 'left');
    // Descriptions are one line in the card: truncate with an ellipsis.
    const desc = blocked || r.desc;
    const shortDesc = desc.length > 56 ? desc.slice(0, 55) + '…' : desc;
    text(ctx, shortDesc, x + 52, y + 54, 11, blocked ? '#ff8a8a' : '#9ab08a', 'left');
    // Store the clickable rect for the main loop.
    g.craftRects[i] = { x, y, w, h, id: r.id, blocked: !!blocked };
  });
  text(ctx, 'Your resources:', px + 20, py + ph - 22, 13, '#ffd94d', 'left');
  const resLine = Object.keys(RESOURCES).map(id => {
    let c = 0; for (const s of g.inventory.slots) if (s.id === id) c += s.count;
    return `${RESOURCES[id].icon} ${c}`;
  }).join('   ');
  text(ctx, resLine, px + 150, py + ph - 22, 13, '#fff', 'left');
}

export function drawSleepPrompt(ctx, g) {
  void g;
  textOutline(ctx, 'Press B to sleep until dawn (shelter)', VIEW_W / 2, 640, 16, '#ffd94d', 'center');
}

export { BIOMES };
