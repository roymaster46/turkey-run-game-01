// Boot: ?shot=start|play|kitchen|end&seed=N stages one deterministic scene
// and sets window.__shotReady for a screenshot; otherwise the game runs live.
// ?seed=N fixes the run's pattern for replays and tests.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createGame, readBest } from './game.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');

if (shot) {
  // Staged scene: no loop, no input, two identical paints, then ready.
  const renderer = createRenderer(canvas);
  const { state, screen } = stageShot(shot, seed);
  const best = Math.max(readBest(), Math.floor(state.score));
  renderer.draw(state, screen, best, false);
  renderer.draw(state, screen, best, false);
  window.__shotReady = true;
  window.__debug = { getWorld: () => state, getScreen: () => screen };
} else {
  const audio = createAudio();
  const input = createInput(canvas, () => audio.unlock());
  createGame(canvas, input, audio, createRandom(seed));
}

export { BEST_KEY };
