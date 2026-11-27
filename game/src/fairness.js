// The fairness guard: every spawn decision passes through here, so the game
// can never deal the player an impossible hand. Rules, enforced in code:
//   - at least ~0.95 s of reaction time between obstacles at current speed
//   - never two opposite actions (jump vs slide) within 1.2 s
//   - a knife never falls on top of another obstacle, at most one per 6 s
//   - the first 12 seconds only fences and corn — no knives, dogs or ovens
import { FAIRNESS, OBSTACLES, STAGES } from './config.js';

export function createSpawnGuard(random) {
  let lastSpawnAt = -100;
  let lastAction = null;
  let lastActionAt = -100;
  let lastKnifeAt = -100;

  function allowedKinds(stage, elapsed) {
    if (elapsed < FAIRNESS.graceSeconds) return ['fence'];
    return STAGES[stage].obstacles;
  }

  // The next gap, in seconds of travel time, before the next obstacle may appear.
  function nextGapSeconds(stage, speed) {
    const base = stage >= 3 ? FAIRNESS.minGapSecondsLate : FAIRNESS.minGapSeconds;
    return base + random.range(0, 0.55);
  }

  function actionOf(kind) {
    return OBSTACLES[kind].action;
  }

  // Pick a kind that keeps the opposite-action rule. Returns null to wait.
  function pickKind(stage, elapsed, now, obstacles) {
    const kinds = allowedKinds(stage, elapsed);
    const shuffled = [...kinds].sort(() => random.next() - 0.5);
    for (const kind of shuffled) {
      const action = actionOf(kind);
      if (lastAction && action !== lastAction && now - lastActionAt < FAIRNESS.oppositeActionSeconds) {
        continue;
      }
      if (kind === 'knife') {
        if (now - lastKnifeAt < FAIRNESS.knifeCooldownSeconds) continue;
        if (obstacles.some((o) => Math.abs(o.x - 1400) < 260)) continue;
      }
      return kind;
    }
    return null;
  }

  return {
    // Called every step with the distance (px) since the last spawn. Returns a
    // kind to spawn now, or null to keep waiting.
    maybeSpawn(stage, elapsed, now, obstacles, distanceSinceSpawnPx, speed) {
      const gapPx = nextGapSeconds(stage, speed) * speed;
      if (distanceSinceSpawnPx < gapPx) return null;
      const kind = pickKind(stage, elapsed, now, obstacles);
      if (kind === null) return null;
      lastSpawnAt = now;
      lastAction = actionOf(kind);
      lastActionAt = now;
      if (kind === 'knife') lastKnifeAt = now;
      return kind;
    },
    noteSpawn() {
      lastSpawnAt = 0;
    },
    lastSpawnAt() {
      return lastSpawnAt;
    },
  };
}
