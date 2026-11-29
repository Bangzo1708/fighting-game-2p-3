// The autopilot: a simple brain that plays a fighter like a hasty human — it walks
// into range, throws punches, sometimes blocks, sometimes jumps in. The screenshot
// scenes run two autopilots against each other from a fixed seed, so the frames are
// what a real short match looks like, and the same seed always gives the same frame.
// It is also the demo that plays behind the title screen.

import { FIELD } from './config.js';

/** How often, in seconds, the brain reconsiders what it is doing. */
const THINK_EVERY = 0.12;

export function createBrain(random, fighter, opponent) {
  let timer = random() * THINK_EVERY;
  let plan = { move: 0, jump: false, block: false, attack: null };

  /** Decide what to do next, from where the two fighters stand. */
  function think() {
    const gap = opponent.x - fighter.x;
    const distance = Math.abs(gap);
    const toward = gap > 0 ? 1 : -1;
    const roll = random();
    const inLightRange = distance < fighter.def.light.reach + 60;
    const inHeavyRange = distance < fighter.def.heavy.reach + 70;
    const foeAttacking = opponent.state === 'attack';
    const foeClose = distance < 190;

    plan = { move: 0, jump: false, block: false, attack: null };
    if (fighter.state === 'hitstun' || fighter.state === 'blockstun' || fighter.state === 'ko') return;

    // A swing is coming and we are close: sometimes hold guard instead of trading.
    if (foeAttacking && foeClose && roll < 0.42) {
      plan.block = true;
      return;
    }
    // Meter full and in reach: spend it.
    if (fighter.meter >= 50 && distance < 320 && roll < 0.5) {
      plan.attack = 'special';
      return;
    }
    if (inLightRange) {
      if (roll < 0.55) plan.attack = 'light';
      else if (roll < 0.8) plan.attack = 'heavy';
      else if (roll < 0.88) plan.block = true;
      else plan.move = -toward; // step back, breathe, come again
      return;
    }
    if (inHeavyRange && roll < 0.4) {
      plan.attack = 'heavy';
      return;
    }
    // Out of reach: close the gap, sometimes with a jump-in.
    plan.move = toward;
    if (distance > 420 && roll < 0.22) plan.jump = true;
    if (distance > 500 && roll < 0.12) plan.attack = 'light'; // a whiffed poke on the way in
  }

  /** The control object fighter.control wants, refreshed on the brain's own clock. */
  function want(dt) {
    timer -= dt;
    if (timer <= 0) {
      timer = THINK_EVERY;
      think();
    }
    const attack = plan.attack;
    plan.attack = null; // an attack fires once, the moment it is planned
    const jump = plan.jump;
    plan.jump = false;
    return { move: plan.move, jump, block: plan.block, attack };
  }

  /** Forget the current plan (a new round, a new scene). */
  function reset() {
    timer = 0;
    plan = { move: 0, jump: false, block: false, attack: null };
  }

  return { want, reset };
}

/** Two brains, one per fighter, wired to each other's fighter. */
export function createDuel(random, fighters) {
  const brains = [
    createBrain(random, fighters[0], fighters[1]),
    createBrain(random, fighters[1], fighters[0]),
  ];
  return {
    want(index, dt) {
      return brains[index].want(dt);
    },
    reset() {
      brains[0].reset();
      brains[1].reset();
    },
  };
}
