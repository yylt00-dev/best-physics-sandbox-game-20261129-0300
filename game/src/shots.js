// shots.js — builds a fixed scene for each screenshot, then steps the
// physics a fixed number of steps so the shot is identical every run.
// Shot names: start (a fresh yard with a starter build), play (a tower
// mid-collapse with balls in the air), end (the little car flying off the
// ramp with the bridge half-built). Deterministic: seeded RNG, fixed steps.

import { WORLD, MATERIALS } from './config.js';
import { makeBox, makeCircle } from './physics.js';
import { makeRng, range } from './random.js';
import { buildFreePlay } from './world.js';

function crate(x, y) {
  return makeBox(x, y, 46, 46, MATERIALS.wood, { kind: 'part' });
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

// Returns { bodies, extras, steps } for the named shot.
export function buildShot(name, seed) {
  const rng = makeRng(seed);
  const free = buildFreePlay(seed);
  const bodies = free.bodies;
  if (name === 'start') {
    // A tidy starter town: tower, seesaw, car on the ramp — nothing moving yet.
    return { bodies, extras: free.extras, steps: 12 };
  }
  if (name === 'play') {
    // A tall tower, then a heavy wheel dropped on top: mid-collapse.
    const baseX = 620;
    for (let row = 0; row < 4; row++) {
      for (let i = -1; i <= 1; i++) {
        bodies.push(crate(baseX + i * 48, WORLD.groundY - 23 - row * 48));
      }
      bodies.push(plank(baseX, WORLD.groundY - 23 - row * 48 - 34, 0));
    }
    bodies.push(wheel(baseX + 40, WORLD.groundY - 320, 34));
    bodies.push(ball(420, WORLD.groundY - 200, 24));
    bodies.push(ball(820, WORLD.groundY - 260, 24));
    for (let i = 0; i < 4; i++) {
      bodies.push(ball(range(rng, 300, 1000), range(rng, 200, 420), range(rng, 16, 26)));
    }
    return { bodies, extras: free.extras, steps: 110 };
  }
  // end: the car mid-flight off the ramp + a bridge half-built over the pit.
  bodies.push(makeBox(940, WORLD.groundY - 130, 200, 24, MATERIALS.stone, { static: true, angle: -0.3, kind: 'ramp' }));
  const car = plank(900, WORLD.groundY - 260, -0.25);
  car.vx = 260;
  car.vy = -260;
  car.av = 0.6;
  bodies.push(car);
  const w1 = wheel(850, WORLD.groundY - 300, 26);
  w1.vx = 260; w1.vy = -280;
  const w2 = wheel(960, WORLD.groundY - 300, 26);
  w2.vx = 280; w2.vy = -240;
  bodies.push(w1, w2);
  bodies.push(ball(700, WORLD.groundY - 200, 22));
  bodies.push(plank(620, WORLD.groundY - 150, 0.3));
  bodies.push(plank(700, WORLD.groundY - 120, -0.2));
  bodies.push(crate(560, WORLD.groundY - 23));
  bodies.push(crate(560, WORLD.groundY - 69));
  return { bodies, extras: free.extras, steps: 55 };
}
