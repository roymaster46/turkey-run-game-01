// Gobble Dash 3 — The Great Turkey Escape (turkey-run-game-01 v3).
// Fresh full rewrite for v3. One lever cluster only: late-stage fairness
// (Kitchen 500-750m + Night Forest 750-1000m), everything else kept from the
// v2 design that won round 2. Vanilla canvas, no libraries, no network.
//
// Classic scripts share one global namespace object (GD3) in load order:
// config -> random -> audio -> input -> fairness -> world -> render ->
// shots -> game -> main.

const GD3 = {};

GD3.W = 1280;
GD3.H = 800;
GD3.GROUND_Y = 660;
GD3.PX_PER_METER = 34;

// ---------------------------------------------------------------- tuning
// All tuning lives here so a retune is a one-line change (prototype-fast).
GD3.CFG = {
  title: 'Gobble Dash 3 — The Great Turkey Escape',
  finishMeters: 1000,
  homeStretchMeters: 50,

  // Player physics (platformer skill: coyote + buffer in ticks, variable jump).
  player: {
    x: 260,
    w: 62,
    h: 56,
    slideH: 32,
    jumpV: -1000,
    doubleJumpV: -860,
    gravityUp: 2600,
    gravityDown: 4600,
    jumpCut: 0.88, // release cut: a TAP hops ~149px / ~0.60s airtime, so the
    // turkey lands PAST a 70px obstacle triggered at 150px even at ~470px/s
    // (0.80 gave ~219px travel vs ~220px needed — right at the edge, and
    // seed 4 died on exactly those marginal tap landings). Held jumps
    // unchanged; next obstacle is >=600px away, so no overshoot risk.
    // every low obstacle (fence 52px, hay 44px, pumpkin 56px, knife 64px)
    // AND to stay above fence height long enough that a jump triggered
    // ~150px out lands past the obstacle (a 0.7 cut gave a 94px hop whose
    // high window ended before the turkey crossed the fence — the v3
    // autopilot died on the first fences). Hold still gives the full
    // 192px jump; the oven (96px) needs a held jump or the double jump.
    coyoteMs: 120,
    bufferMs: 150,
    invulnMs: 1200,
    slideMs: 600,
  },

  // Run speed (px/s) grows with distance, capped; slow-mo multiplies it.
  speed: { base: 400, perMeter: 0.14, max: 540, slowFactor: 0.55, slowMs: 3000 },

  // Hearts / farmer. v3: farmer +8%/hit (was 12%), retreat -6%/s (was -4.5%).
  hearts: { start: 3, max: 3 },
  farmer: { perHit: 8, retreatPerSec: 6, catchAt: 100 },

  // v3 fairness (the lever): reaction-time gaps per stage, in SECONDS.
  // v2 used 0.95-1.05s late-stage and the autopilot died there 3/10.
  // v3 demands >=1.15s everywhere late, wider in the two killer stages.
  gapSec: { farmyard: 1.35, barn: 1.28, kitchen: 1.32, night: 1.38 },
  gapJitter: 0.35, // extra random gap, fraction of the base gap
  opposingActionSec: 1.2, // never jump<->slide within this travel time
  afterDogExtraSec: 0.25, // extra gap after a dog (no back-to-back jumps)
  afterLineExtraSec: 0.2, // extra gap after a clothesline
  afterOvenExtraSec: 0.15,
  graceSec: 12, // first 12s: fences + corn only

  // Knife: cooldown longer late (was 6s flat), telegraph wider (was 0.6s).
  knife: { cooldownEarlySec: 6, cooldownLateSec: 8, telegraphSec: 0.8, targetAheadPx: 620, clearPx: 160 },

  // Stage-clear breather: 2s normally, 3s at the Kitchen -> Night boundary.
  breatherSec: 2,
  breatherNightSec: 3,

  // Pickups.
  pickup: {
    corn: 100,
    pie: 250,
    comboWindowSec: 4,
    chancePerGap: 0.55,
    gravyChance: 0.08,
    featherChance: 0.07,
    featherAfterM: 300,
    heartChance: 0.05,
    heartAfterM: 400,
  },

  stages: [
    { name: 'Farmyard', from: 0, to: 250, sky: ['#ffe9b8', '#ffd27a'], ground: '#7fae4c', hill: '#6a9a3e' },
    { name: 'Barn', from: 250, to: 500, sky: ['#f7c98d', '#e8a35c'], ground: '#a97b46', hill: '#8a5f33' },
    { name: 'Kitchen', from: 500, to: 750, sky: ['#f7d9a0', '#eeb96a'], ground: '#c98f4e', hill: '#a96f35' },
    { name: 'Night Forest', from: 750, to: 1000, sky: ['#101a33', '#1c2f52'], ground: '#2c4632', hill: '#1d3323' },
  ],

  // Obstacles: w/h in px, action the player must take, stages they appear in.
  // hitW/h shrink the visual box (forgiving hitboxes, physics-tuning).
  obstacles: {
    fence: { w: 46, h: 52, action: 'jump', stages: [0, 1, 2, 3], hit: 0.85 },
    hay: { w: 70, h: 44, action: 'jump', stages: [0, 1, 2, 3], hit: 0.85 },
    puddle: { w: 90, h: 18, action: 'jump', stages: [0, 1], hit: 0.8 },
    oven: { w: 80, h: 96, action: 'jump', stages: [2], hit: 0.85 },
    pumpkin: { w: 56, h: 56, action: 'jump', stages: [2, 3], hit: 0.85, approachPxS: 70 },
    knife: { w: 26, h: 64, action: 'jump', stages: [0, 1, 2, 3], hit: 0.8 },
    dog: { w: 70, h: 46, action: 'jump', stages: [2, 3], hit: 0.8, approachPxS: 40 },
    clothesline: { w: 100, h: 40, action: 'slide', stages: [3], hit: 0.85 },
  },

  // Spawn weights per stage (which obstacles the director may pick).
  spawnTable: [
    ['fence', 'fence', 'hay', 'puddle'],
    ['fence', 'hay', 'hay', 'puddle', 'fence'],
    ['fence', 'hay', 'oven', 'pumpkin', 'dog'],
    ['fence', 'hay', 'pumpkin', 'dog', 'clothesline', 'oven'],
  ],
};

// Stage index for a distance, and the stage object.
GD3.stageAt = function (meters) {
  const stages = GD3.CFG.stages;
  for (let i = 0; i < stages.length; i++) {
    if (meters < stages[i].to) return i;
  }
  return stages.length - 1;
};

GD3.stageName = function (meters) {
  return GD3.CFG.stages[GD3.stageAt(meters)].name;
};
