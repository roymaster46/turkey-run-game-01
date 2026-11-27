// Deterministic screenshot scenes behind ?shot=start|play|kitchen|end.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps with a simple autopilot (jump when an obstacle is near,
// slide under knives, grab corn), so the frame is what a short real game
// looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_KNIFE, KIND_PUDDLE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 14;
const KITCHEN_SECONDS = 34;
const END_SECONDS = 120;

/** Steer one step: jump late for fences/hay/ovens (airtime ~0.68 s), slide
 *  for puddles, and slide under a knife only once it is nearly on the ground. */
function autopilot(state) {
  const t = state.turkey;
  for (const e of state.entities) {
    if (!e.active) continue;
    if (e.kind === KIND_KNIFE) {
      const overTurkey = e.x + e.width > t.x && e.x < t.x + t.width;
      if (overTurkey && e.y > FIELD.groundY - 320) return { jump: false, slide: true, hide: false };
      continue;
    }
    const gap = e.x - (t.x + t.width);
    if (gap < -40 || gap > 150) continue;
    if (e.kind === KIND_PUDDLE) return { jump: false, slide: true, hide: false };
    if (t.grounded) return { jump: true, slide: false, hide: false };
  }
  return { jump: false, slide: false, hide: false };
}

function runFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world.state));
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw and the best
 * score to show. start = title, play = mid-run chase, kitchen = barn/kitchen
 * stage in action, end = ESCAPED end screen with confetti.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runFor(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'kitchen') {
    // Drive the turkey to the kitchen stage, then let it run a little there.
    world.state.distance = 720;
    world.state.stage = 2;
    world.state.farmer = 55;
    runFor(world, 6);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    world.state.distance = 985;
    world.state.score = 12450;
    world.state.lives = 2;
    runFor(world, 3);
    if (world.state.outcome !== 'escaped') {
      world.state.outcome = 'escaped';
      world.state.distance = 1000;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // Default: start / title.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { jump: false, slide: false, hide: false });
  return { screen: SCREEN_TITLE, best: 0 };
}
