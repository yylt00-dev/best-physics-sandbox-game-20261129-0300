// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Gravity in pixels per second squared at scale 1. */
export const GRAVITY = 1400;

/** How many dynamic bodies may exist at once; the oldest loose body is removed past it. */
export const MAX_BODIES = 260;

/** Points for popping one golden star. */
export const STAR_POINTS = 100;

/** How many stars a fresh yard holds. */
export const STAR_COUNT = 5;

export const BALL = { radius: 22, density: 1.0, restitution: 0.45 };
export const CRATE = { size: 46, density: 1.0, restitution: 0.15 };
export const PLANK = { width: 120, height: 16, density: 0.8, restitution: 0.2 };
export const WHEEL = { radius: 34, density: 1.6, restitution: 0.35 };
export const WRECKER = { radius: 48, density: 3.0, restitution: 0.2 };
export const BOMB_RADIUS = 260;
/**
 * Blast strength. The blast applies power * falloff * invMass * 60 as velocity, so
 * a crate (invMass ~0.00047) at the centre needs power ~20000 to fly off at
 * ~560 px/s; 950 barely nudged it.
 */
export const BOMB_POWER = 20000;

/** The tools on the toolbar, in order. `key` is the keyboard shortcut. */
export const TOOLS = [
  { id: 'grab', label: 'Grab', key: '1', hint: 'Drag bodies around' },
  { id: 'ball', label: 'Ball', key: '2', hint: 'Click to drop a bouncy ball' },
  { id: 'crate', label: 'Crate', key: '3', hint: 'Click to drop a wooden crate' },
  { id: 'plank', label: 'Plank', key: '4', hint: 'Click to drop a plank' },
  { id: 'wheel', label: 'Wheel', key: '5', hint: 'Click to drop a heavy wheel' },
  { id: 'bomb', label: 'Bomb', key: '6', hint: 'Click to blow things up' },
  { id: 'eraser', label: 'Eraser', key: '7', hint: 'Click a body to remove it' },
];

/** The preset builds on the toolbar. */
export const PRESETS = [
  { id: 'tower', label: 'Tower' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'domino', label: 'Dominoes' },
  { id: 'pyramid', label: 'Pyramid' },
  { id: 'wrecker', label: 'Wrecking ball' },
  { id: 'rain', label: 'Ball rain' },
];

export const PALETTE = {
  skyTop: '#7ec8f7',
  skyBottom: '#e8f6ff',
  hillFar: '#a8d8a0',
  hillNear: '#7cbf74',
  ground: '#8a5a33',
  groundTop: '#a9743f',
  groundLine: '#6e4525',
  crate: '#c98a4b',
  crateEdge: '#8a5a25',
  plank: '#d9a05b',
  plankEdge: '#9c6a2e',
  wheel: '#3a3f4a',
  wheelHub: '#c8ccd4',
  ballColors: ['#ef5350', '#42a5f5', '#66bb6a', '#ffca28', '#ab47bc', '#26c6da'],
  star: '#ffd54f',
  starEdge: '#ff8f00',
  bomb: '#22242a',
  text: '#22303c',
  muted: '#5b6b78',
  panel: '#ffffff',
  panelEdge: '#cfd8de',
  accent: '#ff7043',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
