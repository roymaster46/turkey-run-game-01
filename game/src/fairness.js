// Spawn guard — the fairness contract, enforced as data, not hope.
// Every spawn decision goes through here. v3 changes (the lever):
//   - late-stage reaction gaps raised to >=1.32s (v2: 0.95-1.05s, where the
//     autopilot died 3/10);
//   - knife cooldown 8s late (was 6s), telegraph 0.8s, landing zone must be
//     clear of other obstacles;
//   - dogs get an extra gap after them; clotheslines an extra gap after them;
//   - no jump<->slide pair within 1.2s of travel time.
// Nothing here reads the player position to cheat: gaps are measured in
// seconds of travel at the CURRENT world speed, so they hold at any speed.

GD3.Fairness = (function () {
  const CFG = GD3.CFG;

  // Minimum travel-time gap (seconds) before the next obstacle may spawn,
  // for the stage the game is in. Jitter is applied by the director.
  function gapSecFor(stageIndex, lastType) {
    const keys = ['farmyard', 'barn', 'kitchen', 'night'];
    let g = CFG.gapSec[keys[stageIndex]] || 1.3;
    if (lastType === 'dog') g += CFG.afterDogExtraSec;
    if (lastType === 'clothesline') g += CFG.afterLineExtraSec;
    if (lastType === 'oven') g += CFG.afterOvenExtraSec;
    return g;
  }

  // Pixel gap that gapSec means right now (speed changes with distance).
  function gapPxFor(stageIndex, lastType, speedPxS) {
    return gapSecFor(stageIndex, lastType) * speedPxS;
  }

  // Opposing-action rule: a jump obstacle and a slide obstacle must never
  // demand opposite actions within opposingActionSec of travel. It is
  // enforced by spacing, not by a second check: every spawn gap (gapSecFor)
  // is >= 1.28s of travel, which is longer than opposingActionSec (1.2s),
  // so two opposite demands can never land closer than that. The director
  // proves it by construction; this note is the contract, not dead code.

  // The director asks: may `type` spawn at x, given the live obstacle list?
  // Returns '' when allowed, else a reason string (the director logs it).
  function checkSpawn(world, type, x) {
    const def = CFG.obstacles[type];
    if (!def) return 'unknown-type';
    const stage = GD3.stageAt(world.distance);
    if (def.stages.indexOf(stage) < 0) return 'wrong-stage';
    if (world.elapsed < CFG.graceSec && type !== 'fence') return 'grace-period';

    // Knife rules: cooldown + a clear landing zone.
    if (type === 'knife') {
      if (world.elapsed < world.knifeReadyAt) return 'knife-cooldown';
      for (const ob of world.obstacles) {
        if (Math.abs(ob.x - x) < CFG.knife.clearPx) return 'knife-zone-busy';
      }
    }
    // No obstacle may spawn on top of another one.
    for (const ob of world.obstacles) {
      if (Math.abs(ob.x - x) < (ob.w + def.w) * 0.5 + 40) return 'too-close';
    }
    // After a dog, no immediate second jump demand (dog chases while you land).
    if (world.lastSpawnType === 'dog' && def.action === 'jump') {
      const dog = world.obstacles[world.obstacles.length - 1];
      if (dog && dog.type === 'dog' && x - dog.x < CFG.afterDogExtraSec * world.speed + dog.w) {
        return 'after-dog';
      }
    }
    return '';
  }

  // Knife fire control: may a knife START falling now?
  function knifeAllowed(world) {
    if (world.elapsed < world.knifeReadyAt) return false;
    const targetX = GD3.CFG.player.x + CFG.knife.targetAheadPx;
    for (const ob of world.obstacles) {
      if (Math.abs(ob.x - targetX) < CFG.knife.clearPx) return false;
    }
    return true;
  }

  function knifeCooldownSec(stageIndex) {
    return stageIndex >= 2 ? CFG.knife.cooldownLateSec : CFG.knife.cooldownEarlySec;
  }

  return { gapSecFor, gapPxFor, checkSpawn, knifeAllowed, knifeCooldownSec };
})();
