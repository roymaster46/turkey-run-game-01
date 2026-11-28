// Staging (?shot=) + autopilot + the read-only debug API the test harness
// and the judge's autoplay use. The autopilot is a plain reactive player:
// it looks at the nearest obstacle ahead and jumps or slides in time.
// It is the fairness probe — if IT cannot finish, a human judge cannot
// either. v3 target: 10/10 ESCAPED, min >= 950m.

GD3.applyShot = function (world, shot, seed) {
  const CFG = GD3.CFG;
  if (shot === 'start') {
    // Title screen: turkey idle on the farmyard, a fence + corn in view.
    world.distance = 0;
    world.obstacles.push({ type: 'fence', x: 820, y: GD3.GROUND_Y - 52, w: 46, h: 52, action: 'jump', passed: false });
    world.pickups.push({ type: 'corn', x: 640, y: GD3.GROUND_Y - 46, taken: false });
    world.pickups.push({ type: 'corn', x: 700, y: GD3.GROUND_Y - 46, taken: false });
  } else if (shot === 'play') {
    // Mid-run: farmer close, shield up, corn visible, a fence ahead.
    world.distance = 320;
    world.stageIndex = 1;
    world.farmer = 62;
    world.shield = true;
    world.hearts = 2;
    world.score = 3200;
    world.obstacles.push({ type: 'fence', x: 900, y: GD3.GROUND_Y - 52, w: 46, h: 52, action: 'jump', passed: false });
    world.obstacles.push({ type: 'hay', x: 1150, y: GD3.GROUND_Y - 44, w: 70, h: 44, action: 'jump', passed: false });
    world.pickups.push({ type: 'corn', x: 620, y: GD3.GROUND_Y - 46, taken: false });
    world.pickups.push({ type: 'pie', x: 700, y: GD3.GROUND_Y - 190, taken: false });
  } else if (shot === 'kitchen') {
    // Kitchen action: a knife telegraphed + a dog ahead, oven behind.
    world.distance = 610;
    world.stageIndex = 2;
    world.farmer = 45;
    world.hearts = 2;
    world.score = 6100;
    world.obstacles.push({ type: 'oven', x: 1050, y: GD3.GROUND_Y - 96, w: 80, h: 96, action: 'jump', passed: false });
    world.obstacles.push({ type: 'dog', x: 760, y: GD3.GROUND_Y - 46, w: 70, h: 46, action: 'jump', passed: false });
    world.knives.push({ x: 880, y: -40, vy: 0, targetX: 880, t: CFG.knife.telegraphSec });
    world.pickups.push({ type: 'corn', x: 600, y: GD3.GROUND_Y - 46, taken: false });
  } else if (shot === 'end') {
    // ESCAPED with confetti.
    world.distance = CFG.finishMeters;
    world.over = true;
    world.escaped = true;
    world.score = 12840;
    world.hearts = 2;
    for (let i = 0; i < 90; i++) {
      world.particles.push({
        x: GD3.range(world.rng, 100, 1180),
        y: GD3.range(world.rng, -40, 300),
        vx: GD3.range(world.rng, -40, 40),
        vy: GD3.range(world.rng, 40, 160),
        life: GD3.range(world.rng, 1.5, 3),
        color: ['#ffd94d', '#e84a5f', '#7fae4c', '#7fb8ff'][i % 4],
        size: GD3.range(world.rng, 4, 8),
      });
    }
  }
  void seed;
};

// The reactive autopilot. Reads the world, returns 'jump' | 'slide' | null.
// Jump timing is the crux: a jump only helps if the turkey is ABOVE the
// obstacle while crossing it. A tap hop stays above fence height (52px)
// for ~0.42s of its arc, so the trigger sits ~150px out — early enough to
// react, late enough that the turkey is still high when it crosses. (A
// 240px trigger fired too early: the turkey landed BEFORE the fence and
// ran straight into it.) Tall ovens get an earlier trigger + a double jump
// if the first jump falls short. Rolling pumpkins approach, so trigger early.
GD3.autopilotAction = function (w) {
  if (!w || w.over) return null;
  const p = w.player;
  let best = null;
  let bestFront = 1e9;
  for (const ob of w.obstacles) {
    const front = ob.x - (p.x + p.w * 0.5);
    if (ob.x + ob.w < p.x - 10) continue; // already behind us
    if (front < bestFront) { bestFront = front; best = ob; }
  }
  if (!best) return null;
  const front = bestFront;
  if (best.action === 'slide') {
    if (p.grounded && front <= 230 && front > -30) return 'slide';
    return null;
  }
  // Jump obstacles.
  let trigger = 150;
  if (best.type === 'oven') trigger = 190;
  else if (best.type === 'pumpkin') trigger = 170;
  else if (best.type === 'dog') trigger = 160;
  if (p.grounded && front <= trigger && front > -30) return 'jump';
  // Double jump: first jump falling short on a tall/wide obstacle.
  if (!p.grounded && p.jumpsUsed === 1 && p.vy > -100 && front < 130 && front > -20) return 'jump';
  return null;
};

// Read-only debug API for the test harness (window.__debug).
GD3.debugApi = function (world, game) {
  return {
    getWorld() { return world; },
    getScreen() { return game.screen; },
    autopilotAction(w) { return GD3.autopilotAction(w || world); },
    getDeath() { return world.death; },
    getSpawnLog() { return world.spawnLog; },
  };
};
