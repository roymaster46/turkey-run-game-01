// The game loop and screen flow: title → play → paused / over.
// Fixed 1/60 s steps, sounds on events, best score in localStorage.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createWorld, EVENT_ESCAPED, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_STAGE, KIND_GRAVY, KIND_PIE } from './world.js';
import { ACTION_CONFIRM, ACTION_HIDE, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, ACTION_SLIDE } from './input.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_FRAME = 0.25;
const STAGE_NAMES = ['Farmyard', 'Barn', 'Kitchen'];

export function createGame(world, renderer, input, audio, announce) {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function readBest() {
    try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
    catch { return 0; }
  }
  function saveBest(value) {
    try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private mode: best lasts this visit only */ }
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.startMusic();
    announce(`Playing. ${LIVES} lives. Run to 1000 metres to escape.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.stopMusic();
    if (world.state.score > best) { best = Math.floor(world.state.score); saveBest(best); }
    if (world.state.outcome === 'escaped') { audio.fanfare(); announce(`Escaped! Score ${Math.floor(world.state.score)}.`); }
    else { audio.caught(); announce(`Caught. Score ${Math.floor(world.state.score)}. Best ${best}.`); }
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
      if (!muted && screen === SCREEN_PLAY) audio.startMusic();
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & (ACTION_CONFIRM | ACTION_JUMP)) startGame();
      return;
    }
    if (screen === SCREEN_PLAY && (actions & ACTION_PAUSE)) {
      screen = SCREEN_PAUSED; audio.stopMusic(); announce('Paused.');
    } else if (screen === SCREEN_PAUSED && (actions & (ACTION_PAUSE | ACTION_CONFIRM | ACTION_JUMP))) {
      screen = SCREEN_PLAY; audio.startMusic(); announce('Playing.');
    }
  }

  function stepOnce(frameActions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { jump: false, slide: false, hide: false });
      return;
    }
    const events = world.step(STEP, {
      jump: Boolean(frameActions & ACTION_JUMP),
      slide: Boolean(frameActions & ACTION_SLIDE) || input.slideHeld(),
      hide: Boolean(frameActions & ACTION_HIDE),
    });
    if (events & EVENT_PICKUP) {
      audio.cluck();
      const kind = world.state.lastPickup;
      announce(kind === KIND_PIE ? 'Pumpkin pie! Plus 250.' : kind === KIND_GRAVY ? 'Gravy shield! One free hit.' : 'Corn! Plus 100.');
    }
    if (events & EVENT_HIT) {
      audio.sting();
      announce(world.state.lives === 1 ? 'Hit! 1 life left — the farmer is close!' : `Hit! ${world.state.lives} lives left.`);
    }
    if (events & EVENT_STAGE) announce(`Stage: ${STAGE_NAMES[world.state.stage]}.`);
    if (events & EVENT_ESCAPED) announce('Escaped!');
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    let frameActions = input.takeActions();
    handleActions(frameActions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      let guard = 0;
      while (accumulator >= STEP && guard < 16 && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        stepOnce(frameActions);
        accumulator -= STEP;
        guard += 1;
        frameActions = 0; // one-shot input applies to the first step of the frame only
      }
      if (accumulator > STEP) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, time);
  }

  function start() {
    announce('GOBBLE DASH. Press Space or click to start.');
    requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED; audio.stopMusic(); announce('Paused.');
      }
    });
  }

  return { start, getScreen: () => screen, getBest: () => best };
}
