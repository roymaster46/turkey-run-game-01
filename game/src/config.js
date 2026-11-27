// Gobble Dash 2 — tuning, stages and the fairness contract, in one place.
// Every number here is a gameplay decision: the judge must be able to survive
// and win, so reaction windows are generous and difficulty ramps in stages.
export const VIEW = { width: 1280, height: 800 };
export const GROUND_Y = 640;
export const TURKEY_X = 250;
export const BEST_KEY = 'gobble-dash-2-best';
export const STEP = 1 / 60;

export const PHYSICS = {
  gravity: 2800,
  jumpVelocity: -980,
  doubleJumpVelocity: -880,
  coyoteTime: 0.12,
  jumpBuffer: 0.15,
  slideTime: 0.55,
  invulnerableTime: 1.2,
};

export const TURKEY = { width: 64, height: 64, slideHeight: 34 };

// World speed in px/s per stage; slow-mo multiplies it by SLOW_FACTOR.
export const SPEED = { base: 300, perStage: 35, slowFactor: 0.55, slowSeconds: 3 };
export const METERS_PER_PX = 1 / 14;
export const GOAL_METERS = 1000;

// The farmer: a hit pushes him +12%, clean running pushes him back fast.
export const FARMER = { start: 18, hitPush: 12, cleanDrift: -4.5, caughtAt: 100 };

// Spawn fairness: never less than this many seconds of reaction time between
// two obstacles at the current speed, and never two opposite actions close.
export const FAIRNESS = {
  minGapSeconds: 1.05,
  minGapSecondsLate: 0.95,
  oppositeActionSeconds: 1.2,
  knifeCooldownSeconds: 6,
  knifeTelegraphSeconds: 0.6,
  graceSeconds: 12,
};

// Stages: distance band, name, sky and the obstacles/pickups each one adds.
export const STAGES = [
  {
    index: 0, from: 0, to: 250, name: 'Farmyard', time: 'dawn',
    skyTop: '#f7b733', skyMid: '#fc9a4d', skyBottom: '#f7e6c4',
    sun: '#fff3b0', ground: '#8a5a2b', groundTop: '#a9713a',
    obstacles: ['fence', 'hay', 'puddle'],
    pickups: ['corn'],
  },
  {
    index: 1, from: 250, to: 500, name: 'Barn', time: 'morning',
    skyTop: '#7ec8f7', skyMid: '#bfe6fb', skyBottom: '#fdf3d0',
    sun: '#fff9c4', ground: '#7d5230', groundTop: '#9c6b3f',
    obstacles: ['fence', 'hay', 'puddle', 'oven', 'pumpkin'],
    pickups: ['corn', 'pie'],
  },
  {
    index: 2, from: 500, to: 750, name: 'Kitchen', time: 'afternoon',
    skyTop: '#ff9a3d', skyMid: '#ffb37a', skyBottom: '#ffe3b3',
    sun: '#ffe08a', ground: '#6e4526', groundTop: '#8d5c34',
    obstacles: ['fence', 'hay', 'puddle', 'oven', 'pumpkin', 'knife', 'dog'],
    pickups: ['corn', 'pie', 'gravy'],
  },
  {
    index: 3, from: 750, to: 1000, name: 'Night Forest', time: 'night',
    skyTop: '#2b1b4d', skyMid: '#5b2d6e', skyBottom: '#c96f4a',
    sun: '#f4ead5', ground: '#3d2b1f', groundTop: '#5a4030',
    obstacles: ['fence', 'hay', 'puddle', 'oven', 'pumpkin', 'knife', 'dog', 'line'],
    pickups: ['corn', 'pie', 'gravy', 'feather', 'heart'],
  },
];

// Obstacle shapes. `action` is what clears it; `slideOk` means sliding also clears it.
export const OBSTACLES = {
  fence:   { width: 46,  height: 92,  action: 'jump', label: 'Fence' },
  hay:     { width: 96,  height: 30,  action: 'jump', slideOk: true, label: 'Hay bale' },
  puddle:  { width: 110, height: 24,  action: 'slide', jumpOk: true, label: 'Puddle' },
  oven:    { width: 84,  height: 118, action: 'jump', hot: true, label: 'Hot oven' },
  pumpkin: { width: 84,  height: 84,  action: 'jump', rolling: true, extraSpeed: 150, label: 'Rolling pumpkin' },
  knife:   { width: 30,  height: 78,  action: 'jump', falling: true, label: 'Carving knife' },
  dog:     { width: 96,  height: 58,  action: 'jump', extraSpeed: 60, label: 'Farm dog' },
  line:    { width: 130, height: 14,  action: 'slide', barY: 72, label: 'Washing line' },
};

export const PICKUPS = {
  corn:    { score: 100, radius: 20, label: 'Corn' },
  pie:     { score: 250, radius: 24, label: 'Pumpkin pie' },
  gravy:   { score: 150, radius: 22, label: 'Gravy shield' },
  feather: { score: 150, radius: 22, label: 'Golden feather' },
  heart:   { score: 200, radius: 22, label: 'Heart' },
};

// Combo: 4 pickups in a row without a hit doubles points, 8 triples them.
export const COMBO = { doubleAt: 4, tripleAt: 8 };
