// input.js — mouse and keyboard for the yard.
// The mouse grabs bodies with a spring (Grab tool), spawns parts with the
// build tools, and blasts or erases with the rest. Keys 1-8 switch tools,
// R resets the level, Space pauses, G toggles gravity, F flips to free play.

import { WORLD, COST } from './config.js';
import { makeBox, makeCircle, explode } from './physics.js';
import { MATERIALS } from './config.js';

export function makeInput() {
  return {
    mouse: { x: 0, y: 0, down: false, worldX: 0, worldY: 0 },
    tool: 'grab',
    grabbed: null,
    grabSpring: { x: 0, y: 0 },
    lastGrabX: 0,
    lastGrabY: 0,
    throwVx: 0,
    throwVy: 0,
    paused: false,
    gravityOn: true,
    keys: new Set(),
  };
}

// Convert a client pixel on the canvas into world coordinates.
export function toWorld(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = WORLD.width / rect.width;
  const scaleY = WORLD.height / rect.height;
  return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
}

export function pickBody(bodies, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const b of bodies) {
    if (b.dead || b.static) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d < b.r + 14 && d < bestDist) {
      best = b;
      bestDist = d;
    }
  }
  return best;
}

export function spawnForTool(tool, x, y) {
  switch (tool) {
    case 'ball':
      return makeCircle(x, y, 22, MATERIALS.rubber);
    case 'crate':
      return makeBox(x, y, 46, 46, MATERIALS.wood);
    case 'plank':
      return makeBox(x, y, 150, 18, MATERIALS.wood);
    case 'wheel':
      return makeCircle(x, y, 30, MATERIALS.metal);
    case 'anchor':
      return makeBox(x, y, 34, 34, MATERIALS.stone, { static: true, kind: 'anchor' });
    default:
      return null;
  }
}

export function toolCost(tool) {
  return COST[tool] ?? 0;
}

// Called every rendered frame while the mouse is down with the Grab tool:
// pull the grabbed body toward the cursor with a spring, and remember the
// cursor speed so releasing flings the body.
export function updateGrab(input, dt) {
  const g = input.grabbed;
  if (!g || g.dead) {
    input.grabbed = null;
    return;
  }
  const k = 0.045;
  const damping = 0.86;
  const tx = input.mouse.worldX;
  const ty = input.mouse.worldY;
  g.vx = (g.vx + (tx - g.x) * k * 60 * dt * 60) * damping;
  g.vy = (g.vy + (ty - g.y) * k * 60 * dt * 60) * damping;
  // Cap the spring speed so a fling never tunnels through a wall.
  const speed = Math.hypot(g.vx, g.vy);
  const maxSpeed = 1100;
  if (speed > maxSpeed) {
    g.vx = (g.vx / speed) * maxSpeed;
    g.vy = (g.vy / speed) * maxSpeed;
  }
  g.sleeping = false;
  g.sleepTimer = 0;
  g.av *= 0.9;
  input.throwVx = (tx - input.lastGrabX) / Math.max(dt, 0.001);
  input.throwVy = (ty - input.lastGrabY) / Math.max(dt, 0.001);
  input.lastGrabX = tx;
  input.lastGrabY = ty;
}

export function releaseGrab(input) {
  const g = input.grabbed;
  if (g && !g.dead) {
    // Fling: hand the body the cursor's recent velocity, capped.
    const speed = Math.hypot(input.throwVx, input.throwVy);
    const maxFling = 900;
    const scale = speed > maxFling ? maxFling / speed : 1;
    g.vx = input.throwVx * scale * 0.9;
    g.vy = input.throwVy * scale * 0.9;
    g.sleeping = false;
  }
  input.grabbed = null;
}

// One click with a build/bomb/erase tool. Returns a message for the HUD, or ''.
export function clickTool(state, input, x, y) {
  const { bodies, score } = state;
  const tool = input.tool;
  if (tool === 'grab') return '';
  if (tool === 'bomb') {
    explode(bodies, x, y, 190, 26);
    state.effects.push({ kind: 'blast', x, y, t: 0, life: 0.45 });
    state.audio.boom();
    score.points = Math.max(0, score.points - 0);
    return 'BOOM!';
  }
  if (tool === 'erase') {
    const b = pickBody(bodies, x, y);
    if (b) {
      b.dead = true;
      state.effects.push({ kind: 'poof', x: b.x, y: b.y, t: 0, life: 0.3 });
      return 'Removed.';
    }
    return '';
  }
  if (tool === 'anchor') {
    const b = spawnForTool('anchor', x, y);
    bodies.push(b);
    state.effects.push({ kind: 'pin', x, y, t: 0, life: 0.4 });
    return 'Anchor pinned.';
  }
  // Build tools cost parts from the level budget.
  const cost = toolCost(tool);
  if (state.level && state.score.placed + cost > state.level.parts) {
    return 'Out of parts! Press R to restart the level.';
  }
  const b = spawnForTool(tool, x, y);
  if (!b) return '';
  bodies.push(b);
  score.placed += cost;
  state.audio.pop();
  return '';
}
