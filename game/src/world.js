// The world: one fixed-step simulation. The turkey runs in place at TURKEY_X
// while obstacles, pickups and scenery scroll left. Every rule the fairness
// contract promises lives here or in the spawn guard, never in the renderer.
//
// Events the game loop listens to: hit, pickup, shieldBlock, stageClear,
// escaped, caught, slowmo, heart.
import {
  COMBO, FARMER, GOAL_METERS, GROUND_Y, METERS_PER_PX, OBSTACLES, PHYSICS,
  PICKUPS, SPEED, STAGES, TURKEY, TURKEY_X, VIEW,
} from './config.js';
import { createSpawnGuard } from './fairness.js';

export const EVENT_HIT = 'hit';
export const EVENT_PICKUP = 'pickup';
export const EVENT_SHIELD = 'shield';
export const EVENT_STAGE = 'stage';
export const EVENT_ESCAPED = 'escaped';
export const EVENT_CAUGHT = 'caught';
export const EVENT_SLOWMO = 'slowmo';
export const EVENT_HEART = 'heart';
export const EVENT_BARK = 'bark';

let nextId = 1;

export function createWorld(random) {
  const guard = createSpawnGuard(random);
  const state = {
    random,
    guard,
    time: 0,
    distance: 0,
    score: 0,
    hearts: 3,
    stage: 0,
    stageClearAt: -100,
    breatherUntil: -100,
    farmer: FARMER.start,
    combo: 0,
    multiplier: 1,
    shield: false,
    slowmoUntil: -100,
    invulnerableUntil: -100,
    shake: 0,
    flash: 0,
    gobbles: 0,
    over: false,
    escaped: false,
    cause: null,
    best: 0,
    player: {
      x: TURKEY_X, y: GROUND_Y - TURKEY.height, vy: 0,
      width: TURKEY.width, height: TURKEY.height,
      grounded: true, jumps: 0, sliding: false, slideUntil: -100,
      coyoteUntil: -100, jumpBufferUntil: -100, runPhase: 0, squash: 0,
    },
    obstacles: [],
    pickups: [],
    particles: [],
    popups: [],
    clouds: [],
    birds: [],
    fireflies: [],
    distanceSinceSpawn: 0,
    lastPickupAt: -100,
    lastGravyAt: -100,
    lastFeatherAt: -100,
    lastHeartAt: -100,
    listeners: [],
  };

  for (let i = 0; i < 6; i++) {
    state.clouds.push({ x: random.range(0, VIEW.width), y: random.range(40, 220), speed: random.range(8, 22), scale: random.range(0.6, 1.3) });
  }
  for (let i = 0; i < 5; i++) {
    state.birds.push({ x: random.range(0, VIEW.width), y: random.range(70, 200), speed: random.range(30, 60), phase: random.range(0, 6) });
  }
  for (let i = 0; i < 40; i++) {
    state.fireflies.push({ x: random.range(0, VIEW.width), y: random.range(120, 560), phase: random.range(0, 6), speed: random.range(0.4, 1.2) });
  }
  return state;
}

export function onEvent(state, fn) {
  state.listeners.push(fn);
}

function emit(state, type, data) {
  for (const fn of state.listeners) fn(type, data);
}

export function currentSpeed(state) {
  const base = SPEED.base + SPEED.perStage * state.stage;
  const slow = state.time < state.slowmoUntil ? SPEED.slowFactor : 1;
  return base * slow;
}

function stageFor(distance) {
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (distance >= STAGES[i].from) return i;
  }
  return 0;
}

function addPopup(state, x, y, text, color) {
  state.popups.push({ id: nextId++, x, y, text, color: color || '#fff', life: 1 });
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = state.random.range(0, Math.PI * 2);
    const v = state.random.range(speed * 0.4, speed);
    state.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
      life: state.random.range(0.4, 0.9), maxLife: 0.9, size: state.random.range(3, 7), color,
    });
  }
}

function spawnObstacle(state, kind) {
  const def = OBSTACLES[kind];
  const x = VIEW.width + 80;
  if (kind === 'knife') {
    // Telegraph first: a marked spot on the ground, the knife falls later.
    const targetX = x + 220;
    state.obstacles.push({
      id: nextId++, kind, x: targetX, y: -140, width: def.width, height: def.height,
      state: 'telegraph', stateUntil: state.time + 0.6, vy: 0, targetX, stuckUntil: -100,
    });
    return;
  }
  const obstacle = {
    id: nextId++, kind, x, y: GROUND_Y - def.height, width: def.width, height: def.height,
    state: 'live', stateUntil: -100, vy: 0, targetX: x, stuckUntil: -100,
  };
  if (kind === 'line') {
    // The bar hangs above the ground; only a slide passes under it.
    obstacle.y = GROUND_Y - def.barY - def.height;
    obstacle.height = def.height;
  }
  state.obstacles.push(obstacle);
  if (kind === 'dog') emit(state, EVENT_BARK, {});
}

