// Gobble Dash 4 — the simulation. Pure deterministic world step: no DOM,
// no rAF, no Math.random. The probe harness and the live loop both drive
// GD3.updateWorld(w, input, dt) with dt = 1/60.
//
// v4 lever (V4-SPEC §2): knives join the gap contract.
//   1. A knife may only start its telegraph when its arrival at the turkey
//      is separated by ±1.0 s from every live obstacle's arrival.
//   2. The spawn director also refuses to spawn a regular obstacle whose
//      arrival would land within ±1.0 s of a live (telegraphing/falling)
//      knife — otherwise a spawn during the telegraph would recreate the
//      same trap from the other side. This is the second half of the
//      contract; without it the knife-side check alone is not sufficient.
//   3. Knife cooldown 9 s early (<500 m) / 10 s late; telegraph 0.8 s with
//      a big "!" (44 px), a stronger ground shadow and a visible blade
//      silhouette descending during the telegraph.
window.GD3 = window.GD3 || {};
(function (GD3) {
  'use strict';

  var CFG = GD3.CFG;
  var GROUND_Y = GD3.GROUND_Y;
  var KN = CFG.knife;
  var KNIFE_TOP = GROUND_Y - GD3.OBSTACLES.knife.h; // 596, landed knife top

  // Sound is a nicety: never let a missing or stubbed AudioSys break the sim.
  function sfx(name) {
    var A = GD3.AudioSys;
    if (A && typeof A[name] === 'function') {
      try { A[name](); } catch (e) { /* sound never breaks the game */ }
    }
  }

  function createWorld(seed) {
    var rng = GD3.makeRng(seed);
    return {
      seed: seed >>> 0,
      rng: rng,
      elapsed: 0,
      distance: 0,
      speed: CFG.baseSpeed,
      player: {
        x: CFG.player.x, y: GROUND_Y - CFG.player.h,
        w: CFG.player.w, h: CFG.player.h,
        vy: 0, grounded: true, jumpsUsed: 0,
        sliding: false, slideT: 0, squashT: 0,
      },
      hearts: CFG.heartsMax,
      score: 0,
      comboCount: 0,
      comboT: 0,
      farmer: 0,
      timeSinceHit: 99,
      invulnT: 0,
      shield: false,
      slowT: 0,
      obstacles: [],
      pickups: [],
      knives: [],
      particles: [],
      stageIndex: 0,
      bannerT: 0,
      bannerText: '',
      breatherT: 0,
      graceT: CFG.graceS,
      jumpBufT: 0,
      coyoteT: 0,
      over: false,
      escaped: false,
      death: null,
      grade: null,
      hitsTaken: 0,
      spawnLog: [],
      nextGapS: 0,
      lastSpawnType: null,
      knifeT: KN.firstDelayS,
      _jumpDown: false, // previous tick's input.jump level (edge detection)
      _jumpReleasedDown: false, // previous tick's input.jumpReleased level
      shake: 0,
      stats: { spawned: 0, knivesSpawned: 0, knivesSkipped: 0, pickups: 0 },
    };
  }

  // Seconds for a knife to fall from its telegraph hover point to the ground.
  function knifeFallSeconds() {
    var dist = KNIFE_TOP - KN.fallStartY;
    return Math.sqrt((2 * dist) / KN.fallG);
  }

  // Time from now until a live knife reaches the turkey's front edge.
  function knifeArrivalFromNow(w, k) {
    var speed = w.speed;
    var untilLand;
    if (k.state === 'telegraph') {
      untilLand = k.t + knifeFallSeconds();
    } else {
      // Falling: solve y + vy*t + g/2 t^2 = KNIFE_TOP.
      var a = 0.5 * KN.fallG;
      var b = k.vy;
      var c = k.y - KNIFE_TOP;
      var disc = b * b - 4 * a * c;
      untilLand = disc <= 0 ? 0 : (-b + Math.sqrt(disc)) / (2 * a);
      if (untilLand < 0) untilLand = 0;
    }
    return untilLand + (KN.targetX - CFG.turkeyFrontX) / speed;
  }

  function logSpawn(w, type, verdict) {
    w.spawnLog.push({
      type: type,
      d: +w.distance.toFixed(1),
      t: +w.elapsed.toFixed(2),
      verdict: verdict,
    });
    if (w.spawnLog.length > 1000) w.spawnLog.shift();
  }

  // --- knives ---------------------------------------------------------------

  function tryKnife(w) {
    var cd = w.distance < KN.lateDistanceM ? KN.cooldownEarlyS : KN.cooldownLateS;
    w.knifeT = cd; // reset as if it had fired, whatever happens below
    if (w.graceT > 0 || w.breatherT > 0 || w.distance >= CFG.homeStretchM || w.over) {
      logSpawn(w, 'knife', 'skip-grace');
      return;
    }
    if (w.rng() >= KN.chance) {
      w.stats.knivesSkipped++;
      logSpawn(w, 'knife', 'skip-chance');
      return;
    }
    var speed = w.speed;
    // Landing zone must be clear of other obstacles (±160 px) — evaluated
    // where the obstacles WILL BE when the knife lands, not where they are
    // now: an obstacle sitting in the zone at telegraph start has already
    // moved ~520 px past it by landing time, so judging by current
    // positions double-counts the same hazard the arrival check below
    // already covers, and nearly eliminates knives altogether.
    var tLand = KN.telegraphS + knifeFallSeconds();
    for (var i = 0; i < w.obstacles.length; i++) {
      var ob = w.obstacles[i];
      var xAtLand = ob.x - (speed + GD3.extraSpeed(ob.type)) * tLand;
      if (xAtLand + ob.w > KN.targetX - KN.zoneHalfPx && xAtLand < KN.targetX + KN.zoneHalfPx) {
        w.stats.knivesSkipped++;
        logSpawn(w, 'knife', 'skip-zone');
        return;
      }
    }
    // Arrival separation: ±1.0 s from every live obstacle's arrival.
    var kArr = tLand + (KN.targetX - CFG.turkeyFrontX) / speed;
    for (var j = 0; j < w.obstacles.length; j++) {
      var o = w.obstacles[j];
      if (o.x + o.w < CFG.turkeyFrontX) continue; // already passed
      var oArr = (o.x - CFG.turkeyFrontX) / (speed + GD3.extraSpeed(o.type));
      if (Math.abs(oArr - kArr) < KN.arrivalSepS) {
        w.stats.knivesSkipped++;
        logSpawn(w, 'knife', 'skip-arrival');
        return;
      }
    }
    for (var k = 0; k < w.knives.length; k++) {
      if (Math.abs(knifeArrivalFromNow(w, w.knives[k]) - kArr) < KN.arrivalSepS) {
        w.stats.knivesSkipped++;
        logSpawn(w, 'knife', 'skip-arrival');
        return;
      }
    }
    w.knives.push({
      type: 'knife', state: 'telegraph', t: KN.telegraphS,
      targetX: KN.targetX, x: KN.targetX, y: -GD3.OBSTACLES.knife.h, vy: 0,
    });
    w.stats.knivesSpawned++;
    logSpawn(w, 'knife', 'ok');
  }

  // Would a new obstacle of `type` spawning now arrive within ±1.0 s of a
  // live knife? If so the spawn waits — the knife owns its arrival window.
  function knifeBlocksSpawn(w, type) {
    if (w.knives.length === 0) return false;
    var speed = w.speed;
    var oArr = (CFG.spawnX - CFG.turkeyFrontX) / (speed + GD3.extraSpeed(type));
    for (var i = 0; i < w.knives.length; i++) {
      if (Math.abs(knifeArrivalFromNow(w, w.knives[i]) - oArr) < KN.arrivalSepS) return true;
    }
    return false;
  }

  // --- spawning -------------------------------------------------------------

  function rightmostX(w) {
    var m = -Infinity;
    for (var i = 0; i < w.obstacles.length; i++) {
      if (w.obstacles[i].x > m) m = w.obstacles[i].x;
    }
    return m === -Infinity ? null : m;
  }

  function maybeSpawn(w) {
    if (w.breatherT > 0 || w.distance >= CFG.homeStretchM) return;
    var right = rightmostX(w);
    var needPx = w.nextGapS * w.speed;
    if (right !== null && CFG.spawnX - right < needPx) return;
    var table = w.graceT > 0 ? GD3.GRACE_TABLE : GD3.SPAWN_TABLES[w.stageIndex];
    var type = GD3.pick(w.rng, table);
    if (knifeBlocksSpawn(w, type)) return; // wait for the knife window
    var def = GD3.OBSTACLES[type];
    w.obstacles.push({
      type: type, x: CFG.spawnX, y: GROUND_Y - def.h,
      w: def.w, h: def.h, action: def.action, passed: false, causedHit: false,
    });
    // Gap for the NEXT spawn: stage base + jitter, plus the extra the
    // obstacle just spawned earns (dog / clothesline / oven).
    var base = CFG.gapS[w.stageIndex];
    var extra = CFG.extraGap[type] || 0;
    w.nextGapS = base * (1 + w.rng() * CFG.gapJitter) + extra;
    w.lastSpawnType = type;
    w.stats.spawned++;
    logSpawn(w, type, 'ok');
    maybePickup(w, w.obstacles[w.obstacles.length - 1]);
  }

  function maybePickup(w, ob) {
    if (w.rng() >= CFG.pickupChance) return;
    var kind;
    var r = w.rng();
    if (w.graceT > 0) {
      kind = 'corn';
    } else if (r < 0.08) {
      kind = 'gravy';
    } else if (r < 0.15) {
      kind = w.distance >= 300 ? 'feather' : 'pie';
    } else if (r < 0.20) {
      kind = w.distance >= 400 ? 'heart' : 'corn';
    } else if (r < 0.38) {
      kind = 'pie';
    } else {
      kind = 'corn';
    }
    w.pickups.push({
      kind: kind,
      x: ob.x + 140 + w.rng() * 180,
      y: kind === 'pie' ? GROUND_Y - 170 : GROUND_Y - 16,
      bob: w.rng() * Math.PI * 2,
    });
    w.stats.pickups++;
  }

  // --- player ---------------------------------------------------------------

  function groundJump(w) {
    var p = w.player;
    p.vy = CFG.jumpV;
    p.grounded = false;
    p.jumpsUsed = 1;
    p.coyoteT = 0;
    if (p.sliding) {
      p.sliding = false;
      p.slideT = 0;
      p.h = CFG.player.h;
      p.y = GROUND_Y - p.h;
    }
    sfx('playJump');
  }

  function doubleJump(w) {
    var p = w.player;
    p.vy = CFG.doubleV; // from CURRENT height, never reset y
    p.jumpsUsed = 2;
    sfx('playDouble');
  }

  function startSlide(w) {
    var p = w.player;
    if (!p.grounded || p.sliding) return;
    p.sliding = true;
    p.slideT = CFG.slideS;
    p.h = CFG.player.slideH;
    p.y = GROUND_Y - p.h;
  }

  function die(w, cause) {
    w.over = true;
    w.escaped = false;
    w.death = {
      type: cause,
      cause: cause,
      distance: +w.distance.toFixed(1),
      stage: GD3.stageName(w.distance),
    };
    sfx('playCaught');
  }

  function gradeFor(score, time) {
    if (score >= 14000 && time < 95) return 'S';
    if (score >= 12000) return 'A';
    if (score >= 10000) return 'B';
    return 'C';
  }

  function burst(w, x, y, n, colors) {
    for (var i = 0; i < n; i++) {
      w.particles.push({
        kind: 'dot',
        x: x, y: y,
        vx: (Math.random() - 0.5) * 360,
        vy: -Math.random() * 320 - 40,
        life: 0.5 + Math.random() * 0.5,
        t: 0,
        color: colors[(Math.random() * colors.length) | 0],
        size: 3 + Math.random() * 5,
      });
    }
  }

  // --- the step -------------------------------------------------------------

  function updateWorld(w, input, dt) {
    if (w.over) return;
    input = input || {};
    var p = w.player;

    w.elapsed += dt;
    w.speed = GD3.worldSpeed(w);

    // Timers.
    if (w.invulnT > 0) w.invulnT -= dt;
    if (w.slowT > 0) w.slowT -= dt;
    if (w.bannerT > 0) w.bannerT -= dt;
    if (w.breatherT > 0) w.breatherT -= dt;
    if (w.graceT > 0) w.graceT -= dt;
    if (w.comboT > 0) { w.comboT -= dt; if (w.comboT <= 0) w.comboCount = 0; }
    if (p.squashT > 0) p.squashT -= dt;
    if (w.shake > 0) w.shake = Math.max(0, w.shake - dt * 2.2);
    w.timeSinceHit += dt;
    if (p.coyoteT > 0) p.coyoteT -= dt;

    // Slide expiry restores the standing box.
    if (p.sliding) {
      p.slideT -= dt;
      if (p.slideT <= 0) {
        p.sliding = false;
        p.h = CFG.player.h;
        p.y = GROUND_Y - p.h;
      }
    }

    // Input edges. input.jump is a LEVEL (key held down), so a jump only
    // fires on its rising edge: a slow-reacting caller that repeats the
    // same decision for several ticks (the P5/P7 probe policies decide
    // every 6 ticks) must not burn the double jump on the tick right
    // after the ground jump. The buffer is set on the edge too.
    var jumpEdge = !!input.jump && !w._jumpDown;
    w._jumpDown = !!input.jump;
    if (jumpEdge) {
      w.jumpBufT = CFG.bufferS;
      if (!p.grounded && p.jumpsUsed === 1) {
        doubleJump(w);
        w.jumpBufT = 0;
      }
    }
    // The velocity cut is also an edge: a slow-reacting caller repeats
    // jumpReleased for several ticks, and cutting every tick would cripple
    // the hop to a ~70 px stump the turkey lands on top of the fence with.
    var releaseEdge = !!input.jumpReleased && !w._jumpReleasedDown;
    w._jumpReleasedDown = !!input.jumpReleased;
    if (releaseEdge && p.vy < 0) p.vy *= CFG.jumpCut;
    if (w.jumpBufT > 0) {
      w.jumpBufT -= dt;
      if ((p.grounded || w.coyoteT > 0) && w.jumpBufT > 0) {
        groundJump(w);
        w.jumpBufT = 0;
      }
    }
    if (input.slide) startSlide(w);

    // Vertical physics: heavier gravity falling than rising.
    p.vy += (p.vy < 0 ? CFG.gravRise : CFG.gravFall) * dt;
    p.y += p.vy * dt;
    if (p.y >= GROUND_Y - p.h) {
      if (!p.grounded) p.squashT = 0.12;
      p.y = GROUND_Y - p.h;
      p.vy = 0;
      p.grounded = true;
      p.jumpsUsed = 0;
      p.coyoteT = CFG.coyoteS;
    } else {
      p.grounded = false;
    }

    // Distance, stages, finish.
    w.distance += (w.speed * dt) / CFG.pxPerMeter;
    w.score += w.speed * dt * CFG.scorePerSecond;
    var ns = GD3.stageIndexFor(w.distance);
    if (ns > w.stageIndex) {
      w.stageIndex = ns;
      if (w.hearts < CFG.heartsMax) w.hearts++;
      w.bannerT = 2;
      w.bannerText = GD3.STAGES[ns].name.toUpperCase() + ' — STAGE CLEAR';
      w.breatherT = ns === 3 ? 3 : 2;
    }
    if (w.distance >= CFG.finishM) {
      w.over = true;
      w.escaped = true;
      w.grade = gradeFor(Math.floor(w.score), w.elapsed);
      for (var ci = 0; ci < 90; ci++) {
        w.particles.push({
          kind: 'confetti',
          x: 120 + Math.random() * 1040, y: -20 - Math.random() * 160,
          vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 160,
          life: 2.5 + Math.random(), t: 0,
          color: ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6'][(Math.random() * 5) | 0],
          size: 5 + Math.random() * 6, rot: Math.random() * Math.PI,
        });
      }
      sfx('playEscape');
      return;
    }

    // Knife timer, then the spawn director.
    w.knifeT -= dt;
    if (w.knifeT <= 0) tryKnife(w);
    maybeSpawn(w);

    // Knives: telegraph (blade silhouette descends), then a hard fall.
    for (var ki = w.knives.length - 1; ki >= 0; ki--) {
      var k = w.knives[ki];
      if (k.state === 'telegraph') {
        k.t -= dt;
        var prog = 1 - Math.max(0, k.t) / KN.telegraphS;
        k.y = -GD3.OBSTACLES.knife.h + prog * (KN.fallStartY + GD3.OBSTACLES.knife.h);
        if (k.t <= 0) {
          k.state = 'falling';
          k.vy = 0;
          k.y = KN.fallStartY;
        }
      } else {
        k.vy += KN.fallG * dt;
        k.y += k.vy * dt;
        if (k.y >= KNIFE_TOP) {
          w.knives.splice(ki, 1);
          w.obstacles.push({
            type: 'knife', x: k.targetX, y: KNIFE_TOP,
            w: GD3.OBSTACLES.knife.w, h: GD3.OBSTACLES.knife.h,
            action: 'jump', passed: false, causedHit: false,
          });
        }
      }
    }

    // Obstacles move, clear, leave.
    for (var oi = w.obstacles.length - 1; oi >= 0; oi--) {
      var ob = w.obstacles[oi];
      ob.x -= (w.speed + GD3.extraSpeed(ob.type)) * dt;
      if (!ob.passed && ob.x + ob.w < p.x) {
        ob.passed = true;
        if (!ob.causedHit) w.score += CFG.scorePerClear;
      }
      if (ob.x + ob.w < -60) w.obstacles.splice(oi, 1);
    }

    // Pickups drift in, get magnet-collected.
    var pcx = p.x + p.w / 2;
    var pcy = p.y + p.h / 2;
    for (var pi = w.pickups.length - 1; pi >= 0; pi--) {
      var pk = w.pickups[pi];
      pk.x -= w.speed * dt;
      pk.bob += dt * 4;
      if (pk.x < -40) { w.pickups.splice(pi, 1); continue; }
      if (Math.abs(pk.x - pcx) < 46 && Math.abs(pk.y + Math.sin(pk.bob) * 4 - pcy) < 52) {
        w.pickups.splice(pi, 1);
        if (pk.kind === 'gravy') {
          w.shield = true;
        } else if (pk.kind === 'feather') {
          w.slowT = CFG.slowS;
        } else if (pk.kind === 'heart') {
          if (w.hearts < CFG.heartsMax) w.hearts++;
        } else {
          if (w.comboT > 0) w.comboCount++;
          else w.comboCount = 1;
          w.comboT = 4;
          var mult = w.comboCount >= 6 ? 3 : w.comboCount >= 3 ? 2 : 1;
          w.score += (pk.kind === 'pie' ? 250 : 100) * mult;
        }
        sfx('playPickup');
      }
    }

    // Collisions — forgiving boxes: player 82% w / 90% h, obstacle 82%.
    if (w.invulnT <= 0) {
      var px = p.x + p.w * 0.09, pw = p.w * 0.82;
      var py = p.y + p.h * 0.05, ph = p.h * 0.90;
      for (var ci2 = 0; ci2 < w.obstacles.length; ci2++) {
        var o2 = w.obstacles[ci2];
        var ox = o2.x + o2.w * 0.09, ow = o2.w * 0.82;
        var oy = o2.y + o2.h * 0.09, oh = o2.h * 0.82;
        if (px + pw <= ox || px >= ox + ow || py + ph <= oy || py >= oy + oh) continue;
        if (o2.action === 'slide' && p.sliding) continue; // slides under it
        o2.causedHit = true;
        if (w.shield) {
          w.shield = false;
          w.invulnT = CFG.invulnS;
          w.shake = 0.6;
          sfx('playShield');
        } else {
          w.hearts--;
          w.hitsTaken++;
          w.farmer = Math.min(100, w.farmer + CFG.farmerHit);
          w.comboCount = 0;
          w.comboT = 0;
          w.invulnT = CFG.invulnS;
          w.timeSinceHit = 0;
          w.shake = 1;
          burst(w, pcx, pcy, 14, ['#e74c3c', '#f39c12', '#fff']);
          sfx('playHit');
          if (w.hearts <= 0) {
            die(w, o2.type);
            return;
          }
        }
        break; // one hit per tick
      }
    }

    // Farmer: retreats after 1.5 s clean, catches at 100%.
    if (w.timeSinceHit > CFG.farmerCleanS && w.farmer > 0) {
      w.farmer = Math.max(0, w.farmer - CFG.farmerRetreat * dt);
    }
    if (w.farmer >= 100) {
      die(w, 'farmer');
      return;
    }

    // Particles (visual only).
    for (var qi = w.particles.length - 1; qi >= 0; qi--) {
      var pt = w.particles[qi];
      pt.t += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'confetti') pt.rot += dt * 3;
      if (pt.t >= pt.life) w.particles.splice(qi, 1);
    }
  }

  // --- the reactive autopilot (fairness probe + live autoplay) ---------------
  // Nearest obstacle ahead; slide if action=slide and front ≤230 and
  // grounded; jump if action=jump and front ≤150 (oven 190, pumpkin 170,
  // dog 160) and grounded; double jump if airborne, 1 jump used, vy > −100,
  // front <130.
  function autopilotAction(w) {
    if (!w || w.over) return null;
    var p = w.player;
    var best = null;
    var bestFront = 1e9;
    for (var i = 0; i < w.obstacles.length; i++) {
      var ob = w.obstacles[i];
      var front = ob.x - (p.x + p.w * 0.5);
      if (ob.x + ob.w < p.x - 10) continue;
      if (front < bestFront) { bestFront = front; best = ob; }
    }
    if (!best) return null;
    var front2 = bestFront;
    if (best.action === 'slide') {
      if (p.grounded && front2 <= 230 && front2 > -30) return 'slide';
      return null;
    }
    var trigger = 150;
    if (best.type === 'oven') trigger = 190;
    else if (best.type === 'pumpkin') trigger = 170;
    else if (best.type === 'dog') trigger = 160;
    if (p.grounded && front2 <= trigger && front2 > -30) return 'jump';
    if (!p.grounded && p.jumpsUsed === 1 && p.vy > -100 && front2 < 130 && front2 > -20) return 'jump';
    return null;
  }

  GD3.createWorld = createWorld;
  GD3.updateWorld = updateWorld;
  GD3.autopilotAction = autopilotAction;
  GD3.knifeFallSeconds = knifeFallSeconds;
  GD3.knifeArrivalFromNow = knifeArrivalFromNow;
  GD3.gradeFor = gradeFor;
})(window.GD3);
