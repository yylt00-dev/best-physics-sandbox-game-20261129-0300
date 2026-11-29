// The yard itself: bodies, stars, particles, presets, and one fixed step of play.
// The world owns the ground and walls (static), the loose bodies, the golden stars the
// player pops for points, and the grab spring the mouse pulls with.

import {
  BALL, BOMB_POWER, BOMB_RADIUS, CRATE, FIELD, MAX_BODIES, PLANK, STAR_COUNT,
  STAR_POINTS, WHEEL, WRECKER,
} from './config.js';
import { explode, makeBody, pointInBody, stepPhysics } from './physics.js';
import { makeRng, pick, range } from './random.js';

export function createWorld(seed = 1) {
  const world = {
    bodies: [],
    stars: [],
    particles: [],
    score: 0,
    starsCollected: 0,
    cleared: false,
    time: 0,
    rng: makeRng(seed),
    seed,
    gravityScale: 1,
    paused: false,
    grab: null,
    onThud: null,
    onStar: null,
    onBoom: null,
  };
  addWalls(world);
  buildDefaultYard(world);
  return world;
}

function addWalls(world) {
  const ground = makeBody('box', FIELD.width / 2, FIELD.groundY + 28, {
    w: FIELD.width + 400, h: 56, isStatic: true, material: 'ground', friction: 0.9, restitution: 0.1,
  });
  const left = makeBody('box', -28, FIELD.height / 2, {
    w: 56, h: FIELD.height * 3, isStatic: true, material: 'ground', friction: 0.6,
  });
  const right = makeBody('box', FIELD.width + 28, FIELD.height / 2, {
    w: 56, h: FIELD.height * 3, isStatic: true, material: 'ground', friction: 0.6,
  });
  world.bodies.push(ground, left, right);
}

export function staticCount(world) {
  return world.bodies.filter((b) => b.isStatic).length;
}

export function dynamicBodies(world) {
  return world.bodies.filter((b) => !b.isStatic);
}

/** Drop the oldest loose body when the yard is full, so the count stays bounded. */
function makeRoom(world) {
  const loose = dynamicBodies(world);
  if (loose.length >= MAX_BODIES) {
    const oldest = loose[0];
    world.bodies = world.bodies.filter((b) => b !== oldest);
  }
}

export function addBall(world, x, y, opts = {}) {
  makeRoom(world);
  const body = makeBody('circle', x, y, {
    r: opts.r ?? BALL.radius,
    density: opts.density ?? BALL.density,
    restitution: opts.restitution ?? BALL.restitution,
    friction: 0.4,
    material: opts.material ?? 'ball',
    color: opts.color ?? pick(world.rng, ['#ef5350', '#42a5f5', '#66bb6a', '#ffca28', '#ab47bc', '#26c6da']),
    angle: 0,
  });
  world.bodies.push(body);
  return body;
}

export function addCrate(world, x, y, opts = {}) {
  makeRoom(world);
  const body = makeBody('box', x, y, {
    w: opts.w ?? CRATE.size,
    h: opts.h ?? CRATE.size,
    density: CRATE.density,
    restitution: CRATE.restitution,
    friction: 0.7,
    material: 'crate',
    color: '#c98a4b',
    angle: opts.angle ?? 0,
  });
  world.bodies.push(body);
  return body;
}

export function addPlank(world, x, y, opts = {}) {
  makeRoom(world);
  const body = makeBody('box', x, y, {
    w: opts.w ?? PLANK.width,
    h: opts.h ?? PLANK.height,
    density: PLANK.density,
    restitution: PLANK.restitution,
    friction: 0.6,
    material: 'plank',
    color: '#d9a05b',
    angle: opts.angle ?? 0,
  });
  world.bodies.push(body);
  return body;
}

