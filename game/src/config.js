// Every tuning number and colour for GOBBLE DASH in one place.
// Logical playfield 1280x720; the renderer scales it to the window.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** Fixed simulation step: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const TURKEY = { x: 250, width: 86, height: 78, slideHeight: 44, jumpVelocity: -880, gravity: 2600 };

export const LIVES = 3;
export const ESCAPE_DISTANCE = 1000; // metres to the Forest of Freedom
export const STAGES = [
  { name: 'FARMYARD', until: 350, sky: '#f7b267', skyTop: '#ffd98a', ground: '#8a5a2b', hill: '#c98a3d' },
  { name: 'BARN', until: 700, sky: '#e8905a', skyTop: '#f2a65e', ground: '#7a4a22', hill: '#a8662e' },
  { name: 'KITCHEN', until: 1000, sky: '#d97b4f', skyTop: '#e89a6b', ground: '#6b3f1d', hill: '#8f5426' },
];

export const SPEED = { base: 340, perMetre: 0.22, max: 640 };
export const SPAWN = { firstGap: 420, minGap: 300, maxGap: 620, gapShrinkPerStage: 46 };

export const SCORE = { metre: 1, corn: 100, pie: 250, dodge: 5 };

export const PALETTE = {
  text: '#fff7e8', muted: '#ffe1b0', panel: 'rgba(43,26,14,0.82)',
  accent: '#ffb703', danger: '#e63946', farmer: '#3d5a80', farmerSkin: '#f2c094',
  turkeyBody: '#8a5230', turkeyDark: '#6b3d20', tail: ['#c1440e', '#e07b39', '#f2a65e', '#ffd166'],
  wattle: '#e63946', beak: '#ffb703', corn: '#f2c94c', pie: '#d2691e', gravy: '#7b2fbe',
  knifeBlade: '#dfe6ee', knifeHandle: '#5a2d0c', oven: '#4a4a52', fire: '#ff7b00',
  hay: '#e9c46a', fence: '#7a4a26', puddle: '#4a90d9',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'gobble-dash.best';
