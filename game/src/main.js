// Boot: parse ?shot= & ?seed=, create the game, expose the debug hooks.
// Shot mode renders one staged still and sets window.__shotReady so the
// screenshot client knows the frame is ready.

(function () {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 1) || 1;
  const shot = params.get('shot') || null;

  const canvas = document.getElementById('game');
  GD3.Input.attach();
  const game = GD3.createGame(canvas, { seed, shot });

  // Debug API closes over `game`, so getWorld() always returns the CURRENT
  // world (a restart replaces it) instead of a stale first-run object.
  window.__debug = {
    getWorld() { return game.world; },
    getScreen() { return game.screen; },
    autopilotAction(w) { return GD3.autopilotAction(w || game.world); },
    getDeath() { return game.world.death; },
    getSpawnLog() { return game.world.spawnLog; },
  };
  window.render_game_to_text = function () { return game.renderText(); };
  window.advanceTime = function (ms) { game.advanceTime(ms); };

  if (shot) {
    const screen = game.screen === 'shot' ? (game.shotKind === 'start' ? 'title' : 'play') : game.screen;
    GD3.render(game.ctx, game.world, screen, game.ui);
    window.__shotReady = true;
  } else {
    game.lastT = performance.now();
    requestAnimationFrame(game.frame);
  }
})();
