// Gobble Dash 5 — the game controller. Owns the screen state machine
// (title → play → paused → over), the fixed-timestep loop, the canvas sizing
// and the debug hooks the fairness probe and the judge's autoplay use. The
// simulation itself lives in world.js; this file only drives it.
(function () {
  var GD3 = window.GD3 || (window.GD3 = {});

  var canvas = null, ctx = null;
  var world = null;
  var screen = 'title';
  var best = 0;
  var seed = 1;
  var dpr = 1;
  var cssW = 1280, cssH = 800;
  var acc = 0, lastT = 0;

  try { best = parseInt(window.localStorage.getItem('gobble-dash-5-best') || '0', 10) || 0; } catch (e) { best = 0; }
  function saveBest() {
    if (world && Math.floor(world.score) > best) {
      best = Math.floor(world.score);
      try { window.localStorage.setItem('gobble-dash-5-best', String(best)); } catch (e) { /* private mode */ }
    }
  }

  // The reactive bot: nearest obstacle ahead decides. Slide for a clothesline
  // inside 230 px, jump for the rest at its trigger distance, double jump
  // when airborne with one jump left and the obstacle is close.
  function autopilotAction(w) {
    if (!w || w.over) return null;
    var p = w.player;
    var bestOb = null, bestFront = 1e9;
    for (var i = 0; i < w.obstacles.length; i++) {
      var ob = w.obstacles[i];
      var front = ob.x - (p.x + p.w * 0.5);
      if (ob.x + ob.w < p.x - 10) continue;
      if (front < bestFront) { bestFront = front; bestOb = ob; }
    }
    if (!bestOb) return null;
    var front = bestFront;
    if (bestOb.action === 'slide') {
      if (p.grounded && front <= 230 && front > -30) return 'slide';
      return null;
    }
    var trigger = 150;
    if (bestOb.type === 'oven') trigger = 190;
    else if (bestOb.type === 'pumpkin') trigger = 170;
    else if (bestOb.type === 'dog') trigger = 160;
    if (p.grounded && front <= trigger && front > -30) return 'jump';
    if (!p.grounded && p.jumpsUsed === 1 && p.vy > -100 && front < 130 && front > -20) return 'jump';
    return null;
  }

  function newRun() {
    var q = new URLSearchParams(window.location.search);
    var s = parseInt(q.get('seed') || '', 10);
    seed = (s && s > 0) ? s : ((Date.now() % 2147483646) + 1);
    world = GD3.createWorld(seed);
    GD3.Input.reset();
    screen = 'play';
  }

  function sizeCanvas() {
    if (!canvas) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cssW = canvas.clientWidth || 1280;
    cssH = canvas.clientHeight || 800;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }

  function render() {
    if (!ctx || !world) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var view = GD3.computeView(cssW, cssH, world.player.x);
    GD3.renderFrame(ctx, world, { screen: screen, best: best, touch: GD3.Input.isTouch }, view);
  }

  function frame(t) {
    requestAnimationFrame(frame);
    var dtMs = lastT ? t - lastT : 16;
    lastT = t;
    if (dtMs > 100) dtMs = 100;
    var input = GD3.Input.poll();
    if (input.mute) GD3.AudioSys.toggleMute();
    if (screen === 'title') {
      if (input.jump || input.restart) { GD3.AudioSys.ensure(); newRun(); }
      render();
      return;
    }
    if (screen === 'paused') {
      if (input.pause || input.jump) { screen = 'play'; }
      else if (input.restart) { newRun(); }
      render();
      return;
    }
    if (screen === 'over') {
      if (input.restart || input.jump) { newRun(); }
      if (world) GD3.updateWorld(world, { jump: false, slide: false, pause: false, mute: false, restart: false, jumpHeld: false, jumpReleased: false }, 1 / 60);
      render();
      return;
    }
    // play
    if (input.pause) { screen = 'paused'; render(); return; }
    acc += dtMs / 1000;
    var steps = 0;
    var first = true;
    while (acc >= 1 / 60 && steps < 5) {
      var stepInput = first ? input : { jump: false, slide: input.slide, pause: false, mute: false, restart: false, jumpHeld: input.jumpHeld, jumpReleased: false };
      GD3.updateWorld(world, stepInput, 1 / 60);
      acc -= 1 / 60;
      steps++;
      first = false;
    }
    if (steps === 5) acc = 0;
    if (world.over) { saveBest(); screen = 'over'; }
    render();
  }

  function advanceTime(ms) {
    if (!world) return;
    var steps = Math.round(ms / (1000 / 60));
    for (var i = 0; i < steps; i++) {
      GD3.updateWorld(world, { jump: false, slide: false, pause: false, mute: false, restart: false, jumpHeld: false, jumpReleased: false }, 1 / 60);
    }
    render();
  }

  function renderGameToText() {
    if (!world) return '{}';
    return JSON.stringify({
      mode: screen,
      player: { x: Math.round(world.player.x), y: Math.round(world.player.y), hearts: world.hearts },
      distance: +world.distance.toFixed(1),
      score: Math.floor(world.score),
      farmer: Math.round(world.farmer),
      stage: GD3.stageName(world.distance),
      obstacles: world.obstacles.slice(0, 6).map(function (o) { return { type: o.type, x: Math.round(o.x), action: o.action }; }),
      over: world.over,
      escaped: world.escaped
    });
  }

  function boot() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    GD3.Input.bind(canvas);
    sizeCanvas();
    window.addEventListener('resize', sizeCanvas);
    var q = new URLSearchParams(window.location.search);
    var s = parseInt(q.get('seed') || '1', 10);
    seed = (s && s > 0) ? s : 1;
    world = GD3.createWorld(seed);
    window.__debug = {
      getWorld: function () { return world; },
      getScreen: function () { return screen; },
      autopilotAction: autopilotAction,
      getDeath: function () { return world ? world.death : null; },
      getSpawnLog: function () { return world ? world.spawnLog : []; }
    };
    window.render_game_to_text = renderGameToText;
    window.advanceTime = advanceTime;
    var spec = GD3.shotSpec();
    if (spec) {
      var staged = GD3.stageShot(world, autopilotAction, spec);
      world = staged.world;
      screen = staged.screen;
      render();
      window.__shotReady = true;
      return;
    }
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
