// Ember Clash — every tuning number, colour and fighter definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. All times are seconds, all speeds px/s.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the round clock; a round that runs out goes to the higher health bar. */
export const ROUND_TIME = 60;

/** First to this many round wins takes the match. */
export const ROUNDS_TO_WIN = 2;

/** How far apart the fighters stand when a round starts. */
export const SPAWN_GAP = 420;

export const GRAVITY = 2400;
export const BODY_WIDTH = 62;
export const BODY_HEIGHT = 148;

/** Meter (0-100) gained and spent; a special costs half a full meter. */
export const METER = { max: 100, specialCost: 50, onHitDealt: 7, onHitTaken: 4, onBlocked: 2 };

/** Freeze frames after a hit lands: the punch that stops the world for a beat. */
export const HITSTOP = { light: 0.05, heavy: 0.09, special: 0.13, ko: 0.55 };

/** How long the loser is stunned after each kind of hit. */
export const HITSTUN = { light: 0.22, heavy: 0.34, special: 0.46, blockedLight: 0.16, blockedHeavy: 0.26 };

/** Chip damage taken while blocking (a blocked special still stings). */
export const CHIP = { light: 1, heavy: 2, special: 3 };

/**
 * One fighter's whole identity: walk speed, jump, reach, damage, and the special move
 * only they own. Light is fast and short, heavy is slow and long, special spends meter.
 * `reach` is the attack's range in front of the fighter's chest.
 */
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Fox',
    blurb: 'Fast feet, faster paws. Dashes through guards.',
    speed: 345,
    jumpVelocity: 880,
    colors: { main: '#ff7a2f', dark: '#c24e12', light: '#ffb066', accent: '#ffd23e', skin: '#7a3b16' },
    light: { kind: 'light', damage: 5, reach: 96, startup: 0.06, active: 0.08, recover: 0.14, knockback: 190, lunge: 120 },
    heavy: { kind: 'heavy', damage: 11, reach: 122, startup: 0.14, active: 0.10, recover: 0.26, knockback: 390, lunge: 200 },
    special: {
      kind: 'special', name: 'Ember Dash', damage: 16, reach: 150, startup: 0.10, active: 0.22,
      recover: 0.30, knockback: 540, lunge: 980, projectile: null,
    },
  },
  {
    id: 'bruno',
    name: 'BRUNO',
    title: 'the Stone Golem',
    blurb: 'Slow as a mountain, hits like one too.',
    speed: 232,
    jumpVelocity: 780,
    colors: { main: '#8d9bb5', dark: '#5a6a86', light: '#c3d0e8', accent: '#7ee081', skin: '#3d4a61' },
    light: { kind: 'light', damage: 7, reach: 102, startup: 0.09, active: 0.08, recover: 0.18, knockback: 230, lunge: 60 },
    heavy: { kind: 'heavy', damage: 15, reach: 134, startup: 0.20, active: 0.12, recover: 0.34, knockback: 540, lunge: 120 },
    special: {
      kind: 'special', name: 'Quake Slam', damage: 20, reach: 120, startup: 0.22, active: 0.14,
      recover: 0.40, knockback: 430, lunge: 40, projectile: { speed: 540, height: 46, color: '#b8a06a' },
    },
  },
  {
    id: 'mira',
    name: 'MIRA',
    title: 'the Storm Heron',
    blurb: 'Long reach, longer temper. Strikes from the sky.',
    speed: 302,
    jumpVelocity: 920,
    colors: { main: '#3ec6c6', dark: '#1e7f8a', light: '#a5ecf0', accent: '#f5f0ff', skin: '#274b5c' },
    light: { kind: 'light', damage: 6, reach: 110, startup: 0.07, active: 0.08, recover: 0.15, knockback: 200, lunge: 140 },
    heavy: { kind: 'heavy', damage: 12, reach: 146, startup: 0.15, active: 0.10, recover: 0.28, knockback: 410, lunge: 180 },
    special: {
      kind: 'special', name: 'Storm Bolt', damage: 17, reach: 999, startup: 0.12, active: 0.10,
      recover: 0.30, knockback: 380, lunge: 0, projectile: { speed: 820, height: 34, color: '#9be8ff' },
    },
  },
];

export const STAGE = {
  name: 'Neon Rooftop',
  place: 'Festival of Lights — dusk',
};

/** The look of the whole game: dusk sky, neon signs, warm lantern light. */
export const PALETTE = {
  backdrop: '#0d0a18',
  skyTop: '#2b1b4d',
  skyMid: '#7a2d5e',
  skyLow: '#e2603f',
  sun: '#ffd23e',
  skylineFar: '#241a3d',
  skylineNear: '#17112b',
  windowLit: '#ffd23e',
  roofTop: '#3a2f52',
  roofEdge: '#ff7a2f',
  roofFace: '#241a38',
  lantern: '#ff5a4e',
  lanternGlow: '#ffb066',
  groundLine: '#120d20',
  panel: '#1b1430',
  panelEdge: '#ff7a2f',
  text: '#fff6e8',
  muted: '#b9a8d6',
  gold: '#ffd23e',
  hpBack: '#2a1f3d',
  hpLow: '#ff3b30',
  hpMid: '#ffb020',
  hpHigh: '#7ee081',
  meterBack: '#241a38',
  meterFill: '#37c8ff',
  ko: '#ff3b30',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.best';
