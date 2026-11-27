// Gobble Run — every tuning number, colour and stage definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Three lives: a stumble costs ground, a thrown knife or being caught costs one. */
export const LIVES = 3;

/** The whole run, in metres: farmyard 0-500, barn 500-1000, kitchen 1000-1500. */
export const ESCAPE_DISTANCE = 1500;
/** Pixels of scrolling that make one metre. */
export const PX_PER_METRE = 30;

export const TURKEY = {
  /** The turkey's home x; the player may nudge it a little either way. */
  x: 230,
  minX: 140,
  maxX: 470,
  nudgeSpeed: 380,
  width: 64,
  height: 56,
  slideHeight: 30,
  /** Jump physics: a floaty arc, so a late jump still clears a wide oven. */
  gravity: 2000,
  jumpVelocity: -1000,
  /** Seconds of mercy after a hit, and after being caught. */
  invulnerable: 2,
};

/** The scroll speed of the world, in px/s; the turkey's legs never stop. */
export const RUN = {
  baseSpeed: 300,
  speedPerStage: 26,
  maxSpeed: 430,
  /** A stumble briefly slows the world while the farmer gains. */
  stumbleSlow: 0.55,
  stumbleSeconds: 0.6,
  /** A feather dash: faster scrolling, the farmer falls behind. */
  dashSpeed: 420,
  dashSeconds: 1.4,
  dashGapGain: 70,
};

/** The farmer who chases the turkey: gap is the px between them. */
export const FARMER = {
  startGap: 170,
  patrolGap: 170,
  patrolDrift: 24,
  /** How fast the gap closes while he chases. */
  chaseClose: 55,
  chaseSeconds: 1.4,
  /** A stumble hands him this many px; a caught turkey costs a life. */
  stumbleGain: 30,
  knifeHitGain: 25,
  /** Gap at or below this means caught. */
  catchGap: 10,
  /** The closest a chase ever brings him: a stumble alone never means caught. */
  chaseFloor: 50,
  /** How long he sniffs around a haystack or barrel after the turkey hides. */
  searchSeconds: 2.4,
  /** Gap after a failed search: he gives up and falls back. */
  afterSearchGap: 200,
  /** Seconds between thrown carving knives (shorter in the kitchen). */
  throwInterval: 8.5,
  throwIntervalKitchen: 6,
  /** How fast a thrown knife flies toward the turkey. */
  throwSpeed: 560,
};

/** Falling knives the farmer throws: a direct hit costs a life. */
export const THROWN_KNIFE = { width: 34, height: 12, gravity: 500 };

/** Obstacles the world spawns on the ground, left to right in the order they appear. */
export const OBSTACLE = {
  fence: { width: 46, height: 78, points: 5, weight: [3, 2, 0] },
  haybale: { width: 96, height: 72, points: 5, weight: [2, 3, 1] },
  oven: { width: 122, height: 112, points: 10, weight: [0, 2, 4] },
  /** A cleaver swinging low from a post: slide under it, never jump into it. */
  cleaver: { width: 42, height: 100, points: 10, weight: [1, 2, 3] },
  /** A gravy puddle: jump it, or slip and hand the farmer ground. */
  puddle: { width: 96, height: 14, points: 5, weight: [2, 2, 1] },
  /** A haystack (farmyard/barn) or barrel (kitchen) to hide in: press Down near it. */
  haystack: { width: 96, height: 112, points: 0, weight: [2, 2, 0] },
  barrel: { width: 84, height: 102, points: 0, weight: [0, 0, 2] },
};

/** Pickups: corn for points, a gravy boat for a shield, a feather for a dash. */
export const PICKUP = {
  corn: { size: 26, points: 50 },
  gravy: { size: 30, points: 25 },
  feather: { size: 30, points: 25 },
  /** Gap the farmer loses when the turkey eats corn. */
  cornGapGain: 5,
};

/** How far apart, in px of scrolling, obstacles and pickups spawn. */
export const SPAWN = {
  obstacleMin: 420,
  obstacleMax: 640,
  pickupMin: 340,
  pickupMax: 700,
  /** A hiding spot turns up about this often, in seconds. */
  hideEverySeconds: 9,
};

export const SCORE = {
  perMetre: 1,
  hideBonus: 100,
  stageBonus: 250,
  escapeBonus: 500,
};

/** One stage per stretch of the run: its own palette, dangers and story beat. */
export const STAGES = [
  {
    name: 'FARMYARD',
    day: 'Day 1',
    beat: 'Thanksgiving is tomorrow. You are the turkey.',
    skyTop: '#f9c86b',
    skyBottom: '#f08a3c',
    sun: '#fff3c4',
    ground: '#c98f4e',
    groundDark: '#a9743a',
    accent: '#b8452a',
    leaf: '#d97b2f',
  },
  {
    name: 'THE BARN',
    day: 'Day 2',
    beat: 'The barn door hangs open… and so does the oven door.',
    skyTop: '#7d4a6e',
    skyBottom: '#e07b39',
    sun: '#ffd9a0',
    ground: '#8a5a34',
    groundDark: '#6e4525',
    accent: '#e8b23a',
    leaf: '#c96a2e',
  },
  {
    name: 'THE KITCHEN',
    day: 'Day 3',
    beat: 'The kitchen smells of rosemary. And doom. RUN.',
    skyTop: '#5a2e22',
    skyBottom: '#a34d28',
    sun: '#ffe9b0',
    ground: '#7a4a30',
    groundDark: '#5f3823',
    accent: '#f2c94c',
    leaf: '#e8a33c',
  },
];

export const PALETTE = {
  backdrop: '#2a1a12',
  turkeyBody: '#8a5230',
  turkeyBelly: '#b07a45',
  turkeyHead: '#d9c9a8',
  turkeyBeak: '#e8912d',
  wattle: '#e5534b',
  tail: ['#a0522d', '#c96a2e', '#e8a33c', '#d2691e', '#8a3b1e'],
  farmerShirt: '#b8452a',
  farmerOveralls: '#3a5a8a',
  farmerSkin: '#e8b88a',
  farmerHat: '#e8c85a',
  farmerBeard: '#e8e0d0',
  knife: '#d7dde6',
  knifeHandle: '#4a2c14',
  corn: '#f2c94c',
  cornHusk: '#5a8a3a',
  gravy: '#7a4a26',
  feather: '#f2ead8',
  heart: '#e5534b',
  heartEmpty: '#5a3a30',
  hud: 'rgba(30, 16, 10, 0.72)',
  hudText: '#fdf3d8',
  hudMuted: '#d9b48a',
  panel: 'rgba(38, 20, 12, 0.94)',
  panelEdge: '#e8a33c',
  text: '#fdf3d8',
  muted: '#d9b48a',
  toast: '#ffe9b0',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
export const MUTE_KEY = 'gobble-run.muted';