function spawnPickup(state, kind, x, y) {
  state.pickups.push({ id: nextId++, kind, x, y, taken: false, bob: state.random.range(0, 6) });
}

function maybeSpawnPickup(state) {
  const now = state.time;
  const speed = currentSpeed(state);
  // Corn trails: a short arc of corn appears often, always reachable by a jump.
  if (now - state.lastPickupAt > 2.2 && state.random.chance(0.5)) {
    state.lastPickupAt = now;
    const baseX = VIEW.width + 60;
    const n = state.random.int(2, 3);
    for (let i = 0; i < n; i++) {
      spawnPickup(state, 'corn', baseX + i * 70, GROUND_Y - 92 - Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 42);
    }
    return;
  }
  if (state.stage >= 1 && now - state.lastPickupAt > 6 && state.random.chance(0.25)) {
    state.lastPickupAt = now;
    spawnPickup(state, 'pie', VIEW.width + 60, GROUND_Y - 150);
  }
  if (state.stage >= 2 && !state.shield && now - state.lastGravyAt > 22 && state.random.chance(0.3)) {
    state.lastGravyAt = now;
    spawnPickup(state, 'gravy', VIEW.width + 60, GROUND_Y - 150);
  }
  if (state.stage >= 2 && now - state.lastFeatherAt > 26 && state.random.chance(0.3)) {
    state.lastFeatherAt = now;
    spawnPickup(state, 'feather', VIEW.width + 60, GROUND_Y - 150);
  }
  if (state.hearts < 3 && now - state.lastHeartAt > 40 && state.random.chance(0.25)) {
    state.lastHeartAt = now;
    spawnPickup(state, 'heart', VIEW.width + 60, GROUND_Y - 150);
  }
}

function playerBox(state) {
  const p = state.player;
  const height = p.sliding ? TURKEY.slideHeight : TURKEY.height;
  // The box follows the turkey's real height: feet stay planted at
  // p.y + TURKEY.height, so a jump lifts the box off the ground.
  return { x: p.x + 6, y: p.y + TURKEY.height - height, width: p.width - 14, height };
}

