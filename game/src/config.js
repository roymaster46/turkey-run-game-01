// Gobble Dash 4 — all tuning constants in one place.
// Numbers are the design (see V4-SPEC §3); the world, render and input
// modules read them from here and nowhere else.
window.GD3 = window.GD3 || {};
(function (GD3) {
  'use strict';

  var GROUND_Y = 660;

  var CFG = {
    groundY: GROUND_Y,
    pxPerMeter: 34,
    finishM: 1000,
    homeStretchM: 950,
    graceS: 12,
    spawnX: 1300,

    player: { x: 260, w: 62, h: 56, slideH: 32 },
    // Turkey front edge (x + w) — the reference the knife contract uses.
    turkeyFrontX: 322,

    jumpV: -1000,
    doubleV: -860,
    gravRise: 2600,
    gravFall: 4600,
    jumpCut: 0.88,
    coyoteS: 0.12,
    bufferS: 0.15,
    invulnS: 1.2,
    // Slide must outlast a 100 px clothesline at Night speed: from the
    // bot's slide trigger (front 230 px) the line needs ~0.67 s to clear
    // the turkey (361 px at 505–540 px/s); 0.6 s stood the turkey up
    // 0.07 s early, straight into the line's trailing edge (seed 4,
    // 944.9 m — forensics). 0.75 s clears it with margin at every speed.
    slideS: 0.75,

    baseSpeed: 400,
    speedPerM: 0.14,
    speedMax: 540,
    slowFactor: 0.55,
    slowS: 3,

    heartsMax: 3,
    farmerHit: 8,
    farmerRetreat: 6,
    farmerCleanS: 1.5,

    // Minimum travel-time gap between spawns, per stage (seconds).
    gapS: [1.35, 1.28, 1.32, 1.38],
    gapJitter: 0.35,
    // Extra gap after a demanding obstacle (seconds).
    extraGap: { dog: 0.25, clothesline: 0.2, oven: 0.15 },

    // v4 knife fairness (see V4-SPEC §2).
    knife: {
      telegraphS: 0.8,
      targetX: 880,
      fallG: 4200,
      fallStartY: 340,
      cooldownEarlyS: 9,
      cooldownLateS: 10,
      lateDistanceM: 500,
      chance: 0.5,
      arrivalSepS: 1.0,
      zoneHalfPx: 160,
      firstDelayS: 12,
    },

    pickupChance: 0.55,
    scorePerSecond: 0.28,
    scorePerClear: 15,
  };

  var STAGES = [
    { name: 'Farmyard', skyTop: '#ffe9b8', skyBot: '#ffd27a', ground: '#7fae4c', hill: '#6a9a3e', night: false },
    { name: 'Barn', skyTop: '#f7c98d', skyBot: '#e8a35c', ground: '#a97b46', hill: '#8a5f33', night: false },
    { name: 'Kitchen', skyTop: '#f7d9a0', skyBot: '#eeb96a', ground: '#c98f4e', hill: '#a96f35', night: false },
    { name: 'Night Forest', skyTop: '#101a33', skyBot: '#1c2f52', ground: '#2c4632', hill: '#1d3323', night: true },
  ];

  // w/h in px, action the player must take, extra approach speed (px/s).
  var OBSTACLES = {
    fence: { w: 46, h: 52, action: 'jump', extra: 0 },
    hay: { w: 70, h: 44, action: 'jump', extra: 0 },
    puddle: { w: 90, h: 18, action: 'jump', extra: 0 },
    oven: { w: 80, h: 96, action: 'jump', extra: 0 },
    pumpkin: { w: 56, h: 56, action: 'jump', extra: 70 },
    dog: { w: 70, h: 46, action: 'jump', extra: 40 },
    knife: { w: 26, h: 64, action: 'jump', extra: 0 },
    clothesline: { w: 100, h: 40, action: 'slide', extra: 0 },
  };

  var SPAWN_TABLES = [
    ['fence', 'fence', 'hay', 'puddle'],
    ['fence', 'hay', 'hay', 'puddle', 'fence'],
    ['fence', 'hay', 'oven', 'pumpkin', 'dog'],
    ['fence', 'hay', 'pumpkin', 'dog', 'clothesline', 'oven'],
  ];
  var GRACE_TABLE = ['fence'];

  function stageIndexFor(distance) {
    if (distance < 250) return 0;
    if (distance < 500) return 1;
    if (distance < 750) return 2;
    return 3;
  }

  function stageName(distance) {
    return STAGES[stageIndexFor(distance)].name;
  }

  function worldSpeed(w) {
    var base = Math.min(CFG.speedMax, CFG.baseSpeed + CFG.speedPerM * w.distance);
    return w.slowT > 0 ? base * CFG.slowFactor : base;
  }

  function extraSpeed(type) {
    var def = OBSTACLES[type];
    return def ? def.extra : 0;
  }

  GD3.GROUND_Y = GROUND_Y;
  GD3.CFG = CFG;
  GD3.STAGES = STAGES;
  GD3.OBSTACLES = OBSTACLES;
  GD3.SPAWN_TABLES = SPAWN_TABLES;
  GD3.GRACE_TABLE = GRACE_TABLE;
  GD3.stageIndexFor = stageIndexFor;
  GD3.stageName = stageName;
  GD3.worldSpeed = worldSpeed;
  GD3.extraSpeed = extraSpeed;
})(window.GD3);
