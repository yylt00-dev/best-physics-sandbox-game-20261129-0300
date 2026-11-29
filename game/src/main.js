// main.js — boots Rubble Yard: state, the fixed-step loop, mouse/keyboard
// wiring, level switching, win checks and the deterministic self-test.
// Run with ?shot=start|play|end&seed=N for a screenshot, or ?selftest=1
// to run the determinism check and print its result into the page.

import { WORLD, LEVELS, TOOLS } from './config.js';
import { stepWorld, worldFingerprint, resetBodyIds } from './physics.js';
import { buildLevel, buildFreePlay, makeScore, checkGoal, partsLeft } from './world.js';
import { makeInput, toWorld, pickBody, clickTool, updateGrab, releaseGrab } from './input.js';
import { drawWorld, drawHud, drawToolbar } from './render.js';
import { makeAudio } from './audio.js';
import { buildShot } from './shots.js';
import { makeRng, hashString } from './random.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1');
const selfTest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD.width;
canvas.height = WORLD.height;

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({ x: rng() * WORLD.width, y: rng() * 300, size: rng() < 0.85 ? 2 : 3 });
  }
  return stars;
}

function newState(mode, levelIndex) {
  const rng = makeRng(seed * 1000 + 7);
  const built = mode === 'free' ? buildFreePlay(seed) : buildLevel(levelIndex, seed);
  return {
    mode,
    levelIndex,
    level: built.level,
    bodies: built.bodies,
    extras: built.extras,
    score: makeScore(),
    input: makeInput(),
    audio: makeAudio(),
    effects: [],
    stars: makeStars(rng),
    toast: '',
    toastT: 0,
    paused: false,
    gravityOn: true,
    toolbarRects: [],
    levelRect: null,
    time: 0,
  };
}

let state = newState('level', 0);

function showToast(text, seconds = 3) {
  state.toast = text;
  state.toastT = seconds;
}

function loadLevel(index) {
  const wrapped = ((index % LEVELS.length) + LEVELS.length) % LEVELS.length;
  state = newState('level', wrapped);
  showToast(`${LEVELS[wrapped].name}: ${LEVELS[wrapped].goal}`, 4);
}

function loadFreePlay() {
  state = newState('free', 0);
  showToast('Free Play — unlimited parts. Build anything!', 4);
}

function onImpact(x, y, strength, a, b) {
  state.audio.thud(strength);
  if (strength > 620) {
    state.effects.push({ kind: 'poof', x, y, t: 0, life: 0.35 });
  }
}

function stepOnce() {
  if (state.paused) return;
  const dt = WORLD.step;
  const gravityScale = state.gravityOn ? 1 : 0;
  // stepWorld applies WORLD.gravity; emulate zero-g by stepping with a
  // temporarily swapped gravity through a wrapper is overkill — instead we
  // scale velocities back. Simpler: skip gravity by stepping normally only
  // when gravity is on; when off, integrate without the gravity term by
  // calling stepWorld with a zero-gravity world via a local override.
  if (gravityScale === 1) {
    stepWorld(state.bodies, dt, onImpact);
  } else {
    stepWorldZeroG(state.bodies, dt, onImpact);
  }
  for (const e of state.effects) e.t += dt;
  state.effects = state.effects.filter((e) => e.t < e.life);
  if (state.toastT > 0) state.toastT -= dt;
  const win = checkGoal(state);
  if (win) {
    state.score.winText = win;
    state.score.points += 100;
    state.audio.win();
    showToast(win, 5);
  }
  state.time += dt;
}

// Zero-gravity step: same solver, but bodies drift without falling.
function stepWorldZeroG(bodies, dt, onImpact) {
  const saved = WORLD.gravity;
  WORLD.gravity = 0;
  try {
    stepWorld(bodies, dt, onImpact);
  } finally {
    WORLD.gravity = saved;
  }
}

function frame() {
  if (!shotName) {
    if (state.input.mouse.down && state.input.tool === 'grab' && state.input.grabbed) {
      updateGrab(state.input, WORLD.step * WORLD.substepsPerFrame);
    }
    for (let i = 0; i < WORLD.substepsPerFrame; i++) stepOnce();
    drawWorld(ctx, state);
    drawHud(ctx, state);
    drawToolbar(ctx, state);
    requestAnimationFrame(frame);
  }
}

// ---- mouse ----
function canvasPoint(ev) {
  return toWorld(canvas, ev.clientX, ev.clientY);
}

