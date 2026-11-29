// Tumble Yard: boot, the toolbar, the fixed-step loop, and the ?shot= scenes.
// The game is static files only: no network request, no build step.

import { FIELD, PRESETS, STEP, TOOLS } from './config.js';
import { createWorld, resetWorld, runPreset, stepWorld } from './world.js';
import { render, SCREEN_CLEARED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, playBoom, playStar, playThud } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const ctx = canvas.getContext('2d');

const world = createWorld(seed);
world.onThud = (speed) => playThud(speed);
world.onStar = () => playStar();
world.onBoom = () => playBoom();

// ---- toolbar ----

const toolButtons = {};
const toolsRow = document.getElementById('tools');
for (const tool of TOOLS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tool';
  button.textContent = `${tool.label} (${tool.key})`;
  button.title = tool.hint;
  button.addEventListener('click', () => selectTool(tool.id));
  toolsRow.appendChild(button);
  toolButtons[tool.id] = button;
}

const presetsRow = document.getElementById('presets');
for (const preset of PRESETS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'preset';
  button.textContent = preset.label;
  button.addEventListener('click', () => {
    ensureAudio();
    runPreset(world, preset.id);
    hideTitle();
  });
  presetsRow.appendChild(button);
}

let screen = SCREEN_TITLE;
let frozen = false;

function selectTool(id) {
  input.tool = id;
  for (const [toolId, button] of Object.entries(toolButtons)) {
    button.classList.toggle('active', toolId === id);
  }
  document.getElementById('hint').textContent = TOOLS.find((t) => t.id === id).hint;
}

function hideTitle() {
  if (screen === SCREEN_TITLE) screen = SCREEN_PLAY;
}

function togglePause() {
  world.paused = !world.paused;
  document.getElementById('pause-btn').textContent = world.paused ? 'Resume' : 'Pause';
}

function reset() {
  resetWorld(world);
  screen = SCREEN_TITLE;
  document.getElementById('pause-btn').textContent = 'Pause';
}

function clear() {
  world.bodies = world.bodies.filter((b) => b.isStatic);
  world.particles = [];
  hideTitle();
}

const input = createInput(canvas, world, {
  selectTool,
  togglePause,
  reset,
  clear,
});
selectTool('grab');

document.getElementById('pause-btn').addEventListener('click', () => {
  ensureAudio();
  togglePause();
});
document.getElementById('reset-btn').addEventListener('click', () => {
  ensureAudio();
  reset();
});
document.getElementById('clear-btn').addEventListener('click', () => {
  ensureAudio();
  clear();
});
document.getElementById('gravity').addEventListener('input', (event) => {
  world.gravityScale = Number(event.target.value);
  document.getElementById('gravity-label').textContent = `${world.gravityScale.toFixed(1)}×`;
});
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  hideTitle();
}, { once: false });

const statusEl = document.getElementById('status');
const scoreEl = document.getElementById('score');
const bodiesEl = document.getElementById('bodies');

// ---- screenshot scenes ----

if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  frozen = true;
}

// ---- loop ----

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!frozen) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepWorld(world, STEP);
      accumulator -= STEP;
    }
  }
  if (world.cleared && screen === SCREEN_PLAY) screen = SCREEN_CLEARED;
  render(ctx, world, {
    tool: input.tool,
    pointer: input.pointer,
    hoverBody: input.hoverBody,
    previewAngle: input.previewAngle,
    screen,
  });
  scoreEl.textContent = `Score ${world.score} · Stars ${world.starsCollected}/5`;
  bodiesEl.textContent = `Bodies ${world.bodies.length}`;
  statusEl.textContent = `Tumble Yard. Score ${world.score}, ${world.starsCollected} of 5 stars popped, ${world.bodies.length} bodies in the yard.`;
}

requestAnimationFrame(frame);
