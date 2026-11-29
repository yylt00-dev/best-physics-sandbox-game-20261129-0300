// config.js — every tunable constant for Rubble Yard, in one place.
// The world is 1280 x 720 logical pixels; the canvas scales to the window.
export const WORLD = {
  width: 1280,
  height: 720,
  gravity: 980,
  groundY: 600,
  // Fixed-step physics: 1/120 s per step, two substeps per rendered frame at 60 fps.
  step: 1 / 120,
  substepsPerFrame: 2,
  // Solver passes per step; more passes = stabler stacks.
  solverIterations: 6,
  maxBodies: 220,
  // A body slower than this for a while is put to sleep (skipped by the solver).
  sleepSpeed: 6,
  sleepFrames: 45,
};

// Costs in "parts" — the player starts each level with a parts budget.
export const COST = { ball: 1, crate: 1, plank: 2, wheel: 2, beam: 2, anchor: 0, bomb: 1 };

export const PALETTE = {
  skyTop: '#1d2b4a',
  skyBottom: '#0e1626',
  ground: '#3a2f26',
  groundTop: '#6b543a',
  grid: 'rgba(255,255,255,0.045)',
  hud: '#f2e9d8',
  hudDim: '#9aa7bd',
  accent: '#ffb347',
  accent2: '#5ad1e6',
  danger: '#ff5d5d',
  good: '#7ddc7d',
};

export const MATERIALS = {
  wood: { color: '#c98f4e', edge: '#8a5a28', density: 1.0, restitution: 0.15, friction: 0.7 },
  metal: { color: '#9aa7bd', edge: '#5d6b82', density: 2.2, restitution: 0.1, friction: 0.45 },
  rubber: { color: '#e05d5d', edge: '#8f2f2f', density: 0.9, restitution: 0.75, friction: 0.9 },
  stone: { color: '#8d8d9a', edge: '#55555f', density: 2.6, restitution: 0.05, friction: 0.8 },
  glass: { color: '#7fd4e6', edge: '#3d8fa3', density: 0.7, restitution: 0.3, friction: 0.25 },
  target: { color: '#ffcf3f', edge: '#a67c00', density: 1.1, restitution: 0.2, friction: 0.6 },
};

export const TOOLS = [
  { id: 'grab', name: 'Grab', key: '1', hint: 'drag & fling' },
  { id: 'ball', name: 'Ball', key: '2', hint: 'bouncy rubber ball' },
  { id: 'crate', name: 'Crate', key: '3', hint: 'wooden box' },
  { id: 'plank', name: 'Plank', key: '4', hint: 'long wooden beam' },
  { id: 'wheel', name: 'Wheel', key: '5', hint: 'heavy metal wheel' },
  { id: 'anchor', name: 'Anchor', key: '6', hint: 'pins things down' },
  { id: 'bomb', name: 'Boom', key: '7', hint: 'click to blast' },
  { id: 'erase', name: 'Erase', key: '8', hint: 'remove a body' },
];

// Challenge levels. Each level is a goal plus a starter scene the player builds on.
export const LEVELS = [
  {
    id: 'tower',
    name: 'Tower Up',
    goal: 'Stack parts until something you built touches the golden line.',
    targetY: 300,
    parts: 14,
    hint: 'Planks make floors, crates make walls. Anchors pin things in place.',
  },
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    goal: 'Get a wheel rolling across the gap to the green pad.',
    parts: 10,
    hint: 'Build a bridge over the pit, then drop a wheel on the left ramp.',
  },
  {
    id: 'demolition',
    name: 'Knockdown',
    goal: 'Knock every yellow target block off its perch. You have 6 balls.',
    parts: 6,
    hint: 'Fling balls with the Grab tool — speed is damage.',
  },
];

export const FREE_PLAY_PARTS = 999;
