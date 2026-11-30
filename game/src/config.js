// WHITEOUT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** One full day: 45 s of daylight, 30 s of night. Survive 7 days to win. */
export const DAY = { daySeconds: 45, nightSeconds: 30, daysToWin: 7 };

export const PLAYER = {
  radius: 16,
  speed: 205,
  gatherRange: 118,
  attackRange: 132,
  attackArc: 1.15, // radians either side of the facing direction
  attackDamage: 34,
  attackCooldown: 0.45,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
};

/** Drains per second. Hunger falls all the time; warmth falls at night and in a blizzard. */
export const DRAIN = {
  hunger: 0.55,
  warmthDay: 0,
  warmthNight: 1.15,
  warmthBlizzard: 2.4,
  healthStarving: 2.0,
  healthFreezing: 3.0,
  healthRegen: 1.1, // while fed, warm and sheltering
};

export const EAT = { hunger: 26, health: 4 }; // one berry

export const NODE = {
  tree: { kind: 'tree', hits: 3, gives: 'wood', amount: 2, radius: 22 },
  rock: { kind: 'rock', hits: 3, gives: 'stone', amount: 2, radius: 20 },
  bush: { kind: 'bush', hits: 2, gives: 'berry', amount: 3, radius: 18 },
  grass: { kind: 'grass', hits: 1, gives: 'fiber', amount: 2, radius: 14 },
};

/** What the world starts with, scattered by the seeded random. */
export const SPAWN = { trees: 9, rocks: 6, bushes: 7, grass: 8 };
/** Seconds before a harvested node grows back (same spot, same kind). */
export const REGROW = { tree: 40, rock: 55, bush: 30, grass: 22 };

export const BUILD = {
  campfire: { wood: 5, stone: 3, fiber: 0, radius: 26, light: 230, warmth: 150 },
  shelter: { wood: 8, stone: 0, fiber: 4, radius: 40, heal: 90 },
  torch: { wood: 2, stone: 0, fiber: 1, light: 150 },
};

export const WOLF = {
  radius: 15,
  health: 50,
  speed: 132,
  speedNight: 148,
  damage: 8,
  biteCooldown: 0.9,
  fireKeepAway: 165, // will not step closer to a lit campfire than this
};

export const BLIZZARD = { minGap: 55, maxGap: 110, minLength: 12, maxLength: 22 };

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'whiteout.best-days';

export const PALETTE = {
  backdrop: '#0b0e14',
  snowDay: '#dfe8f2',
  snowDayShade: '#c9d6e6',
  snowNight: '#1c2739',
  snowNightShade: '#16202f',
  groundLine: '#b7c6d8',
  pine: '#2e6b4f',
  pineDark: '#1f4d38',
  trunk: '#6b4a2f',
  rock: '#8a94a3',
  rockDark: '#6e7887',
  berry: '#c0392b',
  bush: '#4a7a3f',
  grass: '#b9a25e',
  lake: '#7fb3d5',
  lakeNight: '#2c4a63',
  player: '#e07840', // orange parka, visible against the snow
  playerDark: '#8a4a28',
  wolf: '#9aa3b2',
  wolfDark: '#5f6878',
  fire: '#ff9a3c',
  fireCore: '#ffd23c',
  shelter: '#7a5a38',
  panel: '#101623',
  panelEdge: '#2c3a52',
  text: '#eef1f5',
  muted: '#93a1b5',
  barBg: '#232c3d',
  health: '#e5534b',
  hunger: '#f2c94c',
  warmth: '#4fc3f7',
  danger: '#ff5a4b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
