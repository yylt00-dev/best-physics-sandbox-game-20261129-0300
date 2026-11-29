// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh yard for a fixed number of steps, steered by scripted drops
// and blasts, so the frame is what real play looks like and the same seed always
// gives the same frame. The staged yard is frozen afterwards: the screenshot shows
// the staged moment, not a later one.

import { STEP } from './config.js';
import { detonate, presetRain, presetWrecker, resetWorld, stepWorld } from './world.js';
import { SCREEN_CLEARED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 5;
const END_SECONDS = 16;

/** Step the world `seconds` forward, running `atSecond` hooks at their times. */
function playFor(world, seconds, hooks = []) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const t = i * STEP;
    for (const hook of hooks) {
      if (!hook.done && t >= hook.at) {
        hook.done = true;
        hook.run(world);
      }
    }
    stepWorld(world, STEP);
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'play' && name !== 'end') {
    playFor(world, START_SECONDS);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    playFor(world, PLAY_SECONDS, [
      { at: 0.8, run: (w) => presetWrecker(w, 760) },
      { at: 3.2, run: (w) => detonate(w, 170, 600) },
    ]);
    return { screen: SCREEN_PLAY };
  }
  playFor(world, END_SECONDS, [
    { at: 1.0, run: (w) => presetWrecker(w, 760) },
    { at: 3.0, run: (w) => detonate(w, 170, 600) },
    { at: 6.0, run: (w) => presetRain(w) },
    { at: 9.0, run: (w) => detonate(w, 1100, 520) },
    { at: 11.0, run: (w) => presetWrecker(w, 950) },
    { at: 14.0, run: (w) => detonate(w, 1160, 580) },
    { at: 15.0, run: (w) => detonate(w, 950, 560) },
  ]);
  return { screen: world.cleared ? SCREEN_CLEARED : SCREEN_PLAY };
}
