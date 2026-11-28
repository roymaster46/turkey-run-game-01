// Game: the fixed-timestep loop, screen flow (title -> play -> paused ->
// over), best score, UI state for the renderer, and the public hooks the
// test client and the openai-develop-web-game skill expect:
// window.render_game_to_text() and window.advanceTime(ms).

GD3.createGame = function (canvas, opts) {
  const ctx = canvas.getContext('2d');
  const seed = (opts && opts.seed) || 1;
  const shot = (opts && opts.shot) || null;

  const game = {
    canvas,
    ctx,
    screen: shot ? 'shot' : 'title',
    shotKind: shot, // 'start' | 'play' | 'kitchen' | 'end' — decides how a
    // frozen 'shot' still renders: 'start' as the title screen, the rest
    // as live gameplay (a title overlay over a 320m/610m scene is wrong).
    world: GD3.createWorld(seed),
    ui: { banner: '', bannerT: 0, blink: true, best: 0, grade: '' },
    lastStage: 0,
    acc: 0,
    lastT: 0,
    blinkT: 0,
    muted: false,
  };

  try {
    game.ui.best = Number(window.localStorage.getItem('gobble-dash-3-best') || 0) || 0;
  } catch (e) { game.ui.best = 0; }

  if (shot) GD3.applyShot(game.world, shot, seed);
  if (shot === 'end') game.screen = 'over';
  else if (shot) game.screen = 'shot';

  game.grade = function () {
    const s = game.world.score;
    const t = game.world.elapsed;
    if (s >= 14000 && t < 95) return 'S';
    if (s >= 12000) return 'A';
    if (s >= 10000) return 'B';
    return 'C';
  };

  game.startRun = function () {
    game.world = GD3.createWorld(seed);
    game.screen = 'play';
    game.lastStage = 0;
    game.ui.banner = '';
    game.ui.grade = '';
    GD3.AudioSys.unlock();
    GD3.AudioSys.gobble();
  };

  game.toTitle = function () {
    game.world = GD3.createWorld(seed);
    game.screen = 'title';
  };

  game.step = function (dt) {
    const input = GD3.Input.poll();
    if (input.mute) {
      game.muted = !game.muted;
      GD3.AudioSys.setMuted(game.muted);
    }
    if (game.screen === 'title') {
      if (input.jump || input.restart) game.startRun();
      GD3.AudioSys.music(dt);
      return;
    }
    if (game.screen === 'shot') {
      // Staged stills do not simulate; they just render.
      return;
    }
    if (game.screen === 'paused') {
      if (input.pause || input.jump) { game.screen = 'play'; GD3.AudioSys.click(); }
      else if (input.restart) game.startRun();
      return;
    }
    if (game.screen === 'over') {
      if (input.jump || input.restart) game.startRun();
      return;
    }
    // screen === 'play'
    if (input.pause) {
      game.screen = 'paused';
      GD3.AudioSys.click();
      return;
    }
    GD3.updateWorld(game.world, input, dt);
    GD3.AudioSys.music(dt);
    // Stage banner (2s) on every stage change.
    if (game.world.stageIndex !== game.lastStage) {
      game.lastStage = game.world.stageIndex;
      game.ui.banner = GD3.CFG.stages[game.world.stageIndex].name.toUpperCase();
      game.ui.bannerT = 2;
    }
    if (game.ui.bannerT > 0) {
      game.ui.bannerT -= dt;
      if (game.ui.bannerT <= 0) game.ui.banner = '';
    }
    if (game.world.over) {
      game.screen = 'over';
      game.ui.grade = game.world.escaped ? game.grade() : '';
      if (game.world.escaped) {
        GD3.AudioSys.fanfare();
        for (let i = 0; i < 80; i++) {
          game.world.particles.push({
            x: GD3.range(game.world.rng, 100, 1180),
            y: GD3.range(game.world.rng, -40, 200),
            vx: GD3.range(game.world.rng, -40, 40),
            vy: GD3.range(game.world.rng, 40, 160),
            life: GD3.range(game.world.rng, 1.5, 3),
            color: ['#ffd94d', '#e84a5f', '#7fae4c', '#7fb8ff'][i % 4],
            size: GD3.range(game.world.rng, 4, 8),
          });
        }
      }
      const best = Math.floor(game.world.score);
      if (best > game.ui.best) {
        game.ui.best = best;
        try { window.localStorage.setItem('gobble-dash-3-best', String(best)); } catch (e) { /* ignore */ }
      }
    }
  };

  game.frame = function (t) {
    const dt = 1 / 60;
    game.acc += Math.min(0.1, (t - game.lastT) / 1000 || dt);
    game.lastT = t;
    while (game.acc >= dt) {
      game.step(dt);
      game.acc -= dt;
    }
    game.blinkT += dt;
    game.ui.blink = Math.floor(game.blinkT * 1.4) % 2 === 0;
    const screen = game.screen === 'shot' ? (game.shotKind === 'start' ? 'title' : 'play') : game.screen;
    GD3.render(game.ctx, game.world, screen, game.ui);
    requestAnimationFrame(game.frame);
  };

  game.advanceTime = function (ms) {
    const steps = Math.max(1, Math.round(ms / (1000 / 60)));
    for (let i = 0; i < steps; i++) game.step(1 / 60);
    const screen = game.screen === 'shot' ? (game.shotKind === 'start' ? 'title' : 'play') : game.screen;
    GD3.render(game.ctx, game.world, screen, game.ui);
  };

  game.renderText = function () {
    const w = game.world;
    return JSON.stringify({
      mode: game.screen,
      player: { x: Math.round(w.player.x), y: Math.round(w.player.y), hearts: w.hearts },
      distance: Math.floor(w.distance),
      score: Math.floor(w.score),
      farmer: Math.round(w.farmer),
      stage: GD3.stageName(w.distance),
      obstacles: w.obstacles.slice(0, 6).map((o) => ({ type: o.type, x: Math.round(o.x), action: o.action })),
      over: w.over,
      escaped: w.escaped,
    });
  };

  return game;
};
