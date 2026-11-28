// World: fixed-step simulation (1/60s). Physics, spawn director, collisions,
// farmer, stages, pickups, combo, slow-mo — and the death ledger the v3
// diagnosis needs: every death records seed, distance, stage, cause,
// obstacle type, hits taken, hearts left and pickups used.

GD3.createWorld = function (seed) {
  const rng = GD3.makeRng(seed || 1);
  const P = GD3.CFG.player;
  return {
    seed: seed || 1,
    rng,
    tick: 0,
    elapsed: 0,
    distance: 0,
    score: 0,
    hearts: GD3.CFG.hearts.start,
    farmer: 0,
    speed: GD3.CFG.speed.base,
    slowT: 0,
    shield: false,
    combo: 0,
    comboT: 0,
    over: false,
    escaped: false,
    death: null,
    stageIndex: 0,
    stageClearAt: -1,
    breatherT: 0,
    knifeReadyAt: 4,
    knives: [], // falling knives: {x, y, vy, targetX, t}
    obstacles: [], // {type, x, y, w, h, action, passed}
    pickups: [], // {type, x, y, taken}
    particles: [], // {x, y, vx, vy, life, color, size}
    lastSpawnX: 1e9, // far ahead so the first spawn is immediate-ish
    lastSpawnType: null,
    lastSpawnAction: null,
    lastHitAt: -10,
    hitsTaken: 0,
    heartsPicked: 0,
    slowmosUsed: 0,
    shieldsUsed: 0,
    shake: 0,
    spawnLog: [], // {type, at} — refused spawns, for the fairness audit
    player: {
      x: P.x, y: GD3.GROUND_Y - P.h, w: P.w, h: P.h,
      vy: 0, grounded: true, sliding: false, slideT: 0,
      jumpsUsed: 0, coyoteT: 0, bufferT: 0, invulnT: 0,
      squash: 0, runPhase: 0,
    },
  };
};

GD3.worldSpeed = function (world) {
  const S = GD3.CFG.speed;
  let v = Math.min(S.max, S.base + world.distance * S.perMeter);
  if (world.slowT > 0) v *= S.slowFactor;
  return v;
};

GD3.stageOf = function (world) {
  return GD3.stageAt(world.distance);
};

// --- spawning -------------------------------------------------------------
GD3.maybeSpawn = function (world) {
  const CFG = GD3.CFG;
  const stage = GD3.stageOf(world);
  const speed = world.speed;
  // Breather after a stage clear, and the home stretch: no spawns.
  if (world.breatherT > 0) return;
  if (world.distance > CFG.finishMeters - CFG.homeStretchMeters) return;

  const gapPx = GD3.Fairness.gapPxFor(stage, world.lastSpawnType, speed);
  const needX = GD3.W + 80;
  // Spawn when the last obstacle has travelled far enough left. Reference
  // the RIGHTMOST obstacle, not the last array element: a landed knife is
  // appended out of x-order (x≈880, mid-screen), so the last element can
  // sit far left of the most recent spawn and the check would then allow a
  // spawn right behind it — observed fences 266px apart (0.64s) against
  // the >=1.28s contract, the seed 4/5 Barn deaths.
  let lastX = -1e9;
  for (const ob of world.obstacles) if (ob.x > lastX) lastX = ob.x;
  const sinceLastPx = lastX < -1e8 ? 1e9 : needX - lastX;
  if (sinceLastPx < gapPx * (1 + world.rng() * CFG.gapJitter)) {
    // Not yet: but knives may still fall (they are timed, not spaced).
    GD3.maybeKnife(world);
    return;
  }
  const table = CFG.spawnTable[stage];
  const type = world.elapsed < CFG.graceSec ? 'fence' : GD3.pick(world.rng, table);
  const def = CFG.obstacles[type];
  const x = needX + GD3.range(world.rng, 0, 120);
  const why = GD3.Fairness.checkSpawn(world, type, x);
  if (why) {
    world.spawnLog.push({ type, at: Math.floor(world.distance), why });
    return;
  }
  world.obstacles.push({
    type, x, y: GD3.GROUND_Y - def.h, w: def.w, h: def.h,
    action: def.action, passed: false,
  });
  world.lastSpawnX = x;
  world.lastSpawnType = type;
  world.lastSpawnAction = def.action;
  GD3.maybePickup(world, x);
  GD3.maybeKnife(world);
};

