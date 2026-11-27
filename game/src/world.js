// The rules of GOBBLE DASH, with no drawing and no browser in it: the
// turkey's jump/slide/hide, the scrolling obstacles and pickups, the farmer
// closing in, stages, score, lives and the escape. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens.
import { ESCAPE_DISTANCE, FIELD, LIVES, SCORE, SPEED, SPAWN, STAGES, TURKEY } from './config.js';

export const KIND_FENCE = 0;
export const KIND_HAY = 1;
export const KIND_OVEN = 2;
export const KIND_KNIFE = 3;
export const KIND_PUDDLE = 4;
export const KIND_CORN = 5;
export const KIND_PIE = 6;
export const KIND_GRAVY = 7;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_STAGE = 16;
export const EVENT_DODGE = 32;

const POOL_SIZE = 48;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function stageFor(distance) {
  for (let i = 0; i < STAGES.length; i += 1) if (distance < STAGES[i].until) return i;
  return STAGES.length - 1;
}

export function createWorld(random) {
  const turkey = {
    x: TURKEY.x, y: FIELD.groundY - TURKEY.height, width: TURKEY.width, height: TURKEY.height,
    vy: 0, grounded: true, sliding: 0, hiding: 0, shield: false, invulnerable: 0, squash: 0,
  };
  const entities = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    entities.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, speed: 0, vy: 0, passed: false, bob: 0 });
  }
  const state = {
    turkey, entities, score: 0, lives: LIVES, distance: 0, stage: 0,
    farmer: 12, // 0 = far behind, 100 = caught. Starts close enough to feel the chase.
    speed: SPEED.base, elapsed: 0, spawnIn: 1.1, pickupIn: 0.9,
    outcome: null, // 'caught' | 'escaped'
    lastPickup: null, dust: [], confetti: [],
  };

  function reset() {
    turkey.y = FIELD.groundY - TURKEY.height;
    turkey.vy = 0; turkey.grounded = true; turkey.sliding = 0; turkey.hiding = 0;
    turkey.shield = false; turkey.invulnerable = 0; turkey.squash = 0;
    for (const e of entities) e.active = false;
    state.score = 0; state.lives = LIVES; state.distance = 0; state.stage = 0;
    state.farmer = 12; state.speed = SPEED.base; state.elapsed = 0;
    state.spawnIn = 1.1; state.pickupIn = 0.9; state.outcome = null;
    state.dust = []; state.confetti = [];
  }

  function freeEntity() {
    for (const e of entities) if (!e.active) return e;
    return null;
  }

  function spawnObstacle() {
    const e = freeEntity();
    if (!e) return;
    const roll = random();
    const stage = state.stage;
    if (roll < 0.24) { e.kind = KIND_FENCE; e.width = 34; e.height = 64 + stage * 8; }
    else if (roll < 0.44) { e.kind = KIND_HAY; e.width = 74; e.height = 58; }
    else if (roll < 0.62) { e.kind = KIND_OVEN; e.width = 92; e.height = 96; }
    else if (roll < 0.80) { e.kind = KIND_KNIFE; e.width = 26; e.height = 86; e.vy = 420 + stage * 60; }
    else { e.kind = KIND_PUDDLE; e.width = 110; e.height = 16; }
    e.active = true;
    e.x = FIELD.width + 40;
    e.y = e.kind === KIND_KNIFE ? -e.height : FIELD.groundY - e.height;
    e.passed = false;
    e.bob = random() * Math.PI * 2;
    if (e.kind === KIND_KNIFE) e.x = TURKEY.x + 60 + random() * 500;
  }

  function spawnPickup() {
    const e = freeEntity();
    if (!e) return;
    const roll = random();
    if (roll < 0.62) { e.kind = KIND_CORN; e.width = 34; e.height = 34; }
    else if (roll < 0.84) { e.kind = KIND_PIE; e.width = 40; e.height = 30; }
    else { e.kind = KIND_GRAVY; e.width = 34; e.height = 40; }
    e.active = true;
    e.x = FIELD.width + 40;
    e.y = random() < 0.45 ? FIELD.groundY - 150 : FIELD.groundY - e.height - 4;
    e.passed = false;
    e.bob = random() * Math.PI * 2;
  }

  function turkeyBox() {
    const h = turkey.sliding > 0 ? TURKEY.slideHeight : TURKEY.height;
    return { x: turkey.x + 8, y: turkey.y + (TURKEY.height - h), width: turkey.width - 16, height: h };
  }

  function takeHit() {
    if (turkey.invulnerable > 0 || turkey.hiding > 0) return 0;
    if (turkey.shield) {
      turkey.shield = false;
      turkey.invulnerable = 1.6;
      return EVENT_HIT; // shield absorbs: farmer still gains a little ground
    }
    state.lives -= 1;
    state.farmer = Math.min(100, state.farmer + 18);
    turkey.invulnerable = 1.8;
    turkey.squash = 0.3;
    if (state.lives <= 0) { state.outcome = 'caught'; return EVENT_HIT | EVENT_OVER; }
    return EVENT_HIT;
  }

  function step(dt, actions) {
    // actions: { jump, slide, hide } booleans for this step
    state.elapsed += dt;
    let events = 0;
    const stageNow = stageFor(state.distance);
    if (stageNow !== state.stage) { state.stage = stageNow; events |= EVENT_STAGE; }
    state.speed = Math.min(SPEED.max, SPEED.base + state.distance * SPEED.perMetre + state.stage * 30);

    // --- turkey physics ---
    if (actions.jump && turkey.grounded && turkey.sliding <= 0) {
      turkey.vy = TURKEY.jumpVelocity; turkey.grounded = false; turkey.squash = -0.18;
    }
    if (actions.slide && turkey.grounded) turkey.sliding = 0.55;
    if (actions.hide && turkey.hiding <= 0 && turkey.grounded) {
      turkey.hiding = 2.2; turkey.invulnerable = Math.max(turkey.invulnerable, 2.2);
      state.farmer = Math.max(4, state.farmer - 12); // ducking into hay throws the farmer off
    }
    if (!turkey.grounded) {
      turkey.vy += TURKEY.gravity * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y >= FIELD.groundY - TURKEY.height) {
        turkey.y = FIELD.groundY - TURKEY.height; turkey.vy = 0; turkey.grounded = true; turkey.squash = 0.22;
      }
    }
    if (turkey.sliding > 0) turkey.sliding -= dt;
    if (turkey.hiding > 0) turkey.hiding -= dt;
    if (turkey.invulnerable > 0) turkey.invulnerable -= dt;
    if (turkey.squash !== 0) turkey.squash *= Math.pow(0.02, dt);

    // --- scroll the world ---
    const scroll = state.speed * dt;
    state.distance += (scroll / 34); // ~34 px per metre
    state.score += SCORE.metre * (scroll / 34);
    // The farmer creeps closer while you run, and falls back when you run clean.
    state.farmer = Math.max(6, Math.min(96, state.farmer + dt * 0.7 - dt * 1.2));
    if (state.distance >= ESCAPE_DISTANCE) {
      state.outcome = 'escaped';
      for (let i = 0; i < 90; i += 1) {
        state.confetti.push({ x: random() * FIELD.width, y: random() * 340, vx: (random() - 0.5) * 90, vy: 90 + random() * 140, color: ['#ffb703', '#e63946', '#2a9d8f', '#f2c94c'][i % 4], size: 6 + random() * 8, rot: random() * 6 });
      }
      return events | EVENT_ESCAPED | EVENT_OVER;
    }

    // --- spawning ---
    state.spawnIn -= dt;
    if (state.spawnIn <= 0) {
      spawnObstacle();
      const gap = SPAWN.minGap + random() * (SPAWN.maxGap - SPAWN.minGap) - state.stage * SPAWN.gapShrinkPerStage;
      state.spawnIn = Math.max(0.55, gap / state.speed);
    }
    state.pickupIn -= dt;
    if (state.pickupIn <= 0) { spawnPickup(); state.pickupIn = 1.6 + random() * 1.8; }

    // --- entities ---
    const box = turkeyBox();
    for (const e of entities) {
      if (!e.active) continue;
      e.x -= scroll;
      if (e.kind === KIND_KNIFE) { e.y += e.vy * dt; e.bob += dt * 6; }
      else e.bob += dt * 3;
      if (e.x + e.width < -60 || e.y > FIELD.height + 40) { e.active = false; continue; }
      if (!e.passed && e.x + e.width < turkey.x) {
        e.passed = true;
        if (e.kind <= KIND_PUDDLE) { state.score += SCORE.dodge; events |= EVENT_DODGE; }
      }
      if (turkey.hiding > 0 && e.kind !== KIND_KNIFE) continue; // hidden in hay: ground things pass by
      if (overlaps(box, e)) {
        if (e.kind <= KIND_PUDDLE) {
          // Slide only helps against low things; jumping clears fences, hay and ovens.
          const low = e.kind === KIND_PUDDLE;
          const tall = e.kind === KIND_OVEN;
          const clearedBySlide = low && turkey.sliding > 0;
          const clearedByJump = !low && !turkey.grounded && box.y + box.height <= e.y + 26;
          const knifeDuck = e.kind === KIND_KNIFE && turkey.sliding > 0;
          if (clearedBySlide || clearedByJump || knifeDuck) continue;
          e.active = false;
          events |= takeHit();
          if (events & EVENT_OVER) return events;
        } else {
          e.active = false;
          state.lastPickup = e.kind;
          if (e.kind === KIND_CORN) state.score += SCORE.corn;
          else if (e.kind === KIND_PIE) state.score += SCORE.pie;
          else if (e.kind === KIND_GRAVY) { turkey.shield = true; state.score += 50; }
          events |= EVENT_PICKUP;
        }
      }
    }

    // --- dust puffs while running on the ground ---
    if (turkey.grounded && state.elapsed % 0.12 < dt) {
      state.dust.push({ x: turkey.x + 6, y: FIELD.groundY - 4, r: 3 + random() * 5, life: 0.5 });
    }
    for (let i = state.dust.length - 1; i >= 0; i -= 1) {
      const d = state.dust[i];
      d.x -= scroll * 0.6; d.life -= dt; d.r += dt * 14;
      if (d.life <= 0) state.dust.splice(i, 1);
    }
    return events;
  }

  return { state, reset, step, turkeyBox };
}
