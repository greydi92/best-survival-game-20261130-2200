// EMBERFALL — input.js
// Keyboard + mouse state, translated into world coordinates through the
// camera. Also tracks pressed-this-frame edges for single-fire actions.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // keys pressed since last consume
    mouse: { x: 0, y: 0, wx: 0, wy: 0, down: false, clicked: false, rightClicked: false },
    camera: { x: 0, y: 0, scale: 1 },
    anyKey: false,
  };

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
    input.anyKey = true;
  });
  window.addEventListener('keyup', (e) => { input.keys.delete(e.code); });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) { input.mouse.down = true; input.mouse.clicked = true; }
    if (e.button === 2) input.mouse.rightClicked = true;
    input.anyKey = true;
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('blur', () => { input.keys.clear(); input.mouse.down = false; });
  window.addEventListener('blur', () => { input.keys.clear(); input.mouse.down = false; });

  return input;
}

// Call once per frame after the camera is known: fills mouse.wx/wy.
export function updateMouseWorld(input, camera, viewW, viewH) {
  const rect = { w: viewW, h: viewH };
  const scale = camera.scale;
  const ox = (rect.w - 1280 * scale) / 2;
  const oy = (rect.h - 720 * scale) / 2;
  input.mouse.wx = camera.x + (input.mouse.x - ox) / scale;
  input.mouse.wy = camera.y + (input.mouse.y - oy) / scale;
}

export function wasPressed(input, code) {
  return input.pressed.has(code);
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
  input.mouse.rightClicked = false;
  input.anyKey = false;
}

// Helper: number keys 1..9,0 map to inventory slots 0..9.
export function numberKeySlot(input) {
  const codes = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
  for (let i = 0; i < codes.length; i++) if (input.pressed.has(codes[i])) return i;
  return -1;
}

// ---- Touch controls (basic) ---------------------------------------------------
// A virtual joystick on the left half moves the player; tapping the right
// half attacks toward the tap. Desktop play is keyboard + mouse first.

export function createTouch(canvas, input) {
  const touch = { active: false, id: -1, startX: 0, startY: 0, x: 0, y: 0 };
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const r = canvas.getBoundingClientRect();
      const tx = t.clientX - r.left, ty = t.clientY - r.top;
      if (tx < r.width / 2 && !touch.active) {
        touch.active = true; touch.id = t.identifier;
        touch.startX = tx; touch.startY = ty; touch.x = tx; touch.y = ty;
      } else {
        // Right half: tap to attack toward that point.
        input.mouse.x = tx; input.mouse.y = ty;
        input.mouse.clicked = true;
      }
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier !== touch.id) continue;
      const r = canvas.getBoundingClientRect();
      touch.x = t.clientX - r.left; touch.y = t.clientY - r.top;
    }
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) { touch.active = false; touch.id = -1; }
    }
  });
  return touch;
}

// Convert the joystick deflection into synthetic WASD keys for the frame.
export function applyTouchJoystick(input, touch) {
  if (!touch.active) return;
  const dx = touch.x - touch.startX, dy = touch.y - touch.startY;
  const dead = 12;
  if (dx < -dead) input.keys.add('KeyA');
  if (dx > dead) input.keys.add('KeyD');
  if (dy < -dead) input.keys.add('KeyW');
  if (dy > dead) input.keys.add('KeyS');
}

export function drawTouchJoystick(ctx, touch, viewW, viewH) {
  if (!touch.active) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(touch.startX, touch.startY, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(touch.x, touch.y, 22, 0, Math.PI * 2); ctx.fill();
  void viewW; void viewH;
}