GD3.maybePickup = function (world, obstacleX) {
  const CFG = GD3.CFG;
  const r = world.rng;
  if (r() > CFG.pickup.chancePerGap) return;
  // Place the pickup in the clear gap BEFORE the new obstacle, never on it.
  const x = obstacleX - GD3.range(r, 180, 320);
  if (x < GD3.CFG.player.x + 120) return;
  const roll = r();
  let type = 'corn';
  if (roll < CFG.pickup.gravyChance) type = 'gravy';
  else if (roll < CFG.pickup.gravyChance + CFG.pickup.featherChance && world.distance > CFG.pickup.featherAfterM) type = 'feather';
  else if (roll < CFG.pickup.gravyChance + CFG.pickup.featherChance + CFG.pickup.heartChance && world.distance > CFG.pickup.heartAfterM) type = 'heart';
  else if (r() < 0.4) type = 'pie';
  const high = type === 'pie' || r() < 0.35;
  world.pickups.push({
    type, x,
    y: high ? GD3.GROUND_Y - 190 : GD3.GROUND_Y - 46,
    taken: false,
  });
};

GD3.maybeKnife = function (world) {
  const CFG = GD3.CFG;
  if (!GD3.Fairness.knifeAllowed(world)) return;
  if (world.rng() > 0.5) return; // knives are occasional, not every gap
  const targetX = CFG.player.x + CFG.knife.targetAheadPx;
  world.knives.push({ x: targetX, y: -40, vy: 0, targetX, t: CFG.knife.telegraphSec });
  world.knifeReadyAt = world.elapsed + GD3.Fairness.knifeCooldownSec(GD3.stageOf(world));
  GD3.AudioSys.knife();
};

// --- player ---------------------------------------------------------------
GD3.tryJump = function (world) {
  const p = world.player;
  const P = GD3.CFG.player;
  const now = world.elapsed;
  if (p.grounded || now - p.coyoteT <= P.coyoteMs / 1000) {
    // Ground jump: cancel any slide and restore the full standing box
    // FIRST, or the turkey would stay sunk 24px into the ground and the
    // landing check would cancel the jump at once.
    p.sliding = false;
    p.slideT = 0;
    p.h = P.h;
    p.y = GD3.GROUND_Y - P.h;
    p.vy = P.jumpV;
    p.grounded = false;
    p.jumpsUsed = 1;
    p.squash = -0.18;
    GD3.AudioSys.jump();
    return true;
  }
  if (p.jumpsUsed === 1) {
    // Double jump: from the CURRENT height — never reset y to the ground
    // here (that would teleport a mid-air turkey down onto the obstacle).
    p.vy = P.doubleJumpV;
    p.jumpsUsed = 2;
    p.squash = -0.14;
    GD3.AudioSys.jump();
    return true;
  }
  return false;
};

GD3.startSlide = function (world) {
  const p = world.player;
  if (!p.grounded) return;
  p.sliding = true;
  p.slideT = GD3.CFG.player.slideMs / 1000;
};

// --- hit / death ----------------------------------------------------------
GD3.applyHit = function (world, causeType) {
  const p = world.player;
  if (p.invulnT > 0 || world.over) return;
  world.hitsTaken++;
  world.lastHitAt = world.elapsed;
  if (world.shield) {
    world.shield = false;
    world.shieldsUsed++;
    p.invulnT = GD3.CFG.player.invulnMs / 1000;
    GD3.AudioSys.shield();
    GD3.burst(world, p.x + 30, p.y + 20, '#ffd94d', 10);
    return;
  }
  world.hearts--;
  world.farmer = Math.min(100, world.farmer + GD3.CFG.farmer.perHit);
  world.combo = 0;
  p.invulnT = GD3.CFG.player.invulnMs / 1000;
  p.squash = 0.25;
  GD3.AudioSys.hit();
  GD3.burst(world, p.x + 30, p.y + 20, '#ff5a4d', 14);
  world.shake = 0.5;
  if (world.hearts <= 0) GD3.endRun(world, 'hearts', causeType);
  else if (world.farmer >= GD3.CFG.farmer.catchAt) GD3.endRun(world, 'farmer', causeType);
};