export function addWheel(world, x, y, opts = {}) {
  makeRoom(world);
  const body = makeBody('circle', x, y, {
    r: opts.r ?? WHEEL.radius,
    density: WHEEL.density,
    restitution: WHEEL.restitution,
    friction: 0.8,
    material: 'wheel',
    color: '#3a3f4a',
  });
  world.bodies.push(body);
  return body;
}

export function addWrecker(world, x, y) {
  makeRoom(world);
  const body = makeBody('circle', x, y, {
    r: WRECKER.radius,
    density: WRECKER.density,
    restitution: WRECKER.restitution,
    friction: 0.5,
    material: 'wrecker',
    color: '#5d4037',
  });
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  if (world.grab && world.grab.body === body) world.grab = null;
}

/** The topmost dynamic body under the point, or null. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const body = world.bodies[i];
    if (!body.isStatic && pointInBody(body, x, y)) return body;
  }
  return null;
}

// ---- stars ----

function addStar(world, x, y) {
  world.stars.push({ x, y, r: 20, alive: true });
}

function resetStars(world) {
  world.stars = [];
  world.starsCollected = 0;
  world.score = 0;
  world.cleared = false;
  const spots = [
    [110, 350], [420, 420], [700, 420], [950, 420], [1160, 500],
  ];
  for (const [x, y] of spots) addStar(world, x, y);
}

/** Distance from a point to a body's shape: 0 inside, else the gap to its edge. */
function shapeDistance(body, px, py) {
  if (body.kind === 'circle') {
    return Math.max(0, Math.hypot(px - body.x, py - body.y) - body.r);
  }
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = px - body.x;
  const dy = py - body.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const ox = Math.max(0, Math.abs(lx) - body.w / 2);
  const oy = Math.max(0, Math.abs(ly) - body.h / 2);
  return Math.hypot(ox, oy);
}

function checkStars(world) {
  for (const star of world.stars) {
    if (!star.alive) continue;
    for (const body of world.bodies) {
      if (body.isStatic) continue;
      if (shapeDistance(body, star.x, star.y) < star.r + 2) {
        star.alive = false;
        world.starsCollected += 1;
        world.score += STAR_POINTS;
        burst(world, star.x, star.y, '#ffd54f', 26);
        if (world.onStar) world.onStar(star);
        if (world.starsCollected >= STAR_COUNT) {
          world.cleared = true;
          burst(world, FIELD.width / 2, 240, '#ff7043', 60);
          burst(world, FIELD.width / 2, 240, '#ffd54f', 60);
        }
        break;
      }
    }
  }
}

// ---- particles ----

export function burst(world, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const speed = range(world.rng, 60, 420);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      life: range(world.rng, 0.4, 1.1),
      maxLife: 1.1,
      size: range(world.rng, 3, 8),
      color,
    });
  }
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0 && p.y < FIELD.height + 40);
}

// ---- presets: the builds on the toolbar ----

export function presetTower(world, x = 250) {
  // Crates 46 tall, planks 16 thick: a row is 62 tall, the plank 31 above its crates.
  for (let row = 0; row < 4; row += 1) {
    const y = FIELD.groundY - 23 - row * 62;
    addCrate(world, x - 24, y);
    addCrate(world, x + 24, y);
    addPlank(world, x, y - 31, { angle: 0 });
    // A crate, not a ball: a circle balanced on a plank rolls off from solver
    // noise and knocks the tower down; a crate sits flat and the tower stands.
    if (row === 3) addCrate(world, x, y - 31 - 8 - 23);
  }
}

export function presetBridge(world, cx = 760) {
  // Pillars 75 apart, their inner edges 90 apart: the 120 plank spans the gap
  // and bears 15 pixels on each pillar top (groundY-92), with crates on the plank.
  addCrate(world, cx - 75, FIELD.groundY - 46, { w: 60, h: 92 });
  addCrate(world, cx + 75, FIELD.groundY - 46, { w: 60, h: 92 });
  addPlank(world, cx, FIELD.groundY - 100);
  addCrate(world, cx - 23, FIELD.groundY - 131);
  addCrate(world, cx + 23, FIELD.groundY - 131);
}

