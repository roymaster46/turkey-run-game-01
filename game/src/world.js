// Gobble Dash 5 — the simulation. A deterministic side-scrolling runner:
// the turkey runs at a fixed x while the world scrolls left. Every number
// comes from GD3.CFG; every random choice comes from the world's seeded rng,
// so the same seed always plays back the same run. The renderer never touches
// this state except to read it; the fairness probe drives updateWorld directly.
(function () {
  var GD3 = window.GD3 || (window.GD3 = {});
  var CFG = GD3.CFG;

  function hitBox(x, y, w, h, shrinkW, shrinkH) {
    var ix = (1 - shrinkW) / 2, iy = (1 - shrinkH) / 2;
    return { x: x + w * ix, y: y + h * iy, w: w * shrinkW, h: h * shrinkH };
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function createWorld(seed) {
    var rng = GD3.makeRng(seed || 1);
    var p = CFG.player;
    return {
      seed: seed || 1, rng: rng,
      over: false, escaped: false, death: null, grade: null,
      distance: 0, elapsed: 0, speed: CFG.speed.base, score: 0,
      hearts: CFG.hearts, hitsTaken: 0, farmer: 0, lastHitT: -99,
      stageIndex: 0, bannerT: 0, bannerText: '',
      breatherT: 0, graceT: CFG.grace, slowmoT: 0, invulnT: 0,
      coyoteT: 0, bufferT: 0, slideCd: 0, trauma: 0,
      combo: 1, comboCount: 0, comboT: 0, shield: false,
      spawnT: 0, knifeCd: 4, pendingExtra: 0, prevJump: false, prevJumpReleased: false,
      cleared: 0, collected: 0, particles: [],
      player: {
        x: p.x, y: CFG.view.groundY - p.h, w: p.w, h: p.h,
        vy: 0, grounded: true, jumpsUsed: 0, sliding: false, slideT: 0
      },
      obstacles: [], knives: [], pickups: [], spawnLog: []
    };
  }

  // Rightmost point of the rightmost obstacle: the gap is measured from the
  // previous obstacle's right edge, so the clear space between two obstacles
  // is the full gap, not the gap minus one obstacle width.
  function rightmostX(w) {
    var mx = -1e9;
    for (var i = 0; i < w.obstacles.length; i++) {
      var rx = w.obstacles[i].x + w.obstacles[i].w;
      if (rx > mx) mx = rx;
    }
    return mx;
  }

  function stageGap(w) {
    var st = CFG.stages[w.stageIndex];
    var g = st.gap * (1 + w.rng.next() * CFG.gaps.jitter) + w.pendingExtra;
    w.pendingExtra = 0;
    return g;
  }

  function placePickup(w, beforeX) {
    if (!w.rng.chance(CFG.pickups.chance)) return;
    var r = w.rng.next();
    var kind = 'corn', y = CFG.view.groundY - 26;
    if (r < CFG.pickups.gravy) { kind = 'gravy'; y = CFG.view.groundY - 60; }
    else if (r < CFG.pickups.gravy + CFG.pickups.feather && w.distance > CFG.pickups.featherAfterM) { kind = 'feather'; y = CFG.view.groundY - 90; }
    else if (r < CFG.pickups.gravy + CFG.pickups.feather + CFG.pickups.heart && w.distance > CFG.pickups.heartAfterM) { kind = 'heart'; y = CFG.view.groundY - 60; }
    else if (r < 0.35) { kind = 'pie'; y = CFG.view.groundY - 190; }
    if (w.graceT > 0) { kind = 'corn'; y = CFG.view.groundY - 26; }
    w.pickups.push({ kind: kind, x: beforeX, y: y, w: 28, h: 28, taken: false });
  }

  function spawnObstacle(w) {
    var st = CFG.stages[w.stageIndex];
    var table = w.graceT > 0 ? ['fence'] : st.table;
    var type = table[Math.floor(w.rng.next() * table.length)];
    var def = CFG.obstacles[type];
    var gap = stageGap(w);
    var maxX = rightmostX(w);
    var x = maxX < -1e8 ? CFG.view.w + 120 : maxX + gap * w.speed;
    var ob = { type: type, x: x, y: CFG.view.groundY - def.h, w: def.w, h: def.h, action: def.action, passed: false, hit: false };
    w.obstacles.push(ob);
    w.spawnLog.push({ type: type, d: +w.distance.toFixed(1), t: +w.elapsed.toFixed(2) });
    if (type === 'dog') w.pendingExtra += CFG.gaps.afterDog;
    if (type === 'clothesline') w.pendingExtra += CFG.gaps.afterClothesline;
    if (type === 'oven') w.pendingExtra += CFG.gaps.afterOven;
    placePickup(w, x - 90 - w.rng.next() * 120);
    w.spawnT = gap;
  }

  function knifeArrivalOk(w) {
    var k = CFG.knife;
    var tLand = k.telegraph + k.fallTime;
    var knifeArr = tLand + (k.teleX - 322) / w.speed;
    for (var i = 0; i < w.obstacles.length; i++) {
      var ob = w.obstacles[i];
      if (ob.x + ob.w < 322) continue;
      var obArr = (ob.x - 322) / w.speed;
      if (Math.abs(knifeArr - obArr) < k.arrivalSep) return false;
    }
    for (var j = 0; j < w.obstacles.length; j++) {
      var o2 = w.obstacles[j];
      if (o2.x < k.teleX + k.clearZone && o2.x + o2.w > k.teleX - k.clearZone) return false;
    }
    return true;
  }

  function tryKnife(w) {
    var k = CFG.knife;
    w.knifeCd = w.distance < 500 ? k.cooldownEarly : k.cooldownLate;
    if (w.graceT > 0 || w.breatherT > 0 || w.distance > CFG.view.finishM - CFG.view.homeStretchM) return;
    if (!w.rng.chance(k.chance)) return;
    if (!knifeArrivalOk(w)) return;
    w.knives.push({ x: k.teleX, y: -40, vy: 0, state: 'telegraph', t: 0, targetX: k.teleX });
    GD3.AudioSys.warn();
  }

  function collectPickup(w, pk) {
    pk.taken = true;
    w.collected++;
    var mult = w.combo;
    if (pk.kind === 'corn') w.score += CFG.pickups.corn * mult;
    else if (pk.kind === 'pie') w.score += CFG.pickups.pie * mult;
    else if (pk.kind === 'gravy') { w.shield = true; GD3.AudioSys.shield(); }
    else if (pk.kind === 'feather') { w.slowmoT = CFG.speed.slowmoTime; GD3.AudioSys.shield(); }
    else if (pk.kind === 'heart') { w.hearts = Math.min(CFG.hearts, w.hearts + 1); GD3.AudioSys.pickup(3); }
    if (pk.kind === 'corn' || pk.kind === 'pie') {
      w.comboCount++;
      w.comboT = CFG.pickups.comboWindow;
      w.combo = w.comboCount >= CFG.pickups.combo3At ? 3 : (w.comboCount >= CFG.pickups.combo2At ? 2 : 1);
      GD3.AudioSys.pickup(w.combo);
    }
  }

  function burst(w, x, y, n, colors) {
    for (var i = 0; i < n; i++) {
      var a = w.rng.next() * Math.PI * 2, sp = 60 + w.rng.next() * 220;
      w.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
        life: 0.5 + w.rng.next() * 0.5, max: 1, size: 3 + w.rng.next() * 5,
        color: colors[Math.floor(w.rng.next() * colors.length)]
      });
    }
  }

  function hitObstacle(w, ob) {
    ob.hit = true;
    if (w.shield) {
      w.shield = false;
      w.invulnT = 0.6;
      GD3.AudioSys.shield();
      burst(w, w.player.x + 31, w.player.y + 28, 10, ['#7fd4ff', '#ffffff']);
      return;
    }
    w.hearts--;
    w.hitsTaken++;
    w.farmer = Math.min(100, w.farmer + CFG.farmer.hitGain);
    w.lastHitT = w.elapsed;
    w.invulnT = CFG.player.invuln;
    w.combo = 1; w.comboCount = 0; w.comboT = 0;
    w.trauma = 0.6;
    GD3.AudioSys.hit();
    burst(w, w.player.x + 31, w.player.y + 28, 14, ['#ff5a4e', '#ffb347', '#ffffff']);
    if (w.hearts <= 0) {
      w.over = true; w.escaped = false; w.death = ob.type;
      GD3.AudioSys.caught();
    } else if (w.farmer >= CFG.farmer.catchAt) {
      w.over = true; w.escaped = false; w.death = 'farmer';
      GD3.AudioSys.caught();
    }
  }

  function gradeFor(w) {
    var s = Math.floor(w.score);
    if (s >= CFG.score.gradeS && w.elapsed < CFG.score.gradeSTime) return 'S';
    if (s >= CFG.score.gradeA) return 'A';
    if (s >= CFG.score.gradeB) return 'B';
    return 'C';
  }

  function updateWorld(w, input, dt) {
    var p = CFG.player;
    var i;
    // Timers.
    w.elapsed += dt;
    if (w.slowmoT > 0) w.slowmoT -= dt;
    if (w.invulnT > 0) w.invulnT -= dt;
    if (w.comboT > 0) { w.comboT -= dt; if (w.comboT <= 0) { w.combo = 1; w.comboCount = 0; } }
    if (w.bannerT > 0) w.bannerT -= dt;
    if (w.trauma > 0) w.trauma = Math.max(0, w.trauma - dt * 1.4);
    if (w.slideCd > 0) w.slideCd -= dt;
    if (w.over) {
      updateParticles(w, dt);
      return;
    }
    if (w.graceT > 0) w.graceT -= dt;
    if (w.breatherT > 0) w.breatherT -= dt;
    if (w.elapsed - w.lastHitT > CFG.farmer.cleanDelay && w.farmer > 0) {
      w.farmer = Math.max(0, w.farmer - CFG.farmer.retreatPerS * dt);
    }
    // Speed, distance, score.
    w.speed = GD3.worldSpeed(w);
    w.distance += (w.speed * dt) / CFG.view.pxPerM;
    w.score += w.speed * dt * CFG.score.perSecond;
    // Stage changes.
    var si = GD3.stageIndex(w.distance);
    if (si !== w.stageIndex && w.distance < CFG.view.finishM) {
      w.stageIndex = si;
      w.hearts = Math.min(CFG.hearts, w.hearts + 1);
      w.bannerT = 2; w.bannerText = 'STAGE CLEAR — ' + CFG.stages[si].name.toUpperCase();
      w.breatherT = si === 3 ? CFG.breather.night : CFG.breather.normal;
      GD3.AudioSys.stage();
    }
    // Escape.
    if (w.distance >= CFG.view.finishM) {
      w.distance = CFG.view.finishM;
      w.over = true; w.escaped = true; w.death = null;
      w.grade = gradeFor(w);
      GD3.AudioSys.escape();
      burst(w, 640, 300, 80, ['#ffd23e', '#ff5a4e', '#7fd4ff', '#8dff6e', '#ff9de2']);
      updateParticles(w, dt);
      return;
    }
    var pl = w.player;
    // Slow-mo stretches the player's own motion too: the jump arc is timed
    // in the same slowed time as the world, so a jump still clears an
    // obstacle that now takes twice as long to arrive. Without this, a
    // distance-triggered jump would land right on the obstacle it meant to
    // clear. The frozen numbers (jumpV, gravity) do not change — only the
    // effective time step for the player's motion is scaled.
    var pdt = dt * (w.slowmoT > 0 ? CFG.speed.slowmo : 1);
    // Jump: a rising edge only. A held jump (the same press carried over
    // several ticks) fires once — it must never burn the double jump on the
    // tick after the ground jump. A release that arrives on the very tick a
    // jump starts does not cut it: the cut is for letting go mid-flight.
    var jumpedThisTick = false;
    var jumpPressed = input.jump && !w.prevJump;
    w.prevJump = input.jump;
    if (jumpPressed) {
      if (pl.sliding) { pl.sliding = false; pl.h = p.h; pl.y = CFG.view.groundY - p.h; }
      if (pl.grounded || w.coyoteT > 0) {
        pl.vy = p.jumpV; pl.grounded = false; pl.jumpsUsed = 1; w.coyoteT = 0; w.bufferT = 0;
        jumpedThisTick = true;
        GD3.AudioSys.jump();
      } else if (pl.jumpsUsed === 1) {
        pl.vy = p.doubleV; pl.jumpsUsed = 2;
        jumpedThisTick = true;
        GD3.AudioSys.doubleJump();
      } else {
        w.bufferT = p.buffer;
      }
    }
    // The cut fires once per release (rising edge of the release flag): a
    // held release must not cut the same jump again on every tick.
    if (input.jumpReleased && !w.prevJumpReleased && !jumpedThisTick && pl.vy < 0) pl.vy *= p.jumpCut;
    w.prevJumpReleased = input.jumpReleased;
    // Slide: a fixed-length action, triggered while grounded.
    if (input.slide && pl.grounded && !pl.sliding && w.slideCd <= 0) {
      pl.sliding = true; pl.slideT = p.slideTime; pl.h = p.slideH;
      pl.y = CFG.view.groundY - p.slideH;
      GD3.AudioSys.slide();
    }
    if (pl.sliding) {
      pl.slideT -= pdt;
      if (pl.slideT <= 0) {
        pl.sliding = false; pl.h = p.h; pl.y = CFG.view.groundY - p.h;
        w.slideCd = 0.1;
      }
    }
    // Vertical physics (semi-implicit Euler, fixed 1/60 steps).
    var wasGrounded = pl.grounded;
    if (!pl.grounded) {
      var g = pl.vy < 0 ? p.gravityUp : p.gravityDown;
      pl.vy += g * pdt;
      pl.y += pl.vy * pdt;
      if (pl.y + pl.h >= CFG.view.groundY) {
        pl.y = CFG.view.groundY - pl.h; pl.vy = 0; pl.grounded = true; pl.jumpsUsed = 0;
        if (w.bufferT > 0) {
          w.bufferT = 0;
          pl.vy = p.jumpV; pl.grounded = false; pl.jumpsUsed = 1;
          GD3.AudioSys.jump();
        } else {
          GD3.AudioSys.land();
        }
      }
      if (w.coyoteT > 0) w.coyoteT -= pdt;
    } else {
      w.coyoteT = p.coyote;
      if (w.bufferT > 0) {
        w.bufferT -= pdt;
        if (w.bufferT <= 0) w.bufferT = 0;
      }
    }
    if (wasGrounded && !pl.grounded) w.coyoteT = p.coyote;
    // Spawn director.
    if (w.breatherT <= 0 && w.distance < CFG.view.finishM - CFG.view.homeStretchM) {
      w.spawnT -= dt;
      if (w.spawnT <= 0) spawnObstacle(w);
      w.knifeCd -= dt;
      if (w.knifeCd <= 0) tryKnife(w);
    }
    // Scroll + update obstacles.
    var dx = w.speed * dt;
    for (i = w.obstacles.length - 1; i >= 0; i--) {
      var ob = w.obstacles[i];
      ob.x -= dx;
      if (ob.type === 'pumpkin') ob.x -= CFG.obstacles.pumpkin.roll * dt;
      if (ob.type === 'dog') ob.x -= CFG.obstacles.dog.chase * dt;
      if (ob.x + ob.w < -60) { w.obstacles.splice(i, 1); continue; }
      if (!ob.passed && ob.x + ob.w < pl.x) {
        ob.passed = true;
        if (!ob.hit) { w.score += CFG.score.clearBonus; w.cleared++; }
      }
    }
    // Knives: telegraph, fall, land as jump obstacles.
    for (i = w.knives.length - 1; i >= 0; i--) {
      var kn = w.knives[i];
      kn.t += dt;
      if (kn.state === 'telegraph') {
        kn.y = -40 + (kn.t / CFG.knife.telegraph) * 100;
        if (kn.t >= CFG.knife.telegraph) { kn.state = 'falling'; kn.vy = 0; }
      } else {
        kn.vy += 5300 * dt;
        kn.y += kn.vy * dt;
        if (kn.y >= CFG.view.groundY - CFG.obstacles.knife.h) {
          w.knives.splice(i, 1);
          w.obstacles.push({ type: 'knife', x: kn.targetX, y: CFG.view.groundY - CFG.obstacles.knife.h, w: CFG.obstacles.knife.w, h: CFG.obstacles.knife.h, action: 'jump', passed: false, hit: false });
        }
      }
    }
    // Pickups: scroll, magnet, collect.
    var pcx = pl.x + pl.w / 2, pcy = pl.y + pl.h / 2;
    for (i = w.pickups.length - 1; i >= 0; i--) {
      var pk = w.pickups[i];
      pk.x -= dx;
      if (pk.x + pk.w < -60) { w.pickups.splice(i, 1); continue; }
      var ddx = pcx - (pk.x + pk.w / 2), ddy = pcy - (pk.y + pk.h / 2);
      if (Math.abs(ddx) < 120 && Math.abs(ddy) < 120) {
        pk.x += Math.sign(ddx) * 400 * dt;
        pk.y += Math.sign(ddy) * 400 * dt;
      }
      var pb = hitBox(pl.x, pl.y, pl.w, pl.h, p.hitW, p.hitH);
      pb.x -= 6; pb.y -= 6; pb.w += 12; pb.h += 12;
      if (!pk.taken && overlaps(pb, { x: pk.x, y: pk.y, w: pk.w, h: pk.h })) collectPickup(w, pk);
      if (pk.taken) w.pickups.splice(i, 1);
    }
    // Collisions (forgiving boxes; clothesline only hits a standing turkey).
    if (w.invulnT <= 0) {
      var pb2 = hitBox(pl.x, pl.y, pl.w, pl.h, p.hitW, p.hitH);
      for (i = 0; i < w.obstacles.length; i++) {
        var o2 = w.obstacles[i];
        if (o2.hit) continue;
        if (o2.type === 'clothesline' && pl.sliding) continue;
        var def = CFG.obstacles[o2.type];
        var ob2 = hitBox(o2.x, o2.y, o2.w, o2.h, def.hit, 0.85);
        if (o2.type === 'clothesline' && pb2.y + pb2.h < o2.y + 8) continue;
        if (overlaps(pb2, ob2)) { hitObstacle(w, o2); break; }
      }
    }
    // Dust while running on the ground.
    if (pl.grounded && w.rng.chance(0.25)) {
      w.particles.push({
        x: pl.x + 8, y: CFG.view.groundY - 4, vx: -w.speed * 0.3, vy: -20 - w.rng.next() * 30,
        life: 0.4, max: 0.4, size: 2 + w.rng.next() * 3, color: '#d8c9a3'
      });
    }
    updateParticles(w, dt);
  }

  function updateParticles(w, dt) {
    for (var i = w.particles.length - 1; i >= 0; i--) {
      var pt = w.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { w.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
    }
  }

  GD3.createWorld = createWorld;
  GD3.updateWorld = updateWorld;
  GD3.gradeFor = gradeFor;
})();
