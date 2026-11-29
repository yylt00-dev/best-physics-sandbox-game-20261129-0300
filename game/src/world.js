// world.js — the yard itself: ground, walls, level scenes, goals and score.
// The world owns the body list; physics.js only steps it.

import { WORLD, MATERIALS, LEVELS, FREE_PLAY_PARTS } from './config.js';
import { makeBox, makeCircle, resetBodyIds } from './physics.js';
import { makeRng, range } from './random.js';

export function makeGround() {
  const bodies = [];
  // Floor and side walls, all static.
  bodies.push(makeBox(WORLD.width / 2, WORLD.groundY + 30, WORLD.width + 400, 60, MATERIALS.stone, { static: true, kind: 'ground' }));
  bodies.push(makeBox(-30, WORLD.height / 2, 60, WORLD.height * 2, MATERIALS.stone, { static: true, kind: 'wall' }));
  bodies.push(makeBox(WORLD.width + 30, WORLD.height / 2, 60, WORLD.height * 2, MATERIALS.stone, { static: true, kind: 'wall' }));
  return bodies;
}

function crate(x, y, size = 46) {
  return makeBox(x, y, size, size, MATERIALS.wood, { kind: 'part' });
}

function plank(x, y, angle = 0) {
  return makeBox(x, y, 150, 18, MATERIALS.wood, { angle, kind: 'part' });
}

function ball(x, y, r = 22) {
  return makeCircle(x, y, r, MATERIALS.rubber, { kind: 'part' });
}

function wheel(x, y, r = 30) {
  return makeCircle(x, y, r, MATERIALS.metal, { kind: 'part' });
}

function targetBlock(x, y) {
  return makeBox(x, y, 40, 40, MATERIALS.target, { kind: 'target' });
}

// A starter scene per level: a few parts already placed so the yard never
// starts empty, plus the level's fixed furniture (perches, ramps, pads).
export function buildLevel(levelIndex, seed) {
  resetBodyIds();
  const rng = makeRng(seed);
  const level = LEVELS[levelIndex];
  const bodies = makeGround();
  const extras = { pads: [], lineY: null, gap: null, targets: 0 };

  if (level.id === 'tower') {
    extras.lineY = level.targetY;
    // A small starter pyramid so the player sees stacking immediately.
    bodies.push(crate(560, WORLD.groundY - 23));
    bodies.push(crate(606, WORLD.groundY - 23));
    bodies.push(crate(583, WORLD.groundY - 69));
    bodies.push(plank(583, WORLD.groundY - 100, 0));
    bodies.push(ball(760, WORLD.groundY - 22, 20));
    bodies.push(wheel(880, WORLD.groundY - 30, 26));
  } else if (level.id === 'bridge') {
    extras.gap = { x0: 620, x1: 860, y: WORLD.groundY };
    // The pit: remove the floor there by covering it with a hole — instead we
    // raise two cliffs and put a ramp on the left side.
    bodies.push(makeBox(540, WORLD.groundY - 60, 160, 120, MATERIALS.stone, { static: true, kind: 'ground' }));
    bodies.push(makeBox(940, WORLD.groundY - 60, 160, 120, MATERIALS.stone, { static: true, kind: 'ground' }));
    bodies.push(makeBox(500, WORLD.groundY - 150, 200, 24, MATERIALS.stone, { static: true, angle: -0.35, kind: 'ramp' }));
    extras.pads.push({ x: 940, y: WORLD.groundY - 132, w: 120, h: 14 });
    bodies.push(plank(700, WORLD.groundY - 120, 0.08));
    bodies.push(crate(430, WORLD.groundY - 23));
    bodies.push(wheel(420, WORLD.groundY - 80, 28));
    bodies.push(ball(300, WORLD.groundY - 22, 20));
  } else if (level.id === 'demolition') {
    // A perch of crates with yellow target blocks on top.
    const perchX = 880;
    bodies.push(makeBox(perchX, WORLD.groundY - 110, 240, 20, MATERIALS.stone, { static: true, kind: 'perch' }));
    bodies.push(makeBox(perchX - 110, WORLD.groundY - 55, 20, 110, MATERIALS.stone, { static: true, kind: 'perch' }));
    bodies.push(makeBox(perchX + 110, WORLD.groundY - 55, 20, 110, MATERIALS.stone, { static: true, kind: 'perch' }));
    for (let i = -1; i <= 1; i++) {
      bodies.push(targetBlock(perchX + i * 52, WORLD.groundY - 140));
    }
    bodies.push(targetBlock(perchX, WORLD.groundY - 180));
    extras.targets = 4;
    // A couple of loose crates to play with on the left.
    bodies.push(crate(300, WORLD.groundY - 23));
    bodies.push(crate(346, WORLD.groundY - 23));
    bodies.push(crate(323, WORLD.groundY - 69));
    bodies.push(ball(180, WORLD.groundY - 22, 20));
  }

  // A few decorative pebbles scattered by the seeded RNG.
  for (let i = 0; i < 5; i++) {
    const x = range(rng, 80, 1200);
    bodies.push(makeCircle(x, WORLD.groundY - 12, range(rng, 8, 14), MATERIALS.stone, { kind: 'debris' }));
  }
  return { bodies, level, extras };
}