export function presetDomino(world, x = 300, withBall = true) {
  for (let i = 0; i < 7; i += 1) {
    addCrate(world, x + i * 32, FIELD.groundY - 40, { w: 14, h: 80, angle: 0 });
  }
  if (withBall) addBall(world, x - 40, FIELD.groundY - 100, { r: 26 });
}

export function presetPyramid(world, cx = 1060) {
  const rows = 4;
  for (let row = 0; row < rows; row += 1) {
    const count = rows - row;
    const y = FIELD.groundY - 23 - row * 46;
    for (let i = 0; i < count; i += 1) {
      addCrate(world, cx + (i - (count - 1) / 2) * 48, y);
    }
  }
  // A crate on top, not a ball: a circle balanced up here rolls off and the
  // pyramid follows it down.
  addCrate(world, cx, FIELD.groundY - 184 - 23);
}

export function presetWrecker(world, x = FIELD.width / 2) {
  addWrecker(world, x, 120);
}

export function presetRain(world) {
  for (let i = 0; i < 12; i += 1) {
    addBall(world, range(world.rng, 120, FIELD.width - 120), range(world.rng, 40, 180));
  }
}

export function runPreset(world, id) {
  if (id === 'tower') presetTower(world, range(world.rng, 180, 380));
  else if (id === 'bridge') presetBridge(world, range(world.rng, 640, 780));
  else if (id === 'domino') presetDomino(world, 300);
  else if (id === 'pyramid') presetPyramid(world, range(world.rng, 1060, 1150));
  else if (id === 'wrecker') presetWrecker(world);
  else if (id === 'rain') presetRain(world);
}

/** The yard as it opens: a tower, dominoes, a bridge, a pyramid, and five stars. */
export function buildDefaultYard(world) {
  resetStars(world);
  presetTower(world, 170);
  presetDomino(world, 300, false);
  presetBridge(world, 760);
  presetPyramid(world, 1100);
  // Loose bodies fall in open columns, clear of every structure: the middle of
  // the yard is crowded, and a ball dropped there clips a pillar and bowls
  // through the dominoes and the tower.
  addBall(world, 60, 150);
  addWheel(world, 1230, 150);
}

/** Back to the opening yard, keeping the current gravity. */
export function resetWorld(world) {
  const gravity = world.gravityScale;
  world.bodies = [];
  world.particles = [];
  world.grab = null;
  world.time = 0;
  world.rng = makeRng(world.seed);
  addWalls(world);
  buildDefaultYard(world);
  world.gravityScale = gravity;
}

// ---- one step of play ----

export function stepWorld(world, dt) {
  if (world.paused) return;
  world.time += dt;
  // The grab spring pulls its body toward the pointer.
  if (world.grab) {
    const { body, x, y } = world.grab;
    const dx = x - body.x;
    const dy = y - body.y;
    body.vx += dx * 18 * dt * 60 * 0.16;
    body.vy += dy * 18 * dt * 60 * 0.16;
    body.vx *= 0.86;
    body.vy *= 0.86;
    body.av *= 0.8;
  }
  world.bodies = stepPhysics(world.bodies, dt, world.gravityScale, (speed, x, y) => {
    if (world.onThud) world.onThud(speed, x, y);
  });
  checkStars(world);
  stepParticles(world, dt);
}

/** Blow up at (x, y): impulse, flash particles, and the boom callback. */
export function detonate(world, x, y) {
  explode(world.bodies, x, y, BOMB_RADIUS, BOMB_POWER);
  burst(world, x, y, '#ff7043', 40);
  burst(world, x, y, '#ffd54f', 24);
  burst(world, x, y, '#37474f', 16);
  if (world.onBoom) world.onBoom(x, y);
}
