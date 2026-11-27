// The game loop and screen flow: title → play → paused / over, restart on
// Space. Fixed 1/60 s steps, a cap on catch-up after a slow frame, and one
// sound per world event. Best score lives in localStorage.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, onEvent, stepWorld, EVENT_BARK, EVENT_CAUGHT, EVENT_ESCAPED, EVENT_HEART, EVENT_HIT, EVENT_PICKUP, EVENT_SHIELD, EVENT_SLOWMO, EVENT_STAGE } from './world.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { ACTION_CONFIRM, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, ACTION_SLIDE } from './input.js';
import { autopilotAction } from './shots.js';

const MAX_FRAME = 0.25;

export function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

export function createGame(canvas, input, audio, random) {
  const renderer = createRenderer(canvas);
  const status = document.getElementById('status');
  let world = createWorld(random);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let isNewBest = false;
  let accumulator = 0;
  let lastTime = 0;

  function setStatus(text) {
    if (status) status.textContent = text;
  }

  function wireWorld(w) {
    onEvent(w, (type, data) => {
      if (type === EVENT_HIT) {
        audio.sting();
        setStatus(`Ouch! ${w.hearts} ${w.hearts === 1 ? 'life' : 'lives'} left. The farmer is closer.`);
      } else if (type === EVENT_PICKUP) {
        audio.cluck();
      } else if (type === EVENT_SHIELD) {
        audio.chime();
        setStatus('Gravy shield blocked the hit!');
      } else if (type === EVENT_SLOWMO) {
        audio.chime();
        setStatus('Golden feather! Everything slows down for 3 seconds.');
      } else if (type === EVENT_HEART) {
        audio.heartJingle();
        setStatus(`Heart! ${w.hearts} lives.`);
      } else if (type === EVENT_STAGE) {
        audio.stageClear();
        setStatus(`Stage clear: ${data.name}. One heart back, take a breath.`);
      } else if (type === EVENT_BARK) {
        audio.bark();
      } else if (type === EVENT_ESCAPED) {
        audio.fanfare();
        finishRun(true);
      } else if (type === EVENT_CAUGHT) {
        audio.caught();
        finishRun(false);
      }
    });
  }

  function finishRun(escaped) {
    screen = SCREEN_OVER;
    const score = Math.floor(world.score);
    if (score > best) {
      best = score;
      isNewBest = true;
      saveBest(best);
    }
    setStatus(escaped
      ? `Escaped! Score ${score}. Best ${best}. Press Space to run again.`
      : `Caught. Score ${score}. Best ${best}. Press Space to run again.`);
    audio.stopMusic();
  }

  function startRun() {
    world = createWorld(random);
    wireWorld(world);
    screen = SCREEN_PLAY;
    isNewBest = false;
    accumulator = 0;
    setStatus('Running! Space to jump twice, Down to slide. Outrun the farmer!');
    audio.unlock();
    audio.startMusic();
  }

  wireWorld(world);
  setStatus('Gobble Dash 2: the great turkey escape. Press Space to run.');

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - lastTime) / 1000 || 0);
    lastTime = now;
    const actions = input.drain();
    for (const action of actions) {
      if (action === ACTION_MUTE) {
        audio.setMuted(!audio.isMuted());
        continue;
      }
      if (screen === SCREEN_TITLE) {
        if (action === ACTION_CONFIRM || action === ACTION_JUMP) startRun();
        continue;
      }
      if (screen === SCREEN_OVER) {
        if (action === ACTION_CONFIRM || action === ACTION_JUMP) startRun();
        continue;
      }
      if (action === ACTION_PAUSE) {
        if (screen === SCREEN_PLAY) {
          screen = SCREEN_PAUSED;
          setStatus('Paused. Press P to keep running.');
        } else if (screen === SCREEN_PAUSED) {
          screen = SCREEN_PLAY;
          setStatus('Running!');
        }
        continue;
      }
      if (screen === SCREEN_PAUSED) continue;
    }

    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      let guard = 0;
      while (accumulator >= STEP && guard < 8) {
        const stepActions = guard === 0 ? actions.filter((a) => a === ACTION_JUMP || a === ACTION_SLIDE) : [];
        stepWorld(world, stepActions, input.isSlideHeld(), STEP);
        accumulator -= STEP;
        guard += 1;
        if (world.over) break;
      }
      if (guard >= 8) accumulator = 0;
      if (world.over && screen === SCREEN_PLAY) finishRun(world.escaped);
    }

    renderer.draw(world, screen, best, isNewBest);
    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame((now) => {
    lastTime = now;
    window.requestAnimationFrame(frame);
  });

  // A read-only handle for the fairness test and the screenshot stager: the
  // live world plus the same autopilot the staged scenes use. It changes
  // nothing; it only lets a test see what the turkey sees.
  window.__debug = {
    getWorld() { return world; },
    getScreen() { return screen; },
    autopilotAction,
    startRun,
  };

  return { startRun, getScreen: () => screen };
}