export function buildFreePlay(seed) {
  resetBodyIds();
  const rng = makeRng(seed);
  const bodies = makeGround();
  // A ready-made little town: a tower, a seesaw and a car, so the yard is
  // fun the moment it opens.
  bodies.push(crate(300, WORLD.groundY - 23));
  bodies.push(crate(346, WORLD.groundY - 23));
  bodies.push(crate(323, WORLD.groundY - 69));
  bodies.push(plank(323, WORLD.groundY - 100));
  bodies.push(ball(323, WORLD.groundY - 135, 18));
  // Seesaw: a plank balanced on a stone pivot.
  bodies.push(makeBox(700, WORLD.groundY - 20, 60, 40, MATERIALS.stone, { static: true, kind: 'pivot' }));
  bodies.push(plank(700, WORLD.groundY - 48, 0.12));
  bodies.push(ball(620, WORLD.groundY - 90, 22));
  // A little car: plank body + two wheels, ready to roll off the ramp.
  bodies.push(makeBox(1020, WORLD.groundY - 130, 200, 24, MATERIALS.stone, { static: true, angle: -0.3, kind: 'ramp' }));
  bodies.push(plank(980, WORLD.groundY - 190, 0));
  bodies.push(wheel(920, WORLD.groundY - 160, 26));
  bodies.push(wheel(1040, WORLD.groundY - 160, 26));
  for (let i = 0; i < 4; i++) {
    const x = range(rng, 100, 1200);
    bodies.push(makeCircle(x, WORLD.groundY - 10, range(rng, 8, 13), MATERIALS.stone, { kind: 'debris' }));
  }
  return { bodies, level: null, extras: { pads: [], lineY: null, gap: null, targets: 0 } };
}

// Score and goal state for one run.
export function makeScore() {
  return {
    points: 0,
    placed: 0,
    knocked: 0,
    bestHeight: 0,
    won: false,
    winText: '',
    events: [],
  };
}

// Check the level goal against the current bodies. Returns a win message
// the first time the goal is met, otherwise null.
export function checkGoal(state) {
  const { level, bodies, extras, score } = state;
  if (!level || score.won) return null;
  if (level.id === 'tower') {
    let top = WORLD.groundY;
    for (const b of bodies) {
      if (b.dead || b.static || b.kind !== 'part') continue;
      const highest = b.y - b.r;
      if (highest < top) top = highest;
    }
    const height = WORLD.groundY - top;
    if (height > score.bestHeight) {
      score.bestHeight = height;
      const band = Math.floor(height / 40);
      if (band > (score.heightBand || 0)) {
        score.points += (band - (score.heightBand || 0)) * 5;
        score.heightBand = band;
      }
    }
    if (top <= extras.lineY) {
      score.won = true;
      return 'TOWER REACHED THE LINE! The yard cheers.';
    }
  } else if (level.id === 'bridge') {
    for (const b of bodies) {
      if (b.dead || b.kind !== 'part') continue;
      for (const pad of extras.pads) {
        if (Math.abs(b.x - pad.x) < pad.w / 2 && Math.abs(b.y - pad.y) < 40) {
          score.won = true;
          return 'THE WHEEL MADE IT ACROSS! Bridge complete.';
        }
      }
    }
  } else if (level.id === 'demolition') {
    let remaining = 0;
    for (const b of bodies) {
      if (b.kind === 'target' && !b.dead) {
        // A target counts as knocked when it falls off the perch to the floor.
        if (b.y > WORLD.groundY - 60) {
          if (!b.counted) {
            b.counted = true;
            score.knocked++;
            score.points += 25;
            score.events.push(`Target down! +25 (${score.knocked}/${extras.targets})`);
          }
        } else {
          remaining++;
        }
      }
    }
    if (score.knocked >= extras.targets) {
      score.won = true;
      return 'ALL TARGETS DOWN! Demolition complete.';
    }
  }
  return null;
}

export function partsLeft(state) {
  if (!state.level) return FREE_PLAY_PARTS;
  return Math.max(0, state.level.parts - state.score.placed);
}
