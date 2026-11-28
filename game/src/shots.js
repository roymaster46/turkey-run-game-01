// Gobble Dash 5 — staged stills for screenshots. `?shot=` stages one
// deterministic scene and the page signals `window.__shotReady` when it is
// rendered: start = title, play = mid-run Barn, kitchen = knife telegraph
// with a dog and an oven, end = ESCAPED with confetti, mobile = mid-run in a
// portrait viewport. The staging advances a seeded world with the same
// autopilot the fairness probe uses, so a still is reproducible.
(function () {
  var GD3 = window.GD3 || (window.GD3 = {});

  function shotSpec() {
    var q = new URLSearchParams(window.location.search);
    var name = q.get('shot');
    if (!name) return null;
    var seed = parseInt(q.get('seed') || '1', 10);
    if (!seed || seed < 0) seed = 1;
    return { name: name, seed: seed };
  }

  function advanceWithAutopilot(w, autopilot, maxTicks, until) {
    var dt = 1 / 60;
    for (var tick = 0; tick < maxTicks && !w.over; tick++) {
      if (until && until(w)) break;
      var input = { jump: false, slide: false, pause: false, mute: false, restart: false, jumpHeld: false, jumpReleased: false };
      var a = autopilot(w);
      if (a === 'jump') { input.jump = true; input.jumpHeld = true; }
      else if (a === 'slide') { input.slide = true; }
      GD3.updateWorld(w, input, dt);
      if (a === 'jump') input.jumpReleased = true;
    }
    return w;
  }

  function stageShot(w, autopilot, spec) {
    var dt = 1 / 60;
    if (spec.name === 'start') {
      return { screen: 'title', world: w };
    }
    if (spec.name === 'play' || spec.name === 'mobile') {
      advanceWithAutopilot(w, autopilot, 60 * 30, function (ww) { return ww.distance >= 320; });
      return { screen: 'play', world: w };
    }
    if (spec.name === 'kitchen') {
      w.distance = 520; w.stageIndex = 2; w.speed = GD3.worldSpeed(w);
      w.breatherT = 999;
      w.obstacles.push({ type: 'oven', x: 900, y: GD3.GROUND_Y - 96, w: 80, h: 96, action: 'jump', passed: false, hit: false });
      w.obstacles.push({ type: 'dog', x: 1150, y: GD3.GROUND_Y - 46, w: 70, h: 46, action: 'jump', passed: false, hit: false });
      w.knives.push({ x: 880, y: 10, vy: 0, state: 'telegraph', t: 0.4, targetX: 880 });
      for (var i = 0; i < 3; i++) GD3.updateWorld(w, { jump: false, slide: false, pause: false, mute: false, restart: false, jumpHeld: false, jumpReleased: false }, dt);
      return { screen: 'play', world: w };
    }
    if (spec.name === 'end') {
      advanceWithAutopilot(w, autopilot, 60 * 130, function (ww) { return ww.over && ww.escaped; });
      if (!w.over) {
        w.distance = 999;
        advanceWithAutopilot(w, autopilot, 60 * 10, function (ww) { return ww.over; });
      }
      return { screen: 'over', world: w };
    }
    return { screen: 'title', world: w };
  }

  GD3.shotSpec = shotSpec;
  GD3.stageShot = stageShot;
})();
