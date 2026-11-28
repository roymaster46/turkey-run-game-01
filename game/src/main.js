// Gobble Dash 4 — live game: screens, rAF loop, debug/test hooks.
// Screens: title -> play -> paused -> over. The simulation itself lives
// in world.js; this file only owns the frame loop and the hooks the
// harness, the judge's autoplay and the test scripts use.
window.GD3 = window.GD3 || {};
(function (GD3) {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(window.location.search);
  var seedParam = parseInt(params.get('seed') || '1', 10);
  var seed = Number.isFinite(seedParam) ? seedParam : 1;

  var state = {
    screen: 'title',
    world: GD3.createWorld(seed),
    best: 0,
    last: 0,
  };

  try {
    var saved = window.localStorage.getItem('gobble-dash-4-best');
    if (saved) state.best = parseInt(saved, 10) || 0;
  } catch (e) {
    state.best = 0;
  }

  function saveBest() {
    var s = Math.floor(state.world.score);
    if (s > state.best) {
      state.best = s;
      try {
        window.localStorage.setItem('gobble-dash-4-best', String(s));
      } catch (e) {
        // Best score is a nicety, never a failure.
      }
    }
  }

  function startRun() {
    state.world = GD3.createWorld(seed);
    state.screen = 'play';
    GD3.AudioSys.playClick();
  }

  function blankInput() {
    return {
      jump: false, slide: false, pause: false, mute: false,
      restart: false, jumpHeld: false, jumpReleased: false,
    };
  }

  function render() {
    GD3.render(ctx, state);
  }

  function frame(t) {
    var dt = Math.min(0.033, Math.max(0.001, (t - state.last) / 1000 || 0.016));
    state.last = t;
    var input = GD3.Input.poll();

    if (input.mute) GD3.AudioSys.toggleMute();

    if (state.screen === 'title') {
      state.world.elapsed += dt; // blink + clouds keep moving
      if (input.jump || input.restart) startRun();
    } else if (state.screen === 'play') {
      if (input.pause) {
        state.screen = 'paused';
      } else {
        GD3.updateWorld(state.world, input, dt);
        if (state.world.over) {
          state.screen = 'over';
          saveBest();
        }
      }
    } else if (state.screen === 'paused') {
      if (input.pause || input.jump) state.screen = 'play';
      else if (input.restart) startRun();
    } else if (state.screen === 'over') {
      if (input.restart || input.jump) startRun();
    }

    render();
    window.requestAnimationFrame(frame);
  }

  // --- deterministic step hook (tests / autoplay) ---------------------------
  window.advanceTime = function (ms) {
    var steps = Math.max(1, Math.round(ms / (1000 / 60)));
    for (var i = 0; i < steps; i++) {
      GD3.updateWorld(state.world, blankInput(), 1 / 60);
    }
    render();
  };

  // --- text state (the skill's play-without-visuals hook) -------------------
  window.render_game_to_text = function () {
    var w = state.world;
    return JSON.stringify({
      mode: state.screen,
      player: { x: w.player.x, y: Math.round(w.player.y), hearts: w.hearts },
      distance: +w.distance.toFixed(1),
      score: Math.floor(w.score),
      farmer: Math.round(w.farmer),
      stage: GD3.STAGES[w.stageIndex].name,
      obstacles: w.obstacles.slice(0, 6).map(function (o) {
        return { type: o.type, x: Math.round(o.x), y: Math.round(o.y), w: o.w, h: o.h, action: o.action };
      }),
      knives: w.knives.map(function (k) {
        return { state: k.state, t: +k.t.toFixed(2), x: k.x };
      }),
      over: w.over,
      escaped: w.escaped,
    });
  };

  // --- debug hooks (harness + judge autoplay) -------------------------------
  window.__debug = {
    getWorld: function () { return state.world; },
    getScreen: function () { return state.screen; },
    autopilotAction: function (w) { return GD3.autopilotAction(w); },
    getDeath: function () { return state.world.death; },
    getSpawnLog: function () { return state.world.spawnLog; },
  };

  GD3.game = state;

  // Boot: staged still (?shot=) renders once and freezes; otherwise the
  // live loop runs from the title screen.
  var shot = params.get('shot');
  GD3.Input.attach(canvas);
  if (shot) {
    var staged = GD3.buildShot(shot);
    state.screen = staged.screen;
    state.world = staged.world;
    render();
    window.__shotReady = true;
  } else {
    state.last = performance.now();
    window.requestAnimationFrame(frame);
  }
})(window.GD3);