GD3.endRun = function (world, cause, obstacleType) {
  world.over = true;
  world.escaped = false;
  world.death = {
    cause,
    obstacle: obstacleType || null,
    distance: Math.floor(world.distance * 10) / 10,
    stage: GD3.stageName(world.distance),
    hitsTaken: world.hitsTaken,
    heartsLeft: Math.max(0, world.hearts),
    heartsPicked: world.heartsPicked,
    slowmosUsed: world.slowmosUsed,
    shieldsUsed: world.shieldsUsed,
  };
};

GD3.burst = function (world, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    world.particles.push({
      x, y,
      vx: GD3.range(world.rng, -160, 160),
      vy: GD3.range(world.rng, -260, -40),
      life: GD3.range(world.rng, 0.3, 0.7),
      color, size: GD3.range(world.rng, 3, 7),
    });
  }
};

// --- fixed step -----------------------------------------------------------
GD3.updateWorld = function (world, input, dt) {
  if (world.over) return;
  const CFG = GD3.CFG;
  const P = CFG.player;
  const p = world.player;
  world.tick++;
  world.elapsed += dt;

  // Speed + distance (slow-mo scales speed, not the clock).
  world.speed = GD3.worldSpeed(world);
  if (world.slowT > 0) world.slowT -= dt;
  world.distance += (world.speed * dt) / GD3.PX_PER_METER;
  world.score += world.speed * dt * 0.28; // ~10 pts per meter at base speed

  // Stage changes: +1 heart, banner, breather (3s into Night Forest).
  const stage = GD3.stageOf(world);
  if (stage !== world.stageIndex) {
    world.stageIndex = stage;
    world.stageClearAt = world.elapsed;
    world.breatherT = stage === 3 ? CFG.breatherNightSec : CFG.breatherSec;
    if (world.hearts < CFG.hearts.max) world.hearts++;
    GD3.AudioSys.stage();
  }
  if (world.breatherT > 0) world.breatherT -= dt;

  // Farmer retreats while running clean.
  if (world.elapsed - world.lastHitAt > 1.5 && world.farmer > 0) {
    world.farmer = Math.max(0, world.farmer - CFG.farmer.retreatPerSec * dt);
  }

  // Combo decay.
  if (world.comboT > 0) {
    world.comboT -= dt;
    if (world.comboT <= 0) world.combo = 0;
  }

  // --- player vertical physics (platformer feel core) ---
  if (input.jump) {
    p.bufferT = P.bufferMs / 1000;
    GD3.tryJump(world);
  } else if (p.bufferT > 0) {
    p.bufferT -= dt;
    if (p.grounded) GD3.tryJump(world);
  }
  // Variable jump height: ONE cut on the release edge (platformer skill).
  // A per-tick cut would eat the whole jump on a tap; a single 0.8x cut
  // on release gives a ~123px tap hop (still clears every low obstacle)
  // and a 192px held jump.
  if (input.jumpReleased && p.vy < 0) p.vy *= P.jumpCut;
  if (p.grounded) p.coyoteT = world.elapsed;
  const g = p.vy > 0 ? P.gravityDown : P.gravityUp;
  p.vy += g * dt;
  p.y += p.vy * dt;
  const floorY = GD3.GROUND_Y - p.h;
  if (p.y >= floorY) {
    if (!p.grounded && p.vy > 300) {
      p.squash = 0.16;
      GD3.AudioSys.land();
      GD3.burst(world, p.x + 30, GD3.GROUND_Y, '#d9c49a', 5);
    }
    p.y = floorY;
    p.vy = 0;
    p.grounded = true;
    p.jumpsUsed = 0;
  } else {
    p.grounded = false;
  }
  p.squash *= Math.max(0, 1 - dt * 8);
  p.runPhase += dt * (p.grounded ? world.speed / 34 : 0);

  // Slide timing.
  if (input.slide) GD3.startSlide(world);
  if (p.sliding) {
    p.slideT -= dt;
    if (p.slideT <= 0) { p.sliding = false; p.h = P.h; p.y = GD3.GROUND_Y - P.h; }
    else { p.h = P.slideH; p.y = GD3.GROUND_Y - P.slideH; }
  }
  if (p.invulnT > 0) p.invulnT -= dt;

  // --- spawn director ---
  GD3.maybeSpawn(world);

  // --- move obstacles / pickups / knives left ---
  const move = world.speed * dt;
  for (const ob of world.obstacles) {
    ob.x -= move;
    const def = CFG.obstacles[ob.type];
    if (def.approachPxS) ob.x -= def.approachPxS * dt;
  }
  for (const pk of world.pickups) pk.x -= move;
  for (const k of world.knives) {
    if (k.t > 0) { k.t -= dt; k.y = -40; } // telegraph: knife hovers, glints
    else { k.vy += 5200 * dt; k.y += k.vy * dt; }
  }
  // Knives that land stick as jump obstacles.
  for (let i = world.knives.length - 1; i >= 0; i--) {
    const k = world.knives[i];
    if (k.t <= 0 && k.y >= GD3.GROUND_Y - CFG.obstacles.knife.h) {
      world.obstacles.push({
        type: 'knife', x: k.targetX, y: GD3.GROUND_Y - CFG.obstacles.knife.h,
        w: CFG.obstacles.knife.w, h: CFG.obstacles.knife.h, action: 'jump', passed: false,
      });
      world.knives.splice(i, 1);
    }
  }
  world.obstacles = world.obstacles.filter((ob) => ob.x + ob.w > -80);
  world.pickups = world.pickups.filter((pk) => !pk.taken && pk.x > -40);

  // --- collisions ---
  const pb = {
    x: p.x + p.w * 0.09, w: p.w * 0.82,
    y: p.y + p.h * 0.1, h: p.h * 0.9,
  };
  for (const ob of world.obstacles) {
    if (ob.passed) continue;
    const def = CFG.obstacles[ob.type];
    const hb = {
      x: ob.x + ob.w * (1 - def.hit) / 2, w: ob.w * def.hit,
      y: ob.y + ob.h * (1 - def.hit) / 2, h: ob.h * def.hit,
    };
    // Clothesline: only the bar hurts, and only a standing turkey touches it.
    if (ob.type === 'clothesline' && p.sliding) continue;
    if (pb.x < hb.x + hb.w && pb.x + pb.w > hb.x && pb.y < hb.y + hb.h && pb.y + pb.h > hb.y) {
      if (ob.type === 'dog') GD3.AudioSys.bark();
      GD3.applyHit(world, ob.type);
      ob.passed = true; // one hit per obstacle, even with a shield
      if (world.over) return;
      break;
    }
    if (!ob.passed && ob.x + ob.w < p.x) {
      ob.passed = true;
      world.score += 15; // cleared it cleanly
    }
  }

  // Pickups.
  for (const pk of world.pickups) {
    if (pk.taken) continue;
    const dx = (pk.x - (p.x + p.w / 2));
    const dy = (pk.y - (p.y + p.h / 2));
    if (Math.abs(dx) < 46 && Math.abs(dy) < 52) {
      pk.taken = true;
      if (pk.type === 'corn' || pk.type === 'pie') {
        world.combo++;
        world.comboT = CFG.pickup.comboWindowSec;
        const mult = world.combo >= 6 ? 3 : world.combo >= 3 ? 2 : 1;
        world.score += (pk.type === 'corn' ? CFG.pickup.corn : CFG.pickup.pie) * mult;
        GD3.AudioSys.pickup();
        GD3.burst(world, pk.x, pk.y, '#ffd94d', 6);
      } else if (pk.type === 'heart') {
        if (world.hearts < CFG.hearts.max) world.hearts++;
        world.heartsPicked++;
        GD3.AudioSys.heart();
      } else if (pk.type === 'gravy') {
        world.shield = true;
        GD3.AudioSys.shield();
      } else if (pk.type === 'feather') {
        world.slowT = CFG.speed.slowMs / 1000;
        world.slowmosUsed++;
        GD3.AudioSys.feather();
      }
    }
  }

  // Particles.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 900 * dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 1.4);

  // Escape!
  if (world.distance >= CFG.finishMeters) {
    world.over = true;
    world.escaped = true;
    world.death = null;
  }
};