function obstacleBox(o) {
  if (o.kind === 'line') {
    // The bar: only the bar itself hurts; sliding ducks under it.
    return { x: o.x, y: o.y, width: o.width, height: o.height };
  }
  return { x: o.x + 4, y: o.y, width: o.width - 8, height: o.height };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function hitPlayer(state, obstacle) {
  const now = state.time;
  if (now < state.invulnerableUntil) return;
  if (state.shield) {
    state.shield = false;
    state.invulnerableUntil = now + PHYSICS.invulnerableTime;
    state.flash = 0.25;
    emit(state, EVENT_SHIELD, { kind: obstacle.kind });
    burst(state, state.player.x + 40, GROUND_Y - 60, '#ffd94d', 14, 220);
    return;
  }
  state.hearts -= 1;
  state.combo = 0;
  state.multiplier = 1;
  state.farmer = Math.min(100, state.farmer + FARMER.hitPush);
  state.invulnerableUntil = now + PHYSICS.invulnerableTime;
  state.shake = 0.35;
  state.flash = 0.3;
  emit(state, EVENT_HIT, { kind: obstacle.kind, hearts: state.hearts });
  burst(state, state.player.x + 40, GROUND_Y - 60, '#ff5a4d', 16, 260);
  if (state.hearts <= 0 || state.farmer >= FARMER.caughtAt) {
    endRun(state, 'caught');
  }
}

function collectPickup(state, pickup) {
  const def = PICKUPS[pickup.kind];
  state.combo += 1;
  state.multiplier = state.combo >= COMBO.tripleAt ? 3 : state.combo >= COMBO.doubleAt ? 2 : 1;
  const gained = def.score * state.multiplier;
  state.score += gained;
  addPopup(state, pickup.x, pickup.y - 20, `+${gained}`, pickup.kind === 'heart' ? '#ff6b81' : '#ffd94d');
  if (pickup.kind === 'gravy') {
    state.shield = true;
    emit(state, EVENT_PICKUP, { kind: 'gravy', score: gained });
  } else if (pickup.kind === 'feather') {
    state.slowmoUntil = state.time + SPEED.slowSeconds;
    emit(state, EVENT_SLOWMO, { score: gained });
  } else if (pickup.kind === 'heart') {
    state.hearts = Math.min(3, state.hearts + 1);
    emit(state, EVENT_HEART, { score: gained, hearts: state.hearts });
  } else {
    emit(state, EVENT_PICKUP, { kind: pickup.kind, score: gained });
  }
  burst(state, pickup.x, pickup.y, '#ffd94d', 8, 160);
}

function endRun(state, cause) {
  state.over = true;
  state.cause = cause;
  if (cause === 'escaped') {
    state.escaped = true;
    emit(state, EVENT_ESCAPED, { score: state.score, time: state.time });
    for (let i = 0; i < 90; i++) {
      state.particles.push({
        x: state.random.range(0, VIEW.width), y: state.random.range(-40, 200),
        vx: state.random.range(-30, 30), vy: state.random.range(60, 200),
        life: state.random.range(1, 2.4), maxLife: 2.4, size: state.random.range(5, 10),
        color: ['#ff5a4d', '#ffd94d', '#7ec8f7', '#8dff7a', '#ff9ad5'][i % 5],
      });
    }
  } else {
    emit(state, EVENT_CAUGHT, { score: state.score, distance: state.distance });
  }
}

// One fixed 1/60 s step. `actions` is the drained input queue for this step.
export function stepWorld(state, actions, slideHeld, dt) {
  if (state.over) return;
  const now = state.time + dt;
  state.time = now;
  const p = state.player;
  const speed = currentSpeed(state);

  // --- input: jump with coyote time + buffer, double jump in the air ---
  for (const action of actions) {
    if (action === 'jump') {
      if (p.grounded || now < p.coyoteUntil) {
        p.vy = PHYSICS.jumpVelocity;
        p.grounded = false;
        p.jumps = 1;
        p.squash = -0.18;
        state.gobbles += 1;
        burst(state, p.x + 20, GROUND_Y - 10, '#d9c9a8', 6, 120);
      } else if (p.jumps < 2) {
        p.vy = PHYSICS.doubleJumpVelocity;
        p.jumps = 2;
        p.squash = -0.22;
        burst(state, p.x + 32, p.y + 50, '#ffffff', 10, 160);
      } else {
        p.jumpBufferUntil = now + PHYSICS.jumpBuffer;
      }
    } else if (action === 'slide') {
      if (p.grounded) {
        p.sliding = true;
        p.slideUntil = now + PHYSICS.slideTime;
      }
    }
  }
  if (slideHeld && p.grounded && !p.sliding) {
    p.sliding = true;
    p.slideUntil = now + PHYSICS.slideTime;
  }
  if (p.sliding && now >= p.slideUntil && !slideHeld) p.sliding = false;
  if (p.sliding && !p.grounded) p.sliding = false;

  // --- vertical physics ---
  if (!p.grounded) {
    p.vy += PHYSICS.gravity * dt;
    p.y += p.vy * dt;
    if (p.y >= GROUND_Y - TURKEY.height) {
      p.y = GROUND_Y - TURKEY.height;
      p.vy = 0;
      p.grounded = true;
      p.jumps = 0;
      p.squash = 0.16;
      burst(state, p.x + 32, GROUND_Y - 6, '#d9c9a8', 8, 140);
      if (now < p.jumpBufferUntil) {
        p.vy = PHYSICS.jumpVelocity;
        p.grounded = false;
        p.jumps = 1;
        p.jumpBufferUntil = -100;
      }
    }
  } else {
    p.coyoteUntil = now + PHYSICS.coyoteTime;
  }
  p.runPhase += dt * (speed / 28);
  p.squash *= 0.88;
  if (Math.abs(p.squash) < 0.01) p.squash = 0;

  // --- forward motion, distance and score trickle ---
  const moved = speed * dt;
  state.distance += moved * METERS_PER_PX;
  state.score += moved * METERS_PER_PX * 2;
  state.distanceSinceSpawn += moved;

  // --- stage changes: a heart, a banner, and a 2 s breather with no obstacles ---
  const stage = stageFor(state.distance);
  if (stage !== state.stage) {
    state.stage = stage;
    state.stageClearAt = now;
    state.breatherUntil = now + 2;
    state.hearts = Math.min(3, state.hearts + 1);
    addPopup(state, TURKEY_X + 30, 200, 'STAGE CLEAR  +1 ♥', '#8dff7a');
    emit(state, EVENT_STAGE, { stage, name: STAGES[stage].name });
  }

  // --- spawning, guarded by the fairness rules ---
  if (now > state.breatherUntil) {
    const kind = state.guard.maybeSpawn(state.stage, now, now, state.obstacles, state.distanceSinceSpawn, speed);
    if (kind) {
      spawnObstacle(state, kind);
      state.distanceSinceSpawn = 0;
    }
  }
  maybeSpawnPickup(state);

  // --- move everything left; knives telegraph, then fall, then stick ---
  for (const o of state.obstacles) {
    const extra = OBSTACLES[o.kind].extraSpeed || 0;
    o.x -= (speed + extra) * dt;
    if (o.kind === 'knife') {
      if (o.state === 'telegraph' && now >= o.stateUntil) {
        o.state = 'falling';
        o.vy = 0;
      } else if (o.state === 'falling') {
        o.vy += 4200 * dt;
        o.y += o.vy * dt;
        if (o.y >= GROUND_Y - o.height) {
          o.y = GROUND_Y - o.height;
          o.state = 'stuck';
          o.stuckUntil = now + 1.4;
          burst(state, o.x + 15, GROUND_Y - 6, '#c9b18a', 8, 140);
        }
      } else if (o.state === 'stuck' && now >= o.stuckUntil) {
        o.state = 'gone';
      }
    }
  }
  state.obstacles = state.obstacles.filter((o) => o.state !== 'gone' && o.x + o.width > -120);

  for (const pk of state.pickups) {
    pk.x -= speed * dt;
    pk.bob += dt * 3;
  }
  state.pickups = state.pickups.filter((pk) => !pk.taken && pk.x > -60);

  // --- collisions ---
  const box = playerBox(state);
  for (const o of state.obstacles) {
    if (o.state === 'telegraph') continue;
    if (o.state === 'falling') {
      // A falling knife only hurts if the turkey is under its marked spot.
      if (o.x < box.x + box.width && o.x + o.width > box.x && o.y + o.height > box.y) {
        hitPlayer(state, o);
        o.state = 'gone';
      }
      continue;
    }
    if (!overlaps(box, obstacleBox(o))) continue;
    if (o.kind === 'line' && p.sliding) continue;
    if (o.kind === 'puddle' && (p.sliding || !p.grounded)) continue;
    if (o.kind === 'hay' && p.sliding) continue;
    if (o.kind === 'hay' && !p.grounded && box.y + box.height <= o.y + 6) continue;
    if (!p.grounded && box.y + box.height <= o.y + 8 && (o.kind === 'fence' || o.kind === 'oven' || o.kind === 'pumpkin' || o.kind === 'dog' || o.kind === 'knife')) continue;
    hitPlayer(state, o);
    if (state.over) return;
    // A live obstacle is consumed by the hit so one mistake costs one heart.
    o.state = 'gone';
  }
  state.obstacles = state.obstacles.filter((o) => o.state !== 'gone');

  for (const pk of state.pickups) {
    if (pk.taken) continue;
    const dx = pk.x - (box.x + box.width / 2);
    const dy = pk.y - (box.y + box.height / 2);
    if (dx * dx + dy * dy < (PICKUPS[pk.kind].radius + 44) * (PICKUPS[pk.kind].radius + 44)) {
      pk.taken = true;
      collectPickup(state, pk);
    }
  }

  // --- the farmer: clean running pushes him back, hits pull him close ---
  state.farmer = Math.max(0, Math.min(100, state.farmer + FARMER.cleanDrift * dt));
  if (state.farmer >= FARMER.caughtAt) {
    endRun(state, 'caught');
    return;
  }

  // --- scenery drift, particles, popups ---
  for (const c of state.clouds) {
    c.x -= (c.speed + speed * 0.05) * dt;
    if (c.x < -160) { c.x = VIEW.width + 80; c.y = state.random.range(40, 220); }
  }
  for (const b of state.birds) {
    b.x -= (b.speed + speed * 0.12) * dt;
    b.phase += dt * 6;
    if (b.x < -40) { b.x = VIEW.width + 40; b.y = state.random.range(70, 200); }
  }
  for (const f of state.fireflies) {
    f.phase += dt * f.speed * 2;
    f.x -= speed * 0.08 * dt;
    if (f.x < -10) f.x = VIEW.width + 10;
  }
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 500 * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const pop of state.popups) {
    pop.y -= 42 * dt;
    pop.life -= dt * 0.9;
  }
  state.popups = state.popups.filter((pop) => pop.life > 0);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);

  // --- the goal ---
  if (state.distance >= GOAL_METERS) {
    state.distance = GOAL_METERS;
    endRun(state, 'escaped');
  }
}

export function gradeFor(score, time) {
  if (score >= 11000 && time <= 75) return 'S';
  if (score >= 8500) return 'A';
  if (score >= 6000) return 'B';
  return 'C';
}
