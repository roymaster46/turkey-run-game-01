// Gobble Dash 4 — staged stills for ?shot= (the repo screenshots).
// Each shot builds a frozen world at the right moment and renders it once;
// the page then sets window.__shotReady. No rAF loop runs in shot mode.
//   start   — title screen
//   play    — mid-run Barn (~320 m)
//   kitchen — Kitchen with a knife telegraph + dog + oven (~610 m)
//   end     — ESCAPED screen with confetti
window.GD3 = window.GD3 || {};
(function (GD3) {
  'use strict';

  var DT = 1 / 60;

  function blankInput() {
    return {
      jump: false, slide: false, pause: false, mute: false,
      restart: false, jumpHeld: false, jumpReleased: false,
    };
  }

  // Drive a world with the reactive autopilot until `until(w)` is true.
  function simulate(w, until) {
    var held = false;
    var releaseAt = -1;
    for (var tick = 0; tick < 60 * 220 && !w.over; tick++) {
      if (until(w)) break;
      var input = blankInput();
      var a = GD3.autopilotAction(w);
      if (a === 'jump' && !held) {
        input.jump = true;
        held = true;
        releaseAt = tick; // tap: release on the same tick
      } else if (a === 'slide') {
        input.slide = true;
      }
      if (held && tick >= releaseAt) {
        input.jumpReleased = true;
        held = false;
      }
      input.jumpHeld = held;
      GD3.updateWorld(w, input, DT);
    }
    return w;
  }

  function buildShot(kind) {
    var w;
    if (kind === 'start') {
      w = GD3.createWorld(1);
      return { screen: 'title', world: w };
    }
    if (kind === 'play') {
      w = GD3.createWorld(1);
      simulate(w, function (x) { return x.distance >= 320; });
      // Stage the scene so the still always shows the chase: a fence and
      // a hay bale ahead, a corn pickup in the gap before them.
      w.obstacles.length = 0;
      w.pickups.length = 0;
      w.knives.length = 0;
      w.distance = 320;
      w.stageIndex = 1;
      w.breatherT = 0;
      w.obstacles.push({
        type: 'fence', x: 980, y: GD3.GROUND_Y - 52,
        w: 46, h: 52, action: 'jump', passed: false, causedHit: false,
      });
      w.obstacles.push({
        type: 'hay', x: 1140, y: GD3.GROUND_Y - 44,
        w: 70, h: 44, action: 'jump', passed: false, causedHit: false,
      });
      w.pickups.push({ kind: 'corn', x: 700, y: GD3.GROUND_Y - 16, bob: 0 });
      return { screen: 'play', world: w };
    }
    if (kind === 'kitchen') {
      w = GD3.createWorld(1);
      simulate(w, function (x) { return x.distance >= 610; });
      // Stage the exact scene: oven + dog + a knife mid-telegraph.
      w.obstacles.length = 0;
      w.pickups.length = 0;
      w.knives.length = 0;
      w.distance = 610;
      w.stageIndex = 2;
      w.breatherT = 0;
      w.obstacles.push({
        type: 'oven', x: 1010, y: GD3.GROUND_Y - 96,
        w: 80, h: 96, action: 'jump', passed: false, causedHit: false,
      });
      w.obstacles.push({
        type: 'dog', x: 1170, y: GD3.GROUND_Y - 46,
        w: 70, h: 46, action: 'jump', passed: false, causedHit: false,
      });
      w.knives.push({
        type: 'knife', state: 'telegraph', t: 0.45,
        targetX: 880, x: 880,
        y: -64 + (1 - 0.45 / 0.8) * (340 + 64), vy: 0,
      });
      return { screen: 'play', world: w };
    }
    if (kind === 'end') {
      w = GD3.createWorld(1);
      simulate(w, function (x) { return x.over; });
      if (!w.escaped) {
        // Fallback: force an escaped ending rather than a caught one.
        w.over = true;
        w.escaped = true;
        w.grade = GD3.gradeFor(Math.floor(w.score), w.elapsed);
        w.distance = 1000;
      }
      // The still is frozen, so pull the confetti into the frame.
      for (var i = 0; i < w.particles.length; i++) {
        var pt = w.particles[i];
        if (pt.kind === 'confetti') {
          pt.x = 80 + ((i * 137) % 1120);
          pt.y = 40 + ((i * 89) % 460);
          pt.t = 0;
        }
      }
      return { screen: 'over', world: w };
    }
    w = GD3.createWorld(1);
    return { screen: 'title', world: w };
  }

  GD3.buildShot = buildShot;
})(window.GD3);