canvas.addEventListener('mousedown', (ev) => {
  state.audio.unlock();
  const p = canvasPoint(ev);
  const m = state.input.mouse;
  m.x = ev.clientX;
  m.y = ev.clientY;
  m.worldX = p.x;
  m.worldY = p.y;
  // Toolbar clicks switch tools; the level box cycles levels.
  if (p.y > WORLD.height - 64) {
    for (const r of state.toolbarRects) {
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        state.input.tool = r.tool;
        state.audio.click();
        return;
      }
    }
    const lr = state.levelRect;
    if (lr && p.x >= lr.x && p.x <= lr.x + lr.w && p.y >= lr.y && p.y <= lr.y + lr.h) {
      if (state.mode === 'free') loadLevel(0);
      else if (state.levelIndex + 1 < LEVELS.length) loadLevel(state.levelIndex + 1);
      else loadFreePlay();
      state.audio.click();
      return;
    }
  }
  m.down = true;
  if (state.input.tool === 'grab') {
    const b = pickBody(state.bodies, p.x, p.y);
    if (b) {
      state.input.grabbed = b;
      state.input.lastGrabX = p.x;
      state.input.lastGrabY = p.y;
      state.input.throwVx = 0;
      state.input.throwVy = 0;
      b.sleeping = false;
    }
  } else {
    const msg = clickTool(state, state.input, p.x, p.y);
    if (msg) showToast(msg, 2.5);
  }
});

canvas.addEventListener('mousemove', (ev) => {
  const p = canvasPoint(ev);
  const m = state.input.mouse;
  m.x = ev.clientX;
  m.y = ev.clientY;
  m.worldX = p.x;
  m.worldY = p.y;
});

window.addEventListener('mouseup', () => {
  const m = state.input.mouse;
  if (m.down && state.input.tool === 'grab') releaseGrab(state.input);
  m.down = false;
});

canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

// ---- keyboard ----
window.addEventListener('keydown', (ev) => {
  if (ev.repeat) return;
  const key = ev.key.toLowerCase();
  state.audio.unlock();
  for (const tool of TOOLS) {
    if (key === tool.key) {
      state.input.tool = tool.id;
      state.audio.click();
      return;
    }
  }
  if (key === 'r') {
    if (state.mode === 'free') loadFreePlay();
    else loadLevel(state.levelIndex);
  } else if (key === ' ') {
    state.paused = !state.paused;
    showToast(state.paused ? 'Paused — Space to resume' : 'Resumed', 1.5);
    ev.preventDefault();
  } else if (key === 'g') {
    state.gravityOn = !state.gravityOn;
    showToast(state.gravityOn ? 'Gravity on' : 'Gravity off — everything floats!', 2);
  } else if (key === 'm') {
    const on = state.audio.toggle();
    showToast(on ? 'Sound on' : 'Sound muted', 1.5);
  } else if (key === '[') {
    if (state.mode === 'free') loadLevel(LEVELS.length - 1);
    else loadLevel(state.levelIndex - 1);
  } else if (key === ']') {
    if (state.mode === 'free') loadLevel(0);
    else if (state.levelIndex + 1 < LEVELS.length) loadLevel(state.levelIndex + 1);
    else loadFreePlay();
  } else if (key === '0') {
    loadFreePlay();
  }
});

// ---- screenshot mode ----
function runShot() {
  const shot = buildShot(shotName, seed);
  state.bodies = shot.bodies;
  state.extras = shot.extras;
  state.level = null;
  state.mode = 'free';
  state.score = makeScore();
  state.score.points = 128;
  state.score.placed = 9;
  state.toast = '';
  for (let i = 0; i < shot.steps; i++) {
    stepWorld(state.bodies, WORLD.step, null);
  }
  state.bodies = state.bodies.filter((b) => !b.dead);
  drawWorld(ctx, state);
  drawHud(ctx, state);
  drawToolbar(ctx, state);
  document.title = `Rubble Yard — shot ${shotName}`;
  window.__shotReady = true;
}

// ---- determinism self-test ----
function runSelfTest() {
  const results = [];
  for (let run = 0; run < 2; run++) {
    resetBodyIds();
    const shot = buildShot('play', 1);
    const bodies = shot.bodies;
    for (let i = 0; i < 120; i++) stepWorld(bodies, WORLD.step, null);
    results.push(hashString(worldFingerprint(bodies)));
  }
  const pass = results[0] === results[1];
  const pre = document.getElementById('selftest');
  pre.textContent = JSON.stringify({
    selftest: pass ? 'PASS' : 'FAIL',
    run1: results[0],
    run2: results[1],
    bodies: buildShot('play', 1).bodies.length,
  });
  window.__selfTestDone = true;
  return pass;
}

if (selfTest) {
  runSelfTest();
} else if (shotName) {
  runShot();
} else {
  showToast(`${LEVELS[0].name}: ${LEVELS[0].goal}`, 4);
  requestAnimationFrame(frame);
}

window.__game = {
  getState: () => state,
  loadLevel,
  loadFreePlay,
  runSelfTest,
  partsLeft: () => partsLeft(state),
};
