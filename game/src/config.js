// Turkey Run — every tunable number in one place: field geometry, the turkey, the
// farmer, the three zones between the barnyard and the forest gate, and scoring.

/** Logical canvas size. The page scales the canvas; the game always thinks in these pixels. */
export const FIELD = { width: 1280, height: 720 };

/** The ground line the turkey and the farmer run on. */
export const GROUND_Y = 612;

/** Fixed simulation step, in seconds: the world advances in these slices so a run is deterministic. */
export const STEP = 1 / 120;

export const TURKEY = {
  width: 74,
  height: 62,
  runSpeed: 300, // px per second at a comfortable trot
  sprintSpeed: 452, // px per second with Shift held and stamina to burn
  backSpeed: 170, // px per second backing up
  jumpVelocity: 1080,
  gravity: 2300,
  maxStamina: 100,
  staminaDrain: 34, // per second while sprinting
  staminaRegen: 21, // per second while not sprinting
  hurtGraceSeconds: 1.6, // invulnerable blink after losing a feather
};

export const FARMER = {
  width: 58,
  height: 118,
  baseSpeed: 262, // zone 1 chase speed, before difficulty scaling
  catchDistance: 46, // centre-to-centre reach of the farmer's hands
  sightRange: 560, // how far the farmer can spot a turkey that is not hiding
  closeRange: 120, // inside this range a hiding turkey is spotted anyway
  loseSightSeconds: 1.1, // unseen for this long and the hunt becomes a search
  searchSeconds: 4.2, // how long a search lasts before the farmer gives up ground
  knifeThrowSeconds: 2.6, // base gap between thrown carving knives in later zones
};

export const KNIFE = { width: 46, height: 14, gravity: 1500 };
export const FALLING_KNIFE = { width: 16, height: 52, speed: 400 };

/** The road to freedom: three zones, each harder, then the forest gate. Distances in world pixels. */
export const ZONES = [
  { name: 'The Barnyard', from: 0, to: 9000, sky: ['#f7b733', '#fc4a1a'], farmerSpeed: 1.0, knifeRate: 0 },
  { name: 'The Kitchen Yard', from: 9000, to: 18000, sky: ['#e88a3a', '#b3402a'], farmerSpeed: 1.1, knifeRate: 1 },
  { name: 'The Kitchen', from: 18000, to: 27000, sky: ['#7a2d1d', '#3d130c'], farmerSpeed: 1.2, knifeRate: 1.7 },
];

/** World x of the forest gate: cross it and the turkey is free. */
export const GATE_X = 27000;

/** Pixels per "metre" for the distance readout. */
export const PX_PER_METRE = 45;

export const SCORE = {
  perMetre: 2,
  corn: 50,
  pie: 150,
  nearMiss: 25,
  escapeBonus: 1500,
  zoneBonus: 300,
};

/** Colours of an autumn farm at dusk, shared by every drawing routine. */
export const PALETTE = {
  cream: '#fff3d6',
  paper: '#f7e3b0',
  ink: '#33200c',
  bark: '#5a3410',
  pumpkin: '#e07b24',
  cranberry: '#a31621',
  leafGold: '#f2a81d',
  leafRed: '#c1442e',
  hay: '#e8b93c',
  featherBrown: '#8a5a2b',
  featherDark: '#5f3a17',
  farmerShirt: '#b3402a',
  farmerDenim: '#33526e',
};
