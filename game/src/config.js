// Gobble Dash 5 — configuration. Every gameplay number lives here, in one
// place, so the simulation (world.js) reads frozen values and the renderer
// (render.js) reads the same stage palette. Nothing here changes at runtime.
(function () {
  var GD3 = window.GD3 || (window.GD3 = {});

  var CFG = {
    view: { w: 1280, h: 800, groundY: 660, pxPerM: 34, finishM: 1000, homeStretchM: 50 },
    player: {
      x: 260, w: 62, h: 56, slideH: 32, slideTime: 0.75,
      jumpV: -1000, doubleV: -860, gravityUp: 2600, gravityDown: 4600,
      jumpCut: 0.88, coyote: 0.12, buffer: 0.15, invuln: 1.2,
      hitW: 0.82, hitH: 0.90
    },
    speed: { base: 400, perM: 0.14, cap: 540, slowmo: 0.55, slowmoTime: 3 },
    hearts: 3,
    farmer: { hitGain: 8, retreatPerS: 6, catchAt: 100, cleanDelay: 1.5 },
    grace: 12,
    breather: { normal: 2, night: 3 },
    gaps: { jitter: 0.35, afterDog: 0.25, afterClothesline: 0.2, afterOven: 0.15, minActionSep: 1.2 },
    knife: {
      telegraph: 0.8, fallTime: 0.49, cooldownEarly: 9, cooldownLate: 10,
      chance: 0.5, targetOffset: 620, arrivalSep: 1.0, clearZone: 160,
      teleX: 880, warnW: 34
    },
    pickups: {
      chance: 0.55, corn: 100, pie: 250, gravy: 0.08, feather: 0.07,
      featherAfterM: 300, heart: 0.05, heartAfterM: 400,
      magnetX: 46, magnetY: 52, comboWindow: 4, combo2At: 3, combo3At: 6
    },
    score: { perSecond: 0.28, clearBonus: 15, gradeS: 14000, gradeSTime: 95, gradeA: 12000, gradeB: 10000 },
    obstacles: {
      fence:       { w: 46,  h: 52, action: 'jump',  hit: 0.82 },
      hay:         { w: 70,  h: 44, action: 'jump',  hit: 0.82 },
      puddle:      { w: 90,  h: 18, action: 'jump',  hit: 0.82 },
      oven:        { w: 80,  h: 96, action: 'jump',  hit: 0.82 },
      pumpkin:     { w: 56,  h: 56, action: 'jump',  hit: 0.82, roll: 70 },
      dog:         { w: 70,  h: 46, action: 'jump',  hit: 0.82, chase: 40 },
      clothesline: { w: 100, h: 40, action: 'slide', hit: 0.82 },
      knife:       { w: 26,  h: 64, action: 'jump',  hit: 0.82 }
    },
    stages: [
      { name: 'Farmyard', from: 0,   to: 250, gap: 1.35, skyTop: '#ffe9b8', skyBot: '#ffd27a', ground: '#7fae4c', hill: '#6a9a3e', table: ['fence', 'fence', 'hay', 'puddle'] },
      { name: 'Barn',     from: 250, to: 500, gap: 1.28, skyTop: '#f7c98d', skyBot: '#e8a35c', ground: '#a97b46', hill: '#8a5f33', table: ['fence', 'hay', 'hay', 'puddle', 'fence'] },
      { name: 'Kitchen',  from: 500, to: 750, gap: 1.32, skyTop: '#f7d9a0', skyBot: '#eeb96a', ground: '#c98f4e', hill: '#a96f35', table: ['fence', 'hay', 'oven', 'pumpkin', 'dog'] },
      { name: 'Night',    from: 750, to: 1000, gap: 1.38, skyTop: '#101a33', skyBot: '#1c2f52', ground: '#2c4632', hill: '#1d3323', table: ['fence', 'hay', 'pumpkin', 'dog', 'clothesline', 'oven'] }
    ]
  };

  GD3.CFG = CFG;
  GD3.WORLD_W = CFG.view.w;
  GD3.WORLD_H = CFG.view.h;
  GD3.GROUND_Y = CFG.view.groundY;
  GD3.FINISH_M = CFG.view.finishM;

  GD3.stageIndex = function (distance) {
    for (var i = 0; i < CFG.stages.length; i++) {
      if (distance < CFG.stages[i].to) return i;
    }
    return CFG.stages.length - 1;
  };

  GD3.stageName = function (distance) {
    return CFG.stages[GD3.stageIndex(distance)].name;
  };

  GD3.worldSpeed = function (w) {
    var s = CFG.speed.base + CFG.speed.perM * w.distance;
    if (s > CFG.speed.cap) s = CFG.speed.cap;
    if (w.slowmoT > 0) s *= CFG.speed.slowmo;
    return s;
  };
})();
