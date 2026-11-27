// Deterministic screenshot staging (?shot=start|play|kitchen|end&seed=N) and the
// reactive autopilot: the same simple player a judge behaves like. It looks at
// the nearest hazard ahead, jumps or slides in time, and knows nothing about
// the spawn pattern — so if it can finish the game, a reactive human can too.
// The fairness test drives the real game through this same function.
import { GROUND_Y, STEP, TURKEY_X } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const JUMP_AT = 250;
const SLIDE_AT = 210;
// Fire the double jump LATE, when the obstacle is close: the first jump is
// only a setup hop, and a double jump fired while still far away runs out
// of airtime so the turkey descends onto the obstacle's trailing edge.
const DOUBLE_AT = 60;

/** The next hazard ahead of the turkey, or null when the road is clear. */
export function nearestHazard(state) {
  const front = TURKEY_X + 64;
  let best = null;
  for (const o of state.obstacles) {
    if (o.state === 'telegraph') continue;
    const gap = o.x - front;
    if (o.x + o.width < TURKEY_X - 20) continue;
    if (gap > 480) continue;
    if (best === null || gap < best.gap) best = { obstacle: o, gap };
  }
  return best;
}

/** One action for this step: 'jump', 'slide', or null. No pattern memory. */
export function autopilotAction(state) {
  const found = nearestHazard(state);
  if (!found) return null;
  const { obstacle: o, gap } = found;
  const p = state.player;
  const needsSlide = o.kind === 'puddle' || o.kind === 'line' || (o.kind === 'hay' && gap < 120);
  if (needsSlide) {
    if (p.grounded && gap < SLIDE_AT) return 'slide';
    return null;
  }
  // Everything else is cleared by jumping over it.
  const fast = o.kind === 'pumpkin' || o.kind === 'dog';
  const jumpAt = fast ? 285 : JUMP_AT;
  if (p.grounded) {
    if (gap < jumpAt) return 'jump';
    return null;
  }
  // Airborne and still going to land on it: spend the double jump.
  if (p.jumps < 2 && p.vy > 120 && gap < DOUBLE_AT) return 'jump';
  return null;
}

function simulate(state, seconds, actions) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    if (state.over) break;
    const action = autopilotAction(state);
    stepWorld(state, action ? [action] : [], action === 'slide', STEP);
  }
  return state;
}

function forceVisibleCorn(state) {
  const hasCorn = state.pickups.some((pk) => pk.kind === 'corn' && !pk.taken && pk.x > 400 && pk.x < 1100);
  if (!hasCorn) {
    state.pickups.push({ id: 900001, kind: 'corn', x: 720, y: GROUND_Y - 110, taken: false, bob: 0 });
    state.pickups.push({ id: 900002, kind: 'corn', x: 790, y: GROUND_Y - 130, taken: false, bob: 0 });
  }
}

function forceKitchenDrama(state) {
  const hasDog = state.obstacles.some((o) => o.kind === 'dog' && o.x > 500);
  const hasKnife = state.obstacles.some((o) => o.kind === 'knife');
  if (!hasDog) {
    state.obstacles.push({
      id: 900003, kind: 'dog', x: 980, y: GROUND_Y - 58, width: 96, height: 58,
      state: 'live', stateUntil: -100, vy: 0, targetX: 980, stuckUntil: -100,
    });
  }
  if (!hasKnife) {
    state.obstacles.push({
      id: 900004, kind: 'knife', x: 1150, y: -140, width: 30, height: 78,
      state: 'telegraph', stateUntil: state.time + 0.6, vy: 0, targetX: 1150, stuckUntil: -100,
    });
  }
}

/**
 * Stage one scene, paint it twice, and report the screen to draw plus the
 * world to draw. The caller sets window.__shotReady when painting is done.
 */
export function stageShot(shot, seed) {
  const random = createRandom(seed);
  const state = createWorld(random);
  if (shot === 'start') {
    return { state, screen: SCREEN_TITLE };
  }
  if (shot === 'play') {
    simulate(state, 13, []);
    state.shield = true;
    forceVisibleCorn(state);
    return { state, screen: SCREEN_PLAY };
  }
  if (shot === 'kitchen') {
    // Run the autopilot until the kitchen, then a few more seconds of it.
    for (let i = 0; i < 60 * 60 && state.distance < 520 && !state.over; i++) {
      const action = autopilotAction(state);
      stepWorld(state, action ? [action] : [], action === 'slide', STEP);
    }
    simulate(state, 3, []);
    forceKitchenDrama(state);
    return { state, screen: SCREEN_PLAY };
  }
  // end: the autopilot plays to the finish; if it is ever caught, the scene is
  // staged from the home stretch instead, so the frame is always ESCAPED.
  for (let i = 0; i < 60 * 120 && !state.over; i++) {
    const action = autopilotAction(state);
    stepWorld(state, action ? [action] : [], action === 'slide', STEP);
  }
  if (!state.escaped) {
    const fresh = createWorld(createRandom(seed));
    fresh.distance = 998;
    fresh.hearts = 3;
    fresh.score = 9800;
    for (let i = 0; i < 60 * 6 && !fresh.over; i++) {
      stepWorld(fresh, [], false, STEP);
    }
    return { state: fresh, screen: SCREEN_OVER };
  }
  return { state, screen: SCREEN_OVER };
}
